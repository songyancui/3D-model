// Shared trim, hardware and trajectories. All door geometry starts in body space.
import * as T from 'three';
import {V,box,grid,pbr,group,seq,step,mix,strand,fillet,patch,PI,sin,cos,abs,min,max} from './geometry.mjs';
export function joint(car,name,pivot,spec,animations){
 const node=group(car,name),assembly=group(node,name+'Assembly');
 node.position.copy(pivot);assembly.position.copy(pivot).negate();
 const k=name.endsWith('L')?1:-1,slide=name.startsWith('Slide'),end=['Trunk','Liftgate'].includes(name);
 const params=spec.motion?.[name]||{},angle=params.angle??(name==='Trunk'?51:end?92:name.startsWith('DoorR')?62:65);
 const sec=params.seconds??(slide?2.2:end?2.4:1.58),t=seq(0,sec,60),data=[];
 for(let x of t){
   const u=x/sec;
   if(slide)data.push(...pivot.clone().add(V((params.travel??1.01)*step(.16,1,u),0,k*(params.out??.198)*step(0,.31,u))).toArray());
   else data.push(...new T.Quaternion().setFromAxisAngle(end?V(0,0,1):V(0,1,0),(end?1:-k)*angle*PI/180*step(0,1,u)).toArray());
 }
 const track=slide?new T.VectorKeyframeTrack(name+'.position',t,data):new T.QuaternionKeyframeTrack(name+'.quaternion',t,data);
 animations.push(new T.AnimationClip('Open_'+name,sec,[track]));return assembly;
}
