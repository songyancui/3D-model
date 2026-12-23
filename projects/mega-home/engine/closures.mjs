// Shared trim, hardware and trajectories. All door geometry starts in body space.
import * as T from 'three';
import {V,box,grid,pbr,group,seq,step,mix,strand,fillet,patch,PI,sin,cos,abs,min,max} from './geometry.mjs';
const leather=(spec)=>pbr('Nappa • door insert',spec.interior,0,.56);
const dark=pbr('Espresso trim',0x242526,.01,.46),seal=pbr('Window seals',0x101115,0,.46);
const nickel=pbr('Smoked nickel',0x919495,.81,.29),felt=pbr('Door suede',0x242527,0,.77);
const ash=pbr('Open grain ash',0x806752,.02,.43);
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
export function innerDoor(g,k,start,end,y0,y1,spec,side,slide,front){
 const span=end-start,m=leather(spec),a=start+.048,b=end-.05,h=y1-y0;
 const point=(x,y,d)=>side(x,y,k,-d);
 const skin=(name,mat,lo,hi,depth,x0=a,x1=b)=>{
  grid(g,name,mat,24,8,(t,u)=>{
    const x=mix(x0,x1,t),y=mix(lo,hi,u);
    return point(x,y,depth+.007*sin(t*PI)+.005*sin(u*PI))
  },k>0);
 };
 skin('Door card',dark,y0+.012,y1-.017,.074);
 skin('Soft panel',m,y0+h*.352,y1-h*.13,.087,a+.025,b-.026);
 skin('Upper pad',dark,y1-.081,y1-.008,.092);
 skin('Inlay',ash,y1-.105,y1-.079,.1);
 strand(g,'Inner stitch',nickel,seq(a+.015,b-.02,25).map(x=>point(x,y1-.107,.105)),.0018);
 const mid=(a+b)/2,arm=y0+h*.57;
 const block=(n,mat,x,y,d,w,ht,th,r=.009)=>box(g,n,mat,point(x,y,d),w,ht,th,r,2);
 block('Arm pad',m,mid+.032,arm,.125,span*.62,.059,.083,.019);
 block('Inner pull pocket',seal,mid+.062,arm+.029,.139,span*.15,.008,.042,.003);
 block('Inner release recess',dark,a+span*.217,y1-.15,.103,.176,.052,.023);
 block('Release catch',nickel,a+span*.223,y1-.149,.115,.127,.018,.014,.006);
 for(let i=0;i<(front?4:1);i++)block('Window control',seal,a+.183+.028*i,arm+.028,.14,.021,.01,.032,.003);
 block(slide?'Cup holder':'Storage pocket',felt,mid+.043,y0+.127,.116,span*.46,.107,.079,.02);
 block('Storage opening',seal,mid+.043,y0+.18,.117,span*.403,.009,.044,.004);
 const x=a+.126,y=y0+h*.283,r=min(.074,span*.084);
 grid(g,'Door speaker',felt,seq(0,2*PI,42),[.0004,r],(u,v)=>point(x+v*cos(u),y+v*sin(u),.091),k<0);
 strand(g,'Speaker trim',nickel,seq(0,2*PI,44).slice(0,-1).map(u=>point(x+r*cos(u),y+r*sin(u),.093)),.0021,true);
 for(let i=-8;i<=8;i++){
  const delta=Math.sqrt(1-(i/9)**2)*r*.96;
  strand(g,'Grille',dark,seq(x-delta,x+delta,5).map(q=>point(q,y+i*r/9,.094)),.0013)
 }
}
export function handle(g,k,cx,cy,paint,side){
 const w=.092,h=.022,r=.013;
 const pt=(x,y,z)=>side(x+cx,y+cy,k,z);
 const corners=d=>fillet(-w+d,w-d,-h+d,h-d,r-d,6);
 const rim=(name,m,ds)=>{
   const loops=ds.map(([d,z])=>corners(d).map(([x,y])=>pt(x,y,z)));
   grid(g,name,m,seq(0,28,28),seq(0,ds.length-1,ds.length-1),(u,v)=>loops[v][u%28],k<0)
 };
 rim('Handle lip',paint,[[0,.001],[.002,0],[.003,-.003]]);
 rim('Recess edge',seal,[[.003,-.003],[.006,-.011],[.009,-.016]]);
 patch(g,'Finger recess',seal,(x,y)=>pt(x,y,-.016),-w+.008,w-.008,-h+.008,h-.008,.005,14,6,k<0);
 patch(g,'Flush lever',paint,(x,y)=>pt(x,y,.0025-.0018*(x/w)**2),-w+.007,w-.007,-.003,h-.005,.006,25,7,k<0);
 strand(g,'Lever lower edge',dark,seq(-.079,.079,16).map(x=>pt(x,-.003,.001)),.0014);
}
// Split a door skin around an actual radiused opening. The same radius and
// tangent points as the bezel above are used for both sides of the pocket.
export function skinWithHole(g,k,paint,left,right,side,low,high,cx,cy){
 const w=.092,h=.022,r=.013;
 const edge=y=>w-r+Math.sqrt(max(0,r*r-max(0,abs(y-cy)-h+r)**2));
 const strip=(ys,l,rgt)=>grid(g,'Door outer skin',paint,40,ys,(u,y)=>side(mix(l(y),rgt(y),u),y,k),k<0);
 const ys=[...seq(-PI/2,0,6).map(v=>cy-h+r+r*sin(v)),...seq(cy-h+r,cy+h-r,6).slice(1,-1),...seq(0,PI/2,6).map(v=>cy+h-r+r*sin(v))];
 strip(ys,left,y=>cx-edge(y));strip(ys,y=>cx+edge(y),right);
 for(const top of [false,true]){
  const y=cy+(top?h:-h);
  const xs=[left(y),cx-w+r,cx+w-r,right(y)];
  for(const i of [0,1,2]){
   grid(g,'Pressing',paint,[26,10,10][i],top?9:28,(u,t)=>{
    let x=mix(xs[i],xs[i+1],u),v=y;
    for(let j=0;j<4;j++){
      v=mix(y,top?high(x):low(x),t);
      const limits=[left(v),cx-w+r,cx+w-r,right(v)];x=mix(limits[i],limits[i+1],u);
    }
    return side(x,v,k)
   },(k<0)===top);
  }
 }
 handle(g,k,cx,cy,paint,side);
}
