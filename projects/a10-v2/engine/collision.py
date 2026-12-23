"""Sample triangle contacts between the fixed cabin and each animated assembly."""
from pathlib import Path
import hashlib
import json
import sys
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'engine'))
from studio import DOORS, import_model, door_animation

def meshes(scene,name):
    items=[o for o in scene.objects[name].children_recursive if o.type=='MESH' and o.data.polygons]
    if not items:raise ValueError('No mesh descendants under '+name)
    return items

class Part:
    def __init__(self,o):
        self.o=o
        box=[o.matrix_world @ Vector(v) for v in o.bound_box]
        self.ranges=[(min(d),max(d)) for d in zip(*box)]
        self.tree=None

    def bvh(self):
        if self.tree is None:
            self.tree=BVHTree.FromPolygons([self.o.matrix_world@v.co for v in self.o.data.vertices],
                                           [f.vertices[:] for f in self.o.data.polygons],all_triangles=True)
        return self.tree

    def hits(self,other):
        if any(a>d or b<c for (a,b),(c,d) in zip(self.ranges,other.ranges)):return 0
        return len(self.bvh().overlap(other.bvh()))

def main():
    source=ROOT/'model.glb'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    import_model(source)
    door_animation(scene,0)
    cabin=[Part(o) for o in meshes(scene,'Cabin')]
    doors={name:meshes(scene,name) for name in DOORS}
    report={'scope':'离散姿态下，Cabin 内部件与各活动总成的三角面交线。仅含归入 Cabin 的门框和密封条，未检查门与门、轮拱和其他固定车身件。安装搭接需人工判断，离散无交线不证明连续无干涉。',
            'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),
            'cabinMeshes':len(cabin),'movingMeshes':{k:len(v) for k,v in doors.items()},
            'frames':[0,7,15,22,34,61,84],'contacts':[]}
    for frame in report['frames']:
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        for name,objects in doors.items():
            for obj in objects:
                p=Part(obj)
                for seat in cabin:
                    count=seat.hits(p)
                    if count:
                        report['contacts'].append({'frame':frame,'assembly':name,'movingPart':obj.name,
                                                   'cabinPart':seat.o.name,'trianglePairs':count})
    (ROOT/'contacts.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print('活动总成与座舱相交记录',len(report['contacts']),'条，见 contacts.json')

if __name__=='__main__':main()
