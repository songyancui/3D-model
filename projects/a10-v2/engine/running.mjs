// A10 • five paired machined spokes. Dimensions in metres, local +Z outboard.
import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {readFileSync} from 'node:fs';
import {V,box,mesh,grid,pbr,group,seq,PI,cos,sin} from './geometry.mjs';

// The two separate strokes on the A10 showroom emblem. Preserve the vertical
// axis as closely as the mounting surface permits (bonnet, hub or steering pad).
export function emblem(g,center,width,material,normal){
 const z=normal.clone().normalize();
 const x=V(0,1,0).cross(z);
 if(x.lengthSq()<1e-9)x.set(0,0,1).cross(z);
 x.normalize();
 const basis=new T.Matrix4().makeBasis(x,z.clone().cross(x),z);
 const units=width/69;
 const outlines=[
  [[1170,71],[1183,64],[1183,99],[1192,104],[1192,123],[1170,111]],
  [[1198,55],[1204,51],[1239,71],[1239,111],[1217,124],[1217,104],[1226,99],[1226,79],[1211,70],[1211,128],[1204,132],[1198,128]]
 ];
 const shapes=outlines.map(poly=>new T.Shape(poly.map(([u,v])=>new T.Vector2((u-1204.5)*units,(91.5-v)*units))));
 const geo=new T.ExtrudeGeometry(shapes,{depth:1.5*units,bevelThickness:.23*units,bevelSize:.24*units,bevelSegments:2});
 geo.applyMatrix4(basis);
 const obj=mesh(g,'Leapmotor • enamel relief',material,geo);
 obj.position.copy(center);
 return obj;
}

// Collapse fixed components by finish before instancing. Preserve split normals
// at the milled shoulders, but eliminate duplicate vertices along the arcs.
function batch(src){
 const sets=new Map(),dst=new T.Group();
 src.updateMatrixWorld(true);
 src.traverse(o=>{
  if(!o.isMesh)return;
  const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);
  if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
  if(!sets.has(o.material))sets.set(o.material,[]);
  sets.get(o.material).push(geo);
 });
 for(const [mat,geos] of sets)mesh(dst,mat.name,mat,mergeVertices(mergeGeometries(geos),1e-6));
 return dst;
}

export function wheels(root,spec,layout){
 const {axles,R}=layout,[width,,inches]=spec.tyre;
 const half=width/2000,rim=inches*.0127,face=half-.008;
 const rubber=pbr('Wheel_Rubber',0x252528,0,.65);
 const shoulder=pbr('Wheel • moulded lettering',0x1b1c1d,0,.42);
 const polished=pbr('Wheel • diamond cut',0xe7e6e3,.79,.185,{clearcoat:.65,clearcoatRoughness:.15});
 const black=pbr('Wheel • black lacquer',0x17181a,.34,.163,{clearcoat:.8,clearcoatRoughness:.13});
 const steel=pbr('Wheel • brake rotor',0x97918b,.69,.365);
 const iron=pbr('Wheel • caliper',0x9c998e,.63,.40);
 const recess=pbr('Wheel • recess',0x09090a,.26,.61);
 const bolt=pbr('Wheel • graphite nuts',0x696866,.78,.29);
 const proto=new T.Group();
 const code=pbr('Wheel • inspection stamp',0xc94c3e,.018,.51);
 const balance=pbr('Wheel • match mount',0xe3ae2b,.021,.48);
 const wallLetter=pbr('Wheel • raised sidewall',0x343437,.025,.416);
 const polar=(r,a,z)=>V(r*cos(a),r*sin(a),z);
 function turn(mat,profile,res=88){
  grid(proto,'Lathed profile',mat,seq(0,2*PI,res),profile,(a,[r,z])=>polar(r,a,z));
 }
 function disk(mat,r,z,depth,x=0,y=0,n=48,rot=0){
  const geo=new T.CylinderGeometry(r,r,depth,n).rotateX(PI/2).rotateZ(rot);
  mesh(proto,'Disc',mat,geo).position.set(x,y,z);
 }
 // Carcass, four major drainage channels and domed sidewalls.
 const crown=[];
 for(const c of [-.56,-.187,.187,.56])
  for(const [off,h] of [[-.047,0],[-.032,.0065],[.032,.0065],[.047,0]])
   crown.push([R-h-(Math.abs(c+off)>.2?.00015:0),half*(c+off)]);
 const wall=[[R-.031,half-.004],[R-.033,half-.003],[R-.048,half],[R-.062,half-.0006],
   [R-.074,half-.003],[rim+.023,face-.001],[rim+.010,face-.006],[rim-.001,face-.009]];
 for(const k of [-1,1]){
  turn(rubber,wall.map(([r,z])=>[r,k*z]).sort((a,b)=>k*(b[0]-a[0])),96);
 }
 turn(rubber,[[R-.005,-half*.621],...crown,[R-.005,half*.621]],96);
 for(const [r,z] of [[R-.033,half-.003],[R-.038,half-.0018],[R-.071,half-.0025],[rim+.023,face-.001]]){
  turn(shoulder,[[r+.001,z-.0003],[r,z+.0009],[r-.001,z-.0005]]);
 }
 // Sculpt the outer tread blocks and the curved, tapered cut between them.
 const section=[[R-.00015,half*.607,0,.0049],[R,half-.035,.004,.0044],
  [R-.001,half-.027,.007,.0043],[R-.005,half-.019,.009,.0045],
  [R-.013,half-.012,.009,.0039],[R-.021,half-.007,.011,.0029],
  [R-.034,half-.003,.014,.0012]];
 const count=72,pitch=2*PI*R/count;
 for(let i=0;i<count;i++){
  const a=i*2*PI/count;
  for(const k of [-1,1]){
   grid(proto,'Shoulder block',rubber,[[0,-.5,1],[0,0,0],[.50,0,0],[1,0,0],[1,.5,1]],section,([u,b,m],[r,z,d,w])=>{
    const cut=b*w+u*(pitch-w);
    const slope=Math.max(0,(r-(R-.034))/.034);
    return polar(r-.004*m*slope,a+(d+cut)/R,k*(z-.003*m*(1-slope)));
   },k<0);
   grid(proto,'Sipe',recess,1,[[.024,0],[.032,.002],[.050,.008]],
    (t,[z,d])=>polar(R,a+(.004*t+d)/R,k*z),k<0);
  }
 }
 // Tyre lettering follows the reference photographs, not a flat decal.
 const font=new FontLoader().parse(JSON.parse(readFileSync(new URL('../../fonts/helvetiker_bold.typeface.json',import.meta.resolve('three/addons/loaders/FontLoader.js')),'utf8')));
 function lettering(s,angle,h){
  const geo=new T.ExtrudeGeometry(font.generateShapes(s,h),{depth:.0016,bevelEnabled:false,curveSegments:2});
  geo.computeBoundingBox();
  const cx=geo.boundingBox.getCenter(V()).x,pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i)-cx,y=pos.getY(i)-h*.5;
   const p=polar(R-.052+y,angle-x/(R-.052),half-.00055-.0004*(y/h)**2+pos.getZ(i));
   pos.setXYZ(i,p.x,p.y,p.z);
  }
  geo.computeVertexNormals();mesh(proto,'Moulded tyre lettering',wallLetter,geo);
 }
 lettering('LINGLONG',3.69,.014);
 lettering('MASTER  C/S',5.44,.013);
 lettering(width+' / '+spec.tyre[1]+' R'+inches,1.25,.0094);
 // Small match-mount dabs and a ring of moulding ribs at the shoulder.
 for(const [a,r,m] of [[4.75,.277,code],[.838,.289,balance]])
  disk(m,.00438,half+.00018,.00047,r*cos(a),r*sin(a),18);
 for(let i=0;i<260;i++){
   const a=i*2*PI/260;
   grid(proto,'Sidewall rib',shoulder,[[.298,.1059],[.301,.1054],[.303,.1046]],[-1,0,1],([r,z],v)=>
      polar(r,a+v*.0024+(r-.298)*.81,z+.00045*(1-Math.abs(v))));
 }
 // Cast barrel and scalloped apertures. Coordinates below use radii measured
 // in the wheel detail photo, normalised to the outer lip of the 18-in rim.
 const lip=rim+.015,unit=lip/186;
 turn(black,[[lip,face-.003],[lip,face-.014],[rim,-face+.005],[rim-.009,-face+.005],
             [rim-.011,-face+.011],[rim-.011,face-.035],[lip-.008,face-.018],[lip-.003,face-.003]].reverse());
 const one=(u,v,a)=>new T.Vector2((u*cos(a)-v*sin(a))*unit,(v*cos(a)+u*sin(a))*unit);
 function soften(path,pts,dist){
  let first;
  for(let i=0;i<pts.length;i++){
   const p=pts[i],q=pts[(i+1)%pts.length],prev=pts[(i+pts.length-1)%pts.length];
   const before=p.clone().lerp(prev,Math.min(.46,dist/p.distanceTo(prev)));
   const after=p.clone().lerp(q,Math.min(.46,dist/p.distanceTo(q)));
   if(i===0){path.moveTo(before.x,before.y);first=before}
   else path.lineTo(before.x,before.y);
   path.quadraticCurveTo(p.x,p.y,after.x,after.y);
  }
  path.lineTo(first.x,first.y);return path;
 }
 function latheFace(m,z,d,cast){
  const s=new T.Shape();
  for(const t of seq(0,2*PI,112)){
   const r=lip-(cast?.0025:.001);
   if(t===0)s.moveTo(r,0);else s.lineTo(cos(t)*r,sin(t)*r);
  }
  const star=[];
  for(let j=0;j<10;j++){
   const a=j*PI/5;
   const wide=(j%2===1);
   const top=wide?62:34,rad=cast?176:181;
   const edge=wide?[[9,50],[22,80]]:[[15,96],[28,118]];
   const pts=[];
   for(const [u,v] of edge)pts.push(one(u-(cast?3:0),v+(cast?7:0),a));
   const theta=Math.asin((top-(cast?5:0))/rad);
   for(const t of seq(theta,-theta,wide?10:6))pts.push(one(rad*sin(t),rad*cos(t),a));
   for(const [u,v] of edge.reverse())pts.push(one(-u+(cast?3:0),v+(cast?7:0),a));
   s.holes.push(soften(new T.Path(),pts,unit*5));
   if(j%2===0)for(const [u,v] of [[17,35],[15,84],[-15,84],[-17,35]])
    star.push(one(u,v,a));
  }
  if(!cast)s.holes.push(soften(new T.Path(),star,unit*7));
  else{
   const hub=new T.Path();
   for(const t of seq(0,2*PI,40)){
    if(!t)hub.moveTo(.028,0);else hub.lineTo(.028*cos(t),.028*sin(t));
   }
   s.holes.push(hub);
  }
  const bevel=cast?.002:.00085;
  const geo=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:1,bevelThickness:bevel,bevelSize:bevel,curveSegments:3});
  geo.translate(0,0,z-d-bevel);
  // Split any long triangulation diagonals before bending the face. This
  // keeps the cast inner layer well behind the thin visible machined finish.
  const p=geo.attributes.position,n=geo.attributes.normal,points=[],normals=[];
  function split(a,b,c,normal,steps){
   const sides=[a.distanceToSquared(b),b.distanceToSquared(c),c.distanceToSquared(a)];
   const max=Math.max(...sides);
   if(max>.041**2 && steps>0&&Math.abs(normal.z)>.98){
    const v=[a,b,c],i=sides.indexOf(max),A=v[i],B=v[(i+1)%3],C=v[(i+2)%3];
    const mid=A.clone().lerp(B,.5);
    split(A,mid,C,normal,steps-1);
    split(mid,B,C,normal,steps-1);
   }else for(const v of [a,b,c]){
    points.push(v.x,v.y,v.z);normals.push(normal.x,normal.y,normal.z);
   }
  }
  for(let i=0;i<p.count;i+=3){
   split(...[0,1,2].map(j=>V().fromBufferAttribute(p,i+j)),V().fromBufferAttribute(n,i),4);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  mesh(proto,'Five double spokes',m,geo);
 }
 latheFace(black,face-.0035,.018,true);
 latheFace(polished,face,.0022,false);
 // Five dark pockets, shouldered hex bolts and a lacquered centre cap.
 for(let j=0;j<5;j++){
  const a=PI/2+j*PI*.4,x=.055*cos(a),y=.055*sin(a);
  disk(recess,.019,face-.003,.0027,x,y,32);
  disk(black,.016,face-.0016,.002,x,y,28);
  disk(recess,.014,face-.0005,.001,x,y,24);
  disk(bolt,.0108,face+.001,.004,x,y,6,a);
  disk(recess,.0061,face+.003,.0003,x,y,6,a);
  const p=polar(.094,a,face-.0036);
  box(proto,'Insert',recess,p,.017,.020,.002,.001,1).rotation.z=a;
 }
 disk(recess,.032,face-.002,.004);
 disk(bolt,.030,face-.0006,.003);
 disk(black,.0285,face+.001,.002);
 emblem(proto,V(0,0,face+.002),.033,polished,V(0,0,1));
 // Vented brake disc, dust hat and cast calliper.
 const bz=face-.065;
 disk(steel,.150,bz,.022,0,0,80);
 disk(iron,.145,bz+.011,.0004,0,0,80);
 disk(steel,.143,bz+.0112,.0005,0,0,104);
 for(let n=0;n<13;n++){
   const d=.096+n*.0037;
   turn(iron,[[d,bz+.01154],[d+.00052,bz+.01154]],64);
 }
 turn(bolt,[[.031,face+.001],[.0316,face+.0025],[.0325,face+.0011]],68);
 disk(recess,.092,bz+.012,.008,0,0,56);
 disk(bolt,.078,bz+.019,.014);
 box(proto,'Rear bridge',iron,V(-.142,.032,bz),.065,.131,.061,.014,2).rotation.z=-.2;
 for(const k of [-1,1])
  box(proto,'Calliper jaw',iron,V(-.132+k*.006,.03+k*.034,bz+.027),.052,.029,.015,.007,2).rotation.z=-.2;
 box(proto,'Spring clip',bolt,V(-.127,.03,bz+.030),.007,.09,.006,.002,1).rotation.z=-.2;
 // Schrader valve and lock ring at the inner edge of one short aperture.
 disk(recess,.0065,face-.007,.013,0,lip-.020,18);
 disk(bolt,.0046,face-.001,.006,0,lip-.020,16);
 disk(recess,.0042,face+.002,.005,0,lip-.020,16);
 // The machined wheel face rises toward the rim while the centre cap
 // and bolts remain on the recessed mounting surface.
 const tyre=batch(proto);
 for(const o of tyre.children){
  if(o.material===rubber||o.material===shoulder||o.material===wallLetter||o.material===code||o.material===balance)continue;
  const pos=o.geometry.attributes.position,n=o.geometry.attributes.normal;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y);
   if(pos.getZ(i)<face-.028||r>.227)continue;
   const t=Math.max(0,Math.min(1,(r-.062)/.154));
   const d=.0085*(1-t*t*(3-2*t));
   const slope=.0085*6*t*(1-t)/.154;
   const a=V(n.getX(i),n.getY(i),n.getZ(i));
   if(r>0){a.x-=slope*x/r*a.z;a.y-=slope*y/r*a.z;a.normalize()}
   n.setXYZ(i,a.x,a.y,a.z);
   pos.setZ(i,pos.getZ(i)-d);
  }
 }
 for(let i=0;i<2;i++)for(const k of [1,-1]){
  const hub=group(root,'Wheel'+(i?'R':'F')+(k>0?'L':'R'));
  hub.position.set(axles[i],R,k*spec.tracks[i]/2000);
  const obj=tyre.clone();if(k<0)obj.rotation.y=PI;hub.add(obj);
 }
}
