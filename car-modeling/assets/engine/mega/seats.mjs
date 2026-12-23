// Y up, forward is -X. Upholstery is swept in a backrest-local frame, with
// +Y following the cushion and -X pointing towards its occupant.
import * as T from 'three';
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {V, pbr, group, mesh, box, grid, seq, mix, step, PI, sin, cos, abs} from '../geometry.mjs';
import {lettering} from './lettering.mjs';

const leather = pbr('Seat • Nappa ivory',0xe5d5be,0,.51);
const panel = pbr('Seat • Perforated quilted leather',0xe6d6bd,0,.58);
const bolster = pbr('Seat • Perforated bolster',0xe3d3bb,0,.56);
const suede = pbr('Seat • Suede',0xe1ceb6,0,.78);
const shell = pbr('Seat • Warm taupe shell',0xc3ab92,.02,.45);
const welt = pbr('Seat • Contrast piping',0xae9175,0,.68);
const seam = pbr('Seat • Stitched recess',0x89715d,0,.78);
const edge = pbr('Seat • Bright piping',0xf3e5d3,0,.55);
const base = pbr('Seat • Cocoa base',0x554940,0,.58);
const web = pbr('Seat • Woven webbing',0x29262a,0,.83);
const steel = pbr('Seat • Satin aluminium',0xccbeb0,.81,.28);
const black = pbr('Seat • Button glass',0x15181c,.27,.18);
const garnet = pbr('Seat • Belt release',0xac3025,0,.42);
const glow = pbr('Seat • Switch icons',0xfbecd8,0,.34,{emissive:0xffdeb0,emissiveIntensity:.42});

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
  geo.setIndex(idx);geo.computeVertexNormals();mesh(g,'Saddle stitching',edge,geo);
}
function pivot(g,m,x,y,z,r,h) {
  const a=mesh(g,'Turntable',m,new T.CylinderGeometry(r,r,h,48));
  a.position.set(x,y,z);return a;
}
function tilted(g,m,p,q,w,d,r=0) {
  const delta=q.clone().sub(p), mid=q.clone().lerp(p,.5);
  const a=part(g,m,mid.x,mid.y,mid.z,w,delta.length(),d,r);
  a.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());
  return a;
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
  mesh(g,'Diamond quilting',panel,geo);
}

// Nine sections across each rolled bolster, joined by the centre pad.
// Top and bottom edges turn into the rear shell instead of ending flat.
function cushion(g,w,h,d,{kind='back',wing=.061,dart=.66,quilt=.058,split=true}={}){
  const back=kind==='back', leg=kind==='leg';
  const span=t=>w*.5*(1-(back?.052:.028)*cos(t*PI*2)-.090*(1-step(-.035,.105,t))-.115*step(.854,1.036,t));
  const crown=t=>.031*(1-step(-.01,.084,t)+step(.913,1.015,t));
  const inset=t=>Math.min(.91,dart+(back?.163*step(.55,.861,t)-.055*sin(PI*t):.123*(1-step(.115,.43,t))));
  const face=(u,t)=>{
    const curve=back?.031*sin(PI*t)+.016*sin(PI*2*t):.017*sin(PI*t)+.009*sin(PI*2*t);
    const round=crown(t)*(leg?.42:.87);
    const divide=split&&back?.0015*(1-step(.0,.013,abs(t-.622))):0;
    const x=-d*.5-curve-.017*u*u+round+divide+(back?.002:.005)*step(.82,1,abs(u))-.0055*sin(PI*t)*(1-u*u);
    return V(x,t*h,span(t)*inset(t)*u);
  };
  const levels=[0,.007,.017,.034,.055,.075,.105,.135,.155,.19,.25,.32,.39,.46,.53,.59,.615,.622,.63,.65,.72,.79,.856,.882,.91,.931,.945,.967,.983,.993,1];
  grid(g,'Padded centre',bolster,seq(-1,1,14),levels,face);
  const lo=kind==='seat'?.155:.065,hi=back?.931:.916;
  if(quilt){
    const ranges=back&&split?[[lo,.617],[.627,hi]]:[[lo,hi]];
    for(const [a,b] of ranges)diamonds(g,face,w*.5*dart,h,a,b,quilt*.88,leg?.0065:.0081);
  }
  const join=(side,t,f)=>{
    const outer=span(t),p=face(side,t),amp=wing*(.12+.88*sin(PI*t)**.67)*(back?1-.63*step(.63,.94,t):1);
    const z=mix(p.z,side*outer,f);
    const roll=sin(f*PI*.906)**.7;
    return V(p.x-(amp+(leg?.005:.010))*roll+.032*step(.705,1,f),p.y,z);
  };
  const curve=(side,t,k)=>{
    const p=join(side,t,1),z=span(t);
    if(k<=1)return join(side,t,k);
    const round=(leg?.009:.017)*(1-step(0,.073,t)+step(.92,1,t));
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
    if(!leg)stitches(g,levels.slice(3,-3).map(t=>join(s,t,.803)),V(-.81,0,s*.58));
  }
  // Full-width padded end cap. Use the very same boundary vertices as
  // both sides to avoid a flat spot at the centre of the leather roll.
  for(const end of [0,1]){
    const ks=[.06,.15,.26,.39,.53,.65,.74,.803,.855,.92,.975,1,2,3,4,5];
    const points=[...seq(-1,1,14).map(u=>face(u,end)),
      ...ks.map(k=>curve(1,end,k)),curve(1,end,6),
      ...ks.reverse().map(k=>curve(-1,end,k))];
    const center=V(0,end*h,0);
    const sign=end?1:-1,extent=back?.021:leg?.012:.022;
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
    const ringStart=1+3*points.length;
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
function head(back,z,y,w,h,home){
  const f=frame(back,.008,y,z,.088);
  for(const s of [-1,1])part(f,steel,.004,-h*.54,s*w*.186,.015,.061,.014,.006);
  const sp=(x,p)=>Math.sign(x)*abs(x)**p;
  function pad(x0,thick,height,width,material,pillow){
    const pos=(x,a)=>{
      const m=(1-abs(x)**(pillow?2.68:3.1))**.32;
      const y=sp(sin(a),.55)*height*.5*m;
      const z=sp(cos(a),.55)*width*.5*m*(1-.064*y/height);
      const folds=pillow?.00094*(sin(a*24+4*x)+.48*sin(a*37-3*x))*step(-.965,-.49,x):0;
      return V(x0+x*thick*.5+(pillow?-.011:.001)*(z/width*2)**2+folds,y,z);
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
    cord(f,pillow?welt:seam,rim.slice(0,-1).map(a=>pos(pillow?-.56:0,a)),pillow?.0018:.0017,true,rim.length-1);
    if(pillow)stitches(f,rim.map(a=>pos(-.66,a)),V(-1,0,0),.0053);
  }
  pad(0,.122,h*.925,w,leather,false);
  pad(-.084,.061,h,w*.955,suede,true);
  if(home)lettering(f,'Home',.072,.018,.00135,welt,V(-.1151,.001,0),-PI/2,16,.025);
}

function chassis(g,second,s) {
  if(second){
    const pedestal=.166;
    pivot(g,base,0,-.279,0,pedestal+.042,.055);
    pivot(g,steel,0,-.245,0,pedestal+.044,.012);
    pivot(g,black,0,-.232,0,pedestal+.031,.014);
    pivot(g,shell,0,-.200,0,pedestal+.027,.051);
  }else{
    part(g,base,0,-.23,0,.397,.155,.411,.032);
    for(const k of [-1,1]){
      part(g,web,.014,-.313,k*.172,.54,.032,.048,.008);
      part(g,steel,.016,-.303,k*.172,.485,.019,.029,.006);
    }
  }
  part(g,base,.009,-.144,0,.427,.08,.428,.025);
  part(g,shell,.012,-.106,0,.486,.124,.487,.041,2);
  for(const k of [-1,1]){
    part(g,leather,.014,-.085,k*.231,.47,.101,.044,.022,2);
    if(s===k){
      const f=frame(g,-.012,-.108,s*.252,-.034);
      part(f,base,0,0,0,.185,.045,.009,.004);
      for(const [x,y,w,h,a] of [[-.046,0,.063,.014,0],[.006,.004,.017,.032,-.22],[.052,0,.026,.026,0]]){
        part(f,steel,x,y,s*.008,w,h,.012,.005).rotation.z=a;
      }
    }
  }
}
function tracks(root,s) {
  const rail=frame(root,3.097,.438,s*.424,0,'SecondRowRails'+(s>0?'L':'R'));
  for(const k of [-1,1]){
    const z=k*.151;
    part(rail,web,0,0,z,1.27,.016,.055,.007);
    part(rail,black,0,.006,z,1.239,.008,.03,.003);
    for(const v of [-1,1])part(rail,steel,0,.009,z+v*.019,1.239,.005,.007,.002);
    part(rail,base,.057,.024,z,.414,.029,.048,.011);
  }
  compact(rail);
}
function buckle(g,x,y,z){
  const b=frame(g,x,y,z,.27);
  part(b,web,0,-.036,0,.041,.117,.034,.011);
  part(b,shell,0,0,0,.062,.069,.043,.009);
  part(b,black,0,.031,0,.054,.01,.035,.004);
  part(b,garnet,0,.037,0,.043,.005,.018,.002);
}
function arm(g,s,inside) {
  const f=frame(g,-.024,.114,.279*s,-.027);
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

function tray(b){
  // A stowed electric table, its lock, hinge and the document pocket below.
  part(b,shell,.044,.258,0,.091,.497,.467,.043,2);
  part(b,base,.08,.244,0,.045,.416,.412,.022,2);
  part(b,leather,.098,.31,0,.022,.235,.399,.011,2);
  part(b,shell,.109,.308,0,.004,.216,.377,.002);
  part(b,steel,.091,.463,0,.008,.025,.071,.004);
  part(b,base,.096,.463,0,.005,.019,.06,.002);
  part(b,glow,.099,.463,0,.001,.003,.023);
  part(b,steel,.109,.196,0,.009,.007,.316,.003);
  part(b,base,.102,.113,0,.015,.141,.399,.007);
  part(b,shell,.111,.109,0,.021,.124,.389,.01);
  part(b,welt,.12,.17,0,.007,.009,.371,.003);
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
function legRest(g,second){
  const h=second?.242:.204,w=second?.404:.418;
  const angle=second?-.51:-.116;
  const f=frame(g,-.251+h*sin(angle),-.058-h*cos(angle),0,angle);
  part(f,shell,.039,h*.49,0,.065,h*1.024,w*.965,.029,2);
  cushion(f,w,h,.061,{kind:'leg',wing:.004,dart:.9,quilt:second?.063:0,split:false});
  for(const k of [-1,1]) {
    const p=V(.042,h*.346,k*.142).applyAxisAngle(V(0,0,1),f.rotation.z).add(f.position);
    tilted(g,steel,V(-.092,-.15,k*.142),p,.018,.023,.006);
  }
}

function chair(root,s,second){
  const g=frame(root,second?3.154:1.98,.759,s*(second?.424:.442),0,(second?'Captain':'FrontSeat')+(s>0?'L':'R'));
  chassis(g,second,s);
  const bottom=frame(g,-.248,-.021,0,-PI/2-.075);
  cushion(bottom,second?.505:.518,.484,.128,{kind:'seat',wing:.038,dart:.694,quilt:.057});
  legRest(g,second);
  const b=frame(g,second?.184:.16,-.032,0,second?-.239:-.188);
  cushion(b,second?.492:.513,.561,.129);
  head(b,0,.691,.295,.219,true);
  buckle(g,.081,.041,-s*.243);
  if(second){
    part(b,shell,.044,.251,0,.085,.49,.45,.041,2);
    part(b,leather,.074,.24,0,.034,.413,.397,.017,2);
    part(b,welt,.09,.246,0,.009,.007,.364,.004);
    arm(g,s,false);arm(g,-s,true);belt(g,b,s);
  }else tray(b);
  compact(g);
}

// 60:40 rear split with the centre backrest in the wider section.
function bench(root){
  const g=frame(root,4.206,.808,0,0,'RearBench');
  part(g,base,.057,-.155,0,.466,.155,1.172,.043,2);
  part(g,web,.043,-.114,0,.508,.097,1.177,.027,2);
  part(g,leather,.005,-.06,0,.467,.095,1.18,.04,2);
  for(const s of [-1,1]){
    part(g,base,.01,-.262,s*.406,.283,.212,.132,.035);
    part(g,web,.009,-.354,s*.405,.311,.046,.199,.017);
    part(g,steel,-.16,-.146,s*.389,.008,.015,.111,.004);
  }
  const back=frame(g,.195,-.036,0,-.211);
  for(const i of [-1,0,1]){
    const bottom=frame(g,-.234,-.022,i*.397,-PI/2-.031);
    cushion(bottom,i?.418:.39,.465,.111,{kind:'seat',wing:.012,dart:.84,quilt:i?.061:0});
    const b=frame(back,0,0,i*.42);
    cushion(b,i?.457:.392,.505,.121,{wing:i?.042:.009,dart:i?.747:.868,quilt:i?.059:0});
    head(b,0,i?.614:.596,i?.269:.237,i?.192:.174,false);
  }
  for(const [z,w] of [[-.439,.444],[.226,.874]]){
    part(back,leather,.046,.209,z,.056,.569,w,.027,2);
    part(back,web,.067,.212,z,.037,.519,w-.047,.018,2);
    part(back,base,.087,.249,z,.009,.091,.061,.004);
    part(back,black,.094,.246,z,.009,.069,.052,.004);
    part(back,steel,.101,.223,z,.009,.009,.038,.004);
  }
  for(const s of [-1,1]){
    const side=frame(g,0,0,.647*s,-.051);
    part(side,shell,0,.081,0,.42,.078,.077,.03,2);
    part(side,leather,-.012,.115,0,.391,.066,.082,.031,2);
    buckle(g,.128,.039,s*.196);
  }
  buckle(g,.16,.045,.15);
  // Raise outboard leather over the wheel tubs, leaving the seat width
  // unchanged above the bolsters.
  compact(g);
  for(const item of g.children){
    const attr=item.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      const z=abs(attr.getZ(i)),y=attr.getY(i);
      if(z>.59&&y<.049)attr.setY(i,mix(y,.03+y*.039,step(.59,.62,z)*(1-step(.018,.049,y))));
    }
  }
}

// Bake a seat's sub-parts in the seat's own coordinates and combine material
// runs. Each swivel stays at the centre of its seat, independent of the rails.
function compact(g) {
  const pieces=new Map();
  function walk(o,xf) {
    o.updateMatrix();
    const next=xf.clone().multiply(o.matrix);
    if(o.isMesh){
      const item=o.geometry;
      item.deleteAttribute('uv');
      item.clearGroups();
      const geo=(item.index?item:mergeVertices(item,1e-6)).applyMatrix4(next);
      if(!pieces.has(o.material))pieces.set(o.material,[]);
      pieces.get(o.material).push(geo);
    }
    for(const c of o.children)walk(c,next);
  }
  for(const c of g.children)walk(c,new T.Matrix4());
  g.clear();
  for(const [m,geos] of pieces)mesh(g,g.name+' • '+m.name.slice(7),m,mergeGeometries(geos));
}

export function seats(root) {
  for(const s of [1,-1]){
    chair(root,s,false);
    tracks(root,s);
    chair(root,s,true);
  }
  bench(root);
}
