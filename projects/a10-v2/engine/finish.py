"""Add metric texture coordinates, PBR maps, and ray-traced soft occlusion.
The output is a single GLB, with the original animation targets preserved.
"""
from pathlib import Path
from argparse import ArgumentParser
from time import perf_counter
import json, struct
import numpy as np
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
ROOT=Path(__file__).resolve().parent
START=perf_counter()
SPEC=json.loads(Path('spec.json').read_text())
def say(*msg):
    print(f'{perf_counter()-START:.2f}s', *msg,flush=True)
def unit(a):
    return a / np.sqrt(np.maximum(1e-20,(a*a).sum(axis=-1,keepdims=True)))

def transform(node):
    mat=np.eye(4,dtype='f')
    mat[:3,3]=node.get('translation',[0,0,0])
    x,y,z,w=node.get('rotation',[0,0,0,1])
    mat[:3,:3]=np.array([[1-2*y*y-2*z*z,2*(x*y-z*w),2*(x*z+y*w)],
                        [2*(x*y+z*w),1-2*x*x-2*z*z,2*(y*z-x*w)],
                        [2*(x*z-y*w),2*(y*z+x*w),1-2*x*x-2*y*y]])*node.get('scale',[1,1,1])
    return mat
def unpack(name):
    raw=Path(name).read_bytes()
    n=struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+n]),raw[28+n:]
def save(name,doc,data):
    doc['buffers'][0]['byteLength']=len(data)
    j=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode()
    j+=b' '*(-len(j)%4)
    Path(name).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(data),len(j),b'JSON')+j+struct.pack('<I4s',len(data),b'BIN\0')+data)
def access(doc,binary,i):
    a=doc['accessors'][i]
    fields={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
    kind={5126:'f',5125:'I',5123:'H',5121:'B'}[a['componentType']]
    v=doc['bufferViews'][a['bufferView']]
    return np.frombuffer(binary,dtype=kind,count=fields*a['count'],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape((-1,fields))
def refine(p,n,f,edge):
    # Split broad surfaces before shading. Midpoints remain on the original faces.
    for _ in range(6):
        i=f[:,[0,1,2]]; j=f[:,[1,2,0]]
        d=((p[i]-p[j])**2).sum(axis=2)
        big=(d.max(axis=1)>edge**2)
        if not big.any():break
        # Bisect the longest edge, preserving winding and shared midpoint IDs.
        r=d[big].argmax(axis=1)
        a,b,c=np.take_along_axis(f[big],(r[:,None]+np.arange(3))%3,axis=1).T
        edges,ids=np.unique(np.sort(np.stack((a,b),axis=1),axis=1),axis=0,return_inverse=True)
        lo,hi=edges.T
        mid=ids.ravel()+len(p)
        p=np.concatenate((p,.5*(p[lo]+p[hi])))
        n=np.concatenate((n,unit(n[lo]+n[hi])))
        f=np.concatenate((f[~big],np.stack((a,mid,c),axis=1),np.stack((mid,b,c),axis=1)))
    return p,n,f
def scene_layout(doc,binary):
    result=[]
    def walk(i,world,branch):
        node=doc['nodes'][i]
        name=node.get('name','')
        world=world@transform(node)
        if name in ('DoorFL','DoorFR','SlideL','SlideR','DoorRL','DoorRR','Trunk','Liftgate','Cabin','CanopyRoof'):branch=name
        if name in ('StrutL','StrutR'):branch='Liftgate'
        if 'mesh' in node:
            prim=doc['meshes'][node['mesh']]['primitives'][0]
            attr=prim['attributes']
            p=access(doc,binary,attr['POSITION'])
            n=access(doc,binary,attr['NORMAL'])
            f=access(doc,binary,prim['indices']).reshape((-1,3)).astype('i') if 'indices' in prim else np.arange(len(p),dtype='i').reshape((-1,3))
            # Strip zero-area helper facets created at shared rounded tangents.
            ab=p[f[:,1]]-p[f[:,0]]
            ac=p[f[:,2]]-p[f[:,0]]
            f=f[(np.cross(ab,ac)**2).sum(axis=1)>1.e-24]
            m=doc['materials'][prim['material']]['name']
            glass=m in ('Window Front','Window Rear','Window Roof')
            door=branch in ('DoorFL','DoorFR','SlideL','SlideR','DoorRL','DoorRR','Trunk','Liftgate')
            skin=branch in ('Cabin','CanopyRoof') or door
            luminous=m.startswith(('Interface','Light •','OLED','Evening','Ambient','Ceiling','Lens •','Printed','Cockpit • Courtesy'))
            painted=m.startswith(('Paint','Wheel','Piano black','Panel reveals','Mirror silver'))
            if skin and not (luminous or glass or painted) and len(f)<2800 and len(f)>5 and not any(q in m for q in ('piping','recess','webbing','Binding')):
                p,n,f=refine(p,n,f,.068)
            pos=(p@world[:3,:3].T + world[:3,3]).astype('f')
            norm=unit(n@world[:3,:3].T)
            result.append(dict(prim=prim,attr=attr,name=name,m=m,branch=branch,door=door,glass=glass,
                shade=not (glass or luminous or 'COLOR_0' in attr),skin=skin,painted=painted,
                p=p,n=n,f=f.astype('i'),pos=pos,norm=norm,rot=world[:3,:3]))
        for child in node.get('children',[]):walk(child,world,branch)
    for i in doc['scenes'][0]['nodes']:walk(i,np.eye(4,dtype='f'),'')
    return result

def compute_ao(parts,samples):
    # The fixed interior receives shadows from the fixed body only. Moving
    # assemblies are traced in isolation to keep shadows attached while opening.
    rng=np.random.default_rng(51017)
    done=set()
    for group in ('body','DoorFL','DoorFR','SlideL','SlideR','DoorRL','DoorRR','Trunk','Liftgate'):
        visible=[o for o in parts if not o['glass'] and ((not o['door']) if group=='body' else o['branch']==group)]
        if not visible: continue
        scene=EmbreeScene()
        pos=[];tris=[];count=0;targets=[]
        for o in visible:
            pos.append(o['pos'])
            tris.append(o['f']+count);count+=len(o['p'])
            if o['shade'] and id(o['prim']) not in done:
                done.add(id(o['prim']));targets.append(o)
        if not targets: continue
        pp=np.ascontiguousarray(np.concatenate(pos),dtype='f')
        ii=np.ascontiguousarray(np.concatenate(tris),dtype='i')
        mesh=TriangleMesh(scene,pp,ii)
        pos=np.concatenate([o['pos'] for o in targets])
        nor=np.concatenate([o['norm'] for o in targets])
        # Consolidate identical spatial samples. Duplicate vertices at UV seams
        # should always have the same visibility, including at adjoining panels.
        key=np.ascontiguousarray(np.column_stack((pos*2000,nor*16)).round().astype('i2'))
        _,unique,which=np.unique(key.view('V12'),return_index=True,return_inverse=True)
        which=which.ravel()
        p=pos[unique];n=nor[unique]
        say('Baking',group,len(p),'samples x',samples)
        occlusion=np.zeros(len(p),'f')
        phi=rng.uniform(0,np.pi*2,len(p)).astype('f')
        ax=np.zeros_like(n); ax[:,1]=1
        ax[np.abs(n[:,1])>.94]=[1,0,0]
        s=unit(np.cross(n,ax)); t=np.cross(n,s)
        # A small normal offset hides microscopic tessellation without losing piping.
        origin=np.ascontiguousarray(p+n*.0014,dtype='f')
        for j in range(samples):
            u=(j+.5)/samples
            a=phi+j*2.39996323
            d=n*np.float32((1-u)**.5)+(s*np.cos(a[:,None])+t*np.sin(a[:,None]))*np.float32(u**.5)
            dist=scene.run(origin,np.ascontiguousarray(d,'f'),dists=np.full(len(p),.78,'f'),query='DISTANCE')
            occlusion+=np.clip(.72*(1-dist/(dist+.074))+.28*(1-dist/.78)-.044,0,1)/samples
        vis=occlusion[which]
        start=0
        for o in targets:
            size=len(o['p'])
            ao=vis[start:start+size].copy();start+=size
            faces=o['f'];i=faces.ravel(); deg=np.bincount(i,minlength=size).clip(min=1)
            for _ in range(2):
                avg=np.bincount(i,weights=np.repeat(ao[faces].mean(axis=1),3),minlength=size)/deg
                ao=.48*ao+.52*avg
            o['ao']=np.clip(ao,0,1)
            if not np.isfinite(ao).all():raise ValueError(o['name'])
    say('Occlusion traced')


SIZES={'flake':.108,'perforated':.122,'nappa':.081,'ash':.48,'satin':.104,'felt':.081,'rubber':.065}
def surface(m):
    if m in ('Paint • Silver','Paint • Body','Paint • inset'):return 'flake'
    if 'Perforated' in m: return 'perforated'
    if m in ('Door • Nappa Graphite','Door • Charcoal pocket','Mirror • Graphite','Seat • Pedestal','Window seals','Seat • Belt edging','Grille • satin louvers'):return 'rubber'
    if m in ('Wheel • diamond cut','Wheel • brake rotor','Door • Edge polish','Cockpit • Rocker ceramic'):return 'satin'
    if any(t in m for t in ('Soft leather','grey leather','Nappa','Cockpit • Cashmere','Cockpit • Sand','Cockpit • Espresso','Espresso trim','Warm taupe shell')):return 'nappa'
    if 'Walnut' in m or 'Open grain ash' in m:return 'ash'
    if any(t in m for t in ('Satin aluminium','Satin champagne','Brushed titanium','Smoked nickel','Pale champagne','Wheel_Disc')):return 'satin'
    if any(t in m.lower() for t in ('woven','suede','trunk lining','cocoa felt')):return 'felt'
    if m in ('Wheel_Rubber','Cockpit • Rubber','Lower body trim','Charcoal moulding'):return 'rubber'
    return None

# Reference colors in sRGB. Input photographs indicate ivory, warm stone,
# smoked graphite and grey ash veneer rather than saturated tan upholstery.
SCHEME={
 'Seat • Nappa ivory':'e1d9cc','Seat • Perforated quilted leather':'e6ded2',
 'Seat • Perforated bolster':'e3dbce','Seat • Suede':'ded4c4','Seat • Contrast piping':'71645b',
 'Seat • Stitched recess':'7c7063','Seat • Bright piping':'e7dfd1','Linen piping':'e6dcce',
 'Seat • Warm taupe shell':'bbb1a6','Seat • Cocoa base':'3b3530','Seat • Woven webbing':'252423',
 'Porcelain • Soft leather':'dfd6c9','Cockpit • Cashmere':'dfd6c9','Cockpit • Sand':'c4b8aa',
 'Cockpit • Binding':'695f55','Cockpit • Cocoa felt':'373431','Cockpit • Espresso':'302d2c',
 'Cockpit • Open grain ash':'91745d','Cockpit • Walnut':'715844',
 'Cockpit • Pale champagne':'cbc0b1','Satin champagne':'c2b7a7',
 'Dove grey leather':'797473','Espresso trim':'393532','Cashmere suede':'c6bbad',
 'Woven floor':'282523','Trunk lining':'222223','Charcoal moulding':'262627',
 'Wheel_Disc':'888b8f','Wheel_Rubber':'19191a','Paint • Silver':'b5b9bc',
 'Window Front':'182421','Window Rear':'0d1518','Window Roof':'0c1114','Panel reveals':'111316',
 'Piano black':'080a0c','Light • Star ring':'e2f0f6'}
def adjust(mat):
    name=mat['name'];kind=surface(name)
    pbr=mat['pbrMetallicRoughness']
    if name in SCHEME and (name.startswith('Window') or SPEC.get('generator')=='mega-home'):
        color=np.frombuffer(bytes.fromhex(SCHEME[name]),'u1')/255.
        lin=np.where(color>.04045,((color+.055)/1.055)**2.4,color/12.92)
        pbr['baseColorFactor']=lin.round(6).tolist()+[pbr.get('baseColorFactor',[1]*4)[3]]
    if kind and kind!='flake':
        pbr['roughnessFactor']={'nappa':.565,'perforated':.605,'felt':.94,'rubber':.815,'satin':.339,'ash':.493}[kind]
    if name.startswith('Window ') and name!='Window seals':
        pbr.update(roughnessFactor=.065,metallicFactor=.18)
        pbr['baseColorFactor'][3]={'Window Front':.509,'Window Rear':.667,'Window Roof':.859}[name]
        mat['extensions']['KHR_materials_clearcoat'].update(clearcoatFactor=.84,clearcoatRoughnessFactor=.045)
    if name in ('Paint • Silver','Paint • Body'):
        pbr.update(roughnessFactor=.296,metallicFactor=.66)
        mat['extensions']['KHR_materials_clearcoat'].update(clearcoatFactor=1.,clearcoatRoughnessFactor=.078)
    if name=='Piano black':pbr.update(roughnessFactor=.116,metallicFactor=.085)
    values={'Door • Nappa Oat':.495,'Door • Warm taupe shell':.49,'Door • Nappa Indigo':.565,
      'Door • Nappa Graphite':.616,'Door • Charcoal pocket':.728,'Window seals':.536,
      'Cockpit • Espresso pad':.625,'Cockpit • Espresso Nappa wheel':.504,
      'Wheel • brake rotor':.39,'Wheel • diamond cut':.204,'Wheel_Rubber':.668,
      'Mirror • Graphite':.489,'Door • Edge polish':.173,'Door • Satin aluminium':.278,
      'Seat • Nappa':.514,'Seat • Perforated upholstery':.585,'Seat • Woven webbing':.721,
      'Lower body trim':.606,'Cockpit • Pale champagne':.283,'Smoked nickel':.315}
    if name in values:pbr['roughnessFactor']=values[name]
    tint={'Door • Nappa Oat':(.868,.863,.87),'Door • Warm taupe shell':(.876,.872,.885),
          'Seat • Nappa':(.944,.94,.935),'Seat • Perforated upholstery':(.997,.982,.983),
          'Cockpit • Espresso pad':(.81,.82,.818),'Paint • Body':(.962,.945,.938)}
    if name in tint:
        pbr['baseColorFactor'][:3]=[round(v*c,6) for v,c in zip(pbr['baseColorFactor'],tint[name])]
    if name.startswith('Interface • ') and 'IP Bar' not in name:
        pbr['roughnessFactor']=.49
        if 'emissiveFactor' in mat:mat['emissiveFactor']=[.84*x for x in mat['emissiveFactor']]

class Writer:
    def __init__(self,doc):
        self.doc=doc;self.blob=bytearray()
        for k in ('accessors','bufferViews','textures','images'):doc[k]=[]
        doc['samplers']=[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}]
    def view(self,data,**kwargs):
        view={'buffer':0,'byteLength':len(data),'byteOffset':len(self.blob),**kwargs}
        self.blob.extend(data);self.blob.extend(bytes(-len(self.blob)%4))
        self.doc['bufferViews'].append(view)
        return len(self.doc['bufferViews'])-1
    def add(self,a,role,**opts):
        comp,dt={'indices':(5123,'u2') if a.max()<65535 else (5125,'u4'),
                'COLOR_0':(5121,'u1')}.get(role,(5126,'f4'))
        dim=a.shape[1] if a.ndim>1 else 1
        a=a.astype(dt,copy=False)
        desc={'componentType':comp,'count':len(a),'type':'VEC'+str(dim) if dim>1 else 'SCALAR'}
        desc.update(opts)
        if role=='POSITION':
            desc.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        if role=='COLOR_0':desc['normalized']=True
        target={'target':34963 if role=='indices' else 34962} if role!='anim' else {}
        desc['bufferView']=self.view(a.tobytes(),**target)
        self.doc['accessors'].append(desc)
        return len(self.doc['accessors'])-1
    def texture(self,file):
        jpeg=file.suffix=='.jpg'
        image={'name':file.stem,'mimeType':'image/jpeg' if jpeg else 'image/png','bufferView':self.view(file.read_bytes())}
        i=len(self.doc['images']);self.doc['images'].append(image)
        self.doc['textures'].append({'name':file.stem,'sampler':0,'source':i})
        return i

def coordinates(o,kind):
    # Orthogonal surface charts: use a constant axis on every triangle, and
    # split chart borders rather than interpolating across disjoint projections.
    p=o['pos'];f=o['f'];nn=o['norm']
    a,b,c=p[f].transpose(1,0,2)
    fn=np.cross(b-a,c-a)
    dominant=np.abs(fn).argmax(axis=1)
    if kind=='perforated':
        # Keep the perforations aligned on the curved seat and back cushions.
        dominant=np.abs(nn[f].sum(axis=1)).argmax(axis=1)
    count=len(p)
    key,inv=np.unique((f+dominant[:,None]*count).ravel(),return_inverse=True)
    idx=key%count;axis=key//count
    # V points down in glTF. The wood follows the width of the instrument panel.
    u=np.take([2,2 if kind=='ash' else 0,0],axis)
    v=np.take([1,0 if kind=='ash' else 2,1],axis)
    uv=np.stack((p[idx,u],-p[idx,v]),axis=1)/SIZES[kind]
    norm=nn[idx]
    # Compute an orthonormal basis in the original mesh frame.
    tu=np.eye(3,dtype='f')[u]; tv=-np.eye(3,dtype='f')[v]
    tangent=tu-norm*(tu*norm).sum(axis=1)[:,None]
    bad=(tangent*tangent).sum(axis=1)<1e-7
    tangent[bad]=np.cross(norm[bad],tv[bad])
    tangent=unit(tangent)
    sign=np.where((np.cross(norm,tangent)*tv).sum(axis=1)>0,1,-1)
    local=tangent@np.linalg.inv(o['rot']).T
    tang=np.column_stack((unit(local),sign))
    return idx,inv.ravel(),uv,tang

def shade(o,idx):
    occ=o['ao']
    m=o['m'];p=o['pos']
    if o['painted']:
        gain=.105 if m in ('Paint • Silver','Paint • Body') else .78
        color=1.-gain*occ
        if m.startswith('Wheel'):
            color*=.67+.33*np.clip(p[:,1]/.177,0,1)
    else:
        color=np.clip(1.-occ*1.22,.17,1.)**1.16
        # Lower illumination under the dashboard, within luggage bays, and
        # along the transmission tunnel, in addition to traced local occlusion.
        if o['skin']:
            height=np.clip((p[:,1]-.31)/.72,0,1)
            color*=.49+.48*height
            if m in ('Trunk lining','Woven floor','Wheelhouse felt','Cockpit • Cocoa felt'):color*=.71
            if 'Seat •' in m or 'leather' in m or m.startswith('Cockpit'):
                color*=.87
    v=np.rint(np.clip(color[idx],.025,1.)*255)
    return np.stack((v,v,v,np.zeros_like(v)+255),axis=1)
def finish(doc,binary,parts,out):
    oldacc=doc['accessors'];oldview=doc['bufferViews']
    old={'accessors':oldacc,'bufferViews':oldview}
    writer=Writer(doc)
    existing=set()
    for o in parts:
        prim=o['prim']
        if id(prim) in existing:continue
        existing.add(id(prim))
        kind=surface(o['m'])
        if kind:
            idx,f,uv,tangents=coordinates(o,kind)
        else:idx=slice(None);f=o['f'].ravel()
        attrs={'POSITION':writer.add(o['p'][idx],'POSITION'),'NORMAL':writer.add(unit(o['n'][idx]),'NORMAL')}
        if o['m'] in ('Interface • Center display','Interface • Cluster display'):
            coords=o['pos'][:,[2,1]]
            uv=1.-(coords-coords.min(axis=0))/np.maximum(np.ptp(coords,axis=0),1e-8)
            attrs['TEXCOORD_0']=writer.add(uv,'TEXCOORD_0')
        if 'COLOR_0' in o['attr']:
            val=access(old,binary,o['attr']['COLOR_0'])[idx]
            attrs['COLOR_0']=writer.add(val,'screen')
        elif 'ao' in o:
            attrs['COLOR_0']=writer.add(shade(o,idx),'COLOR_0')
        if kind:
            attrs['TEXCOORD_0']=writer.add(uv,'TEXCOORD_0')
            attrs['TANGENT']=writer.add(tangents,'TANGENT')
        prim.update(indices=writer.add(f,'indices'),attributes=attrs)
    animcache={}
    for clip in doc.get('animations',[]):
        for sampler in clip['samplers']:
            for k in ('input','output'):
                ref=sampler[k]
                if ref not in animcache:
                    desc=oldacc[ref]
                    bounds={n:desc[n] for n in ['min','max'] if n in desc}
                    animcache[ref]=writer.add(access(old,binary,ref),'anim',**bounds)
                sampler[k]=animcache[ref]
    atlas={}
    for mat in doc['materials']:
        adjust(mat)
        kind=surface(mat['name'])
        if mat['name'] in ('Interface • Center display','Interface • Cluster display'):
            name='center' if 'Center' in mat['name'] else 'cluster'
            ti=writer.texture(ROOT/'surfaces'/(name+'.png'))
            if len(doc['samplers'])==1:doc['samplers'].append({'minFilter':9987,'magFilter':9729,'wrapS':33071,'wrapT':33071})
            doc['textures'][ti]['sampler']=1
            mat['emissiveTexture']={'index':ti}
            mat['emissiveFactor']=[.725,.725,.725]
            mat['pbrMetallicRoughness'].update(baseColorTexture={'index':ti},baseColorFactor=[.065,.065,.065,1.],roughnessFactor=.21)
            mat['extensions']['KHR_materials_clearcoat'].update(clearcoatFactor=.15,clearcoatRoughnessFactor=.15)
        if not kind:continue
        if kind not in atlas:
            atlas[kind]=[None if (kind=='flake' and suffix=='base.jpg') else writer.texture(ROOT/'surfaces'/f'{kind}-{suffix}') for suffix in ('base.jpg','normal.png','orm.png')]
        base,norm,orm=atlas[kind]
        if base is not None:mat['pbrMetallicRoughness'].update(baseColorTexture={'index':base})
        mat['pbrMetallicRoughness'].update(metallicRoughnessTexture={'index':orm})
        mat['normalTexture']={'index':norm,'scale':{'flake':.122,'perforated':1.12,'nappa':.764,'felt':.711,'ash':.72,'satin':.371,'rubber':.554}[kind]}
    save(out,doc,writer.blob)
    say('Saved',out,len(writer.blob),'bytes',len(atlas),'PBR sets')

def main():
    parser=ArgumentParser()
    parser.add_argument('raw')
    parser.add_argument('target')
    parser.add_argument('--samples',default=48,type=int)
    args=parser.parse_args()
    doc,bin=unpack(args.raw)
    parts=scene_layout(doc,bin)
    if args.samples > 0: compute_ao(parts,args.samples)
    finish(doc,bin,parts,args.target)
if __name__=='__main__':main()
