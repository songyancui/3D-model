// A10 front optical assemblies. s is developed length around the bumper
// measured at lamp height, in mm from the inboard tip toward the wheel.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mesh,grid,pbr,seq,PI,sin,cos,mix,hermite,clamp,step} from './geometry.mjs';
import {side,high,F,topFront} from './surfaces.mjs';

const coat={clearcoat:.68,clearcoatRoughness:.102};
const shadow=pbr('Lens • Front perimeter seal',0x07080a,.12,.47);
const black=pbr('Lens • Front black enamel',0x0b0c10,.25,.195,coat);
const bowl=pbr('Lens • Dark graphite reflector',0x1a1e28,.44,.285,coat);
const steel=pbr('Lens • Bright chrome edge',0x949ba3,.8,.167,coat);
const gunmetal=pbr('Lens • Front flutes',0x393e45,.58,.275,coat);
const aperture=pbr('Lens • Blue projector optic',0x13223e,.47,.166,{clearcoat:.69,clearcoatRoughness:.045});
const white=pbr('Light • Front daytime arch',0xb4c1cb,.14,.23,{...coat,emissive:0xdbe8ff,emissiveIntensity:.68});
const clear=pbr('Lens • Front polycarbonate',0x7a879d,.78,.098,{clearcoat:.94,clearcoatRoughness:.062,transparent:true,opacity:.32,depthWrite:false,side:T.FrontSide});
const iris=pbr('Lens • Projector iris',0x101626,.32,.164,coat);
const edgeGlass=pbr('Lens • Edge refraction',0x556575,.6,.12,coat);
const cold=pbr('Lens • Prism blue',0x4e637c,.51,.216,coat);
const warm=pbr('Lens • Prism gold',0x79614d,.47,.235,coat);
const zStation=hermite([[0,.450],[50,.500],[101,.550],[151,.600],[202,.650],[255,.700],[281,.725],
 [309,.750],[338,.775],[369,.800],[405,.825],[449,.850],[505,.874]]);
const bot=hermite([[0,912],[9,896],[30,885],[96,853],[160,828],[209,817,0],[268,821],
 [344,833],[385,841],[413,852],[459,890],[504,926],[568,939],[618,948],[640,958],[647,976]]);
const ceiling=s=>s<505?1000*topFront(zStation(s)/.874)-4:Math.min(1000*high(F+.001*(s-505))-4,1007+.070*(s-505));

export function headlights(g,k,at){
 const buf=new T.Group();
 const pt=(s,h,d)=>{
  if(s<505)return at(zStation(s),h*.001,d*.001);
  // The minute offset in X at the end of the cap diminishes into the wing.
  const p=side(F+(s-505)*.001,h*.001,k,d*.001);
  p.x-=.00013*d*(1-step(505,532,s));
  return p;
 };
 // Rounded inboard and outboard tips. Keep the clear face continuous
 // across the cap-to-wing seam to avoid a split in the sky reflection.
 function surface(t,v,q,d){
  const l=21-21*sin(PI*v)-3*v+q;
  const r=622+25*sin(PI*v)-q;
  const s=mix(l,r,t);
  const height=mix(bot(s)+q,ceiling(s)-q-7*step(610,647,s),v);
  return pt(s,height,d);
 }
 const knots=[...seq(0,.04,8),...seq(.04,.58,29).slice(1),...seq(.58,.85,27).slice(1),...seq(.85,1,13).slice(1)];
 grid(buf,'Lamp insert',black,knots,12,(t,v)=>surface(t,v,0,1.25),k<0);
 // Keep the illuminated elements behind a single smoothly bowed pane.
 // The outer edge turns into the perimeter seal under the bonnet.
 grid(buf,'Smoked shield',clear,knots,26,(t,v)=>surface(t,v,4,9.8+
  4.1*sin(PI*t)*sin(PI*v)+2.3*sin(PI*t)**2*sin(PI*v)**2),k<0);
 const edge=[...knots.map(t=>[t,0]),...seq(0,1,14).slice(1).map(v=>[1,v]),
  ...knots.slice(0,-1).reverse().map(t=>[t,1]),...seq(1,0,14).slice(1).map(v=>[0,v])];
 function bezel(m,levels){
  grid(buf,'Lens welt',m,edge,levels,([u,v],[q,d])=>surface(u,v,q,d),k<0);
 }
 bezel(shadow,[[0,-.2],[0,3],[.8,5.5],[2.5,7.4]]);
 bezel(black,[[2.5,7.4],[3.3,8.7],[4,9.8],[5,9.6],[6,8.2],[9,4],[11,2.2]]);
 bezel(gunmetal,[[11,2.2],[12,2.7],[13.2,2.55]]);
 // Follow the level changes in the photo. Each guide has a bevel on both
 // long edges and rounded ends to catch the softbox reflection.
 function strip(m,l,r,lo,hi,d,steps=32,tip=0){
  const span=tip?[...seq(0,tip/(r-l),4),...seq(tip/(r-l),1-tip/(r-l),steps).slice(1,-1),
    ...seq(1-tip/(r-l),1,4)]:seq(0,1,steps);
  grid(buf,'Guide',m,span,[[0,-1.1],[.1,-.18],[.29,.05],[.75,.08],[.92,-.19],[1,-1.1]],
   (u,[v,off])=>{
    const s=mix(l,r,u);
    const q=tip?clamp(Math.min(s-l,r-s)/tip):1;
    const f=.5+(v-.5)*(.22+.78*Math.sqrt(q*(2-q)));
    return pt(s,mix(lo(s),hi(s),f),d+off);
   },k<0);
 }
 strip(bowl,37,445,s=>bot(s)+17,s=>ceiling(s)-13,2.63,55,17);
 strip(steel,34,419,s=>ceiling(s)-18,s=>ceiling(s)-16,4.3,48,4);
 strip(edgeGlass,35,405,s=>ceiling(s)-20.1,s=>ceiling(s)-18,4.5,49,3);
 // Secondary reflections in the bevel of the clear guide.
 strip(warm,37,245,s=>ceiling(s)-21.9,s=>ceiling(s)-20.2,4.45,40,2);
 strip(cold,37,175,s=>ceiling(s)-23.2,s=>ceiling(s)-21.9,4.42,36,2);
 strip(black,28,178,s=>891+3*s/178,s=>938+3*s/178,3.89,16,17);
 // Compact stepped DRL arch and three horizontal inner fins.
 const archTop=hermite([[37,913],[40,923],[52,931],[71,933],[149,936],[164,935],[174,930],[181,920]]);
 const archBase=hermite([[37,911],[62,912],[67,916],[73,917],[148,920],[153,919],[159,915],[181,916]]);
 strip(steel,37,181,s=>archBase(s)-1.6,s=>archTop(s)+1.6,5.43,36,2);
 strip(white,38,180,archBase,archTop,6.95,37,2);
 strip(gunmetal,39,176,s=>archBase(s)-7,s=>archBase(s)-3.3,5.08,24,3);
 for(let i=0;i<3;i++){
  const l=50+21*i,r=142-i*3,h=896-i*13;
  strip(black,l-2,r+10,s=>h-4+s*.025,s=>h+7+s*.025,3.9,12,5);
  strip(steel,l,r,s=>h-2+s*.025,s=>h+3+s*.025,5.8,12,3);
 }
 // Three chrome ribs return around the far side of the projector.
 for(let i=0;i<3;i++){
  const l=379-5*i,r=471-9*i,h=928-16*i;
  strip(gunmetal,l,r,s=>h-8+(s-l)*.26,s=>h+4+(s-l)*.26,4.4,15,7);
  strip(steel,l,r,s=>h+1+(s-l)*.26,s=>h+2.85+(s-l)*.26,6.1,15,3);
 }
 const yRail=hermite([[116,859],[197,859],[295,871],[365,882],[424,897],[461,920]]);
 strip(black,115,464,s=>yRail(s)-5,s=>yRail(s)+8,5.52,45,5);
 strip(steel,118,461,s=>yRail(s)-1,s=>yRail(s)+3,6.88,46,3);
 strip(gunmetal,211,380,s=>bot(s)+15,s=>bot(s)+27,5.35,25,5);
 // Integral projector: deep chrome steps and blue convex lens with internal
 // circular shield. Keep the centre on a small cap to avoid a pole singularity.
 const s0=278,h0=918;
 function ring(m,levels,n=56){
  grid(buf,'Projector',m,seq(0,-2*PI,n),levels,(a,[r,d])=>pt(s0+r*cos(a),h0+.825*r*sin(a),d),k<0);
 }
 ring(black,[[0.55,3.3],[48,3.3],[52,4.8],[56,5.2],[59,4.8],[61,3.1],[63,2.6]]);
 ring(edgeGlass,[[44,5.4],[45.5,6.6],[48,6.2],[51,4.9]]);
 ring(cold,[[47,6.46],[48.2,6.42],[49.6,5.77]]);
 ring(iris,[[51,5],[54,5.7],[56.5,5.53],[58,5.19]]);
 ring(gunmetal,[[34,4.7],[38,4.8],[40,5.6],[43,6],[44,5.4]]);
 ring(black,[[30,6.5],[32,6.9],[34,6.6],[36,5.1]]);
 ring(aperture,[[.2,10.2],[6,10.15],[14,9.75],[20,8.9],[26,7.62],[31,6.6]]);
 ring(iris,[[24,8.22],[24.9,8.32],[26,7.42]]);
 ring(cold,[[30,6.89],[31,6.88],[32.15,6.98]]);
 ring(iris,[[.35,10.44],[7,10.41],[10,10.2]]);
 // Small directional flutes around the lower collector, behind the polycarbonate.
 for(let j=0;j<28;j++){
   const a=PI*(.045+j*.0324);
   grid(buf,'Reflector flutes',j%2?gunmetal:bowl,[0,.04,.076],[0,1],(u,v)=>{
     const r=39+4.15*v;
     return pt(s0+r*cos(a+u),h0-.825*r*sin(a+u),5.95+.25*v+.13*sin(PI*u/.076));
   },k<0);
 }
 // Lower prismatic reflector and stepped strip below the projection lens.
 for(let i=0;i<35;i++){
  const s=218+4.36*i;
  grid(buf,'Lower prisms',i%2?bowl:gunmetal,[0,2,4],[0,1],(x,v)=>pt(s+x+.92*v,bot(s+x)+16+8*v,5.7+.6*sin(PI*x/4)),k<0);
 }
 strip(black,470,618,s=>bot(s)+13,s=>ceiling(s)-14,3.84,18,13);
 strip(gunmetal,474,614,s=>bot(s)+17,s=>bot(s)+23,4.8,15,4);
 strip(bowl,487,607,s=>bot(s)+25,s=>ceiling(s)-19,4.92,15,10);
 const groups=new Map();
 for(const o of buf.children){
  if(!groups.has(o.material))groups.set(o.material,[]);
  groups.get(o.material).push(o.geometry);
 }
 for(const [m,geos] of groups)mesh(g,m.name+(k>0?' L':' R'),m,mergeGeometries(geos));
}
