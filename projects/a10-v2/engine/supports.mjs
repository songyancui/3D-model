import * as T from 'three';
import {V,mesh,group,oval,box} from './geometry.mjs';
import {trim,seal,nickel,band,ink} from './surfaces.mjs';
// Use actual samples on the exported lid. Cylinder, gland, piston and both
// sockets are rigid. Only the concealed length of exposed rod changes.
export function supports(car,body,gate,clip){
 const pivot=gate.parent.position;
 const track=clip.tracks[0];
 for(const k of [1,-1]){
  const side=k===1?'L':'R',arm=group(car,'Strut'+side),rod=group(arm,'Rod'+side);
  const base=V(1.859,1.041,k*.506),tip=V(1.641,1.390,k*.506);
  const Q=new T.Quaternion(),up=V(0,1,0),rot=[],length=[];
  arm.position.copy(base);
  const collar=.344;
  for(let i=0;i<track.times.length;i++){
   const reach=tip.clone().sub(pivot).applyQuaternion(Q.fromArray(track.values,i*4)).add(pivot).sub(base);
   length.push(1,reach.length()-collar,1);
   rot.push(...Q.setFromUnitVectors(up,reach.normalize()).toArray());
  }
  arm.quaternion.fromArray(rot);
  rod.position.y=collar;rod.scale.fromArray(length);
  const cylinder=(p,n,m,r,y,len)=>mesh(p,n,m,new T.CylinderGeometry(r,r,len,24).translate(0,y+len/2,0));
  oval(body,'Lower socket '+side,seal,base,.036,.036,.035);
  oval(gate,'Upper socket '+side,ink,tip,.034,.034,.034);
  band(body,'Apron pin',nickel,[base,base.clone().add(V(0,0,k*.067))],.0083);
  box(body,'Pillar support',trim,V(1.848,1.039,k*.571),.085,.074,.018,.009);
  band(gate,'Lid pin',nickel,[tip,tip.clone().add(V(.014,.003,k*.025))],.007);
  band(gate,'Socket bracket',trim,[tip.clone().add(V(.011,.003,k*.024)),V(1.682,1.391,k*.537),V(1.73,1.388,k*.548)],.014);
  cylinder(arm,'Damper barrel',ink,.0128,.018,collar-.017);
  cylinder(arm,'Oil seal',trim,.0147,collar-.009,.012);
  cylinder(arm,'Pivot collar',trim,.0144,.015,.014);
  cylinder(arm,'Guide bushing',nickel,.0088,collar,.006);
  cylinder(rod,'Damper piston',nickel,.0056,0,1);
  clip.tracks.push(new T.QuaternionKeyframeTrack(arm.name+'.quaternion',track.times,rot),
                   new T.VectorKeyframeTrack(rod.name+'.scale',track.times,length));
 }
}
