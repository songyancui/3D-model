// A10 • lamp coordinates follow the right-hand rear close-up (reference 7).
// The handed fascia transform owns the curvature. Lens depth is in millimetres.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mesh,grid,pbr,seq,PI,sin,cos,mix,hermite,step} from './geometry.mjs';

import {side,B} from './surfaces.mjs';

const coated={clearcoat:.92,clearcoatRoughness:.088};
const surround=pbr('Lens • Tail shadowline',0x07080a,.38,.175,coated);
const black=pbr('Lens • Tail black chrome',0x0e1014,.34,.139,coated);
const mask=pbr('Lens • Tail shroud',0x09090b,.26,.305);
const rim=pbr('Lens • Tail nickel',0x37373b,.54,.24,coated);
const filter=pbr('Lens • Tail clear guide',0x837f79,.36,.352,coated);
const dark=pbr('Lens • Tail ruby shade',0x5d0311,.2,.235,coated);
const ruby=pbr('Light • Tail light pipe',0xa20521,.13,.23,{...coated,emissive:0xd50229,emissiveIntensity:.31});
const hot=pbr('Light • Tail light edge',0xc91321,.22,.165,{...coated,emissive:0xf6192c,emissiveIntensity:.44});
const lens=pbr('Lens • Tail clear lacquer',0x15171a,.29,.055,{...coated,transparent:true,opacity:.207,depthWrite:false,side:T.FrontSide});

// Adjacent profiles have matching knots. Straight portions are also sampled,
// so each element conforms to the curved wing panel rather than bridging it.
function rect(x0,y0,x1,y1,r,steps=6,span=6){
 const p=[];
 const corner=[[x1-r,y1-r],[x0+r,y1-r],[x0+r,y0+r],[x1-r,y0+r]];
 for(let j=0;j<4;j++){
  const [x,y]=corner[j],a=j*PI/2,b=a+PI/2;
  for(const t of seq(a,b,steps))p.push([x+r*cos(t),y+r*sin(t)]);
  const [u,v]=corner[(j+1)%4];
  for(const h of seq(0,1,span).slice(1,-1))p.push([mix(x,u,h)+r*cos(b),mix(y,v,h)+r*sin(b)]);
 }
 return [...p,p[0]];
}

export function taillights(g,k,at){
 const bin=new T.Group();
 const point=(x,y,d)=>at(.590+(x-345)*.233/415,1.099-(y-210)*.238/412,d*.001);
 const indices=a=>Array.from(a.keys());
 function band(name,m,layers){
  grid(bin,name,m,indices(layers[0][0]),layers,(i,[path,d])=>point(...path[i],d),k<0);
 }
 const round=(a,d)=>[rect(...a,a[3]-a[1]>200?14:6),d];
 const inset=([x0,y0,x1,y1,r],q)=>[x0+q,y0+q,x1-q,y1-q,Math.max(.8,r-q)];
 function plate(name,m,shape,d,nx=12,ny=8){
  const [l,t,r,b,rad]=shape;
  const ys=seq(-PI/2,0,5).map(a=>t+rad+rad*sin(a))
   .concat(seq(t+rad,b-rad,ny).slice(1,-1),seq(0,PI/2,5).map(a=>b-rad+rad*sin(a)));
  grid(bin,name,m,nx,ys,(u,y)=>{
   const q=Math.max(t+rad-y,y-(b-rad),0);
   const dx=rad-Math.sqrt(Math.max(0,rad*rad-q*q));
   const x=mix(l+dx,r-dx,u);
   return point(x,y,typeof d==='function'?d(x,y):d);
  },k<0);
 }
 // Continue the rear surround over the compound curvature as far as the
 // quarter panel, with a returned edge and a small enclosed side reflector.
 // Parameter s is measured along the cap and then along the side, in metres.
 const pathZ=hermite([[0,.750],[.039,.778],[.08,.801],[.122,.823],[.172,.845],[.22,.862],[.264,.874]]);
 const yBottom=hermite([[0,.880],[.055,.879,0],[.093,.887],[.134,.916],[.157,.955],[.186,.994],[.211,1.006],[.253,1.013],[.278,1.014],[.296,1.018],[.305,1.026]]);
 const yTop=hermite([[0,1.094],[.066,1.098,0],[.156,1.096],[.222,1.09],[.264,1.086],[.297,1.080],[.305,1.074]]);
 const wing=(s,h,d)=>{
   if(s<.264)return at(pathZ(s),h,d-.004);
   const v=side(B-(s-.264),h,k,d);
   v.x+=.13*d*(1-step(.264,.28,s));return v;
 };
 const ext=(u,v,q,d)=>{
   const s=mix(0,.304+.013*sin(PI*v)-q,u);
   return wing(s,mix(yBottom(s)+q,yTop(s)-q,v),d);
 };
 const us=[...seq(0,.905,52),...seq(.905,1,12).slice(1)];
 const rimPoints=[...us.map(u=>[u,0]),...seq(0,1,20).slice(1).map(v=>[1,v]),...us.slice(0,-1).reverse().map(u=>[u,1])];
 grid(bin,'Wrap reveal',surround,rimPoints,[[0,-.0004],[0,.002],[.001,.0036],[.0024,.0044]],([u,v],[q,d])=>ext(u,v,q,d),k>0);
 grid(bin,'Wrap radius',black,rimPoints,[[.0024,.0044],[.0041,.0054],[.006,.0058]],([u,v],[q,d])=>ext(u,v,q,d),k>0);
 grid(bin,'Wrap window',black,us,18,(u,v)=>ext(u,v,.006,.0058+.0014*sin(PI*v)*step(.4,.8,u)),k>0);
 function sideFlute(mat,a,b,y,w,d){
   grid(bin,'Side light guide',mat,32,[[0,0],[.08,.0008],[.3,.0012],[.68,.0012],[.91,.0008],[1,0]],(u,[v,e])=>{
     const s=mix(a,b,u),f=Math.min(1,Math.sqrt(.05+Math.max(0,Math.min(s-a,b-s))/w));
     return wing(s,y+.004*u+(2*v-1)*w*f,d+e);
   },k>0);
 }
 sideFlute(surround,.182,.286,1.047,.017,.0075);
 sideFlute(rim,.187,.281,1.047,.012,.0088);
 for(let i=-1;i<=1;i++)sideFlute(filter,.193,.278,1.047+i*.006,.00155,.0102);
 const shell=[345,210,760,622,107],core=[384,246,738,584,73];
 band('Trailing lip',surround,[round(shell,.02),round(inset(shell,.7),2.3),round(inset(shell,4),3.7)]);
 band('Convex black surround',black,[round(inset(shell,4),3.7),round(inset(shell,9),6.4),round(inset(shell,17),8.4),round(inset(shell,25),8.9),round(core,8.2),round(inset(core,4),7.2),round(inset(core,7),4.3)]);
 band('Recessed trim',rim,[round(inset(core,7),4.3),round(inset(core,9),4.15)]);
 band('Lamp reveal',surround,[round(inset(core,9),4.15),round(inset(core,12),2.1),round(inset(core,14),1.3)]);
 plate('Background',mask,inset(core,13),1.35,16,12);
 // Two short red arches sit above the clear horizontal guide. Offset contours
 // provide a dark return, lit red face, a narrow polished edge and inner bevel.
 function arch(x,y,scale){
  function profile(s){
   const path=[[0,47],[5,25],[14,11],[26,5],[43,3],[93,3],[110,5],[122,11],[131,25],[136,47],
    [106,47],[103,38],[98,33],[90,31],[46,31],[38,33],[33,38],[30,47]];
   const adj=[[-1,1],[-1,0],[-.8,-.75],[-.45,-1],[0,-1],[0,-1],[.45,-1],[.8,-.75],[1,0],[1,1],
    [-1,1],[-1,.5],[-1,1],[0,1],[0,1],[1,1],[1,.5],[1,1]];
   const pts=path.map(([u,v],i)=>new T.Vector2(x+scale*(u+adj[i][0]*s),y+v+adj[i][1]*s));
   const loop=[];
   for(let i=0;i<pts.length;i++){
    const p=pts[i],a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length];
    const before=p.clone().lerp(a,.38),after=p.clone().lerp(b,.38);
    for(const t of seq(0,1,3)){
     const q=before.clone().lerp(p,t).lerp(p.clone().lerp(after,t),t);
     loop.push([q.x,q.y]);
    }
   }
   return [...loop,loop[0]];
  }
  band('Arch pocket',surround,[[profile(6),1.65],[profile(5),2.6],[profile(4),3.05]]);
  band('Arch ruby return',dark,[[profile(4),3.05],[profile(2),5.5],[profile(0),6.45]]);
  band('Arch edge',hot,[[profile(0),6.45],[profile(-1.8),7.05]]);
  band('Arch diffuser',ruby,[[profile(-1.8),7.05],[profile(-4),7.46]]);
  // Triangulate directly on the filleted outline. A ruled strip would
  // bridge across the two rounded tips and leave tiny gaps at the corners.
  const path=profile(-4).slice(0,-1).map(([x,y])=>new T.Vector2(x,y));
  const tri=T.ShapeUtils.triangulateShape(path,[]);
  const geo=new T.BufferGeometry().setFromPoints(path.map(({x,y})=>point(x,y,7.46)));
  geo.setIndex(tri.flatMap(([a,b,c])=>k<0?[a,c,b]:[a,b,c]));
  geo.computeVertexNormals();
  mesh(bin,'Arch illuminated centre',ruby,geo);
 }
 arch(424,275,1);
 arch(579,275,.95);
 // Asymmetric section of main loop. The black centre sits high on the face
 // and the lower return is a broad, angled ruby facet, as in the close-up.
 const led=[411,386,722,504,32],hole=[477,417,661,438,6];
 band('Loop socket',surround,[round(inset(led,-5),1.53),round(inset(led,-2),2.8),round(led,3.6)]);
 band('Loop red return',dark,[round(led,3.6),round(inset(led,4),5.7),round(inset(led,8),7.1)]);
 band('Loop edge',hot,[round(inset(led,8),7.1),round(inset(led,10),7.6)]);
 band('Loop diffuser',ruby,[round(inset(led,10),7.6),round(inset(led,17),7.9),
  round([454,405,687,477,15],7.94),round([466,408,677,467,10],7.69)]);
 band('Loop polished chamfer',hot,[round([466,408,677,467,10],7.69),round([469,410,674,464,9],7.01)]);
 band('Loop inner return',ruby,[round([469,410,674,464,9],7.01),round(inset(hole,-3),4.9)]);
 band('Inner red shade',dark,[round(inset(hole,-3),4.9),round(hole,3.7)]);
 plate('Inner black mask',surround,hole,3.68,10,3);
 function guide(shape,mat){
  band('Guide outer step',surround,[round(inset(shape,-4),1.66),round(inset(shape,-2),3.6)]);
  band('Guide bevel',rim,[round(inset(shape,-2),3.6),round(shape,4.8)]);
  plate('Light guide',mat,shape,(x,y)=>4.8+1.1*sin(PI*(y-shape[1])/(shape[3]-shape[1])),12,3);
 }
 guide([416,347,713,369,6],filter);
 guide([423,524,702,544,9],rim);
 for(let i=0;i<9;i++){
  const x=468+25.6*i;
  plate('Focusing prism',rim,[x,552,x+11,564,3],(x,y)=>2+1.2*sin(PI*(y-552)/12),2,2);
 }
 // One unbroken smoked outer sheet catches a continuous softbox reflection.
 plate('Lens',lens,inset(core,4),(x,y)=>13.35-2.46*((x-561)/177)**2-2.51*((y-415)/169)**2,36,26);
 const buckets=new Map();
 for(const o of bin.children){
  if(!buckets.has(o.material))buckets.set(o.material,[]);
  buckets.get(o.material).push(o.geometry);
 }
 for(const [m,geos] of buckets)mesh(g,m.name+(k>0?' L':' R'),m,mergeGeometries(geos));
}
