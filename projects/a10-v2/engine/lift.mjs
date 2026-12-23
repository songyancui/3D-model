import {V,grid,group,seq,mix,step,hermite,sqrt,abs,min,max,PI,sin,cos,patch,box,oval,pbr} from './geometry.mjs';
import {B,axles,R,breadth,high,side,cap,topBack,skylight,tail,windowPoint,red,ink,seal,trim,black,paint,hem,chrome,nickel,head,well,rear,band,bezel,felt} from './surfaces.mjs';
import {lower,parking,mark} from './bumper.mjs';
import {taillights} from './taillights.mjs';
// The aperture turns inward around both lamp cradles. Widths are parametric
// stations on the wrap, rather than projected lamp coordinates.
const width=hermite([[.675,.531,5],[.678,.546],[.685,.566],[.705,.59],[.745,.611],[.805,.625],[.851,.632,0],[.861,.629,-.71],[.874,.601],[.896,.591],[.921,.586,0],[1.045,.586,0],[1.078,.591],[1.097,.614],[1.104,.629],[1.114,.645,0],[1.204,.659]]);
const start=.675,lim=.874,join=1.207;
const yvals=[.675,.677,.679,.683,.69,.702,.717,.731,.746,...seq(.76,.846,9),.85,.855,.858,.861,.863,.868,.876,.885,.9,.92,...seq(.93,1.04,9),1.052,1.067,1.079,1.084,1.09,1.093,1.096,1.099,1.101,1.102,1.103,1.104,1.105,1.107,1.11,...seq(1.114,join,13)];
const rearPt=(z,y,d=0)=>{
 const q=topBack(z/lim),a=y+(q-join)*step(1.115,join,y);
 return tail(z,a,d)
};
const gatePt=(s,y,d=0)=>rearPt(s*(width(y)-.0046+d*.68),y,d);
const roofLip=s=>skylight(1.585,s*.911).add(V(0,.002,0));
const glass=(s,t,d=0)=>{
 const q=gatePt(s,join).lerp(roofLip(s),t);
 return q.add(V(.015*sin(PI*t)+d*.68,.008*(1-s*s)*sin(PI*t)+.4*d,s*(.004*sin(PI*t)+d*.35)))
};
function boot(body){
 const base=group(body,'Boot');
 box(base,'Raised rear floor',felt,V(1.486,.613,0),.89,.161,1.14,.036);
 box(base,'Luggage mat',felt,V(1.47,.699,0),.865,.024,1.098,.012);
 const thread=pbr('Luggage • bound edge',0x343437,0,.88), ivory=pbr('Luggage • satin ink',0xdad6c4,.03,.63);
 bezel(base,'Carpet binding',thread,(x,z)=>V(x,.711,z),1.125,1.845,-.495,.495,.028,.0025);
 box(base,'Luggage release recess',seal,V(1.833,.711,0),.028,.004,.083,.002);
 box(base,'Webbing loop',thread,V(1.83,.715,0),.026,.008,.045,.003);
 for(const x of [1.878,1.887,1.896,1.905,1.914]){
   for(const k of [1,-1])band(base,'Threshold rib',seal,seq(.075,.508,17).map(z=>V(x,.716,k*z)),.0013);
 }
 for(const k of [-1,1]){
    const f=(z,y)=>V(1.159,y+.966,z+k*.284);
    bezel(base,'Anchor label border',nickel,f,-.024,.024,-.017,.017,.003,.00081);
    band(base,'Top tether pictogram',ivory,[[-.013,.009],[-.011,-.006],[.003,-.006],[.005,.001],[.002,.008],[-.007,.008]].map(q=>f(...q)),.00143);
    oval(base,'Top tether pictogram',ivory,f(-.003,.003),.002,.005,.005);
    band(base,'Tether mark',ivory,[[.002,.006],[.014,-.007],[.011,-.007]].map(q=>f(...q)),.0012);
 }

 box(base,'Bulkhead lining',felt,V(1.098,.922,0),.077,.475,1.106,.024).rotation.z=-.136;
 box(base,'Threshold',trim,V(1.899,.693,0),.116,.045,1.081,.02);
 box(base,'Tailgate catch',ink,V(1.924,.712,0),.062,.014,.099,.005);
 band(base,'Striker loop',nickel,[V(1.919,.71,-.018),V(1.919,.728,-.017),V(1.919,.728,.017),V(1.919,.71,.018)],.0037);
 for(let k of [-1,1]){
  const lip=(u,t)=>V(mix(1.165,1.855,u),.685+.457*t,k*(.494+.057*t+.009*sin(PI*u)-.032*sin(PI*t)));
  grid(base,'Luggage wall',felt,25,16,lip,k>0);
  box(base,'Load side',felt,V(1.438,.857,k*.617),.855,.564,.132,.06);
  box(base,'Belt bolster',trim,V(1.415,1.112,k*.646),.76,.099,.194,.037);
  box(base,'Rear bench return',head,V(1.143,1.067,k*.607),.13,.208,.137,.056);
  box(base,'Seat tether',seal,V(1.149,.965,k*.284),.019,.042,.058,.007);
  band(base,'Anchor point',ink,[[-.015,-.013],[-.015,.011],[.015,.011],[.015,-.013]].map(([z,y])=>V(1.157,y+.966,z+k*.284)),.0028);
  const line=seq(.251,1.194,34);
  grid(base,'Outer splash return',felt,seq(.04,PI-.04,65),8,(t,v)=>{
    const y=R+.382*sin(t),x=1.24+.382*cos(t);
    return V(x,y,k*(.561+.314*v))
  },k<0);
  grid(base,'Wheel tub fascia',felt,line,[0,1],(y,u)=>{
   const q=.265+max(0,y-.268);
   const x=y<.794?1.24-sqrt(max(0,.471**2-max(0,y-R)**2)):1.197;
   return V(mix(x+.007,1.795,u),q,k*(.763+.013*step(.898,.348,y)))
  },k<0);
  grid(base,'Luggage side bolster',trim,14,14,(u,t)=>V(1.113+.21*u,.698+.511*t,k*(.536+.063*u+.079*t)),k<0);
  grid(base,'Rear shelf trim',head,16,5,(u,t)=>V(mix(1.127,1.81,u),mix(1.118,1.193,t),k*mix(.557,.741,t)),k<0)
 }
}
export function lift(body,g){
 const bumper=group(body,'Rear apron'),v=seq(-1,1,112);
 boot(body);
 // body-side flange spans the reveal under the rear header
 grid(body,'Roof header',paint,seq(-1,1,60),5,(s,t)=>skylight(1.531+t*.013,s*(1-.046*t)).add(V(0,-.002*t,0)));
 grid(body,'Aperture beam',head,seq(-1,1,60),6,(s,t)=>skylight(1.532+t*.008,s*.929).add(V(0,-.002-.076*t,0)));
 band(body,'Load aperture top seal',seal,seq(-1,1,60).map(s=>skylight(1.533,s*.91).add(V(0,-.061,0))),.012);
 
 // Recessed cross-car rain channel and two hinge leaves under the spoiler.
 const backRad=s=>skylight(1.531,s*.92);
 grid(body,'Roof channel',ink,seq(-1,1,88),[[.007,-.007],[.018,-.009],[.024,-.022],[.023,-.032],[.006,-.061]],(s,[d,e])=>backRad(s).add(V(d,e,0)));
 for(const k of [-1,1]){
    const a=k*.368;
    box(body,'Roof clevis',trim,V(1.535,1.545,a),.021,.037,.079,.009);
    const leaf=box(g,'Lift arm',nickel,V(1.599,1.539,a),.075,.021,.041,.006);
    leaf.rotation.z=-.62;
 }
 grid(bumper,'Rear bumper',paint,seq(-1,1,216),69,(s,t)=>cap(false,s,mix(.266,.671,t)),true);
 grid(bumper,'Lower return',hem,seq(-1,1,112),[0,-.009,-.029,-.074],(s,d)=>cap(false,s,.671,d));
 grid(bumper,'Scuff trim',trim,seq(-.627,.627,54),6,(s,v)=>cap(false,s,.667).lerp(V(1.916,.665,s*.83),v));
 lower(bumper,false);
 box(bumper,'Plate shade',well,V(2.092,.614,0),.038,.014,.502,.006);
 box(bumper,'Reversing camera',ink,V(2.102,.599,0),.023,.026,.046,.008);
 oval(bumper,'Reverse camera lens',black,V(2.115,.598,0),.012,.016,.016);
 for(const k of [-1,1]){
   box(bumper,'Plate lamp',nickel,V(2.099,.605,k*.162),.018,.005,.047,.002);
 }
 for(let k of [-1,1]){
   for(let z of [.421,.737])parking(bumper,tail,z*k,.467,.013,paint);
   patch(bumper,'Bumper recess',well,(s,t)=>tail(k*s,t,.0018),.564,.824,.359,.597,.052,23,14,k>0);
   patch(bumper,'Bumper cheek',paint,(s,t)=>tail(k*s,t,.0032),.568,.822,.362,.593,.051,23,14,k>0);
   const q=group(body,'Lamp cradle');
   const p=(t,y,d=0)=>rearPt(k*mix(width(y)+.0024,lim,t),y,d);
   grid(q,'Fixed quarter',paint,42,yvals,(u,y)=>p(u,y),k>0);
   grid(q,'Hatch gutter',hem,yvals,[[0,0],[.002,-.006],[.003,-.029],[.017,-.054]],(y,[s,d])=>p(s,y,d),k>0);
   grid(q,'Lower cradle',paint,14,3,(t,u)=>p(t,.671+.004*u));
   grid(q,'Cargo return',hem,yvals,6,(y,u)=>p(.107,y,-.073).lerp(V(1.806,y,k*(.505+.032*step(.68,.77,y))),u),k>0);
   band(q,'Boot weatherstrip',seal,yvals.map(y=>V(1.789+.116*(1-step(1.081,1.21,y)),y,k*(.503+.039*step(.68,.77,y)))),.015);
   // The rear lamp and its side extension stay with the quarter when open.
   taillights(q,k,(z,y,d=0)=>tail(k*z,y,d+.004));
   const edge=(u,t,d=0)=>{
    const lower=p(u,join),upper=skylight(1.531,k*(.935+.065*u));
    const pos=lower.lerp(upper,t);
    const outer=windowPoint(2,k,1,t);
    const delta=outer.sub(p(1,join).lerp(skylight(1.531,k),t));
    const a=(1-u)*sin(PI*t);
    return pos.addScaledVector(delta,u).add(V(.013*a+d,.004*a,.009*k*a-.27*d*k))
   };
   grid(q,'Rear quarter black',black,22,32,(u,t)=>edge(u,t),k>0);
   const lining=(u,t)=>edge(u,t,-.074).add(V(0,-.011,-k*(.054+.071*step(0,.88,u))));
   grid(q,'Rear quarter lining',head,22,24,lining,k<0);
   grid(q,'Quarter jamb',trim,7,30,(u,t)=>edge(.003,t,-.074).lerp(lining(0,t),u),k>0);
   band(q,'Tail aperture seal',seal,seq(0,1,32).map(t=>lining(0,t)),.011);
   grid(q,'Roof return',hem,seq(0,1,28),[0,-.019,-.039,-.074],(t,d)=>edge(.003,t,d),k>0);
   band(q,'Hatch upper welt',seal,seq(0,1,24).map(t=>edge(.025,t,-.06)),.016);
   band(q,'Rain gutter',ink,seq(0,1,35).map(t=>edge(0,t)),.0023);
   {
     grid(body,'Quarter fin return',black,6,4,(u,t)=>windowPoint(2,k,.618+.235*u,.32+t*.04,-.0005),k<0)
   }
   for(let h of [.768,1.105])oval(q,'Bump stop',trim,p(.157,h,-.078),.029,.036,.038)
 }
 grid(g,'Liftgate pressing',paint,88,yvals,(s,y)=>gatePt(s*2-1,y),true);
 grid(g,'Rear parcel trim',trim,46,yvals,(u,y)=>gatePt(u*2-1,y,-.045),false);
 for(let k of [-1,1]){
  grid(g,'Folded hatch return',hem,yvals,[0,-.005,-.021,-.045],(y,d)=>gatePt(k,y,d),k<0);
  band(g,'Closure seal',seal,yvals.slice(3).map(y=>gatePt(k*.94,y,-.033)),.0056);
 }
 grid(g,'Latch flange',hem,v,[0,-.004,-.039,-.045],(s,d)=>gatePt(s,start,d));
 grid(g,'Backlight',rear,v,32,(s,t)=>glass(s,t),true);
 for(let k of [-1,1]){
   grid(g,'Backlight border',black,seq(.859,1,10),32,(s,t)=>glass(s*k,t,.0009),k>0);
   grid(g,'Tail inner frame',trim,seq(.889,1,10),32,(s,t)=>glass(s*k,t,-.041),k<0);
   grid(g,'Glass return',seal,[0,-.022,-.041],32,(d,t)=>glass(k,t,d),k<0);
   band(g,'Backlight inner seal',seal,seq(0,1,31).map(t=>glass(k*.89,t,-.028)),.016);
 }
 for(let i of [0,1]){
   grid(g,'Backlight frit',black,v,4,(s,u)=>glass(s,i?1-.169*u:.074*u,.0009),!i);
   grid(g,'Head casing',trim,v,4,(s,u)=>glass(s,i?1-.16*u:.069*u,-.042),!!i);
   grid(g,'Backlight fold',trim,v,[0,-.042],(s,d)=>glass(s,i,d))
 }
 const wing=(s,t)=>{
   const p=roofLip(s);
   return p.add(V((.243-.076*s**6)*t,-.021*t+.009*sin(PI*t),.02*s*t))
 };
 grid(g,'Roof spoiler',paint,v,24,wing);
 grid(g,'Hinged upper lip',paint,v,7,(s,t)=>wing(s,0).lerp(skylight(1.551,s*.946).add(V(0,.002,0)),t),true);
 
 grid(g,'Spoiler underside',ink,v,15,(s,t)=>wing(s,t).add(V(0,-.047,0)),true);
 grid(g,'Kamm lip',paint,v,seq(0,PI,16),(s,t)=>wing(s,1).add(V(.016*sin(t),.0235*(cos(t)-1),0)));
 for(const k of [1,-1]){
   grid(g,'Roof spoiler end',paint,15,7,(u,t)=>wing(k,u).add(V(0,-.047*t,.009*k*sin(PI*t))));
   box(g,'Tail hinge',nickel,V(1.6,1.502,k*.368),.083,.033,.056,.007);
   box(g,'Hatch actuator shroud',seal,V(1.607,1.528,k*.415),.054,.035,.053,.016);
 }
 patch(g,'Stop lamp',red,(u,h)=>wing(u,1).add(V(.016,h-.027,0)),-.319,.319,-.008,.008,.007,38,5,true);
 mark(g,'LEAPMOTOR',.644,.031,(x,y)=>tail(-x,1.069+y,.0048),chrome,.0031,.84);
 mark(g,'A10',.091,.037,(x,y)=>tail(-.529-x,.755+y,.005),chrome,.00347,.15);
 mark(g,'零跑',.082,.034,(x,y)=>tail(.521-x,.755+y,.005),chrome,.0019,.19);
 patch(g,'Hatch lift switch',ink,(s,t)=>tail(s,t,.004),-.093,.093,.676,.697,.01,20,4,true);
 box(g,'Latch',ink,V(2.019,.687,0),.04,.022,.084,.008);
}
