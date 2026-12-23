// A10 • 燕麦灰座舱。以座椅基准点及仪表板固定点定位，车头指向负 X，单位米。
import * as T from 'three';
import {windowPoint,edges} from './surfaces.mjs';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {Font} from 'three/addons/loaders/FontLoader.js';
import type from 'three/examples/fonts/helvetiker_regular.typeface.json' with {type:'json'};
import {V, pbr, group, mesh, box, grid, seq, mix, step, PI, sin, cos, abs, fillet, strand} from './geometry.mjs';
const {min,max,pow}=Math,TAU=2*PI;
const font=new Font(type);

// Preserve complete, named assemblies for editing. Combining each material
// inside a single seat avoids a separate draw call per stitch or button.
function batch(g){
  const stacks=new Map();
  function add(part,base){
    part.updateMatrix();
    const xf=base.clone().multiply(part.matrix);
    if(part.isMesh){
      const src=part.geometry;
      const geo=(src.index?src:mergeVertices(src,1e-6)).applyMatrix4(xf);
      const m=part.material;
      if(!stacks.has(m))stacks.set(m,[]);
      stacks.get(m).push(geo);
    }
    for(const p of part.children)add(p,xf);
  }
  for(const p of g.children)add(p,new T.Matrix4());
  g.clear();
  for(const [m,parts] of stacks){
    const combined=mergeGeometries(parts);
    mesh(g,g.name+' / '+m.name.split(' • ').at(-1),m,combined);
  }
}

export function cabin(root,spec,layout){
  const {W,floor,belt:waist,rows,cabinFront,cabinBack,roofY,axles=[],R=.35}=layout;
  const side=spec.steering==='right'?-1:1;
  const color=new T.Color(spec.interior??'#c8b8a5');
  const tint=(f)=>color.clone().multiplyScalar(f);
  const light=(name,c,k=.45)=>pbr('Interface • '+name,c,0,.35,{emissive:c,emissiveIntensity:k,clearcoat:.38,clearcoatRoughness:.15});
  const leather = pbr('Seat • Nappa',color,0,.51);
  const perforated = pbr('Seat • Perforated upholstery',tint(1.025),0,.58);
  const suede = pbr('Seat • Suede cushion',tint(.94),0,.78);
  const shell = pbr('Seat • Warm taupe shell trim',tint(.65),.02,.45);
  const welt = pbr('Seat • Contrast stitching',tint(.55),0,.68);
  const seam = pbr('Seat • Sewn recess',tint(.37),0,.78);
  const thread = pbr('Seat • Thread',tint(.90).lerp(new T.Color(0xfaf3ea),.27),0,.55);
  const base = pbr('Seat • Pedestal',0x30303a,0,.58);
  const web = pbr('Seat • Woven webbing',0x41414b,0,.65);
  const selvage = pbr('Seat • Belt edging',0x30313c,0,.71);
  const warp = pbr('Seat • Warp yarn',0x525261,0,.58);
  const steel = pbr('Seat • Satin aluminium',0xccbeb0,.81,.28);
  const garnet = pbr('Seat • Belt release',0xac3025,0,.42);
  const trim=leather, saddle=shell,alloy=steel;
  const shade=pbr('Cockpit • Cocoa felt',0x373431,0,.86);
  const blush=pbr('Cockpit • Pale champagne',0xdad1bf,.77,.245);
  const upper=pbr('Cockpit • Espresso pad',0x545867,.02,.58);
  const wheelWrap=pbr('Cockpit • Espresso Nappa wheel',0x363944,0,.52);
  const satin=pbr('Cockpit • Satin champagne rim',0xe6dfd4,.64,.235);
  const hardKey=pbr('Cockpit • Rocker ceramic',0xb5aca1,.38,.36);
  const edge=pbr('Cockpit • Smoked nickel',0x938e89,.72,.32);
  const black=pbr('Cockpit • Rubber',0x171718,.025,.63);
  const bevel=pbr('Cockpit • Black ceramic',0x100f11,.21,.18,{clearcoat:.42});
  const cavity=pbr('Cockpit • Recesses',0x050507,0,.88);
  const mint=light('IP Bar • ice',0x53efd3,.88);
  const floorMat=pbr('Woven carpet',0x252323,0,.93);
  function part(g,m,x,y,z,w,h,d,r=0,n=1) {
    return box(g,'Part',m,V(x,y,z),w,h,d,Math.min(r,.485*Math.min(w,h,d)),r>.019?Math.max(n,3):n);
  }
  function frame(g,x,y,z,angle=0,name='Frame') {
    const f=group(g,name); f.position.set(x,y,z); f.rotation.z=angle; return f;
  }
  function cord(g,m,p,r=.0011,closed=false,n=p.length) {
    const curve=new T.CatmullRomCurve3(p,closed);
    return mesh(g,'Piping',m,new T.TubeGeometry(curve,n,r,5,closed));
  }
  // Individually laid, slightly domed saddle stitches. Interpolate the actual
  // mesh edges so that the thread never crosses through the rolled panel.
  function stitches(g,points,dir,stepLength=.0062){
    const p=[],idx=[];
    for(let j=1;j<points.length;j++) {
      const a=points[j-1],b=points[j],n=Math.max(1,Math.round(a.distanceTo(b)/stepLength));
      const cross=b.clone().sub(a).cross(dir).normalize().multiplyScalar(.00048);
      for(let k=0;k<n;k++){
        const start=p.length/3;
        for(const t of [.12,.86]){
          const q=a.clone().lerp(b,(k+t)/n);
          p.push(...q.clone().sub(cross).toArray(),...q.clone().addScaledVector(dir,.00072).toArray(),...q.add(cross).toArray());
        }
        for(const x of [start,start+1])idx.push(x,x+3,x+1,x+1,x+3,x+4);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(idx);geo.computeVertexNormals();mesh(g,'Saddle stitching',thread,geo);
  }

  // Nine sections across each rolled bolster, joined by the centre pad.
  // Top and bottom edges turn into the rear shell instead of ending flat.
  function cushion(g,w,h,d,{kind='back',wing=.061,dart=.66}={}){
    const back=kind==='back';
    const front=back&&h>.63;
    const bench=w<.463;
    const middle=w<.41;
    const span=t=>bench ?
      w*.5*(1-.014*cos(2*PI*t)-.037*(1-step(-.035,.116,t))-.045*step(.859,1.036,t)) :
      (front?1-.457*step(.581,.927,t):1)*w*.5*(1-(back ? .052 : .028)*cos(t*PI*2)-.090*(1-step(-.035,.105,t))-.133*step(.854,1.036,t));
    const crown=t=>.031*(1-step(-.01,.084,t)+step(.913,1.015,t));
    // The lower lumbar band is finer-grained. Its seam turns into the side roll.
    const inset=t=>middle ? .864-.09*step(.86,1,t) :
      back ? dart-.033*sin(PI*t)+.044*step(.48,.65,t)-.12*step(.826,.988,t)-.056*(1-step(0,.129,t)) :
      dart+.062*(1-step(.17,.47,t))-.077*(1-step(0,.096,t))-.054*step(.54,.73,t);
    const cut=back?(front?.286:.389):.64;
    const scallop=u=>.0058*abs(u)**3;
    const arris=(u,t)=>(back ? 1:-1)*scallop(u)*(1-step(.02,.128,abs(t-cut)));
    const face=(u,t)=>{
      const curve=back ? .031*sin(PI*t)+.016*sin(PI*2*t):.017*sin(PI*t)+.009*sin(PI*2*t);
      const round=crown(t)*.87;
      const divide=.0038*(1-step(.0,.017,abs(t-cut)))+.0024*step(.94,1,abs(u));
      const bladder=(middle?.004:.009)*sin(PI*t)**.55*(1-u*u);
      const relief=!middle?.0037*step(.54,.91,abs(u))*(1-step(.89,1,abs(u)))*sin(PI*t):0;
      const x=(front?-.032*step(.64,.94,t):0)-d*.5-curve-.017*u*u+round+divide+(back ? .002 : .005)*step(.82,1,abs(u))-.0055*sin(PI*t)*(1-u*u);
      return V(x-bladder+relief,t*h+arris(u,t),span(t)*inset(t)*u);
    };
    const levels=[0,.007,.017,.034,.055,.075,.105,.135,.155,.19,.25,.32,.39,.46,.53,.59,.615,.622,.63,.65,.72,.79,.856,.882,.91,.931,.945,.967,.983,.993,1];
    levels.push(...[.022,.095,.16,.215,.306,.375,.44,.50,.565,.675,.753,.815,.875,.955,.974,cut-.022,cut-.008,cut,cut+.008,cut+.022].filter(t=>!levels.includes(t)));
    levels.sort((a,b)=>a-b);
    for(const i of [0,1]){
      const mat=w<.41?leather:((back?i:!i)?perforated:suede);
      grid(g,'Padded centre',mat,seq(-1,1,22),levels.filter(t=>i?t>=cut:t<=cut),face);
    }
    const join=(side,t,f)=>{
      const outer=span(t),p=face(side,t),amp=wing*(.12+.88*sin(PI*t)**.67)*(back?1-.63*step(.63,.94,t):1);
      const z=mix(p.z,side*outer,f);
      const roll=sin(f*PI*.906)**.85;
      return V(p.x-(amp+.006)*roll+.029*step(.686,1,f),t*h+arris(1,t)*(1-step(0,.92,f)),z);
    };
    const curve=(side,t,k)=>{
      const p=join(side,t,1),z=span(t);
      if(k<=1)return join(side,t,k);
      const round=.017*(1-step(0,.073,t)+step(.92,1,t));
      const rear=d*.5-round-(front?.028*step(.72,.948,t):0);
      const [x,width]=[[mix(p.x,rear,.20),z+.0032],[mix(p.x,rear,.52),z+.004],[mix(p.x,rear,.89),z-.002],[rear,z-.018],[rear+.001,0]][k-2];
      return V(x,p.y,width*side);
    };
    for(const s of [-1,1]){
      const a=[0,.06,.15,.26,.39,.53,.65,.74,.803,.855,.92,.975,1,2,3,4,5,6];
      const shape=(k,t)=>curve(s,t,k);
      grid(g,'Rolled bolster',leather,a.slice(0,10),levels,shape,s<0);
      grid(g,'Outer band',leather,a.slice(9),levels,shape,s<0);
      cord(g,welt,levels.map(t=>face(s,t)),.00165,false,47);
      cord(g,welt,levels.map(t=>join(s,t,.855)),.00128,false,52);
      cord(g,seam,levels.map(t=>curve(s,t,3)),.00113,false,42);
      stitches(g,levels.slice(3,-3).map(t=>join(s,t,.803)),V(-.81,0,s*.58));
    }
    // Full-width padded end cap. Use the very same boundary vertices as
    // both sides to avoid a flat spot at the centre of the leather roll.
    for(const end of [0,1]){
      const ks=[.06,.15,.26,.39,.53,.65,.74,.803,.855,.92,.975,1,2,3,4,5];
      const points=[...seq(-1,1,22).map(u=>face(u,end)),
        ...ks.map(k=>curve(1,end,k)),curve(1,end,6),
        ...ks.reverse().map(k=>curve(-1,end,k))];
      const center=V(0,end*h,0);
      const sign=end?1:-1,extent=back ? .019 : .022;
      // Wide rolled front edge. A superelliptic profile keeps the seat edge
      // almost cylindrical across the pad instead of pulling it to a point.
      const p=[...center.clone().add(V(0,sign*extent,0)).toArray()],idx=[];
      const count=points.length;
      for(const size of [.12,.254,.412,.571,.729,.85,.92,.967,.991,1]){
        const start=p.length/3,shift=sign*extent*Math.sqrt(1-size**4);
        points.forEach((v,i)=>{
          p.push(...center.clone().lerp(v,size).add(V(0,shift,0)).toArray());
          const b=start+i,c=start+(i+1)%count;
          if(start===1)idx.push(0,b,c);
          else idx.push(b-count,b,c,c,c-count,b-count);
        });
      }
      if(!end)idx.reverse();
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();
      // Average the end-ring and side-face normals for a continuous roll.
      const ringStart=1+9*points.length;
      const normals=geo.attributes.normal;
      const boundary=new Map();
      const key=p=>p.toArray().map(v=>v.toFixed(6)).join(',');
      points.forEach((q,i)=>boundary.set(key(q),ringStart+i));
      for(const piece of g.children){
        if(!['Padded centre','Rolled bolster','Outer band'].includes(piece.name))continue;
        const attr=piece.geometry.attributes;
        for(let i=0;i<attr.position.count;i++){
          if(Math.abs(attr.position.getY(i)-end*h)>1e-6)continue;
          const j=boundary.get(key(V().fromBufferAttribute(attr.position,i)));
          if(j===undefined)continue;
          const n=V().fromBufferAttribute(normals,j).add(V().fromBufferAttribute(attr.normal,i)).normalize();
          normals.setXYZ(j,n.x,n.y,n.z);
          attr.normal.setXYZ(i,n.x,n.y,n.z);
        }
      }
      mesh(g,'Seat end',leather,geo);
    }
    for(const t of [cut]){
      cord(g,seam,seq(-1,1,22).map(u=>face(u,t).add(V(-.001,0,0))),.00092);
      const hem=seq(-1,1,22).map(u=>face(u,t+(back?.008:-.008)).add(V(-.00034,0,0)));
      stitches(g,hem,V(-1,0,0),.0053);
      if(!middle){
        // A10 upholstery has a short curved dart from either bolster into
        // the smooth lower panel. Roll a stitched edge along the same surface.
        for(const s of [-1,1]){
          const wave=u=>join(s,t+(back?-1:1)*u*.127,.026+.581*step(0,1,u));
          const path=seq(0,1,17).map(v=>wave(v).add(V(-.00094,0,0)));
          cord(g,welt,path,.00114);
          stitches(g,path.map(p=>p.clone().add(V(-.00028,.0031,0))),V(-1,0,0),.0051);
        }
      }
      if(!back){
        const line=seq(-1,1,22).map(u=>face(u,.055));
        cord(g,welt,line,.00137);
        stitches(g,line.map(p=>p.clone().add(V(-.001,.0019,0))),V(-1,0,0),.0048);
      }
    }
  }

  // Shaped head restraint. A rolled seam loops around the
  // squircle section just below the embroidered face.
  function head(back,z,y,w,h){
    const front=h>.213;
    const f=frame(back,front?-.059:.008,y,z,.088);
    if(!front)for(const s of [-1,1])part(f,steel,.004,-h*.54,s*w*.186,.015,.061,.014,.006);
    const sp=(x,p)=>Math.sign(x)*abs(x)**p;
    function pad(x0,thick,height,width,material,pillow){
      const pos=(x,a)=>{
        const m=(1-abs(x)**(pillow?2.68:3.1))**.32;
        const y=sp(sin(a),.609)*height*.5*m;
        const z=sp(cos(a),.594)*width*.5*m*(1-.114*y/height);
        return V(x0+x*thick*.5+(pillow?-.011 : .001)*(z/width*2)**2,y,z);
      };
      const rings=[-.999999,-.995,-.977,-.938,-.865,-.75,-.66,-.56,-.42,-.26,0,.34,.62,.79,.925,.978,.999999];
      grid(f,'Pillow',material,seq(0,PI*2,pillow?72:40),rings,(a,x)=>pos(x,a),true);
      for(const s of [-1,1]){
        const cap=mesh(f,'End',material,new T.CircleGeometry(1,20));
        cap.scale.set(height*.021,width*.022,1);
        cap.rotation.y=s*PI/2;
        cap.position.x=x0+s*thick*.5;
      }
      const rim=seq(0,2*PI,pillow?72:40);
      cord(f,pillow?welt:seam,rim.slice(0,-1).map(a=>pos(pillow?-.56:0,a)),pillow ? .0018 : .0017,true,rim.length-1);
      if(pillow)stitches(f,rim.map(a=>pos(-.66,a)),V(-1,0,0),.0053);
    }
    pad(0,.122,h*.955,w,leather,false);
    pad(front?-.049:-.052,front?.059:.068,h,w*.943,leather,true);
  }

  function buckle(g,x,y,z){
    const b=frame(g,x,y,z,.27);
    part(b,web,0,-.036,0,.041,.117,.034,.011);
    part(b,shell,0,0,0,.062,.069,.043,.009);
    part(b,black,0,.031,0,.054,.01,.035,.004);
    part(b,garnet,0,.037,0,.043,.005,.018,.002);
  }

  function belt(g,back,s){
    const guide=V(-.083,.523,.201*s);
    part(back,shell,guide.x,guide.y,guide.z,.049,.031,.069,.012);
    part(back,web,guide.x-.021,guide.y,guide.z,.013,.02,.051,.005);
    const basis=new T.Matrix4().makeRotationZ(back.rotation.z).setPosition(back.position);
    const points=[V(-.109,.523,.201*s), V(-.135,.46,.203*s), V(-.156,.34,.204*s),
      V(-.162,.19,.205*s),V(-.149,.083,.211*s)].map(p=>p.applyMatrix4(basis));
    points.push(V(.017,.001,.235*s),V(.011,-.073,.237*s));
    const path=new T.CatmullRomCurve3(points);
    const ribbon=(u,t)=>{
      const p=path.getPoint(t),a=t*1.1;
      return p.add(V(-.046*(u-.5)*sin(a)-.0011*sin(PI*u),0,s*.046*(u-.5)*cos(a)));
    };
    for(const [l,r,m] of [[0,.039,selvage],[.039,.131,warp],[.131,.155,web],[.155,.183,warp],[.183,.818,web],[.818,.846,warp],[.846,.867,web],[.867,.961,warp],[.961,1,selvage]])
      grid(g,'Seatbelt',m,m===web?4:1,28,(u,t)=>ribbon(mix(l,r,u),t),s>0);
    const mid=path.getPoint(.492);
    part(g,selvage,mid.x,mid.y,mid.z,.024,.039,.055,.009,2).rotation.z=-.095;
    part(g,base,mid.x-.011,mid.y+.002,mid.z,.006,.024,.042,.003,2);
    part(g,black,mid.x-.014,mid.y+.002,mid.z,.002,.003,.032,.001);
    part(g,steel,mid.x-.006,mid.y-.026,mid.z,.006,.025,.025,.002);
  }

  const B=(g,n,m,x,y,z,w,h,d,r=.003,s=1)=>box(g,n,m,V(x,y,z),w,h,d,min(.476*min(w,h,d),r),s);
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
  // Lofts in front-panel coordinates. The radii of a machined recess stay
  // independent from the depth, unlike a uniformly bevelled rectangular box.
  function surround(g,name,m,w,h,r,profile) {
    const loops=profile.map(([d,z])=>fillet(-w/2+d,w/2-d,-h/2+d,h/2-d,r-d,7).map(([x,y])=>V(x,y,z)));
    grid(g,name,m,seq(0,32,32),seq(0,profile.length-1,profile.length-1),(i,j)=>loops[j][i%32]);
  }

  // An oblong leather wheel with a flat lower section and a pair of inset controls.
  function steering(parent,x0,y0,z0,scale,length) {
    const wheel=panel(parent,'Steering wheel',V(x0,y0,z0),.385);
    const column=panel(parent,'Column and selectors',V(x0,y0,z0),.385);
    column.scale.setScalar(scale);wheel.scale.setScalar(scale);
    B(column,'Steering column',upper,0,0,-.093-length*.5,.142,.132,length,.049,4);
    B(column,'Boot',black,0,0,-.12,.132,.12,.068,.031,3);
    disk(column,'Collar',edge,V(0,0,-.089),.057,.03);
    disk(column,'Steering shaft',upper,V(0,0,-.066),.053,.041);
    for(const k of [-1,1]){
      const stem=group(column,k===1?'Gear selector':'Combination switch');
      stem.position.set(k*.054,.007,-.116);
      stem.rotation.y=-k*.19;stem.rotation.z=k*.067;
      B(stem,'Lever',upper,k*.058,0,0,.121,.031,.034,.015,3);
      B(stem,'End stop',steel,k*.122,0,0,.036,.031,.034,.0154,4);
      disk(stem,'Control ring',edge,V(k*.111,0,0),.01585,.0014,'x');
      if(k>0) {
        for(const [n,letter] of [...'RNDA'].entries())caption(stem,steel,letter,.083,.0078-n*.0052,.00335,.01734,'center');
        caption(stem,steel,'P',.093,.0007,.004,.01734,'center');
        flat(stem,black,[[.097,.0007],[.099,.0023],[.099,-.0009]],.01734);
      } else {
        caption(stem,steel,'AUTO',-.083,.0015,.004,.01735,'center');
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
    for(const [color,a,b] of [[wheelWrap,PI,TAU+1.483],[trim,1.483,PI]])grid(wheel,'Nappa rim',color,seq(0,TAU,112),seq(a,b,16),rim);
    for(const phi of [1.483,PI]){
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
      key.position.set(.113,.0065,.0202);
      key.rotation.z=.031;
      // The two thumb rocks sit inside circular, satin-faced wells.
      const rock=(a,r,h)=>V(.001+.0095*r*cos(a),.0095*r*sin(a),h);
      surround(key,'Bright reveal',satin,.071,.056,.016,[[0,-.008],[0,-.001],[.0005,.0001],[.001,.0007],[.0015,.0008],[.0025,.0001]]);
      rect(key,saddle,0,0,.067,.052,.014,.00013,8);
      surround(key,'Thumb pad',trim,.064,.046,.014,[[0,.0001],[.0003,.0007],[.001,.0012],[.002,.00145]]);
      rect(key,trim,0,0,.060,.042,.012,.00145,8);
      dot(key,black,.001,0,.00972,.00166,32);
      grid(key,'Thumb roller rim',edge,seq(0,TAU,32),[[.98,.00162],[.96,.0024],[.895,.00268],[.834,.0023]],(a,[r,z])=>rock(a,r,z));
      disk(key,'Thumb roller',hardKey,V(.001,0,.0021),.00825,.0017);
      rect(key,edge,.001,0,.0049,.0161,.0018,.00302);
      B(key,'Knurled bar',satin,.001,0,.004,.0034,.015,.0028,.0012,3);
      for(const y of seq(-.006,.006,9))rect(key,edge,.001,y,.00286,.00034,0,.00542);
      B(p,'Lower switch',wheelWrap,.111,-.030,-.001,.045,.019,.03,.008,3);
      B(p,'Accent',edge,.11,-.035,.013,.035,.003,.003,.0012,2);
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
      const u=signed(cos(t),.594),v=signed(sin(t),.557);
      return V((.082+.002*v-.018*step(-.12,-1,v))*s*u,(-.009+.067*v)*s,z);
    };
    const cover=(m,name,sections)=>grid(wheel,name,m,seq(0,TAU,72),sections,(t,[s,z])=>shape(t,s,z));
    cover(upper,'Airbag backing',[[.64,-.059],[.78,-.055],[.92,-.042],[1,-.023],[1.022,-.01],[1.025,.012],[1.013,.022]]);
    cover(edge,'Airbag ferrule',[[1.017,.018],[1.014,.022],[1.008,.024],[.98,.025]]);
    cover(trim,'Nappa horn pad',[[.997,.023],[.988,.025],[.974,.028],[.95,.0304],[.923,.0315],[.871,.0328],[.77,.0343],[.596,.0356],[.41,.0365],[.17,.037],[.012,.0372]]);
    dot(wheel,trim,0,0,.00155,.03719);
    caption(wheel,saddle,'AIRBAG',0,-.044,.0038,.0365,'center');

    // Lower satin bridge sweeps from the horn surround to the thumb rests.
    for(const k of [-1,1]){
      const path=seq(0,1,35).map(t=>V(k*.155*t,-.081+.066*t**2.25,.024-.012*t+.004*sin(PI*t)));
      strand(wheel,'Horn rim',satin,path,.00225);
      grid(wheel,'Lower spoke',satin,seq(0,1,35),seq(0,1,8),(t,u)=>{
        const v=path[Math.round(35*t)].clone();
        v.y+=u*(.012+.022*sin(PI*t));
        v.z+=.004*sin(Math.PI*u)-u*.012;
        return v;
      });
    }
    const logo=group(wheel,'Leapmotor');
    logo.position.set(0,.005,.0378);
    const logoFoil=pbr('Cockpit • Emblem',0xfff9ed,.81,.153,{clearcoat:.44,clearcoatRoughness:.082});
    for(const shape of [
      [[-18,12],[-11,16],[-11,-4],[-6,-7],[-6,-15],[-18,-8]],
      [[-3,21],[0,23],[18,12],[18,-8],[6,-15],[6,-7],[11,-4],[11,8],[3,13],[3,-18],[0,-20],[-3,-18]]
    ]){
      const geo=new T.ExtrudeGeometry(new T.Shape(shape.map(([x,y])=>XY(x*.001,y*.001))),{depth:.001,bevelSize:.00043,bevelThickness:.00025,bevelSegments:2});
      mesh(logo,'Polished insignia',logoFoil,geo);
    }
    batch(column);batch(wheel);
  }

  function consoleBridge(){
    const g=group(root,'Centre console');
    const x=-.312,top=.798;
    const tray=frame(g,x,top,0,0,'Cup wells and phone tray');
    tray.rotation.x=-PI/2;
    const outline=fillet(-.39,.39,-.108,.108,.036,9);
    const skin=new T.Shape(outline.map(p=>XY(...p)));
    surround(tray,'Turnover',trim,.78,.216,.036,[[.002,-.086],[-.004,-.082],[-.008,-.069],[-.008,-.016],[-.006,-.005],[-.003,-.001],[0,0]]);
    for(const q of [-.272,-.174]){
      const well=frame(tray,q,.049,0,0);
      const opening=new T.Path();
      opening.absarc(q,.049,.043,0,TAU,true); skin.holes.push(opening);
      grid(well,'Turned cup lip',saddle,seq(0,TAU,48),[[.043,0],[.041,-.001],[.04,-.004],[.037,-.066],[.034,-.069]],(a,[r,z])=>V(r*cos(a),r*sin(a),z));
      dot(well,suede,0,0,.034,-.069,48);
      for(const r of [.026,.029,.032]){
        const o=mesh(well,'Grip ring',saddle,new T.TorusGeometry(r,.00053,5,40));
        o.position.z=-.0688;
      }
    }
    mesh(tray,'Upper leather',trim,new T.ShapeGeometry(skin,24));
    const bin=frame(tray,-.223,0,.001);
    surround(bin,'Rolled border',trim,.196,.201,.026,[[0,-.001],[.002,.003],[.005,.004],[.008,.002],[.01,-.001]]);
    rect(bin,suede,0,-.044,.166,.081,.015,.0001);
    for(let j=-16;j<=16;j++)rect(bin,trim,j*.00445,-.044,.0008,.071,.001,.0005);
    B(g,'Padded deck',saddle,x,.711,0,.78,.015,.218,.007,2);
    B(g,'Underpass',trim,-.305,.381,0,.756,.168,.216,.038,3);
    B(g,'Storage mat',upper,-.464,.466,0,.368,.009,.201,.004);
    for(const sign of [-1,1])B(g,'Lower lip',saddle,-.463,.468,.103*sign,.381,.035,.015,.007,3);
    B(g,'Rear console',saddle,-.093,.553,0,.361,.413,.223,.035,3);
    B(g,'Lid seam',welt,-.091,.801,0,.324,.022,.218,.01,2);
    B(g,'Padded lid',trim,-.091,.822,0,.338,.061,.228,.029,5);
    for(const sign of [-1,1])stitches(g,[V(-.227,.847,.1*sign),V(.048,.847,.1*sign)],V(0,.86,.4*sign));
    const pocket=panel(g,'Rear pocket',V(.088,.565,0));
    surround(pocket,'Surround',trim,.169,.102,.021,[[0,-.009],[0,.002],[.003,.005],[.008,.004],[.011,.002]]);
    rect(pocket,welt,0,0,.147,.08,.01,.0018);
    rect(pocket,saddle,0,-.012,.146,.054,.01,.0022);
    batch(g);
  }

  const plan=[{x:rows[0],z:.399,sx:1},{x:rows[1],z:.419,sx:1}];
  function chair(i,k){
    const {x,z}=plan[i],bench=i===1;
    const label=k>0?'L':k<0?'R':'C';
    const rise=bench?.327:.289;
    const s=frame(root,x,floor+rise,z*k,0,'Seat_'+(i+1)+'_'+label);
    s.userData={row:i+1,place:label};
    const bot=-rise;
    if(!bench){
      for(const sign of [-1,1]){
        const t=sign*.157;
        part(s,web,.009,bot+.011,t,.57,.021,.054,.006);
        part(s,black,.009,bot+.020,t,.552,.013,.031,.004);
        for(const j of [-1,1])part(s,steel,.009,bot+.021,t+j*.019,.54,.005,.006,.002);
        part(s,base,.014,bot+.037,t,.415,.046,.047,.013);
      }
      part(s,base,.013,(bot-.045)/2,0,.426,-.118-bot,.396,.025,2);
      part(s,base,.011,-.101,0,.481,.125,.494,.037,2);
      const control=frame(s,-.01,-.107,k*.248,-.037);
      part(control,black,0,0,0,.172,.049,.009,.004);
      for(const [cx,cy,w,h,a] of [[-.045,0,.062,.014,0],[.006,.003,.016,.031,-.22],[.052,0,.025,.025,0]]){
        part(control,steel,cx,cy,k*.008,w,h,.011,.005).rotation.z=a;
      }
    }else{
      if(!k){
        part(s,base,-.013,(bot-.083)/2,0,.389,-.083-bot,1.134,.025,2);
        part(s,leather,-.022,-.095,0,.47,.142,1.29,.059,4);
        part(s,leather,-.012,-.049,0,.49,.075,1.267,.036,4);
        cord(s,welt,seq(-.595,.595,48).map(q=>V(-.2572,-.087,q)),.00142);
        part(s,leather,-.008,-.034,0,.48,.088,1.25,.042,4);
      }else{
        const c=frame(s,-.126,-.089,.226*k);
        c.rotation.y=k>0?0:PI;
        surround(c,'Loop',trim,.129,.069,.019,[[0,-.007],[0,.001],[.003,.003],[.006,.002],[.009,.0001]]);
        rect(c,welt,0,0,.112,.052,.011,.0001);
        rect(c,trim,0,0,.092,.043,.008,.0005);
      }
    }
    const seat=frame(s,-.239,-.018,0,-PI/2-.058);
    const back=frame(s,.16,-.033,0,bench?-.212:-.194);
    if(bench){
      const width=k?.448:.391;
      cushion(seat,width,.472,.132,{kind:'seat',wing:k?.004:.001,dart:.777});
      cushion(back,width,.563,.127,{wing:k?.016:.004,dart:.795});
      if(k){
        for(const j of [-1,1]){
          const tab=panel(back,'Seat anchor',V(-.127,.114,.142*j));
          tab.rotateY(PI);
          rect(tab,shell,0,0,.021,.027,.003);
          rect(tab,trim,0,.001,.015,.021,.003,.001);
          dot(tab,welt,0,.004,.003,.002);
          line(tab,welt,[[-.004,.0005],[-.001,-.005],[.005,-.005]],.002,.002);
        }
      }
      if(!k){
        part(back,leather,.011,.272,0,.091,.565,1.244,.043,4);
        part(back,base,.065,.27,0,.023,.542,1.211,.011,3);
      }else head(back,0,.667,.25,.189);
      buckle(s,.086,.049,-(k||1)*.178);
      if(k)belt(s,back,k);
      else belt(s,back,-1);
    }else{
      cushion(seat,.502,.47,.124,{kind:'seat',wing:.018,dart:.719});
      cushion(back,.487,.736,.128,{wing:.045,dart:.695});
      head(back,0,.651,.235,.251);
      part(back,shell,.053,.241,0,.05,.476,.427,.024);
      part(back,leather,.069,.239,0,.034,.457,.399,.016);
      part(back,welt,.084,.057,0,.005,.003,.354,.001);
      buckle(s,.063,.054,-k*.263);
      if(k===side){
        const tray=panel(back,'Driver seat table • folded',V(.087,.376,0));
        surround(tray,'Base',trim,.389,.221,.051,[[0,-.031],[0,.003],[.004,.013],[.012,.02],[.022,.021],[.03,.018],[.033,.013]]);
        rect(tray,seam,0,0,.329,.16,.019,.012);
        surround(tray,'Tray lip',trim,.318,.15,.017,[[0,.012],[.001,.015],[.004,.018],[.008,.019]]);
        rect(tray,trim,0,0,.302,.134,.009,.019);
        rect(tray,edge,0,.093,.038,.014,.005,.0213);
        B(tray,'Flat hook',saddle,-.067,.006,.021,.079,.103,.009,.004,2);
        dot(tray,welt,-.067,.016,.025,.026);
        dot(tray,shell,-.067,.016,.022,.0265);
        B(tray,'Latch',trim,-.067,.031,.028,.055,.018,.017,.008,3);
        for(const l of [-1,1])disk(tray,'Hinge',saddle,V(.103*l,-.072,.018),.0058,.078,'x');
      }
    }
    batch(s);
  }

  function foundation(){
    const g=group(root,'Carpet and luggage floor');
    const half=W*.3265,span=cabinBack-cabinFront;
    B(g,'Floor',floorMat,cabinFront+span*.5,floor-.017,0,span,.034,half*2,.01);
    // The dark side rolls are recessed into the sill and leave room for the wheel tubs.
    for(const k of [-1,1]){
      const cut=R+(spec.shape?.archClearance??(spec.body==='sedan' ? .032 : .055))+.022;
      const a=max(cabinFront,axles.length?axles[0]+cut:cabinFront);
      const b=min(cabinBack,axles.length?axles.at(-1)-cut:cabinBack);
      if(b>a+.08){
        const side=W*.418;
        B(g,'Sill binding',floorMat,(a+b)*.5,floor-.0215,k*(half+side)*.5,b-a,.042,side-half,.007);
        for(const x of [a,b]){
          const into=x===a?1:-1;
          B(g,'Toe return',shade,x+into*.007,floor-.022,k*(half+side)*.5,.014,.059,side-half,.003);
          const lip=min(W*.44,W*.5-.12);
          B(g,'Sill return',shade,x+into*.047,floor+.003,k*((side+lip)*.5-.012),.094,.088,lip-side+.024,.017,3);
        }
      }
      const dist=rows[0]-cabinFront;
      const z=k*plan[0].z;
      const len=dist-.335;
      if(len>.15){
        B(g,'Footwell mat',shade,cabinFront+len*.5+.04,floor+.004,z,len,.007,min(.394,W*.195),.003);
      }
    }
    // Return the toe board into the side of the cabin, ahead of the pedals.
    for(const sign of [-1,1]){
      B(g,'Kick panel',base,-.85,.546,.687*sign,.242,.487,.052,.024,3);
      B(g,'Toe board',shade,-.922,.538,.639*sign,.063,.474,.164,.021,2);
    }
    const shieldH=(waist-floor)*.708;
    B(g,'Lower bulkhead',shade,cabinFront+.042,floor+shieldH*.5,0,.082,shieldH,W*.632,.026,2);
    batch(g);
  }

  // Separate illuminated surfaces allow both displays to use clear, fixed
  // artwork generated offline from the vehicle's own transparent render.
  function display(g,cluster){
    const d=group(g,cluster?'Driver instrument':'Leapmotor touch display');
    const h=cluster?.077:.201,w=cluster?.238:.34,a=w/h;
    d.scale.setScalar(h);
    const t=.017/h;
    B(d,'Back cover',black,0,0,-t*.5,a,1,t,.042,3);
    rect(d,steel,0,0,a,1,.038,.001);
    rect(d,bevel,0,0,a-.012,.987,.033,.004);
    const panel=light(cluster?'Cluster display':'Center display',0xffffff,.7);
    rect(d,panel,0,.007,a-(cluster?.236:.09),cluster?.697:.886,.016,.006,12);
  }
  function outlet(g,x,y,z,w,h,double=false){
    const p=panel(g,'Air diffuser',V(x,y,z));
    const r=h*.49;
    surround(p,'Rim',double?trim:blush,w,h,r,[[-.005,-.031],[-.005,-.004],[-.003,.001],[0,.002],[.003,.001],[.005,-.002]]);
    surround(p,'Throat',bevel,w,h,r,[[.005,-.002],[.007,-.005],[.008,-.014]]);
    rect(p,cavity,0,0,w-.016,h-.016,r-.008,-.014);
    for(const x of seq(-w*.428,w*.428,double?17:7)){
      const reach=h-.018-.009*step(.31,.43,abs(x/w));
      B(p,'Louvre',wheelWrap,x,0,-.009,.0028,reach,.009,.0007,1).rotation.y=.315;
      B(p,'Louvre edge',hardKey,x+.0017,0,-.0047,.00064,reach-.003,.0008,.0003);
    }
    surround(p,'Light edge',satin,w,h,r,[[.003,-.002],[.003,.0004],[.0037,.0007],[.0045,.0002],[.0048,-.002]]);
    B(p,'Blade',black,0,0,-.005,w-.023,.008,.009,.003,2);
    for(const k of double?[-1,1]:[0]){
      const x=k*w*.245;
      B(p,'Tab',bevel,x,0,.001,w*.35,.012,.009,.004,2);
      B(p,'Tab inlay',satin,x,.001,.006,w*.27,.0035,.003,.0014,2);
      B(p,'Release lip',satin,x,.00234,.0075,w*.256,.00061,.0005,.0002);
    }
    if(double){
      B(p,'Central divider',edge,0,0,-.003,.014,h-.011,.016,.006,3);
      B(p,'Console pip',satin,0,.012,.005,.006,.002,.001,.00045);
    }
  }

  function driverArea(){
    const g=group(root,'Instrument panel'),driver=plan[0].z*side;
    const reach=rows[0]-cabinFront, half=.722;
    const front=cabinFront-.017, rear=-.763;
    const padY=min(1.094,roofY(rear)-.067);
    const ends=[[0,-.193],[0,-.028],[.12,-.018],[.48,.001],[.74,0],[.84,-.005],[.92,-.017],[.975,-.036],[.999,-.056],[1,-.087],[.98,-.116],[.94,-.139],[.5,-.159],[0,-.193]];
    const section=(z,[u,v])=>V(mix(front,rear,u)+.028*u*(z/half)**4,padY+v-.023*(z/half)**8,z);
    grid(g,'Upper pad',upper,seq(-half,half,54),ends,section);
    for(const sign of [-1,1]){
      flat(g,upper,ends.slice(0,-1).map(point=>section(half*sign,point).toArray().slice(0,2)),half*sign);
      for(let k=0;k<3;k++)B(g,'Defroster vents',black,front+.078+.009*k,padY-.002+.001*k,.413*sign,.004,.005,.376,.002);
    }
    // Shrouded cowl, aligned with the base of the A10 windshield.
    const cowl=seq(-1,1,40);
    grid(g,'Cowl',upper,cowl,[[0,1.078],[0,1.128],[.13,1.129],[.24,1.122],[.39,1.111],[.74,1.099],[.94,1.094],[1,1.086]],(v,[t,y])=>V(mix(-1.076,-.879,t)+.021*v**4,y-.021*v**6,v*.732));
    for(const sign of [-1,1]){
      B(g,'Demister vent',black,-.984,1.108,.371*sign,.015,.004,.48,.002);
      for(let k=0;k<4;k++)B(g,'Defroster rib',upper,-.99+k*.004,1.11,.371*sign,.001,.003,.474);
      B(g,'Side return',upper,-.901,1.026,.724*sign,.256,.119,.036,.017,3);
    }
    B(g,'Glovebox',saddle,-.874,.824,0,.231,.277,1.425,.056,4);
    B(g,'Lower face',trim,-.81,.903,0,.154,.143,1.437,.049,4);
    B(g,'Fascia',hardKey,-.766,.988,0,.049,.04,1.351,.014,3);
    const bead=light('Fascia • pale metal',0xd7ccbb,.135);
    for(const y of [.971,1.005])B(g,'Brushed bead',satin,-.742,y,0,.003,.0012,1.351,.0005);
    // Fragmented vertical metallic strokes of the illuminated fascia.
    for(let i=-137;i<=137;i++){
      const y=.988+.007*sin(i*21.74),h=.002+.014*(.5+.5*sin(i*17.42));
      const strip=panel(g,'Fascia etch',V(-.7411,y,i*.004));
      rect(strip,bead,0,0,.00088,h,0);
      rect(strip,satin,.0019,.004*sin(i*1.02),.00089,.0018,0);
    }
    const glove=panel(g,'Glove compartment',V(-.756,.771,-.484),.093);
    surround(glove,'Glovebox seam',welt,.458,.122,.026,[[0,-.014],[0,.003],[.002,.004],[.004,.002]]);
    rect(glove,saddle,0,0,.451,.115,.023,.0028);
    rect(glove,welt,0,.017,.103,.028,.013,.0031);
    B(glove,'Handle',trim,0,.019,.004,.093,.018,.009,.004,2);
    rect(glove,black,0,.008,.082,.002,.001,.0087);
    rect(glove,satin,0,.0116,.078,.0011,.0005,.0088);
    const sensor=panel(g,'Temperature sensor',V(-.730,.844,.182));
    dot(sensor,edge,0,0,.0132,.002);
    dot(sensor,black,0,0,.0115,.0023);
    for(let j=-2;j<=2;j++)rect(sensor,hardKey,0,j*.0032,.020-abs(j)*.0022,.001,.0005,.0027);
    for(const sign of [-1,1])outlet(g,-.705,.99,sign*.627,.163,.049);
    B(g,'IP Bar',trim,-.695,.913,0,.104,.082,.401,.03,4);
    B(g,'Upper bridge support',saddle,-.719,.79,0,.099,.171,.267,.046,4);
    B(g,'Bar return',trim,-.711,.861,0,.103,.048,.343,.023,3);
    outlet(g,-.631,.913,0,.313,.051,true);
    const bar=panel(g,'IP Bar • illuminated end',V(-.694,.913,0));
    disk(bar,'Ferrule',blush,V(.202,0,0),.0407,.021,'x');
    for(const [m,start,end] of [[mint,.212,.238],[blush,.238,.277]]){
      grid(bar,'Rounded light cap',m,seq(0,TAU,32),seq(start,end,12),(a,u)=>{
        const r=.0402*Math.sqrt(max(.0001,1-((u-.212)/.065)**2));
        return V(u,r*cos(a),r*sin(a));
      });
    }
    B(g,'Tablet support',black,-.728,1.017,0,.108,.097,.173,.017,2);
    display(panel(g,'Centre display',V(-.672,1.067,0),.107),false);
    display(panel(g,'Cluster',V(-.726,1.045,driver),.163),true);

    const feet=group(root,'Pedals');
    for(const [z,w,h] of [[driver+.052,.091,.062],[driver-.075,.05,.132]]){
      const f=panel(feet,'Pedal',V(cabinFront+min(.163,.225*reach),floor+.102,z),.36);
      B(f,'Satin edge',edge,0,0,0,w,h,.015,.006);
      B(f,'Pedal rubber',black,0,0,.008,w-.005,h-.004,.008,.003);
      for(const x of seq(-w*.38,w*.38,5))B(f,'Grip',upper,x,0,.013,.004,h-.012,.004,.001);
      B(f,'Arm',black,0,.054,-.073,.019,.024,.141,.005);
    }
    batch(feet);
    batch(g);

    steering(root,-.504,.984,driver,.953,.222);
  }
  function frontBelts(){
    const g=group(root,'Front restraints');
    const mid=edges[1];
    for(const k of [-1,1]){
      const anchor=windowPoint(1,k,0,.449,-.132);
      const path=new T.CatmullRomCurve3([
        anchor,windowPoint(1,k,0,.336,-.144),V(mid(1.12)-.007,1.12,k*.659),
        V(mid(.87)-.016,.87,k*.683),V(mid(.56)-.013,.56,k*.688),V(mid(.365)-.008,.365,k*.691)]);
      const strip=(a,b,m)=>grid(g,'Webbing',m,[a,b],seq(0,1,24),(u,t)=>{
        const p=path.getPoint(t);
        return p.add(V(u,0,-k*.003*t*u/.024));
      });
      strip(-.023,-.021,base);strip(-.021,.021,web);strip(.021,.023,base);
      B(g,'Height adjuster',trim,anchor.x,anchor.y+.004,anchor.z+.031*k,.079,.078,.047,.023,3);
      B(g,'Guide',base,anchor.x,anchor.y-.009,anchor.z-.001*k,.072,.027,.03,.013,3);
      B(g,'Lower anchor',base,mid(.349)-.008,.349,k*.709,.066,.064,.047,.018,3);
      const latch=path.getPoint(.554);
      part(g,base,latch.x,latch.y,latch.z,.065,.039,.021,.008);
      part(g,steel,latch.x,latch.y-.024,latch.z-k*.004,.027,.022,.006,.003);
    }
    batch(g);
  }
  frontBelts();
  foundation();
  for(const k of [-1,1])chair(0,k);
  for(const k of [-1,0,1])chair(1,k);
  consoleBridge();
  driverArea();
}

