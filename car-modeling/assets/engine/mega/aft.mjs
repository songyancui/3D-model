import {V,seq,multi,mix,step,group,box,oval,grid,strand,patch,sin,cos,sqrt,PI,abs,max,min} from '../geometry.mjs';
import {makeLiBadge} from './wheel.mjs';
import {lettering} from './lettering.mjs';

// Backlight, full-width combination lamp and outer stamping move together.
// All ordinates below are in the body datum, in metres. Only the passenger
// compartment side of the shut faces belongs to the fixed rear quarters.
export function aft({tail,body,back,hatchWindow,lipY,side,belt,topY,paint,black,rub,seam,steel,alloy,dark,trim,led,red,ruby,lens,silk,lower}){
  const gate=group(tail,'Tailgate outer panel');
  const lamp=group(tail,'Combination lamp');
  const bumper=group(body,'Rear apron');
  // Keep the liner and hinge castings inside the outer envelope when shut.
  const threshold=body.parent.getObjectByName('Load sill');
  if(threshold){
    threshold.position.x=5.192;
    threshold.scale.z=.896;
  }
  for(const part of tail.children)if(part.name==='Hinge'){
    part.position.x=5.133;
    part.position.y=1.538;
  }
  const at=(t,y,h=0)=>back(y,t).add(V(h,0,0));
  const span=(w,n=104)=>seq(-1,1,n).map(t=>w*sin(t*1.43)/sin(1.43));
  const pane=hatchWindow??((u,v)=>back(1.217+.296*v,u*(.933-.068*v**5)));

  // Rounded lower corners of the pressed sheet, with denser spacing at
  // the return radius. The outer face rolls away into the shut line.
  const U=span(1,132);
  const H=multi([0],[.002,3],[.015,4],[.11,10],[.22,8],[.74,26],[.95,14],[.993,5],[1,4]);
  function skin(u,v){
    const d=1-min(v/.252,1), t=u*(.975-.132*(1-sqrt(max(0,1-d*d))));
    const y=mix(.586+.014*t*t,1.092+.002*t*t,v);
    const shoe=.0018*step(.674,.652,y);
    const roll=.0035*max(step(.995,1,abs(u)),step(.011,0,v),step(.991,1,v));
    const shelf=.002*step(.41,.61,abs(t))*step(.96,1.014,y)*step(1.077,1.03,y);
    return at(t,y,.0065-shoe-roll-shelf);
  }
  grid(gate,'Pressed liftgate skin',paint,U,H,skin,true);
  function hem(coordinates,edge,reverse){
    const offsets=[[0,0],[-.001,0],[-.003,.0006],[-.007,.001],[-.012,.0015]];
    grid(gate,'Folded panel edge',paint,coordinates,offsets,(s,[x,d])=>{
      const p=edge(s); p.x+=x; p.y+=d; return p;
    },reverse);
    strand(gate,'Recessed gate seal',rub,coordinates.map(s=>edge(s).add(V(-.003,0,0))),.0034);
  }
  hem(U,u=>skin(u,0),false);
  for(const k of [-1,1]){
    hem(H,v=>skin(k,v),k>0);
    // Continuous dark return between each hatch edge and the D-pillar.
    const yr=seq(.581,1.58,66);
    grid(bumper,'Aperture return',rub,yr,3,(y,f)=>at(k*mix(.976,.981,f),y,-.003-.005*sin(PI*f)),k<0);
    strand(gate,'Liftgate vertical gasket',rub,yr.map(y=>at(.977*k,y,-.001)),.00235);
    strand(gate,'Backlight ceramic edge',black,seq(0,1,34).map(v=>pane(k,v)),.004);
  }
  // The upper edge follows the crown of the rear screen. The small
  // camera sits in the middle of the black spoiler lip.
  const roofLine=t=>1.534-.018*t*t-.023*t**8;
  grid(gate,'Header lip',black,span(.947,82),7,(t,f)=>at(t,roofLine(t)+f*.025,.002+.008*sin(PI*f)),true);
  strand(gate,'Glass upper seal',rub,span(.865,65).map(t=>at(t,1.513,.0006)),.0032);
  strand(gate,'Roof shut line',rub,span(.976,83).map(t=>at(t,1.579,.0008)),.0028);
  patch(gate,'High stop lamp', ruby, (t,y)=>at(t,y-.018*t*t,.0101),-.357,.357,1.534,1.54,.0026,64,2,true);
  oval(gate,'Upper camera bezel',black,at(0,1.554,.006),.028,.037,.064);
  oval(gate,'Mirror camera lens',lens,at(0,1.554,.018),.009,.015,.015);
  for(const v of seq(.126,.9,9)){
    grid(gate,'Backlight heating trace',dark,seq(-.992,.992,52),[-.0012,.0012],
      (u,h)=>pane(u,v+h).add(V(-.0012,0,0)),true);
  }

  // The continuous red optic sits within the smoked moulding. Both ends
  // terminate inboard of the black surround with small radiused corners.
  const paneFace=(t,y,h=0)=>at(t,y+.003*t*t,.003+h);
  grid(lamp,'Smoked lamp housing',black,span(.977,134),seq(1.092,1.213,18),
    (t,y)=>paneFace(t,y,.0016*sin(PI*(y-1.092)/.121)),true);
  for(const y of [1.092,1.213]){
    strand(lamp,'Lamp perimeter',rub,span(.974).map(t=>paneFace(t,y,.0007)),.0019);
  }
  for(const [label,mat,w,height,offset] of [
    ['Lens border',rub,.963,.033,.0023],['Ruby edge',ruby,.952,.021,.0034],['Continuous optical blade',red,.948,.0145,.0046]
  ]){
    patch(lamp,label,mat,(t,y)=>paneFace(t,y,offset+.0007*cos((y-1.166)*PI/height)),
      -w,w,1.166-height/2,1.166+height/2,.002,156,4,true);
  }
  for(const k of [-1,1]){
    for(const [a,b] of [[.373,.453],[.487,.575],[.585,.787],[.821,.944]]){
      patch(lamp,'Combination lamp cell',lens,(t,y)=>paneFace(k*t,y,.0028),a,b,1.125,1.137,.0013,18,2,k>0);
      grid(lamp,'Prismatic edge',steel,seq(a+.001,b-.001,13),[1.135,1.136],(t,y)=>paneFace(k*t,y,.003),k>0);
    }
  }
  patch(lamp,'Centre reverse lens',lens,(t,y)=>paneFace(t,y,.0027),-.1,.1,1.125,1.137,.0013,24,3,true);
  const emblem=makeLiBadge(.096,alloy);gate.add(emblem);emblem.rotation.y=PI/2;
  emblem.rotateX(-.431);emblem.position.copy(at(0,1.264,.0018));

  // Camera, boot release and recessed number-plate illumination under
  // the trailing edge of the black lamp moulding.
  box(gate,'Number plate eyebrow',black,V(5.342,1.089,0),.024,.012,.483,.005);
  for(const k of [-1,1]){
    box(gate,'Licence lamp socket',trim,V(5.339,1.083,k*.164),.021,.004,.064,.0017);
    box(gate,'Licence lamp',led,V(5.34,1.081,k*.164),.013,.002,.039,.0009);
  }
  box(gate,'Boot release',rub,V(5.339,1.083,-.077),.016,.005,.071,.002);
  box(gate,'Parking camera housing',black,V(5.339,1.075,0),.023,.035,.043,.011);
  oval(gate,'Rear camera ring',dark,V(5.349,1.072,0),.008,.021,.021);
  oval(gate,'Rear camera optic',lens,V(5.3525,1.072,0),.005,.014,.014);
  patch(gate,'Rear sensor seat',rub,(t,y)=>at(t,y,.007),-.021,.021,.704,.772,.02,14,6,true);
  patch(gate,'Rear sensor',black,(t,y)=>at(t,y,.008),-.018,.018,.707,.769,.017,12,4,true);
  oval(gate,'Rear sensor lens',lens,at(0,.725,.009),.005,.015,.015);
  box(gate,'Show plate',trim,V(5.339,.957,0),.014,.141,.484,.0065);
  box(gate,'Graphite face',black,V(5.346,.957,0),.004,.135,.478,.0019);
  lettering(gate,'MEGA',.207,.041,.0016,silk,V(5.349,.957,.063),PI/2,123);
  lettering(gate,'Home',.11,.048,.0016,silk,V(5.349,.959,-.134),PI/2);
  // Drape the raised type onto the actual stamped skin at the corners.
  function stamp(word,t,y,w,h,spacing,slant){
    const tag=lettering(gate,word,w,h,.003,steel,V(0,0,0),0,spacing,slant);
    const geo=tag.geometry, pos=geo.attributes.position;
    const z=back(y,t).z;
    for(let i=0;i<pos.count;i++){
      const py=y+pos.getY(i), pz=z-pos.getX(i);
      let u=t;
      for(let j=0;j<3;j++)u+=(pz-back(py,u).z)/.94;
      const px=back(py,u).x+.0076+pos.getZ(i);
      pos.setXYZ(i,px,py,pz);
    }
    geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  }
  stamp('理想',.824,.711,.082,.033,152,0);
  stamp('MEGA',-.755,.711,.093,.027,40,.08);
  stamp('Home',-.848,.713,.06,.027,0,.12);

  // The black border turns onto the side at the bottom, joining the
  // sill without a sharp break. The panel parting runs into the arch.
  for(const k of [-1,1]){
    const breadth=y=>.008+.012*step(1.43,1.06,y)+.084*(1-sqrt(1-min(1,max(0,(.441-y)/.104))**2));
    const edge=y=>lipY(y)-breadth(y);
    const heights=multi([.337],[.342,6],[.441,18],[1.482,72]);
    grid(bumper,'Corner wrap',black,7,heights,(u,y)=>side(mix(edge(y),lipY(y),u),y,k,.0016),k<0);
    strand(bumper,'Quarter panel trailing edge',rub,heights.filter(y=>y>.342).map(y=>side(edge(y),y,k,.0004)),.0017);
    const line=[[4.543,.644],[4.556,.66],[4.578,.686],[4.621,.733],[4.66,.766],[4.692,.781],[4.732,.787],[4.842,.794],[4.976,.801],[edge(.806),.806]];
    strand(bumper,'Rear bumper parting',seam,line.map(([x,y])=>side(x,y,k,.0007)),.00165);
    const fin=seq(1,.978,17).map(t=>at(k*t,.806,.0008));
    strand(bumper,'Corner parting',rub,[side(edge(.806),.806,k,.002),side(lipY(.806),.806,k,.002),...fin.slice(1)],.0014);
    for(const [mat,h,w,a,b] of [[black,.006,.044,.514,.885],[ruby,.008,.018,.536,.864]]){
      patch(bumper,'Rear reflector',mat,(t,y)=>at(k*(t+.017*(y-.367)/w),y+.013*t*t,h),
        a,b,.367-w/2,.367+w/2,w*.39,36,3,k>0);
    }
  }
  grid(lower,'Lower finisher',steel,span(1,108),12,(u,v)=>{
    const t=u*(.884-.019*v**3);
    return at(t,.303+.046*v+.007*t*t-.008*step(.492,.569,abs(t))*v,.004+.0015*sin(v*PI));
  },true);
  strand(lower,'Rear valance joint',rub,span(.999,112).map(t=>at(t,.493,.0018)),.0019);
}
