// Cabin coordinates are metres from the vehicle centre, Y up, forward -X.
// The soft trim sweeps, wheel rim and bridge use the MEGA project's methods.
// Only the local section shapes are shared. Row spacing, materials, screen
// layout, seating capacity, handedness and footwells are per vehicle.
import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {Font} from 'three/addons/loaders/FontLoader.js';
import type from 'three/examples/fonts/helvetiker_regular.typeface.json' with {type:'json'};
import {V, pbr, group, mesh, box, grid, seq, mix, step, clamp, PI, sin, cos, abs, fillet, strand} from './geometry.mjs';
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
  const quilted = pbr('Seat • Perforated upholstery',tint(1.025),0,.58);
  const bolster = pbr('Seat • Perforated padding',tint(.978),0,.56);
  const suede = pbr('Seat • Suede cushion',tint(.94),0,.78);
  const shell = pbr('Seat • Warm taupe shell trim',tint(.65),.02,.45);
  const welt = pbr('Seat • Contrast stitching',tint(.55),0,.68);
  const seam = pbr('Seat • Sewn recess',tint(.37),0,.78);
  const thread = pbr('Seat • Thread',tint(.90).lerp(new T.Color(0xfaf3ea),.27),0,.55);
  const base = pbr('Seat • Pedestal',0x383333,0,.58);
  const web = pbr('Seat • Woven webbing',0x29262a,0,.83);
  const steel = pbr('Seat • Satin aluminium',0xccbeb0,.81,.28);
  const garnet = pbr('Seat • Belt release',0xac3025,0,.42);
  const glow = light('Switches',0xfbecd8);
  const trim=leather, saddle=shell,alloy=steel;
  const shade=pbr('Cockpit • Cocoa felt',0x373431,0,.86);
  const ash=pbr('Cockpit • Open grain ash',0x91745d,.09,.38);
  const upper=pbr('Cockpit • Espresso pad',0x302d2c,.02,.62);
  const edge=pbr('Cockpit • Smoked nickel',0x74675d,.72,.32);
  const black=pbr('Cockpit • Rubber',0x171718,.025,.63);
  const bevel=pbr('Cockpit • Black ceramic',0x100f11,.21,.18,{clearcoat:.42});
  const cavity=pbr('Cockpit • Recesses',0x050507,0,.88);
  const amber=pbr('Cockpit • Courtesy lighting',0xffd39e,.04,.36,{emissive:0xffc684,emissiveIntensity:.8});
  const ink=light('Graphite',0x101824,.18),snow=light('Porcelain',0xf6f9fc,.74);
  const muted=light('Slate',0x8494a6,.55), sky=light('Blue',0x54b8ef);
  const marine=light('Water',0x305b77), streets=light('Streets',0x536674),land=light('Forest',0x214e46);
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
  // Clip the diamonds at each panel edge. A raised centre and two stitch
  // shoulders follow the curved seat skin, with no normal maps or decals.
  function diamonds(g,surface,width,length,lo,hi,spacing,depth) {
    const pts=[],idx=[];
    const h=(hi-lo)*length,sy=spacing*1.12;
    for(let j=0;j<=Math.ceil(h/sy);j++){
      for(let i=-Math.ceil(width/spacing)-1;i<=Math.ceil(width/spacing);i++){
        if((i+j)%2)continue;
        const x=i*spacing,y=j*sy;
        let shape=[[x,y-sy],[x+spacing,y],[x,y+sy],[x-spacing,y]];
        for(const [key,lim,sign] of [[0,-width,1],[0,width,-1],[1,0,1],[1,h,-1]]){
          const cut=[];
          shape.forEach((a,k)=>{
            const b=shape[(k+1)%shape.length], aa=(a[key]-lim)*sign, bb=(b[key]-lim)*sign;
            if(aa>=0)cut.push(a);
            if(aa*bb<0)cut.push(a.map((c,k)=>mix(c,b[k],aa/(aa-bb))));
          });
          shape=cut;
        }
        if(shape.length<3)continue;
        const center=shape.reduce((p,a)=>p.map((x,k)=>x+a[k]/shape.length),[0,0]);
        const [cx,cy]=center;
        const count=shape.length*2;
        const ring=shape.flatMap((v,i)=>[v,v.map((x,k)=>mix(x,shape[(i+1)%shape.length][k],.5))]);
        const start=pts.length/3;
        const vertex=(a,b,d)=>{
          const pos=surface(a/width,lo+b/length); pts.push(pos.x-d,pos.y,pos.z);
        };
        vertex(cx,cy,depth);
        for(const [size,rise] of [[.44,.934],[.71,.80],[.853,.59],[.945,.28],[.996,.025]]){
          const p=pts.length/3;
          ring.forEach(([a,b])=>vertex(mix(cx,a,size),mix(cy,b,size),depth*rise));
          for(let k=0;k<count;k++){
            const a=p+k,b=p+(k+1)%count;
            if(p===start+1)idx.push(start,a,b);
            else idx.push(a-count,a,b,b,b-count,a-count);
          }
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    geo.setIndex(idx); geo.computeVertexNormals();
    mesh(g,'Diamond quilting',quilted,geo);
  }

  // Nine sections across each rolled bolster, joined by the centre pad.
  // Top and bottom edges turn into the rear shell instead of ending flat.
  function cushion(g,w,h,d,{kind='back',wing=.061,dart=.66,quilt=.058,split=true}={}){
    const back=kind==='back';
    const span=t=>w*.5*(1-(back ? .052 : .028)*cos(t*PI*2)-.090*(1-step(-.035,.105,t))-.115*step(.854,1.036,t));
    const crown=t=>.031*(1-step(-.01,.084,t)+step(.913,1.015,t));
    const inset=t=>Math.min(.91,dart+(back ? .163*step(.55,.861,t)-.055*sin(PI*t):.123*(1-step(.115,.43,t))));
    const face=(u,t)=>{
      const curve=back ? .031*sin(PI*t)+.016*sin(PI*2*t):.017*sin(PI*t)+.009*sin(PI*2*t);
      const round=crown(t)*.87;
      const divide=split&&back ? .0015*(1-step(.0,.013,abs(t-.622))):0;
      const x=-d*.5-curve-.017*u*u+round+divide+(back ? .002 : .005)*step(.82,1,abs(u))-.0055*sin(PI*t)*(1-u*u);
      return V(x,t*h,span(t)*inset(t)*u);
    };
    const levels=[0,.007,.017,.034,.055,.075,.105,.135,.155,.19,.25,.32,.39,.46,.53,.59,.615,.622,.63,.65,.72,.79,.856,.882,.91,.931,.945,.967,.983,.993,1];
    grid(g,'Padded centre',bolster,seq(-1,1,14),levels,face);
    const lo=kind==='seat' ? .155 : .065,hi=back ? .931 : .916;
    if(quilt){
      const ranges=back&&split?[[lo,.617],[.627,hi]]:[[lo,hi]];
      for(const [a,b] of ranges)diamonds(g,face,w*.5*dart,h,a,b,quilt*.88,.0081);
    }
    const join=(side,t,f)=>{
      const outer=span(t),p=face(side,t),amp=wing*(.12+.88*sin(PI*t)**.67)*(back?1-.63*step(.63,.94,t):1);
      const z=mix(p.z,side*outer,f);
      const roll=sin(f*PI*.906)**.7;
      return V(p.x-(amp+.010)*roll+.032*step(.705,1,f),p.y,z);
    };
    const curve=(side,t,k)=>{
      const p=join(side,t,1),z=span(t);
      if(k<=1)return join(side,t,k);
      const round=.017*(1-step(0,.073,t)+step(.92,1,t));
      const rear=d*.5-round;
      const [x,width]=[[mix(p.x,rear,.20),z+.0032],[mix(p.x,rear,.52),z+.004],[mix(p.x,rear,.89),z-.002],[rear,z-.018],[rear+.001,0]][k-2];
      return V(x,p.y,width*side);
    };
    for(const s of [-1,1]){
      const a=[0,.06,.15,.26,.39,.53,.65,.74,.803,.855,.92,.975,1,2,3,4,5,6];
      const shape=(k,t)=>curve(s,t,k);
      grid(g,'Rolled bolster',bolster,a.slice(0,10),levels,shape,s<0);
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
      const points=[...seq(-1,1,14).map(u=>face(u,end)),
        ...ks.map(k=>curve(1,end,k)),curve(1,end,6),
        ...ks.reverse().map(k=>curve(-1,end,k))];
      const center=V(0,end*h,0);
      const sign=end?1:-1,extent=back ? .021 : .022;
      const p=[...center.clone().add(V(0,sign*extent,0)).toArray()],idx=[];
      const count=points.length;
      for(const size of [.47,.76,.911,.985,1]){
        const start=p.length/3,shift=sign*extent*Math.sqrt(1-size*size);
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
      const ringStart=1+4*points.length;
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
    for(const t of (back&&split?[lo,.622,hi]:[lo,hi])){
      cord(g,welt,seq(-1,1,12).map(u=>face(u,t).add(V(t===.622?-.0031:-.0013,0,0))),.00119);
    }
  }

  // Head restraint and separate soft pillow. A rolled seam loops around the
  // squircle section just below the embroidered face.
  function head(back,z,y,w,h){
    const f=frame(back,.008,y,z,.088);
    for(const s of [-1,1])part(f,steel,.004,-h*.54,s*w*.186,.015,.061,.014,.006);
    const sp=(x,p)=>Math.sign(x)*abs(x)**p;
    function pad(x0,thick,height,width,material,pillow){
      const pos=(x,a)=>{
        const m=(1-abs(x)**(pillow?2.68:3.1))**.32;
        const y=sp(sin(a),.55)*height*.5*m;
        const z=sp(cos(a),.55)*width*.5*m*(1-.064*y/height);
        const folds=pillow ? .00094*(sin(a*24+4*x)+.48*sin(a*37-3*x))*step(-.965,-.49,x):0;
        return V(x0+x*thick*.5+(pillow?-.011 : .001)*(z/width*2)**2+folds,y,z);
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
    pad(0,.122,h*.925,w,leather,false);
    pad(-.084,.061,h,w*.955,suede,true);
  }

  function buckle(g,x,y,z){
    const b=frame(g,x,y,z,.27);
    part(b,web,0,-.036,0,.041,.117,.034,.011);
    part(b,shell,0,0,0,.062,.069,.043,.009);
    part(b,black,0,.031,0,.054,.01,.035,.004);
    part(b,garnet,0,.037,0,.043,.005,.018,.002);
  }
  function arm(g,s,inside) {
    const f=frame(g,-.024,.114,.313*s,-.027);
    part(f,shell,0,-.023,0,.463,.197,.086,.037,3);
    part(f,leather,-.004,.034,0,.47,.112,.089,.041,3);
    part(f,welt,-.004,.08,0,.45,.018,.084,.009);
    const pad=part(f,leather,-.004,.092,0,.454,.038,.086,.018,3);
    const attr=pad.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i),z=attr.getZ(i);
      attr.setY(i,attr.getY(i)+.0038*(1-(x/.227)**2)+.0031*(1-(z/.043)**2));
    }
    part(f,shell,-.231,-.023,0,.019,.121,.067,.009);
    part(f,base,-.242,.002,0,.002,.004,.032,.001);
    // The bank of memory switches faces the occupant on the inner arm.
    const sign=inside?-s:s, z=sign*.045;
    const controls=frame(f,-.097,.034,z);
    part(controls,base,0,0,0,.17,.039,.009,.004);
    part(controls,black,0,0,sign*.003,.162,.031,.008,.003);
    for(let i=0;i<5;i++){
      const x=(i-2)*.031;
      part(controls,steel,x,0,sign*.006,.028,.024,.006,.003);
      part(controls,glow,x,-.002,sign*.0095,.009,.002,.001);
      part(controls,glow,x+.004,.002,sign*.0095,.002,.007,.001).rotation.z=-.24;
    }
    part(f,steel,.012,-.067,s*.043,.205,.006,.004,.0018);
    for(const k of [-1,1]){
      cord(f,welt,[V(-.219,.005,k*.042),V(-.19,-.018,k*.043),V(-.121,-.023,k*.043),
        V(.148,-.023,k*.043),V(.192,-.013,k*.043),V(.217,.011,k*.042)],.0012,false,18);
    }
  }

  function belt(g,back,s){
    const guide=V(-.083,.523,.201*s);
    part(back,shell,guide.x,guide.y,guide.z,.049,.031,.069,.012);
    part(back,web,guide.x-.021,guide.y,guide.z,.013,.02,.051,.005);
    const basis=new T.Matrix4().makeRotationZ(back.rotation.z).setPosition(back.position);
    const points=[V(-.109,.523,.201*s), V(-.135,.46,.203*s), V(-.18,.34,.204*s),
      V(-.2,.19,.205*s),V(-.18,.083,.211*s)].map(p=>p.applyMatrix4(basis));
    points.push(V(.017,.001,.235*s),V(.011,-.073,.237*s));
    const path=new T.CatmullRomCurve3(points);
    grid(g,'Seatbelt',web,3,22,(u,t)=>{
      const p=path.getPoint(t),a=t*1.1;
      return p.add(V(-.044*(u-.5)*sin(a),0,s*.044*(u-.5)*cos(a)));
    },s>0);
    const mid=path.getPoint(.492);
    part(g,web,mid.x,mid.y,mid.z,.024,.039,.055,.006).rotation.z=-.095;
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
  // An oblong leather wheel with a flat lower section and a pair of inset controls.
  function steering(parent,x0,y0,z0,scale,length) {
    const wheel=panel(parent,'Steering wheel',V(x0,y0,z0),.385);
    const column=panel(parent,'Column and selectors',V(x0,y0,z0),.385);
    column.scale.setScalar(scale);wheel.scale.setScalar(scale);
    B(column,'Steering column',trim,0,0,-.093-length*.5,.142,.132,length,.049,4);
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
    caption(wheel,saddle,'AIRBAG',0,-.044,.0038,.0365,'center');
    batch(column);batch(wheel);
  }
  // A bridged centre console with open cup wells, divided charging tray and lid.
  function consoleBridge(parent,x,y,z,sx,sy,sz){
    const bridge=group(parent,'Centre console');
    const top=.89;
    const cover=group(bridge,'Horizontal work surface');
    cover.position.y=top;cover.rotation.x=-PI/2;
    // Shape plane uses X along the cabin, Y towards the passenger, Z up.
    const outline=(x0,x1,y0,y1,r)=>fillet(x0,x1,y0,y1,r,7).map(p=>XY(...p));
    const wells=[1.534,2.27];
    const skin=new T.Shape(outline(1.307,2.349,-.139,.139,.032));
    function loop(x,w,h,z,r,n=6){return fillet(x-w/2,x+w/2,-h/2,h/2,r,n).map(([x,y])=>V(x,y,z))}
    // The rolled perimeter and raised lips leave both cup wells open.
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
    bridge.scale.set(sx,sy,sz);
    bridge.position.set(x-1.98*sx,y-.431*sy,z);
  }

  // Place each seat in its own frame. Most details are made at full size,
  // then fit the base to rail spacing, backrest to headroom and depth to pitch.
  const envelope=(x,d)=>min(...seq(x-d,x+d,9).map(q=>roofY(q)));
  const archNear=(x,r)=>axles.some(ax=>abs(ax-x)<R+.048+r);
  const room=W*.405;
  function rowPlan(i){
    const count=spec.seats[i],x=rows[i];
    if(![1,2,3].includes(count))throw Error('Cabin supports one to three places per row');
    const bench=count===3,captain=i>0&&count===2&&spec.body==='mpv';
    const pitch=min(i?x-rows[i-1]:1,i<rows.length-1?rows[i+1]-x:1);
    const reach=i===rows.length-1?cabinBack-x:.56;
    const sx=min(1.035,max(.60,pitch/.715),max(.56,reach/.401));
    const near=archNear(x,.31*sx);
    // Limit the width low down around a rear wheel tub. Arms fit within
    // the same envelope and never bridge the centre aisle.
    const span=near?W*.319:room-.02;
    const z=bench?span*.665:(count===1?0:min(W*.221,span*(captain ? .595 : .64)));
    const sz=bench?z/.544:min(1.045,(span-z)/(captain ? .366 : .272));
    const available=envelope(x+.245*sx,.158*sx)-floor-.120;
    const rise=min(i ? .335 : .304,(waist-floor)*.49,max(.135,available*.296));
    const sy=clamp((available-rise)/.787,.42,bench ? .936:1.04);
    return {count,x,z,sx,sy,sz,bench,captain,rise};
  }
  if(!rows.length || rows.length!==spec.seats.length)throw Error('Cabin row count does not match seat specification');
  const plan=rows.map((x,i)=>rowPlan(i));
  function chair(p,i,k){
    const {x,z,sz,sx,sy,rise,bench,captain}=p;
    const label=k>0?'L':k<0?'R':'C';
    const s=frame(root,x,floor+rise,z*k,0,'Seat_'+(i+1)+'_'+label);
    s.userData={row:i+1,place:label};
    s.scale.set(sx,sy,sz);
    const bot=-rise/sy;
    if(!bench){
      for(const sign of [-1,1]){
        const len=captain ? .812 : .565;
        const rear=min(len*.5,(cabinBack-x-.02)/sx);
        const t=sign*.157;
        part(s,web,rear-len*.5,bot+.011,t,len,.021,.054,.006);
        part(s,black,rear-len*.5,bot+.020,t,len-.018,.013,.031,.004);
        for(const j of [-1,1])part(s,steel,rear-len*.5,bot+.021,t+j*.019,len-.022,.005,.006,.002);
        part(s,base,.014,bot+.037,t,.415,.046,.047,.013);
      }
    }
    const lo=bench?bot+.003:bot+.035;
    part(s,base,.013,(lo-.083)/2,0,.426,-.083-lo,bench ? .526 : .396,.025,2);
    part(s,shell,.001,-.101,0,.47,.119,bench ? .53 : .487,.037,2);
    if(!bench&&k){
      const control=frame(s,-.01,-.107,k*.245,-.037);
      part(control,base,0,0,0,.17,.048,.009,.004);
      for(const [cx,cy,w,h,a] of [[-.045,0,.062,.014,0],[.006,.003,.016,.031,-.22],[.052,0,.025,.025,0]]){
        part(control,steel,cx,cy,k*.008,w,h,.011,.005).rotation.z=a;
      }
    }
    const quilt=spec.quilt&&(!bench||k) ? .061:0;
    const seat=frame(s,-.239,-.018,0,-PI/2-.058);
    cushion(seat,.496,.47,.122,{kind:'seat',wing:bench ? .017 : .032,dart:bench ? .812 : .697,quilt});
    const back=frame(s,.160,-.033,0,bench?-.182:captain?-.224:-.189);
    cushion(back,.502,.548,.127,{wing:bench ? .024 : .054,dart:bench ? .817 : .668,quilt});
    head(back,0,.667,.283,.207);
    // Sculpted rear shell and a shallow map pocket, away from the shoulder.
    part(back,shell,.057,.238,0,.05,.419,.433,.024);
    part(back,base,.082,.155,0,.011,.213,.38,.005);
    part(back,leather,.088,.142,0,.018,.205,.385,.008);
    part(back,welt,.095,.244,0,.006,.006,.36,.002);
    buckle(s,.084,.047,-(k||1)*.238);
    belt(s,back,k||1);
    // Soft outer shoulder above the wheel tub. Keep the attachment
    // inside the bench, widening only where the wheel arch has ended.
    if(bench&&k&&z*1.5<room-.076){
      const start=(R*2+(spec.shape?.archClearance??.055)+.019-floor-rise)/sy+.016;
      const lo=max(.04,start),hi=.517;
      const width=(room-.055-z)/sz;
      if(hi-lo>.14 && width>.32){
        const surf=(t,a)=>{
          const ry=.08+.92*sin(t*PI)**.23;
          const outer=.218+(width-.218)*ry;
          const mid=(outer+.192)*.5;
          const depth=.089*ry;
          return V(-.017+depth*Math.sign(cos(a))*abs(cos(a))**.60,mix(lo,hi,t),
            k*(mid+(outer-.192)*.5*Math.sign(sin(a))*abs(sin(a))**.64));
        };
        const levels=seq(0,1,26);
        grid(back,'Shoulder roll',leather,seq(0,2*PI,30),levels,(a,t)=>surf(t,a),k>0);
        cord(back,welt,levels.map(t=>surf(t,2.52)),.0014);
      }
    }
    if(captain){
      for(const side of [-1,1]){
        part(s,shell,-.003,-.039,.269*side,.328,.122,.115,.022,2);
        arm(s,side,side!==k);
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
    const shieldH=(waist-floor)*.708;
    B(g,'Lower bulkhead',shade,cabinFront+.042,floor+shieldH*.5,0,.082,shieldH,W*.632,.026,2);
    const rear=plan.at(-1);
    if(spec.body==='sedan' && spec.shape?.backEnd){
      const x0=cabinBack-.026,x1=layout.L*(spec.shape.backEnd-.5)-.026;
      if(x1>x0+.075){
        B(g,'Parcel shelf',shade,(x0+x1)*.5,waist,0,x1-x0,.029,W*.619,.012);
        B(g,'Shelf edge',upper,x0+.004,waist,0,.023,.034,W*.621,.011);
        B(g,'Shelf seal',upper,x1-.018,waist+.019,0,.051,.042,W*.616,.009);
      }
    }
    const a=rear.x+.27*rear.sx;
    if(cabinBack>a+.055){
      B(g,'Trunk cover',shade,(a+cabinBack)*.5,floor+.017,0,cabinBack-a,.031,W*.627,.011);
      B(g,'Baggage rail',edge,cabinBack-.021,floor+.034,0,.033,.007,W*.485,.003);
    }
    batch(g);
  }

  // Draw a self-contained, illustrative screen in a local metric plane.
  // No downloaded UI screenshot or exact range/telemetry is implied.
  function display(g,width,height,cluster=false){
    const aspect=width/height;
    const d=group(g,cluster?'Instrument cluster':'Navigation');
    d.scale.setScalar(height);
    B(d,'Back cover',black,0,0,-.074,aspect,1,.141,.066,3);
    rect(d,edge,0,0,aspect,1,.071,.002);
    rect(d,bevel,0,0,aspect-.012,.986,.065,.006);
    rect(d,ink,0,0,aspect-.068,.92,.038,.011);
    const w=aspect*.5;
    if(cluster){
      caption(d,snow,'0',0,.068,.344,.018,'center');
      caption(d,muted,'km/h',0,-.224,.089,.018,'center');
      caption(d,sky,'P',-.68,.17,.144,.018,'center');
      for(const k of [-1,1]){
        const arc=seq(-.73,.73,26).map(t=>[k*(w-.35+.11*cos(t)),.5*sin(t)]);
        line(d,streets,arc,.04,.02);line(d,sky,arc.slice(0,10),.04,.022);
      }
    }else{
      const map=group(d,'Map');
      map.scale.x=aspect/2;
      rect(map,marine,.21,.057,1.47,.754,.019,.014);
      flat(map,land,[[-.525,.431],[.14,.431],[.236,.35],[-.231,.104],[-.525,.241]],.015);
      flat(map,land,[[.627,.431],[.94,.431],[.94,.125],[.688,.21]],.015);
      for(let j=0;j<6;j++){
        const x=-.494+.21*j;
        line(map,streets,[[x,.413],[x+.154,.072],[x+.256,-.295]],.014,.019);
      }
      for(let j=0;j<4;j++)line(map,streets,[[-.52,-.102+.155*j],[.32,-.249+.16*j],[.931,-.265+.16*j]],.013,.021);
      line(map,snow,[[-.501,.198],[-.15,.107],[.038,.215],[.372,.22],[.701,-.04],[.918,-.06]],.019,.023,true);
      const route=[[.186,-.205],[.196,.013],[.078,.114],[.052,.21],[.372,.22],[.621,.329]];
      line(map,ink,route,.046,.025,true);line(map,sky,route,.029,.028,true);
      flat(map,snow,[[.176,.016],[.118,-.13],[.179,-.091],[.246,-.122]],.032);
      dot(d,sky,-.76*w,-.014,.121,.024);flat(d,snow,[[-.76*w-.03,-.077],[-.76*w-.03,.048],[-.76*w+.06,-.014]],.028);
      caption(d,snow,'P',-.862*w,.309,.085,.024,'center');
      caption(d,muted,'R  N  D',-.721*w,.30,.035,.023,'center');
      for(const k of [-1,1])caption(d,snow,'22.0',k*w*.712,-.385,.048,.024,'center');
      for(const j of [-1,0,1])dot(d,j?muted:sky,j*.112,-.364,.024,.023);
    }
  }

  function mediaDisplay(g,w,h){
    const d=group(g,'Media');
    d.scale.setScalar(h);
    const a=w/h,b=a*.5-.061;
    B(d,'Housing',black,0,0,-.074,a,1,.141,.066,3);
    rect(d,edge,0,0,a,1,.071,.002);
    rect(d,bevel,0,0,a-.012,.986,.065,.006);
    rect(d,ink,0,0,a-.068,.92,.038,.011);
    const skyTone=light('Last light',0xb3796a,.42);
    const ridge=light('Distant ridge',0x785363,.42);
    const haze=light('Mountain mist',0x423e5e,.42);
    const shore=light('Foreshore',0x232d44,.42);
    rect(d,skyTone,0,.091,b*2,.666,.02,.014);
    dot(d,snow,-b*.48,.173,.094,.015,38);
    for(const [j,m] of [ridge,haze,shore].entries()){
      const points=seq(-1,1,95).map(t=>[t*b,.128-.128*j+.048*sin(7*t+j)+.014*sin(29*t-3*j)+.008*cos(42*t+j)]);
      flat(d,m,[[-b,-.241],...points,[b,-.241]],.017+j*.002);
    }
    rect(d,streets,0,-.298,b*1.903,.009,.004,.024);
    rect(d,sky,-b*.57,-.298,b*.763,.009,.004,.025);
    dot(d,snow,-b*.187,-.298,.012,.027);
    flat(d,snow,[[-.018,-.412],[.031,-.377],[-.018,-.342]],.025);
    for(const k of [-1,1]){
      flat(d,muted,[[k*.146,-.355],[k*.185,-.377],[k*.146,-.399]],.025);
      rect(d,muted,k*.187,-.377,.008,.05,.003,.026);
    }
  }

  function driverArea(){
    const row=plan[0];
    const half=room-.015,reach=row.x-cabinFront;
    const driver=row.z*side;
    const size=clamp(W/1.92,.759,1.03);
    const hubX=row.x-.376*min(size,reach/.68);
    const hubY=min(waist+.004,envelope(hubX,.105)-.242*size);
    const dashX=max(cabinFront+.07,hubX-.24*size);
    const dashY=min(waist+.035,envelope(dashX,.045)-.064);
    const g=group(root,'Instrument panel');
    const rear=dashX,front=cabinFront,d=rear-front;
    const bow=z=>.039*(z/half)**4;
    const topAt=z=>dashY-.024*(z/half)**6;
    // Roll the pad down at the ends. The leading edge stays below the scuttle.
    const section=[[0,-.201],[0,-.096],[.021,-.077],[.120,-.055],[.35,-.017],[.778,0],[.90,-.004],[.967,-.015],[.997,-.041],[1,-.082],[.99,-.111],[.90,-.126],[.34,-.131],[0,-.201]];
    grid(g,'Instrument hood',upper,seq(-half,half,42),section,(z,[u,v])=>V(front+d*u+u*bow(z),topAt(z)+v*size,z));
    for(const k of [-1,1]){
      const end=section.slice(0,-1).map(([u,v])=>[front+d*u+u*bow(half),topAt(half)+v*size]);
      flat(g,upper,end,k*half,'End cap');
    }
    // The scuttle tray runs out to the lower edge of the front glass.
    // Its rear lip tucks under the padded dash and covers the motor bay.
    const cowlX=((spec.shape?.windStart??.275)-.5)*layout.L-.018;
    grid(g,'Cowl lip',upper,seq(-1,1,46),[0,.2,.8,1],(t,u)=>{
      const top=min(waist+.084,roofY(cowlX)-.004)-.042*t**4;
      return V(cowlX, mix(waist-.061,top,u),t*W*.403);
    });
    const cowlEnd=max(cowlX+.028,min(dashX-.028,front+d*.62));
    grid(g,'Scuttle tray',upper,seq(cowlX,cowlEnd,20),seq(-1,1,32),(x,t)=>{
      const wide=W*.403;
      return V(x,min(waist-.023,roofY(x)-.062)-.012*t*t,t*wide);
    },true);
    const width=half*1.986;
    B(g,'Glovebox',saddle,front+d*.54,dashY-.231*size,0,d*.91,.251*size,width,.036,3);
    B(g,'Knee bolster',trim,dashX-.018,dashY-.188*size,0,.115,.128*size,width,.038,3);
    B(g,'Veneer',ash,dashX+.017,dashY-.129*size,0,.045,.048*size,width-.012,.013,2);
    B(g,'Metal separator',alloy,dashX+.04,dashY-.129*size,0,.003,.0045,width-.085,.001);
    B(g,'Light guide',amber,dashX+.041,dashY-.137*size,0,.003,.003,width-.084,.001);
    B(g,'Glovebox lip',edge,dashX+.039,dashY-.209*size,-side*half*.506,.006,.010,half*.28,.002);
    for(const k of [-1,1]){
      const z=k*half*.824;
      vent(g,dashX+bow(z)+.008,dashY-.067*size,z,.159*size,.034*size);
      if(d>.15)for(const u of [.36,.395,.43]){
        B(g,'Demister outlet',black,front+d*u,topAt(k*half*.57)-.013+(.063*(u-.36)),k*half*.57,.005,.006,.308*size,.002);
      }
    }
    vent(g,dashX+.043,dashY-.191*size,0,.344*size,.037*size);
    // Account for the display's rake and rear cover. Fit the visible screen
    // under the glass at its furthest forward point.
    const sh=min(.217*size,max(.11,(envelope(dashX+.055,.029)-dashY-.009)*1.98));
    const wide=spec.dash==='panoramic';
    const sw=min(wide?half*.436 : .37*size,sh*1.89);
    const screen=panel(g,'Touchscreen',V(dashX+.068,dashY-.008,0),.089);
    display(screen,sw,sh);
    if(wide){
      // Both touchscreens share a spine. The extra display stays on the
      // passenger side even when the vehicle is right-hand drive.
      const az=-side*(sw+.008);
      const video=panel(g,'Passenger display',V(dashX+.068,dashY-.008,az),.089);
      B(g,'Display spine',bevel,dashX+.044,dashY-.005,az*.5,.036,sh*.88,sw*1.65,.015,3);
      mediaDisplay(video,sw,sh);
    }else if(spec.dash!=='central'){
      const c=panel(g,'Cluster',V(dashX+.026,dashY+.008,driver),.148);
      display(c,.261*size,.105*size,true);
    }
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
    steering(root,hubX,hubY,driver,size,max(.074,(hubX-dashX)/(.926*size)-.05));
    if(row.count===2){
      const sx=min((row.x-dashX+.038)/.69,1.03);
      const sy=min(row.rise+.165*row.sy,dashY-.227*size-floor)/.457;
      const sz=min((row.z-.266*row.sz-.012)/.159,1.04);
      if(sz>.442)consoleBridge(root,row.x,floor,0,sx,sy,sz);
    }
  }
  foundation();
  plan.forEach((p,i)=>{
    for(const k of p.count===3?[1,0,-1]:p.count===2?[1,-1]:[0])chair(p,i,k);
  });
  driverArea();
}
