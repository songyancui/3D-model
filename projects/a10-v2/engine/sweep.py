"""BVH contact survey. Pose instances directly from validated GLB tracks."""
import sys, json, re, os, hashlib
from pathlib import Path
from collections import Counter
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Matrix, Vector,Quaternion
from finish import access,unpack,transform
path=Path(sys.argv[1] if len(sys.argv)>1 else 'model.glb')
doc,buf=unpack(path)
bounds={}
parts={}
def walk(i,m,part):
    n=doc['nodes'][i]
    name=n.get("name",'')
    if name in ['Body','Cabin','CanopyRoof','DoorFL','DoorFR','DoorRL','DoorRR','Liftgate','WheelFL','WheelFR','WheelRL','WheelRR']:part=name
    if name in ['StrutL','StrutR','RodL','RodR']:part=name
    m=m@transform(n)
    if 'mesh' in n:
        g=doc['meshes'][n['mesh']]['primitives'][0]
        p=access(doc,buf,g['attributes']['POSITION'])
        p=p@m[:3,:3].T +m[:3,3]
        f=(access(doc,buf,g['indices']) if 'indices' in g else np.arange(len(p))).astype('i').reshape((-1,3))
        parts.setdefault(part,[]).append((name,p,f))
    for j in n.get('children',[]):walk(j,m,part)
for i in doc['scenes'][0]['nodes']:walk(i,np.eye(4),'')
angles={}
for a in doc['animations']:
    s=a['samplers'][0]
    i=a['channels'][0]['target']['node']
    n=doc['nodes'][i];name=n['name']; pivot=np.array(n['translation'])
    angles[name]=(access(doc,buf,s['output']),pivot)
aux=['StrutL','StrutR','RodL','RodR']
dynamic={}
for a in doc['animations']:
    for ch in a['channels'][1:]:
        n=doc['nodes'][ch['target']['node']]
        title=n['name']; prop=ch['target']['path']
        arr=access(doc,buf,a['samplers'][ch['sampler']]['output'])
        dynamic[title]=[transform(dict(n,**{prop:entry})) for entry in arr]
for s in 'LR':
    arm=dynamic['Strut'+s];rod=dynamic['Rod'+s]
    dynamic['Rod'+s]=[a@b for a,b in zip(arm,rod)]
for name,mat in dynamic.items():
    initial_inv=np.linalg.inv(mat[0])
    dynamic[name]=[a@initial_inv for a in mat]
def bvh(cats,u):
    pts=[];ids=[];tri=[];index=0
    for name in cats:
        for label,p,f in parts[name]:
            if u and name in angles:
                track,o=angles[name];x,y,z,w=track[round(u*(len(track)-1))]
                p=(p-o)@np.array(Quaternion((w,x,y,z)).to_matrix()).T+o
            if u and name in dynamic:
                track=dynamic[name]
                M=track[round(u*(len(track)-1))]
                p=p@M[:3,:3].T+M[:3,3]
            pts.append(p);ids.extend([label]*len(f));tri.append(f+index);index+=len(p)
    points=np.concatenate(pts).tolist();indices=np.concatenate(tri).tolist()
    return BVHTree.FromPolygons(points,indices,all_triangles=True),ids
full=os.environ.get('FULL')
static=bvh([k for k in parts if k not in angles and k not in dynamic],0)
out=[]
def check(a,b,key,endpoint=False):
    c=Counter((a[1][u],b[1][v]) for u,v in a[0].overlap(b[0])
              if not (endpoint and (b[1][v].startswith(('Lower socket','Upper socket','Lid pin','Apron pin')))))
    if c:print(key,c.most_common(24),flush=True)
    out.append(dict(check=key,contacts=[[*k,v] for k,v in c.most_common()]))
samples=[0,.05,.1,.15,.2,.25,.35,.5,.625,.75,.875,1] if full else [0,.1,.2,.25,.5,1]
names=list(angles) if full else ['Liftgate','DoorFL','DoorRL']
seen={}
for t in samples:
    for a in names:
        pose=bvh([a],t)
        check(pose,static,a+' × frame '+str(t))
        if a=='Liftgate':
            struts=bvh(aux,t)
            check(struts,static,'Struts × frame '+str(t),True)
            check(struts,pose,'Struts × gate '+str(t),True)
            continue
        seen[a,t]=pose
        if a.startswith('DoorR'):
            for u in (sorted({0,t,1,.5}) if full else [0,t]):
                if ('DoorF'+a[-1],u) in seen:
                    check(seen['DoorF'+a[-1],u],pose,'front '+str(u)+' × '+a+' '+str(t))
if full:
    for side in 'LR':
        for u in samples:
            for t in samples:
                if not (u<=t and u in [0,t,.5,1]):check(seen['DoorF'+side,u],seen['DoorR'+side,t],side+' adjacent '+str((u,t)))
    Path('sweep.json').write_text(json.dumps(dict(file=str(path),sha256=hashlib.sha256(path.read_bytes()).hexdigest(),samples=samples,steps=out),indent=2,ensure_ascii=False))
print('End',len(out),sum(bool(a['contacts']) for a in out))
