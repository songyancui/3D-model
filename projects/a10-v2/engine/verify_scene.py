"""Reopen the saved .blend and measure every integer frame independently."""
from pathlib import Path
import json,hashlib,bpy
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
blend=root/'model.blend'
bpy.ops.wm.open_mainfile(filepath=str(blend))
sc=bpy.context.scene
names=['DoorFL','DoorFR','DoorRL','DoorRR','Liftgate','RodL','RodR','StrutL','StrutR']
def pose(t):
 sc.frame_set(t)
 return {n:sc.objects[n].matrix_world.copy() for n in names}
poses=[]
wobble={}
for t in range(169):
 frames=pose(t)
 poses.append(frames)
 for k in 'LR':
  q=frames['Rod'+k]@Vector((0,0,1))
  a=frames['Strut'+k].translation
  p=sc.objects['Upper socket '+k].matrix_world.translation
  b=sc.objects['Lower socket '+k].matrix_world.translation
  wobble[k]=max(wobble.get(k,0.),(q-p).length*1000,(a-b).length*1000)
def diff(a,b):return max(abs(x-y) for k in names for r,s in zip(a[k],b[k]) for x,y in zip(r,s))
mirror=max(diff(poses[t],poses[168-t]) for t in range(85))
closed=diff(poses[0],poses[168])
unpacked=[i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file and i.filepath]
cams=[o.name for o in sc.objects if o.type=='CAMERA']
data=dict(sha256=hashlib.sha256(blend.read_bytes()).hexdigest(),frames=len(poses),fps=sc.render.fps,
          maxPinErrorMm=wobble,reverseTransformError=mirror,closedTransformError=closed,unpackedImages=unpacked,cameras=cams,defaultCamera=sc.camera.name)
print(data)
(root/'scene-check.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
assert not unpacked and closed<1e-5 and mirror<.00005 and max(wobble.values())<.8
