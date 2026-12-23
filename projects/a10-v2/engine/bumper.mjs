import * as T from 'three';
import {V,grid,box,seq,step,mix,hermite,sqrt,abs,min,max,PI,sin,cos,patch,fillet,oval,pbr,group} from './geometry.mjs';
import {nose,tail,cap,F,B,topFront,topBack,paint,hem,well,trim,black,seal,ink,chrome,nickel,head,white,red,band,bezel,side,high,breadth} from './surfaces.mjs';
import {emblem} from './running.mjs';
import {headlights} from './headlights.mjs';
const blackcard=pbr('Show plate',0x1b1d21,.14,.345);
const radiator=pbr('Grille • deep cells',0x07080a,.03,.74);
const blades=pbr('Grille • satin louvers',0x232427,.085,.453);
const diffuser=pbr('Lens • Rear reflector',0x910c1e,.33,.24,{clearcoat:.91,clearcoatRoughness:.09});
const rib=pbr('Lens • Rear reflector facets',0xa3101c,.26,.335,{clearcoat:.57,clearcoatRoughness:.11});
const signal=pbr('Lens • Silver return',0x8e8880,.56,.34,{clearcoat:.79,clearcoatRoughness:.128});
const eye=pbr('Lens • Front camera',0x0d1a26,.42,.084,{clearcoat:.97,clearcoatRoughness:.051});
const letter=pbr('Model logotype',0xfafaf9,.34,.279);
const glyph={
 A:[[[0,0],[.42,1],[.58,1],[1,0]],[[.23,.377],[.78,.377]]],
 '1':[[[.28,.812],[.53,1],[.53,0]]],
 '0':[[[.26,0],[.12,.04],[0,.18],[0,.82],[.13,.96],[.28,1],[.72,1],[.87,.96],[1,.82],[1,.18],[.88,.04],[.74,0],[.26,0]]],
 L:[[[0,1],[0,0],[1,0]]],E:[[[1,0],[0,0],[0,1],[1,1]],[[0,.5],[.95,.5]]],
 P:[[[0,0],[0,1],[.81,1],[1,.875],[1,.601],[.876,.477],[0,.477]]],
 M:[[[0,0],[0,1],[.5,.31],[1,1],[1,0]]],O:[[[0,.16],[.135,0],[.865,0],[1,.16],[1,.835],[.865,1],[.135,1],[0,.835],[0,.16]]],
 T:[[[0,1],[1,1]],[[.5,1],[.5,0]]],R:[[[0,0],[0,1],[.82,1],[1,.87],[1,.572],[.88,.47],[0,.47]],[[.48,.47],[1,0]]],
 零:[[[.14,1],[.86,1]],[[0,.61],[0,.86],[1,.86],[1,.61]],[[.5,1],[.5,.555]],[[.16,.73],[.37,.73]],[[.16,.62],[.37,.62]],[[.63,.73],[.84,.73]],[[.63,.62],[.84,.62]],[[0,.327],[.5,.548],[1,.327]],[[.149,.251],[.842,.251],[.586,.077]],[[.329,.123],[.694,0]]],
 跑:[[[0,.62],[0,.951],[.34,.951],[.34,.62],[0,.62]],[[0,.02],[.36,.138]],[[.059,.062],[.059,.444]],[[.22,.106],[.22,.62]],[[.2,.37],[.36,.37]],[[.395,.606],[.573,1]],[[.548,.825],[.962,.825],[.962,.254],[.886,.199]],[[.5,.633],[.765,.633],[.765,.4],[.5,.4],[.5,.066],[.592,0],[1,0]]]
};
export function mark(g,text,width,height,p,mat,rad,space=.32){
 const stepwidth=width/(text.length+space*(text.length-1)),pitch=stepwidth*(1+space);
 for(let i=0;i<text.length;i++)for(const path of glyph[text[i]]){
  const pts=path.map(([u,v])=>p(-width/2+pitch*i+u*stepwidth,(v-.5)*height));
  const smooth=pts.flatMap((v,j)=>j>0&&j+1<pts.length?[v.clone().lerp(pts[j-1],.094),v,v.clone().lerp(pts[j+1],.094)]:[v]);
  band(g,'A10 • '+text,mat,smooth,rad)
 }
}
function plate(g,f){
 const x=f?-2.12258:2.112,sg=f?-1:1,y=f?.568:.487;
 box(g,'Carrier',ink,V(x-sg*.012,y,0),.021,.178,.509,.009);
 if(f){
  // Taper the number-plate cradle into the painted crown.
  for(let k of [-1,1]){
   grid(g,'Carrier flange',seal,24,4,(u,t)=>V(x+.015,y+.085*k,(u-.5)*.493)
    .lerp(nose(.53*(u-.5),y+.09*k,-.001),t),k<0);
   grid(g,'Carrier return',seal,14,4,(u,t)=>V(x+.015,y+.17*(u-.5),.2465*k)
    .lerp(nose(.265*k,y+.18*(u-.5),-.001),t),k>0);
  }
 }
 box(g,'Plate • rolled rim',nickel,V(x,y,0),.007,.166,.501,.003);
 box(g,'A10 • exhibition',blackcard,V(x+.003*sg,y,0),.006,.158,.492,.0025);
 mark(g,'A10',.214,.077,(u,v)=>V(x+sg*.007,y+v,-sg*u),letter,.0054,.215);
}
export function parking(g,at,z,y,r=.014,m=well){
 const q=(s,t,d)=>at(z+s,y+t,d);
 patch(g,'Parking sensor',m,(s,t)=>q(s,t,.0018),-r,r,-r,r,r*.999,7,4);
 band(g,'Sensor gasket',ink,seq(0,PI*2,26).slice(0,-1).map(t=>q(r*cos(t),r*sin(t),.0022)),.00098,true)
}
export function lower(g,f){
 const stop=f?.28:.348,at=f?nose:tail;
 grid(g,'Bumper lip',trim,seq(-1,1,112),seq(.193,.266,14),(s,y)=>cap(f,s,y),!f);
 grid(g,'Belly pan',ink,seq(-1,1,64),2,(s,v)=>cap(f,s,.193).lerp(V(f?-1.76:1.776,.197,s*.66),v),!f);
 for(const k of [-1,1]){
  grid(g,'Spat return',trim,seq(f?F:B,f?-1.751:1.632,16),seq(.193,.266,12),(x,y)=>side(x,y,k,-.037*step(.269,.193,y)),f?k<0:k>0);
 }
 if(!f){
  grid(g,'Lower valance',trim,seq(-1,1,132),10,(s,v)=>cap(f,s,mix(.266,.344+.066*s**6,v),.002),true);
  for(let k of [-1,1]){
   // Reflector insert and adjacent clear section have a common head and
   // a lifted, chamfered outboard end. Neither is an active stop lamp.
   const pos=(z,y,d)=>at(k*(z+.023*step(.75,.802,z)*step(.275,.314,y)),y+.004*step(.57,.79,z),d);
   patch(g,'Reflector recess',ink,(z,y)=>pos(z,y,.0043),.510,.798,.274,.319,.013,42,6,k>0);
   patch(g,'Retroreflector',diffuser,(z,y)=>pos(z,y,.0063),.518,.663,.28,.312,.005,32,4,k>0);
   patch(g,'Clear element',signal,(z,y)=>pos(z,y,.0065),.665,.789,.28,.312,.008,28,5,k>0);
   const facets=[];
   for(let j=0;j<28;j++){
     const z=.523+.00496*j;
     facets.push([z,.0065],[z+.0021,.00697],[z+.0049,.0065]);
   }
   grid(g,'Microprismatic face',rib,facets,3,([z,d],u)=>pos(z+u*.0005,.283+.026*u,d),k>0);
   band(g,'Reflector polished lip',nickel,seq(.669,.785,35).map(z=>pos(z,.309,.0068)),.00085);
   for(let z of seq(.553,.754,16))band(g,'Rear strake',ink,[at(k*z,.222,.002),at(k*(z+.008),.251,.003)],.0029)
  }
 }
 plate(g,f)
}
export function fascia(body){
 const g=group(body,'Front fascia');
 grid(g,'Apron',paint,seq(-1,1,164),57,(s,v)=>cap(true,s,mix(.266,topFront(s),v)));
 lower(g,true);
 emblem(g,nose(0,.906,.004),.074,chrome,V(-1,.183,0));
 parking(g,nose,0,.711,.012,black);
 box(g,'Camera housing',ink,V(-2.124,.711,0),.011,.024,.025,.0049);
 band(g,'Camera coated rim',nickel,seq(0,PI*2,24).slice(0,-1).map(t=>V(-2.1302,.711+.0085*cos(t),.0085*sin(t))),.00074,true);
 oval(g,'Optics',eye,V(-2.131,.711,0),.008,.017,.017);
 // Softened trapezoid aperture, with recessed horizontal blades.
 const w=hermite([[.266,.726,-.39],[.275,.694],[.393,.55],[.454,.473],[.492,.402],[.502,.335,0]]);
 grid(g,'Front lower moulding',trim,100,seq(.266,.502,36),(s,y)=>nose((2*s-1)*w(y),y,.0035));
 const air=(n,m,a,b,y0,y1,d,r=.011)=>patch(g,n,m,(z,y)=>nose(z*mix(a,b,(y-y0)/(y1-y0)),y,d),-1,1,y0,y1,r,70,6);
 air('Cooling grille',ink,.568,.492,.334,.415,.0052);
 air('Open intake',radiator,.378,.334,.338,.41,.0062);
 for(const [a,b,y0,y1] of [[.413,.396,.279,.306],[.39,.371,.313,.335],[.328,.302,.421,.441]]){
  air('Grille pocket',radiator,a,b,y0,y1,.0055,.007);
 }
 // Fine vertical tubes are behind the heat-exchanger fins. The coarser
 // painted side vanes fade into the grille surround at both ends.
 for(let j=-5;j<=5;j++){
   grid(g,'Core tube',blades,3,4,(u,v)=>nose(j*.052+(u-.5)*.003,.341+.066*v,.0076+.001*sin(PI*u)));
 }
 for(let h of seq(.344,.404,6)){
   const end=.283-.052*step(.344,.411,h);
   grid(g,'Core fin',blades,34,[[0,.0075],[.001,.0092],[.002,.0098],[.003,.0086]],
    (u,[dy,d])=>nose(end*(2*u-1),h+dy,d));
 }
 for(let j=-14;j<=14;j++){
   const z=j*.0367;
   const edge=abs(z)>.338,w=edge?.013:.002;
   grid(g,'Slanted louver',edge?trim:blades,[[0,0],[.09,.64],[.24,.92],[.49,1],[.81,.96],[1,.04]],8,
    ([u,v],t)=>nose(z+.037*(1-t)+(2*u-1)*w,.339+.073*t,.0076+.0037*v+.0027*sin(PI*t)));
 }
 for(const h of [.281,.315,.423]){
   const end=h>.41?.298:h>.31?.38:.406;
   grid(g,'Slat turnover',blades,54,[[0,.0057],[.001,.0071],[.003,.0076],[.005,.0059]],
    (u,[dy,d])=>nose(end*(2*u-1),h+dy,d));
 }
 mark(g,'LEAPMOTOR',.49,.015,(x,y)=>nose(x,.469+y,.0047),blades,.00148,.90);
 for(let k of [-1,1]){
  headlights(g,k,(z,y,d)=>nose(k*z,y,d));
  // Trace the tangent stations of the painted air curtain. The return on
  // its outer edge is open, revealing the narrow dark inlet beside it.
  const left=hermite([[.433,.743],[.439,.717],[.460,.684],[.513,.628],[.568,.596],[.613,.587,0],[.654,.598],[.699,.648],[.729,.746],[.741,.788]]);
  const right=hermite([[.433,.747],[.438,.773],[.451,.800],[.484,.816],[.596,.818],[.710,.816],[.734,.807],[.741,.790]]);
  const airY=(u,y,d=0)=>nose(k*mix(left(y),right(y),u),y,d);
  const stations=[.433,.434,.436,.439,.444,.449,.456,.465,...seq(.473,.706,34),.714,.720,.726,.731,.735,.738,.74,.741];
  const vent=hermite([[.433,.005],[.441,.035],[.483,.028],[.635,.022],[.709,.018],[.736,.011],[.741,.001]]);
  grid(g,'Air curtain shadow',ink,36,stations,(u,y)=>airY(u,y,.00185),k<0);
  grid(g,'Air curtain vent',radiator,10,stations,(u,y)=>nose(k*(right(y)+vent(y)*u),y,.00194),k<0);
  grid(g,'Inlet lip',well,[[0,.00198],[.003,.00283],[.005,.00184],[.006,-.0003]],stations,
   ([dz,d],y)=>nose(k*(right(y)+vent(y)+dz),y,d),k<0);
  const blade=(u,y)=>airY(.009+.981*u,y,.0032+.0009*sin(PI*u)*sin(PI*(y-.433)/.308));
  grid(g,'Air curtain blade',paint,34,stations,blade,k<0);
  grid(g,'Air curtain fold',hem,[[.99,.0032],[.993,.003],[.998,.0025],[1,.0012]],stations,
   ([u,d],y)=>airY(u,y,d),k<0);
  for(let h of [.470,.493,.516]){
    grid(g,'Inlet louver',blades,8,[[0,.002],[.001,.0034],[.007,.0034],[.011,.002]],
      (u,[dy,d])=>nose(k*(right(h+dy)+vent(h+dy)*(.16+.74*u)),h+dy,d),k<0);
  }
  for(let h of [.587,.615]){
    grid(g,'Air curtain accent',nickel,22,[[0,.0045],[.001,.005],[.002,.0057],[.004,.00555],[.005,.00425]],
      (u,[dy,d])=>nose(k*(.597+.122*u),h+.013*u+dy,d),k<0);
  }
  for(let h of [.314,.434])patch(g,'Grille side slot',ink,(z,y)=>nose(k*z,y,.009),h>.35?.307:.395,h>.35?.451:.591,h-.011,h+.009,.009,17,4,k<0);
  parking(g,(z,y,d)=>nose(k*z,y,d+.0028),.757,.611,.010,paint);
  parking(g,(z,y,d)=>nose(k*z,y,d+.0035),.32,.465,.012,trim)
 }
 bezel(g,'Tow hook cover',well,(z,y)=>nose(z,y,.0014),-.544,-.48,.473,.535,.016,.0011)
}
