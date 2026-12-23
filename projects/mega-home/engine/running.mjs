// The tyre is a revolved section, including four separate tread grooves.
// All dimensions are metric. A hub remains a separate, centred rotation node.
import * as T from 'three';
import {V,box,mesh,grid,pbr,group,seq,PI,cos,sin} from './geometry.mjs';
export function wheels(root,spec,layout){
 const {axles,R}=layout;
 const [width,,inches]=spec.tyre, half=width/2000, rim=inches*.0127, n=spec.shape.spokes||8;
 const tire=pbr('Wheel_Rubber',0x191b1f,0,.79);
 const silver=pbr('Wheel_Disc',0xb0b5b8,.84,.23),graphite=pbr('Wheel graphite',0x333840,.69,.26);
 const brake=pbr('Wheel brake',0x767676,.81,.42),caliper=pbr('Wheel caliper',0x373735,.64,.33);
 const proto=new T.Group();
 const rimFace=half-.014;
 function turn(name,mat,profile,res=84){
   grid(proto,name,mat,seq(0,2*PI,res),profile,(a,[r,z])=>V(cos(a)*r,sin(a)*r,z));
 }
 const tread=[];
 for(let c of [-.55,-.19,.19,.55])for(let [v,h] of [[-.049,0],[-.032,.007],[.032,.007],[.049,0]])tread.push([R-h,half*(c+v)]);
 turn('Tyre carcass',tire,[[rim-.005,-half+.016],[rim+.023,-half+.003],[R-.042,-half],[R-.016,-half+.009],[R-.004,-half+.018],[R,-half+.031],...tread,[R,half-.031],[R-.004,half-.018],[R-.016,half-.009],[R-.042,half],[R-.052,half-.001],[R-.055,half-.002],[R-.061,half-.002],[rim+.034,half-.005],[rim+.018,half-.011],[rim-.004,rimFace-0.002]]);
 turn('Machined rim',silver,[[rim-.012,-half+.01],[rim-.012,rimFace-.004],[rim-.009,rimFace+.006],[rim-.002,rimFace+.007],[rim+.004,rimFace+.004],[rim+.004,-half+.01]]);
 turn('Inner barrel',graphite,[[rim-.015,rimFace],[rim-.015,-half+.019],[rim-.005,-half+.014]]);
 const disk=(name,m,r,depth,z,segments=48)=>{
   const geo=new T.CylinderGeometry(r,r,depth,segments).rotateX(PI/2);
   const d=mesh(proto,name,m,geo);d.position.z=z;return d
 };
 disk('Ventilated rotor',brake,rim*.761,.023,rimFace-.066);
 disk('Mounting bell',graphite,.089,.06,rimFace-.049);
 box(proto,'Calliper',caliper,V(rim*.65,.01,rimFace-.05),.074,.157,.032,.011,2);
 for(let j=0;j<n;j++){
  const a=j*2*PI/n, at=(r,t,z)=>V(r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),z);
  const broad=n<7;
  const shell=(m,w0,w1,dp,slope,offset)=>{
   const atUV=(v,t)=>at(.043+v*(rim-.048),offset+v*slope+(t-.5)*(w0*(1-v)+w1*v),rimFace+dp-.017*(1-v)**2+.002*sin(t*PI));
   grid(proto,'Spoke face',m,9,4,atUV);
   for(const t of [0,1])grid(proto,'Spoke return',graphite,9,1,(v,f)=>atUV(v,t).add(V(0,0,-f*.021)),!!t);
  };
  shell(graphite,.045,broad?.176:.069,-.006,.021,0);
  shell(silver,.017,broad?.074:.028,.003,.005,-.009);
  shell(silver,.009,broad?.023:.012,.002,broad?.085:.037,.006);
 }
 disk('Centre cap',graphite,.065,.025,rimFace-.004);disk('Hub face',silver,.039,.007,rimFace+.011);
 disk('Hub insert',graphite,.032,.008,rimFace+.012);
 for(let i=0;i<5;i++){
   const a=i*PI*.4;disk('Lug',brake,.007,.009,rimFace+.009,8).position.set(.052*cos(a),.052*sin(a),rimFace+.009);
 }
 for(let i=0;i<2;i++)for(const k of [1,-1]){
  const hub=group(root,'Wheel'+(i?'R':'F')+(k>0?'L':'R'));
  hub.position.set(axles[i],R,k*spec.tracks[i]/2000);
  const obj=proto.clone();if(k<0)obj.rotation.y=PI;hub.add(obj);
 }
}
