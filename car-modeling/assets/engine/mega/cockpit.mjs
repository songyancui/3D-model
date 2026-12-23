import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Font} from 'three/addons/loaders/FontLoader.js';
import type from 'three/examples/fonts/helvetiker_regular.typeface.json' with {type:'json'};
import {makeLiBadge} from './wheel.mjs';
import {V,pbr,box,mesh,group,fillet,seq,strand,grid,step} from '../geometry.mjs';

const {sin,cos,PI,abs,pow}=Math, TAU=2*PI;
const font=new Font(type);
const trim=pbr('Cockpit • Cashmere',0xe5d5be,0,.54);
const saddle=pbr('Cockpit • Sand',0xc3ab92,.01,.53);
const thread=pbr('Cockpit • Binding',0x937a65,0,.66);
const shade=pbr('Cockpit • Cocoa felt',0x554940,0,.86);
const ash=pbr('Cockpit • Open grain ash',0x966846,.09,.38);
const walnut=pbr('Cockpit • Walnut',0x6a4933,.03,.46);
const upper=pbr('Cockpit • Espresso',0x322d2b,.02,.62);
const edge=pbr('Cockpit • Smoked nickel',0x74675d,.72,.32);
const alloy=pbr('Cockpit • Pale champagne',0xe4d4bc,.78,.24);
const black=pbr('Cockpit • Rubber',0x171718,.025,.63);
const bevel=pbr('Cockpit • Black ceramic',0x100f11,.21,.18,{clearcoat:.42});
const cavity=pbr('Cockpit • Recesses',0x050507,0,.88);
const glass=pbr('Cockpit • Digital mirror',0x334151,.91,.12,{clearcoat:.6});
const amber=pbr('Cockpit • Courtesy lighting',0xffd39e,.04,.36,{emissive:0xffc684,emissiveIntensity:1.75});
const glow=(name,color,k=.7)=>pbr('Interface • '+name,color,0,.63,{emissive:color,emissiveIntensity:k,specularIntensity:.09});
const ink=glow('Graphite',0x101824,.18), snow=glow('Porcelain',0xf6f9fc,.87),muted=glow('Slate',0x8494a6,.55);
const steel=glow('Slate blue',0x273449,.44), cyan=glow('Lagoon',0x38c2bc),indigo=glow('Route',0x226bec,.92);
const paper=glow('Map',0xc7d3d7,.48),water=glow('Water',0x88c7ec,.62), green=glow('Park',0x8fceb6,.57);
const apricot=glow('Apricot',0xffb179),blush=glow('Alpenglow',0xe4795b),mist=glow('Dawn',0xb19aa9), blue=glow('Distance',0x716783);
const red=glow('Hazard',0xcc3029);
// A shared coated surface gives the vector display a continuous soft reflection.
for(const material of [ink,snow,muted,steel,cyan,indigo,paper,water,green,apricot,blush,mist,blue]){
  material.clearcoat=.53;
  material.clearcoatRoughness=.176;
  material.roughness=.32;
}

const B=(g,n,m,x,y,z,w,h,d,r=.003,s=1)=>box(g,n,m,V(x,y,z),w,h,d,r,s);
const XY=(a,b)=>new T.Vector2(a,b);
function panel(g,name,pos,angle=0) {
  const p=group(g,name);
  p.position.copy(pos); p.rotation.y=PI/2; p.rotateX(-angle);
  return p;
}
function flat(g,m,points,h=0,name='Surface') {
  const geo=new T.ShapeGeometry(new T.Shape(points.map(p=>XY(...p))),3);
  const a=mesh(g,name,m,geo); a.position.z=h;return a;
}
function rect(g,m,x,y,w,h,r,z=0,n=4){
  const c=Math.min(r,w*.499,h*.499);
  if(c>0)return flat(g,m,fillet(x-w/2,x+w/2,y-h/2,y+h/2,c,n),z);
  const a=mesh(g,'Rectangle',m,new T.PlaneGeometry(w,h)); a.position.set(x,y,z);return a;
}
function dot(g,m,x,y,r,z,n=22){
  const a=mesh(g,'Circle',m,new T.CircleGeometry(r,n));a.position.set(x,y,z);return a;
}
function line(g,m,xy,w,z,round=false){
  for(let j=1;j<xy.length;j++){
    const [a,b]=xy[j-1],[x,y]=xy[j], l=Math.hypot(x-a,y-b);
    if(!l)continue;
    const item=rect(g,m,(a+x)*.5,(b+y)*.5,l,w,0,z);
    item.rotation.z=Math.atan2(y-b,x-a);
  }
  if(round)for(const [x,y] of xy)dot(g,m,x,y,w/2,z,10);
}
function caption(g,m,txt,x,y,h,z=0,anchor='left'){
  const geo=new T.ShapeGeometry(font.generateShapes(txt,h),3);
  geo.computeBoundingBox();
  const {min,max}=geo.boundingBox;
  const dx=anchor==='left'?min.x:anchor==='right'?max.x:(max.x+min.x)/2;
  geo.translate(-dx,-(min.y+max.y)*.5,0);
  const obj=mesh(g,txt,m,geo);obj.position.set(x,y,z);return obj;
}
function disk(g,n,m,center,r,h,ori='z'){
  const item=mesh(g,n,m,new T.CylinderGeometry(r,r,h,28));
  item.position.copy(center);
  if(ori==='z')item.rotation.x=PI/2;
  if(ori==='x')item.rotation.z=PI/2;
  return item;
}
// Preserve independently selectable assemblies; batch repeated glyphs and trim.
function batch(g){
  const bins=new Map();
  function add(node,mat){
    node.updateMatrix();
    const local=mat.clone().multiply(node.matrix);
    if(node.isMesh){
      const geo=node.geometry.clone().applyMatrix4(local);
      if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
      if(!bins.has(node.material))bins.set(node.material,[]);
      bins.get(node.material).push(geo);
    }
    for(const child of node.children)add(child,local);
  }
  for(const child of g.children)add(child,new T.Matrix4());
  g.clear();
  for(const [m,geos] of bins)mesh(g,g.name+' / '+m.name.split(' • ').at(-1),m,mergeGeometries(geos));
}
// Lofts in front-panel coordinates. The radii of a machined recess stay
// independent from the depth, unlike a uniformly bevelled rectangular box.
function surround(g,name,m,w,h,r,profile) {
  const loops=profile.map(([d,z])=>fillet(-w/2+d,w/2-d,-h/2+d,h/2-d,r-d,7).map(([x,y])=>V(x,y,z)));
  grid(g,name,m,seq(0,32,32),seq(0,profile.length-1,profile.length-1),(i,j)=>loops[j][i%32]);
}
function vent(g,x,y,z,w,h,angle=0){
  const v=panel(g,'Air outlet',V(x,y,z),angle);
  v.rotateY(z*.16);
  const r=h*.405;
  surround(v,'Soft roll',z?upper:trim,w,h,r,[[-.007,-.006],[-.005,-.0004],[-.002,.001],[0,.0014]]);
  surround(v,'Cut rim',edge,w,h,r,[[0,.0014],[.0006,.0018],[.0011,.0018],[.002,.0014],[.0026,.0006]]);
  surround(v,'Slot shadow',bevel,w,h,r,[[.0026,.0006],[.0035,-.001],[.005,-.003]]);
  rect(v,cavity,0,0,w-.01,h-.01,r-.005,-.003);
  B(v,'Air blade',black,0,-.001,-.0007,w-.014,.006,.004,.0018,2);
  B(v,'Blade bevel',edge,0,0,.0013,w-.017,.0031,.002,.00096,2);
  rect(v,alloy,0,.001,w-.019,.0006,.00029,.0022);
}
// Each transverse section follows the curve of the fascia and wraps into the doors.
function dash(parent) {
  const g=group(parent,'Instrument panel');
  const bow=z=>.038*(z/.825)**4;
  function skin(name,m,knots,sculpt=()=>0,w=.825){
    const curve=new T.CatmullRomCurve3(knots.map(([x,y])=>V(x,y,0)));
    const path=curve.getPoints(knots.length*3);
    // The section runs from top to bottom, so Z cross -Y points outwards.
    grid(g,name,m,seq(-w,w,60),path,(z,p)=>V(
      p.x+bow(z)+sculpt(p.x,p.y,z),p.y-.012*(z/.825)**6,z));
    for(const k of [-1,1]){
      const side=flat(g,m,path.map(p=>[p.x+bow(w)+sculpt(p.x,p.y,k*w),p.y-.012]),k*w,name+' end');
      if(k<0) {
        const index=side.geometry.index.array;
        for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
        side.geometry.computeVertexNormals();
      }
    }
  }
  skin('Dash pad',upper,[[.764,.958],[.767,1.084],[.834,1.127],[1.08,1.13],[1.232,1.126],[1.304,1.115],[1.336,1.088],[1.345,1.051],[1.347,1.004],[1.33,.986],[1.156,.968],[.762,.954]]);
  skin('Veneer',walnut,[[1.29,1.002],[1.345,1.003],[1.351,.999],[1.351,.975],[1.327,.97],[1.25,.969]]);
  const rail=(name,m,x,y,r,w=.821)=>strand(g,name,m,seq(-w,w,30).map(z=>V(x+bow(z),y-.012*(z/.825)**6,z)),r);
  rail('Airbag seam',black,1.3406,1.079,.0013);
  rail('Illuminated fillet',amber,1.351,.998,.00165);
  rail('Finisher',alloy,1.351,.994,.00155);
  skin('Knee bolster',trim,[[1.15,.989],[1.335,.988],[1.356,.978],[1.367,.959],[1.371,.933],[1.368,.915],[1.359,.898],[1.332,.875],[1.255,.867],[.978,.88]],
    (x,y,z)=>.016*step(.277,.202,abs(z))*step(1.33,1.369,x));
  rail('Lower piping',thread,1.332,.874,.0019);
  skin('Glovebox',saddle,[[.923,.875],[1.32,.878],[1.331,.871],[1.316,.793],[1.281,.729],[1.23,.724],[1.131,.784],[.911,.843],[.81,.839]]);
  for(const sign of [-1,1]){
    const z=sign*.715;
    vent(g,1.352+bow(z),1.042,z,.147,.031);
    const split=(z)=>strand(g,'Joint',thread,[[1.332,.872],[1.33,.84],[1.326,.817],[1.317,.793],[1.305,.762],[1.282,.729],[1.24,.723]].map(([x,y],i)=>V(x+bow(z*(1-.005*i))+.00065,y-.012*(z/.825)**6,z*(1-.005*i))),.00125);
    split(.198*sign);split(.715*sign);
    // A pair of defrost grilles with thin transverse fins.
    const base=group(g,'Demister');
    base.position.set(.914,1.131-.01*(.553/.825)**6,sign*.548);
    base.rotation.y=sign*.115;
    B(base,'Defrost opening',black,0,-.002,0,.047,.009,.368,.004);
    for(const x of [-.012,0,.012])B(base,'Fin',upper,x,.002,0,.004,.003,.356,.001);
  }
  vent(g,1.3908,.933,0,.408,.034,.012);
  // Stitch line below the top of the pad.
  rail('Pad piping',shade,1.304,1.115,.0015);
  // Inset HUD optics and dashboard centre speaker.
  B(g,'Head-up projection well',black,1.142,1.128,.444,.182,.012,.321,.006,3);
  B(g,'Projector aperture',bevel,1.142,1.134,.444,.144,.006,.294,.003);
  B(g,'Projection glass',glass,1.142,1.137,.444,.123,.003,.278,.001);
  B(g,'Cowl',upper,1.229,1.14,.444,.019,.025,.322,.009,3);
  B(g,'Speaker surround',black,1.062,1.132,0,.113,.008,.351,.003);
  for(let k=0;k<23;k++)B(g,'Speaker grille',upper,1.012+k*.0046,1.136,0,.0028,.002,.343-.008*((k-11)/11)**6,.00065);
  batch(g);
}
// The panoramic OLED is one piece. Layout coordinates inside this group are mm.
function screen(parent){
  const g=panel(parent,'29 inch panoramic OLED',V(1.407,1.101,-.178),.109);
  g.scale.setScalar(.001);
  B(g,'Rear shell',black,0,0,-14,745,225,24,11,4);
  surround(g,'Milled perimeter',edge,746,226,10,[[.7,-14],[0,-9],[0,-1.25],[.13,-.7],[.52,-.2],[1,.16],[1.85,.2]]);
  surround(g,'Polished front',bevel,746,226,10,[[1.85,.2],[2.5,.29],[4,.35]]);
  rect(g,bevel,0,0,738,218,6,.35,8);

  rect(g,ink,0,0,731,212,5,.46);
  // Vehicle status and drive information, on the driver's side.
  caption(g,snow,'P',-349,74,17,.75);
  caption(g,muted,'R   N   D',-329,74,6.35,.75);
  rect(g,cyan,-263,75,16,6,1.5,.76);
  rect(g,cyan,-253,75,2.5,3,1,.76);
  caption(g,snow,'710 km',-244,75,6.3,.8);
  const x=-289;
  for(const k of [-1,1]){
    rect(g,steel,x+k*36,8,1.5,75,.6,.72);
    for(const y of [21,-6])rect(g,muted,x+k*20,y,4,14,1.8,.83);
    for(const y of [22,-7])rect(g,steel,x+k*52,y,20,9,4,.73);
    dot(g,cyan,x+k*52,22,2.2,.9);
    rect(g,muted,x+k*52,-7,7,1.6,.8,.88);
  }
  rect(g,snow,x,6,38,90,12,.77);
  rect(g,steel,x,4,34,68,10,.92);
  rect(g,ink,x,2,29,49,6,1.14);
  rect(g,muted,x,1,26,2,.9,1.32);
  rect(g,red,x,-36,26,2.8,1.1,1.07);
  rect(g,snow,x,47,27,2.2,1.05,1);
  caption(g,snow,'0',-347,-58,11,.76);
  caption(g,muted,'km/h',-333,-58,5,.76);
  caption(g,muted,'MEGA Home',-230,-59,5.5,.77,'right');
  // Map with a coastal river, local roads and a highlighted itinerary.
  rect(g,paper,-77,13,260,173,6,.69);
  flat(g,green,[[-203,68],[-160,86],[-142,66],[-169,41],[-205,47]],.78);
  flat(g,green,[[-64,-57],[-38,-32],[-7,-37],[-2,-63],[-56,-70]],.78);
  flat(g,green,[[-112,67],[-81,98],[-53,97],[-80,52]],.78);
  flat(g,water,[[14,99],[48,99],[51,95],[51,-68],[42,-72],[19,-73],[25,-36],[11,-15],[20,8],[14,35],[25,60]],.88);
  for(let i=0;i<11;i++){
    const x=-196+19*i;
    line(g,snow,[[x,-71],[x+8,-44],[x+6,-5],[x-6,38],[x-2,97]],1.65,.98);
  }
  for(let i=0;i<9;i++){
    const y=-58+17*i;
    line(g,snow,[[-206,y],[-121,y+4],[-61,y+13],[12,y+3]],1.6,.98);
  }
  line(g,snow,[[-204,-45],[-164,-26],[-94,-16],[-48,13],[-10,19],[50,48]],6,1.08,true);
  line(g,snow,[[-167,-70],[-157,-27],[-130,7],[-130,39],[-161,96]],5.4,1.08,true);
  line(g,snow,[[-25,-70],[-27,-25],[-10,19],[-28,45],[-12,96]],5.8,1.08,true);
  const route=[[-94,-27],[-94,-16],[-49,13],[-10,19],[-28,45],[-16,76]];
  line(g,indigo,route,4.5,1.26,true);
  dot(g,ink,-16,76,7,1.45);dot(g,snow,-16,76,2.6,1.66);
  dot(g,snow,-94,-24,12,1.49);
  flat(g,indigo,[[-94,-14],[-101,-30],[-94,-27],[-87,-30]],1.72);
  for(const [a,b] of [[-152,-35],[-67,35],[-43,-41],[6,44],[-128,1]]){
    dot(g,muted,a,b,3.1,1.33);dot(g,snow,a,b,1.2,1.55);
  }
  rect(g,steel,-137,69,123,43,6,1.23);
  line(g,snow,[[-181,58],[-181,72],[-167,72]],3,1.55,true);
  flat(g,snow,[[-170,77],[-163,72],[-170,67]],1.65);
  caption(g,snow,'800 m',-156,74,10,1.63);
  caption(g,cyan,'Riverside Drive',-156,60,5.8,1.63);
  rect(g,snow,-151,-54,92,20,5,1.42);
  caption(g,ink,'12 min',-189,-54,8,1.63);
  caption(g,steel,'6.5 km',-145,-54,6,1.63);
  for(let k of [-1,1]){
    dot(g,snow,34,-32+12*k,10,1.37);
    rect(g,steel,34,-32+12*k,9,1.5,.72,1.59);
    if(k===1)rect(g,steel,34,-32+12*k,1.5,9,.72,1.59);
  }
  // An original vector album cover, with layered peaks and a morning sun.
  rect(g,steel,209,13,298,173,6,.67);
  caption(g,snow,'Now playing',73,84,7.2,.86);
  caption(g,snow,'10:08',344,84,7.3,.86,'right');
  rect(g,apricot,136,5,120,120,4,.91);
  dot(g,snow,161,32,17,1.07,40);
  const ridge=(p,m,z)=>flat(g,m,[[76,-51],[76,p[0][1]],...p,[196,p.at(-1)[1]],[196,-51],[195,-54],[192,-55],[80,-55],[77,-54]],z);
  ridge([[85,34],[97,41],[108,32],[126,37],[145,22],[167,30],[180,22],[191,34]],mist,1.2);
  ridge([[89,26],[105,14],[118,17],[131,11],[153,17],[168,7],[180,17],[190,9]],blush,1.36);
  ridge([[87,-1],[107,8],[131,-5],[151,2],[164,-9],[182,8],[190,6]],blue,1.52);
  ridge([[89,-9],[110,-19],[129,-22],[149,-19],[165,-25],[186,-9]],steel,1.66);
  ridge([[93,-36],[110,-32],[128,-40],[149,-36],[162,-39],[181,-31]],ink,1.83);
  caption(g,snow,'First Light',211,45,12.8,.91);
  caption(g,muted,'Morning Sessions',211,24,6.55,.91);
  rect(g,muted,277,2,130,1.9,.9,.95);
  rect(g,cyan,238,2,52,1.9,.9,1.11);dot(g,snow,264,2,3.5,1.29);
  caption(g,muted,'1:42',212,-9,4.5,.95);caption(g,muted,'4:15',342,-9,4.5,.95,'right');
  dot(g,snow,277,-34,14.6,.96,34);
  for(const k of [-1,1]){
    rect(g,ink,277+k*3,-34,3.4,12,.9,1.13);
    const b=277+k*42;
    flat(g,snow,[[b-5*k,-29],[b+3*k,-34],[b-5*k,-39]],1.13);
    rect(g,snow,b+4*k,-34,2,10,.74,1.15);
  }
  // Bottom dock with physical-size HVAC icons, volume and app toggles.
  rect(g,steel,-288,-87,134,25,5,.75);
  for(let i=0;i<4;i++){
    let x=-337+i*32;
    if(i===0)line(g,snow,[[x-5,-86],[x,-82],[x+5,-86],[x+5,-92],[x-5,-92],[x-5,-86]],1.3,1);
    if(i===1)flat(g,snow,[[x-4,-92],[x,-81],[x+4,-92],[x,-90]],1);
    if(i===2)for(let k of [-1,1])for(let q of [-1,1])rect(g,snow,x+q*2.8,-87+k*2.8,4,4,.7,1);
    if(i===3){dot(g,snow,x,-87,5.3,1);dot(g,steel,x,-87,3,1.17)}
  }
  for(const [x,t] of [[-164,'22.0'],[16,'22.0']]){
    caption(g,snow,t,x,-88,8.4,.89,'center');dot(g,snow,x+15,-83,1,.89);
    for(const k of [-1,1])line(g,k<0?water:apricot,[[x+k*23,-84],[x+k*26,-88],[x+k*23,-92]],1.7,.91);
  }
  caption(g,snow,'AUTO',-75,-88,6.2,.89,'center');
  caption(g,muted,'A/C',-111,-88,6.2,.89,'center');
  caption(g,cyan,'SYNC',-39,-88,5.9,.89,'center');
  for(let i=0;i<6;i++){
    const x=106+i*39;
    dot(g,[indigo,cyan,blue,blush,steel,muted][i],x,-88,8.7,.9,20);
    if(i%3===0)flat(g,snow,[[x-2,-84],[x+4,-88],[x-2,-92]],1.08);
    if(i%3===1)rect(g,snow,x,-88,8,6,1,1.1);
    if(i%3===2)dot(g,snow,x,-88,3.2,1.1);
  }
  batch(g);
}

// An oblong leather wheel with a flat lower section and a pair of inset controls.
function steering(parent) {
  const wheel=panel(parent,'Steering wheel',V(1.61,1.075,.442),.385);
  const column=panel(parent,'Column and selectors',V(1.61,1.075,.442),.385);
  B(column,'Steering column',trim,0,0,-.213,.142,.132,.24,.049,4);
  B(column,'Boot',black,0,0,-.12,.132,.12,.068,.031,3);
  disk(column,'Collar',edge,V(0,0,-.089),.057,.03);
  disk(column,'Steering shaft',upper,V(0,0,-.066),.053,.041);
  for(const k of [-1,1]){
    const stem=group(column,k===1?'Gear selector':'Combination switch');
    stem.position.set(k*.054,.007,-.116);
    stem.rotation.y=-k*.19;stem.rotation.z=k*.067;
    B(stem,'Lever',trim,k*.058,0,0,.121,.031,.034,.015,3);
    B(stem,'End stop',bevel,k*.122,0,0,.036,.031,.034,.0154,4);
    disk(stem,'Control ring',edge,V(k*.111,0,0),.01585,.0014,'x');
    if(k>0) {
      for(const [n,letter] of [...'RNDA'].entries())caption(stem,black,letter,.083,.0078-n*.0052,.00335,.01734,'center');
      caption(stem,black,'P',.093,.0007,.004,.01734,'center');
      flat(stem,black,[[.097,.0007],[.099,.0023],[.099,-.0009]],.01734);
    } else {
      caption(stem,black,'AUTO',-.083,.0015,.004,.01735,'center');
      for(const x of seq(-.09,-.078,4))line(stem,black,[[x,-.006],[x,-.003]],.00055,.01735);
    }
  }
  const signed=(x,e)=>Math.sign(x)*pow(abs(x),e);
  const centre=t=>{
    const y=sin(t), x=cos(t);
    const lower=step(.18,.91,-y);
    return V(.171*x*(1+.059*y*y*lower),.17*y+.018*Math.max(0,-y)**7+.005*Math.max(0,-y)**9,0);
  };
  const rim=(t,a,r=.0188)=>{
    const q=centre(t),d=centre(t+.002).sub(centre(t-.002)).normalize();
    const w=r*(1+.09*step(.56,.18,abs(sin(t)))+.14*step(.59,.31,sin(t))*step(.18,.32,sin(t))*step(-.04,.97,-cos(a)));
    return q.add(V(d.y*w*cos(a),-d.x*w*cos(a),1.08*w*sin(a)));
  };
  for(const [color,a,b] of [[upper,PI,TAU+.98],[trim,.98,PI]])grid(wheel,'Nappa rim',color,seq(0,TAU,148),seq(a,b,16),rim);
  for(const phi of [.98,PI]){
    const pts=seq(0,TAU,85).slice(1).map(t=>rim(t,phi,.0189));
    strand(wheel,'Two-tone seam',phi===PI?thread:upper,pts,.00037,true,5);
  }
  // Diagonal hand stitching along the inside of the rim. Three rings per
  // stitch give a slight crown that catches grazing light.
  for(const [a,b,n] of [[.371,PI-.371,89],[PI+.364,TAU-.364,89]]){
    for(let j=0;j<n;j++){
      const theta=a+(b-a)*j/n;
      const point=u=>rim(theta+.022*u,PI-.148+.281*u,.01873+.00048*sin(PI*u));
      const axis=point(1).sub(point(0)).normalize();
      const radial=point(.5).sub(centre(theta+.011)).normalize();
      const normal=radial.clone().cross(axis).normalize();
      grid(wheel,'Cross stitch',saddle,seq(0,TAU,5),[0,.5,1],(a,t)=>
        point(t).addScaledVector(radial,.00043*cos(a)).addScaledVector(normal,.00043*sin(a)));
    }
  }
  for(const t of [3.79,TAU-.65,1.5*PI]){
    strand(wheel,'Binding',thread,seq(0,TAU,14).slice(1).map(a=>rim(t,a,.01893)),.00051,true,4);
  }
  for(const k of [-1,1]){
    const p=group(wheel,'Thumb rest');p.scale.x=k;
    // Progressive fillet into the rim, with the shoulder falling away
    // under the thumb instead of a squared-off end on top of the leather.
    grid(p,'Spoke',trim,seq(0,1,30),seq(0,TAU,40),(t,a)=>{
      const reach=step(.67,1,t), flank=signed(cos(a),.49);
      const lift=.003*step(.28,1,t);
      const height=.0358-.002*sin(t*PI)+.021*reach*reach;
      const depth=.022-.003*reach-.009*reach**2;
      return V(.042+.121*t-.0085*reach*flank**2,.002+lift+height*flank,-.002+depth*signed(sin(a),.6));
    },true);
    const key=group(p,'Touch control');
    key.position.set(.111,.0045,.0202);
    key.rotation.z=.031;
    surround(key,'Inlaid control',edge,.062,.048,.0125,[[0,-.007],[0,-.001],[.0005,.0001],[.001,.0007],[.0015,.0008],[.0025,.0001]]);
    rect(key,black,0,0,.057,.043,.0101,.00009,8);
    surround(key,'Thumb pad',trim,.056,.042,.0096,[[0,.0001],[.0003,.0007],[.001,.0012],[.002,.00145]]);
    rect(key,trim,0,0,.052,.038,.0076,.00145,8);
    rect(key,black,0,0,.018,.013,.002,.00158);
    disk(key,'Thumb roller',edge,V(0,0,.0008),.006,.014,'x');
    for(const a of seq(-1.12,1.12,10)){
      disk(key,'Knurl',alloy,V(0,.00588*sin(a),.0008+.00588*cos(a)),.00021,.0129,'x');
    }
    for(const j of [-1,1]){
      line(key,edge,[[.017*j,.002],[.019*j,0],[.017*j,-.002]],.00052,.0016);
      line(key,edge,[[-.002,.014*j],[.002,.014*j]],.00056,.0016);
      if(j>0)line(key,edge,[[0,.012],[0,.016]],.00056,.0016);
    }
    if(k<0){
      // Reverse winding when the mirrored controls are baked into the mesh.
      p.traverse(obj=>{
        if(!obj.isMesh)return;
        const geo=obj.geometry;
        if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
        const a=geo.index.array;
        for(let j=0;j<a.length;j+=3)[a[j],a[j+1]]=[a[j+1],a[j]];
      });
    }
  }
  const shape=(t,s,z)=>{
    const u=signed(cos(t),.435),v=signed(sin(t),.447);
    return V((.077+.0009*v-.012*step(-.44,-1,v))*s*u,(-.004+.074*v)*s,z);
  };
  const cover=(m,name,sections)=>grid(wheel,name,m,seq(0,TAU,72),sections,(t,[s,z])=>shape(t,s,z));
  cover(upper,'Airbag backing',[[.64,-.059],[.78,-.055],[.92,-.042],[1,-.023],[1.022,-.01],[1.025,.012],[1.013,.022]]);
  cover(edge,'Airbag ferrule',[[1.017,.018],[1.014,.022],[1.008,.024],[.98,.025]]);
  cover(trim,'Nappa horn pad',[[.997,.023],[.988,.025],[.974,.028],[.95,.0304],[.923,.0315],[.871,.0328],[.77,.0343],[.596,.0356],[.41,.0365],[.17,.037],[.012,.0372]]);
  dot(wheel,trim,0,0,.00155,.03719);
  const badge=makeLiBadge(.035,alloy);badge.position.set(0,.003,.0374);wheel.add(badge);
  const shadow=makeLiBadge(.0363,edge);shadow.position.set(0,.0029,.0371);wheel.add(shadow);
  caption(wheel,saddle,'AIRBAG',0,-.044,.0038,.0365,'center');
  batch(column);batch(wheel);
}
function pedals(parent){
  const g=group(parent,'Pedal box');
  B(g,'Footwell',shade,1.128,.594,0,.121,.34,1.24,.032,3).rotation.z=.27;
  for(const k of [-1,1]){
    B(g,'Wheel arch trim',shade,1.256,.58,k*.711,.232,.301,.205,.038,3);
  }
  strand(g,'Brake arm',edge,[V(1.237,.722,.49),V(1.26,.651,.48),V(1.315,.61,.466),V(1.335,.564,.46)],.011);
  for(const [name,x,y,z,w,h,a,n] of [
    ['Brake',1.35,.558,.46,.099,.066,.45,8],
    ['Accelerator',1.294,.514,.318,.051,.173,.493,5],
    ['Rest',1.315,.5,.62,.096,.173,.756,7]
  ]) {
    const p=panel(g,name,V(x,y,z),a);
    B(p,'Pedal edge',edge,0,0,0,w,h,.016,.007,2);
    B(p,'Rubber',black,0,0,.008,w-.006,h-.006,.008,.003);
    for(const xx of seq(-w*.377,w*.377,n-1))B(p,'Grip',upper,xx,0,.013,.0036,h-.016,.003,.00145);
  }
  batch(g);
}
// A bridged centre console with open cup wells, divided charging tray and lid.
function consoleBridge(parent) {
  const bridge=group(parent,'Centre console');
  const top=.89;
  const cover=group(bridge,'Horizontal work surface');
  cover.position.y=top;cover.rotation.x=-PI/2;
  // Shape plane uses X along the cabin, Y towards the passenger, Z up.
  const outline=(x0,x1,y0,y1,r)=>fillet(x0,x1,y0,y1,r,7).map(p=>XY(...p));
  const wells=[1.534,2.27];
  const skin=new T.Shape(outline(1.307,2.349,-.139,.139,.032));
  function loop(x,w,h,z,r,n=6){return fillet(x-w/2,x+w/2,-h/2,h/2,r,n).map(([x,y])=>V(x,y,z))}
  // A proper rolled perimeter, rather than a slab intersecting the two wells.
  const boundary=seq(0,31,31);
  const levels=[[0,0],[.006,-.001],[.012,-.006],[.016,-.013],[.017,-.025],[.017,-.066],[.015,-.075],[.011,-.081],[0,-.087]];
  const rolls=levels.map(([d,z])=>loop(1.828,1.042+2*d,.278+2*d,z,.032+d,7));
  grid(cover,'Console roll',trim,[...boundary,0],seq(0,rolls.length-1,rolls.length-1),(i,j)=>rolls[j][i],true);
  flat(cover,trim,rolls.at(-1).map(p=>[p.x,p.y]),-.0869);
  for(const x of wells) {
    const outer=outline(x-.056,x+.056,-.119,.119,.054);
    skin.holes.push(new T.Path(outer));
    const r=outer.length;
    const lips=[[.112,.238,0,.054],[.109,.235,-.001,.052],[.106,.232,-.004,.051],[.104,.23,-.006,.05],[.103,.225,-.015,.05],[.097,.213,-.064,.047],[.089,.209,-.071,.044]];
    const loops=lips.map(([w,h,d,c])=>loop(x,w,h,d,c,7));
    const band=(m,j0,j1)=>grid(cover,'Twin cup well',m,seq(0,r,r),seq(j0,j1,j1-j0),(i,j)=>loops[j][i%r]);
    band(edge,0,2);band(saddle,2,6);
    flat(cover,shade,loops[6].map(p=>[p.x,p.y]),-.071);
    for(const k of [-1,1]){
      dot(cover,upper,x,.057*k,.043,-.0707,38);
      for(const r of [.036,.039]){
        const ring=mesh(cover,'Grip ring',shade,new T.TorusGeometry(r,.00066,5,38));
        ring.position.set(x,.057*k,-.0704);
      }
      for(const a of [0,PI/2*k,PI]){
        const u=group(cover,'Cup spring');
        u.position.set(x+.046*cos(a),k*.058+.046*sin(a),-.032);
        u.rotation.z=a;
        B(u,'Sleeve',edge,.0035,0,-.0002,.010,.019,.037,.0048,3).rotation.y=-.115;
        B(u,'Spring grip',trim,0,0,0,.015,.016,.034,.0073,2).rotation.y=-.255;
      }
    }
    grid(cover,'Partition',saddle,seq(-.049,.049,29),seq(-PI/2,PI/2,24),(u,a)=>{
      const flare=.005+.025*(u/.05)**4;
      return V(x+u,flare*sin(a),-.071+.057*pow(Math.max(0,cos(a)),.32));
    });
  }
  skin.holes.push(new T.Path(outline(1.61,1.812,-.1205,.1205,.022)));
  mesh(cover,'Upper leather',trim,new T.ShapeGeometry(skin,4));
  // Veneer shutter and pull above the forward cup tray.
  rect(cover,edge,1.421,0,.096,.235,.012,.0007);
  rect(cover,ash,1.421,0,.091,.23,.01,.001);
  B(cover,'Shutter pull',edge,1.408,0,.004,.016,.171,.006,.003,2);
  B(cover,'Shutter inlay',alloy,1.408,0,.007,.013,.114,.003,.00145);
  const tray=group(cover,'Qi tray');
  tray.position.x=1.711;
  surround(tray,'Tray bezel',edge,.202,.241,.022,[[0,0],[.0006,.00034],[.0018,.00042],[.0028,-.0001],[.0035,-.001]]);
  surround(tray,'Liner',upper,.202,.241,.022,[[.0035,-.001],[.0049,-.0075],[.0058,-.0088],[.008,-.0096]]);
  rect(tray,shade,0,0,.186,.225,.014,-.0096,9);
  B(tray,'Phone separator',shade,0,0,-.009,.146,.004,.003,.0015,2);
  for(const y of [-.056,.056]){
    B(tray,'Soft lip',upper,.079,y,-.009,.003,.063,.002,.001);
    const icon=group(tray,'Charging emblem');
    icon.position.set(0,y,-.00937);
    icon.rotation.z=PI/2;
    for(let i=1;i<=3;i++)line(icon,upper,seq(-.71,.71,10).map(a=>[sin(a)*i*.0036,cos(a)*i*.0036-.006]),.0008,0);
    dot(icon,upper,0,-.006,.0011,0,12);
  }
  rect(cover,edge,1.839,0,.021,.05,.008,.0006);
  rect(cover,trim,1.839,0,.017,.046,.007,.0012);
  // Padded split armrest.
  B(bridge,'Lid recess',edge,2.037,.878,0,.337,.031,.301,.014,3);
  for(const k of [-1,1]){
    B(bridge,'Armrest',trim,2.037,.891,k*.078,.334,.043,.154,.019,4);
    const outer=seq(1.887,2.187,24).map(x=>V(x,.909,k*.146));
    strand(bridge,'Piping',saddle,outer,.00095);
  }
  B(bridge,'Storage foot',upper,2.093,.474,0,.502,.086,.291,.032,3);
  B(bridge,'Cooler housing',saddle,2.087,.639,0,.503,.324,.305,.039,4);
  B(bridge,'Console lower trim',trim,2.107,.723,0,.459,.171,.307,.034,3);
  B(bridge,'Undertray',saddle,1.588,.465,0,.56,.061,.309,.029,3);
  B(bridge,'Storage mat',shade,1.588,.492,0,.49,.012,.258,.006);
  for(const k of [-1,1]){
    B(bridge,'Foot light',amber,1.601,.803,k*.091,.39,.006,.006,.003);
    B(bridge,'Tray guard',saddle,1.577,.498,k*.142,.514,.032,.022,.011,3);
  }
  batch(bridge);
}
function rearControls(parent){
  const g=group(parent,'Rear climate and refrigerator');
  B(g,'Cooler gasket',edge,2.337,.592,0,.023,.241,.28,.011,3);
  B(g,'Refrigerator drawer',trim,2.347,.591,0,.026,.234,.275,.012,4);
  B(g,'Cooler pull',edge,2.36,.694,0,.002,.012,.103,.001);
  B(g,'Cooler pull insert',alloy,2.361,.696,0,.002,.006,.101,.001);
  const face=panel(g,'Rear touchscreen',V(2.359,.761,0),.136);
  B(face,'Display shell',trim,0,0,-.012,.299,.112,.035,.016,4);
  rect(face,edge,0,0,.269,.092,.019,.006);
  rect(face,bevel,0,0,.265,.088,.017,.0066);
  rect(face,ink,0,-.008,.253,.060,.011,.007);
  rect(face,black,0,.031,.238,.014,.006,.0071);
  rect(face,alloy,0,.031,.228,.002,.00092,.0074);
  caption(face,snow,'22.0',0,-.004,.012,.00748,'center');
  dot(face,snow,.018,.003,.0014,.00752);
  caption(face,cyan,'AUTO',0,-.024,.005,.00754,'center');
  caption(face,snow,'4 C',.099,-.008,.008,.00749,'center');
  caption(face,muted,'COOL',.099,-.023,.004,.00748,'center');
  for(const k of [-1,1]){
    line(face,k<0?water:apricot,[[.031*k,.002],[.036*k,-.003],[.031*k,-.008]],.002,.00744);
    dot(face,steel,.058*k,-.008,.015,.00742);
    line(face,snow,[[.058*k-.006,-.003],[.058*k-.005,-.012],[.058*k+.005,-.012]],.0014,.00777,true);
    for(let j=0;j<3;j++)dot(face,k>0?apricot:water,.058*k-.004+.004*j,-.006,.00095,.00778);
  }
  const q=-.098;
  dot(face,steel,q,-.008,.013,.0074);
  for(let i=0;i<4;i++)dot(face,snow,q+.005*cos(i*PI/2),-.008+.005*sin(i*PI/2),.003,.00768);
  dot(face,steel,q,-.008,.003,.00792);
  batch(g);
}
function mirror(parent){
  const g=group(parent,'Digital rear-view mirror');
  const support=group(g,'Camera console');
  support.position.set(1.695,1.648,0);support.rotation.z=.294;
  B(support,'Glass mount',black,-.036,.018,0,.213,.048,.224,.022,4);
  B(support,'Console',trim,.057,.024,0,.218,.068,.255,.031,4);
  B(support,'Lighting cluster',bevel,.055,-.012,0,.126,.022,.217,.01,4);
  B(support,'Diffuser',saddle,.075,-.024,0,.055,.006,.2,.003);
  B(support,'Emergency control',bevel,.075,-.028,0,.024,.005,.161,.002);
  const hazard=panel(support,'Hazard key',V(.075,-.031,0),-PI/2);
  line(hazard,red,[[-.006,-.004],[0,.005],[.006,-.004],[-.006,-.004]],.0013,0,true);
  const lens=panel(support,'Driver camera',V(.016,-.027,0),-.77);
  B(lens,'Shroud',black,0,0,-.002,.024,.024,.017,.006,2);
  dot(lens,edge,0,0,.009,.007);dot(lens,glass,0,0,.006,.0077);dot(lens,cavity,0,0,.003,.008);
  strand(g,'Mirror stalk',black,[V(1.603,1.64,0),V(1.624,1.578,0),V(1.693,1.542,0)],.015,false,16);
  const ref=panel(g,'Digital display',V(1.71,1.535,0),-.156);ref.rotateY(-.079);
  B(ref,'Rear-view housing',black,0,0,-.014,.248,.068,.029,.014,5);
  rect(ref,edge,0,0,.247,.067,.014,.0008,8);
  rect(ref,bevel,0,0,.244,.064,.013,.0014,8);
  rect(ref,glass,0,0,.236,.056,.01,.002,8);
  batch(g);
}
export function cockpit(root) {
  const g=group(root,'Front cabin');
  dash(g);screen(g);steering(g);pedals(g);consoleBridge(g);rearControls(g);mirror(g);
  return g;
}
