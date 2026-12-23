import * as T from 'three';
import {V,seq,step,PI} from '../geometry.mjs';
export const names=['DoorFL','DoorFR','SlideL','SlideR','Liftgate'];
export function createDoors(root){
  const contents={};
  for(const [i,n] of names.entries()){
    const axis=new T.Group(),inside=new T.Group(),k=i%2?-1:1;
    axis.name=n;inside.name=n+'Assembly';
    if(i<2)axis.position.set(1.377,.94,k*.953);
    else if(i===4)axis.position.set(5.165,1.585,0);
    inside.position.copy(axis.position).negate();
    root.add(axis);axis.add(inside);contents[n]=inside;
  }
  return contents;
}
export function clips(){
  return names.map((n,i)=>{
    const k=i%2?-1:1;
    const time=i<2?1.52:i<4?2.22:2.48;
    const ts=seq(0,time,60),values=[];
    for(let t of ts){
      const p=t/time;
      if(i===2||i===3)values.push(1.018*step(.08,1,p),0,k*.202*step(0,.29,p));
      else {
        const q=new T.Quaternion().setFromAxisAngle(i===4?V(0,0,1):V(0,1,0),PI/180*(i===4?98:-65*k)*step(0,1,p));
        values.push(...q.toArray());
      }
    }
    const track=(i===2||i===3)?new T.VectorKeyframeTrack(n+'.position',ts,values):new T.QuaternionKeyframeTrack(n+'.quaternion',ts,values);
    return new T.AnimationClip('Open_'+n,time,[track]);
  });
}
