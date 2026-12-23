"""Recompute the model's upper envelope from actual GLB triangles and the
three door cut curves from the design. Run in the export directory."""
from finish import transform,access,unpack
from pathlib import Path
import hashlib,json,subprocess
import numpy as np

r=Path('references')
d=json.loads((r/'v1/side-model.json').read_text())
g,blob=unpack('model.glb')
f=1440/4.697
def pixels(x,y):
    return [round(720+f*x,10),round(450+f*(.8175-y),10)]
photo=json.loads((r/'side-photo.json').read_text())
A,B=[np.array(photo[k],float) for k in ('front','rear')]
stations=(np.array(photo['outline'])-A)@(B-A)/((B-A)@(B-A))*2.605-1.365
highest=[(-1,'') for _ in stations]
def inspect(i,world):
    n=g['nodes'][i]
    m=world@transform(n)
    if 'mesh' in n:
        a=g['meshes'][n['mesh']]['primitives'][0]
        v=access(g,blob,a['attributes']['POSITION'])@m[:3,:3].T+m[:3,3]
        x,y=v[:,0],v[:,1]
        bounds=(x.min(),x.max(),y.max())
        triangles=access(g,blob,a['indices']).reshape(-1,3) if 'indices' in a else np.arange(len(x)).reshape(-1,3)
        for j,s in enumerate(stations):
            if s<bounds[0] or s>bounds[1] or bounds[2]<=highest[j][0]:continue
            t=triangles[(x[triangles].min(axis=1)<=s)&(x[triangles].max(axis=1)>=s)]
            if len(t)==0:continue
            a1,a2=t.ravel(),t[:,[1,2,0]].ravel()
            sel=(x[a1]<=s)&(s<=x[a2])&(x[a1]!=x[a2])
            a1,a2=a1[sel],a2[sel]
            if not len(a1):continue
            best=np.max(y[a1]+(s-x[a1])/(x[a2]-x[a1])*(y[a2]-y[a1]))
            if best>highest[j][0]:highest[j]=(float(best),n.get('name',''))
    for h in n.get('children',[]):inspect(h,m)
for i in g['scenes'][g.get('scene',0)]['nodes']:inspect(i,np.eye(4))
assert min(v[0] for v in highest)>0
d['front']=pixels(-1.365,.3361);d['rear']=pixels(1.24,.3361);d['ground']=pixels(-1.365,0)
d['outline']=[pixels(x,yy[0]) for x,yy in zip(stations,highest)]
d['method']['outlineMeshes']=[t[1] for t in highest]
d['sha256']=hashlib.sha256(Path('model.glb').read_bytes()).hexdigest()
d['source']='精修版 v2 · '+d['source']
lines=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {edges,sill,low,high,topX} from './engine/surfaces.mjs'
console.log(JSON.stringify(edges.map((fn,i)=>{
 let first=sill, last=high(topX[i]);
 if(i===2){first=.803; for(let t=0;t<16;t++)first=low(fn(first))}
 const ys=[first];for(let n=Math.floor(first*20)+1;n/20<last;n++)ys.push(n/20);
 return [...ys,last].map(y=>[fn(y),y])
})))"""]))
d['seams']={key:[pixels(x,y) for x,y in vs] for key,vs in zip(('front','middle','rear'),lines)}
(r/'side-model.json').write_text(json.dumps(d,indent=2,ensure_ascii=False)+'\n')
print(d['method']['outlineMeshes'])
