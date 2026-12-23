import {V,grid,group,clamp,step,mix,seq,hermite,sqrt,abs,max,min,PI,sin,cos,patch,fillet,box,oval} from './geometry.mjs';
import {axles,archR,opening,R,F,B,sill,edges,topX,high,low,side,sn,breadth,flow,paint,hem,well,trim,black,seal,ink,chrome,nickel,head,front,rear,pano,band,bezel,windowPoint,corner,cap,topFront,shield,wind,roofY,skylight,upper} from './surfaces.mjs';
import {headliner} from './headliner.mjs';
export function bonnet(body){
 const pt=(q,t)=>{
   const k=q<0?-1:1,r=abs(q),m=1-r*r;
   const u=clamp(r/.935),start=cap(true,q,topFront(r));
   const end=shield(u*k,0).lerp(side(topX[0],high(topX[0]),k),max(0,(r-.935)/.065));
   const x=mix(start.x,end.x,t),e=high(x);
   let y=mix(start.y,end.y,t)+.046*sin(PI*t)**.89*(1-.20*r*r);
   y+=sin(PI*t)*(.019*Math.exp(-(((r-.78)/.151)**2))-.006*Math.exp(-(((r-.51)/.24)**2)));
   y=mix(y,e,step(.83,1,r));
   const z0=mix(start.z,end.z,t),z1=k*breadth(x,e);
   return V(x,y,mix(z0,z1,step(.78,1,r))+.009*q*sin(PI*t)*(1-step(.835,1,r)))
 };
 grid(body,'Clamshell hood',paint,seq(-1,1,172),53,pt,false);
 band(body,'Bonnet header reveal',ink,seq(-1,1,104).map(q=>pt(q,0)),.0029);
 for(const k of [1,-1]){
   band(body,'Wing split',ink,seq(0,1,54).map(t=>pt(k*(.944+.026*t),t).add(V(0,.0003,0))),.0021);
   band(body,'Bonnet return',seal,seq(.937,1,9).map(q=>pt(k*q,1)),.0024);
 }
}
export function greenhouse(body,roof){
 const tline=seq(-1,1,72);
 const f=group(roof,'Windscreen');
 grid(f,'Cowl inner',seal,tline,[0,1],(s,t)=>shield(s,0).add(V(.015*t,-.081*t,0)));
 grid(f,'Windscreen glass',front,tline,31,shield,false);
 for(const h of [0,1]){
  grid(f,'Screen border',black,tline,3,(s,v)=>shield(s,mix(h,h?.945:.073,v)),h===0);
  band(f,'Windscreen rubber',seal,tline.map(s=>shield(s,h)),.0055);
 }
 for(const k of [1,-1]){
  grid(f,'Black frit',black,5,32,(s,v)=>shield(k*(.932+s*.068),v),k>0);
  band(f,'Windscreen seal',ink,seq(0,1,42).map(v=>shield(k,v)),.0044);
  band(f,'Wiper blade',seal,seq(.043,.866,23).map(q=>shield(q*k,.041+.018*q).add(V(-.006,.006,0))),.0055);
  band(f,'Wiper arm',seal,seq(.25,.734,12).map(q=>shield(q*k,.006+.085*(q-.25)).add(V(-.008,.012,0))),.0054);
  const pillar=(u,t,d=0)=>{
    const p=wind(t,k).lerp(windowPoint(0,k,0,t),u);return p.add(V(-.009*sin(PI*u)-d*(.34+.80*u)-.007,.004*sin(PI*u)-d*.34,k*(.009*sin(PI*u)-d*.92)))
  };
  grid(roof,'A pillar',paint,12,38,(u,v)=>pillar(u,v),k>0);
  grid(roof,'A pillar cap',head,12,38,(u,v)=>pillar(u,v,.074),k<0);
  for(let j of [0,1])grid(roof,'A pillar return',seal,[.0001,.012,.034,.074],32,(d,v)=>pillar(j,v,d),k>0);
  band(roof,'Roof channel',seal,seq(0,1,32).map(v=>pillar(1,v,.001)),.0021);
  const D=(u,v,d=0)=>windowPoint(2,k,.004+.996*u,v,d);
  grid(body,'D pillar gloss',black,31,25,(u,v)=>D(u,v),k<0);
  grid(body,'D pillar trim',head,24,18,(u,v)=>D(u,v,-.087),k>0);
  grid(body,'D pillar return',seal,16,[0,-.087],(u,d)=>D(u,.002,d));
  grid(body,'D pillar header',paint,28,8,(u,v)=>D(u,1-v*.211*step(.13,.57,u),.0015),k>0);
  band(body,'Sail edge',ink,seq(0,1,25).map(u=>D(u,1-.211*step(.13,.57,u),.0017)),.0021);
  for(let j of [0,1]){
    patch(body,'Sail accent',black,(u,v)=>D(u,v,.004+.0023*sin((v-.295-j*.216)*PI/.098)),.533-j*.093,.882,.295+j*.216,.393+j*.216,.048,21,4,k<0);
    band(body,'Sail lower ridge',ink,seq(.562-j*.093,.86,15).map(u=>D(u,.303+j*.216,.006)),.0036)
  }
  grid(roof,'Roof moulding',seal,seq(-.15,1.524,54),[[1,0],[.962,-.007],[.926,-.038],[.891,-.056]],(x,[s,h])=>skylight(x,k*s).add(V(0,h,0)),k<0);
  band(roof,'Assist rail',head,seq(-.138,1.529,56).map(x=>skylight(x,k*.897).add(V(0,-.043,0))),.025);
 }
 // front and rear headers join the exact top edge of the panes
 const start=(s)=>{
   const r=abs(s),k=s>0?1:-1;
   return shield(k*min(1,r/.955),1).lerp(windowPoint(0,k,0,1),max(0,(r-.955)/.045));
 };
 const frontCap=(s,t,d=0)=>start(s).lerp(skylight(.064,s),t).add(V(0,.003*sin(PI*t)+d,0));
 grid(roof,'Roof front rail',paint,tline,16,(s,v)=>frontCap(s,v),false);
 grid(roof,'Headlining front',head,tline,16,(s,v)=>frontCap(s,v,-.045),true);
 grid(roof,'Header lip',head,tline,[0,-.045],(s,d)=>frontCap(s*(1+d*1.52),.003,d),false);
 const top=(s,x,d=0)=>skylight(x,s).add(V(0,d,0));
 for(const [a,b,c,e,m] of [[-1,-.821,.064,1.531,paint],[.821,1,.064,1.531,paint],[-.821,.821,1.21,1.531,paint],[-.821,.821,.064,1.21,pano]]){
   const us=seq(a,b,abs(a-b)>.44?48:10),vs=seq(c,e,32);
   grid(roof,m===pano?'Panoramic • UV glass':'Roof pressing',m,us,vs,(s,x)=>top(s,x));
   if(m!==pano)grid(roof,'Headlining',head,us,vs,(s,x)=>top(s*.951,x,-.045),true);
 }
 for(const k of [1,-1]){
  grid(roof,'Cassette edge',seal,seq(.064,1.21,36),[0,-.045],(x,d)=>top(.821*k,x,d),k>0);
  grid(roof,'Roof shadow line',black,seq(.79,.822,3),seq(.064,1.21,42),(s,x)=>top(s*k,x,.0008),k<0);
  band(roof,'Pano seal',ink,seq(.064,1.21,32).map(x=>top(.821*k,x)),.0037);
  band(roof,'Roof gutter',well,seq(-.15,1.529,38).map(x=>top(.942*k,x,.0003)),.0017);
 }
 for(let x of [.064,1.21]){
  grid(roof,'Headlining return',seal,seq(-.821,.821,32),[0,-.045],(s,d)=>top(s,x,d));
  band(roof,'Glass dam',black,seq(-.818,.818,35).map(s=>top(s,x,-.005)),.009)
 }
 // smooth lidar pedestal and glazed lower scan field
 const pod=group(roof,'A10 lidar');
 const dome=hermite([[0,1.584],[.05,1.604],[.19,1.628],[.38,1.635,0],[.81,1.618],[1,1.595]]);
 grid(pod,'LiDAR cap',black,seq(0,2*PI,56),seq(.001,1,16),(a,r)=>V(-.315+.118*cos(a)*r,dome(.36+.327*r*cos(a))-.015*r**3,.122*sin(a)*r));
 box(pod,'Scan field',black,V(-.331,1.588,0),.184,.058,.22,.028);
 oval(pod,'Infrared scanner',seal,V(-.423,1.589,0),.016,.035,.161);
 headliner(roof);
}
