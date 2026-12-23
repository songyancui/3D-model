import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const {PI,sin,cos,exp,pow,abs,min,max}=Math;
const {name,stage,seats,size,steering,cameras:cam={}}=JSON.parse($('#spec').textContent);
const [length,width,height,wb]=size.map(n=>n/1000);
const original=stage==='reference'&&/MEGA/i.test(name);
const side=steering==='right'?-1:1;
const clamp=T.MathUtils.clamp,vec=(...args)=>new T.Vector3(...args);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(19.5,1,.05,100);
const loader=$('#loading'),shell=$('#cover');
const palettes=[
 ['橡果棕',null,null],
 ['海苔绿',0x43554a,.61],
 ['莓莓蓝',0x68798d,.59],
 ['星河银',0xc8c6c2,.735],
 ['苔原灰',0xb6b3aa,.38],
 ['摩根粉',0xe0c9c8,.42]
];
document.title=name+' · 整车预览';
$('h1').textContent='零跑 A10';$('#cover strong').textContent=name;
$('#stage').textContent='2026 款 · 505 激光雷达版';
$('#layout').textContent='';
$('canvas').setAttribute('aria-label',name+' 三维模型，可旋转、缩放、点击车门开合');
let renderer,ctrl,car,camDest=null,dirty=true,current=0,prevTime=0;
const materials=new Set(),returns=new Map(),windshield=[],doors=[],ray=new T.Raycaster();
const progress=async (pct,txt)=>{
  $('#progress').style.width=pct+'%';loader.textContent=txt;
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
};
function decode64(src){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(src);
  const binary=atob(src),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes
}
function env(){
  // Photographed softboxes are supplemented with two long ceiling strips.
  // Their real radiance values keep a bright reflection on the silver lacquer.
  const element=$('#hdr'),raw=decode64(element.textContent);element.remove();
  const {data,width:w,height:h}=new HDRLoader().setDataType(T.FloatType).parse(raw.buffer);
  const bell=(x,width,p=2)=>exp(-pow(abs(x/width),p));
  const strip=(d,b)=>bell(Math.atan2(sin(d),cos(d)),b,6);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const lat=PI*(.5-(j+.5)/h),phi=2*PI*((i+.5)/w-.5),off=4*(j*w+i);
    const ceiling=1.55*bell(lat-.92,.45,4)+2.84*bell(lat-.805,.19,6)*(strip(phi-.85,.96)+strip(phi+2.28,1.24));
    const rim=1.38*bell(lat-.31+.082*sin(phi*2),.124,4)*(strip(phi-.41,1.16)+strip(phi+2.84,1.4));
    const border=.54*bell(lat-.31,.29,4)*strip(phi+1.42,.51);
    const fill=.058+.076*bell(lat+.72,.66)+.61*bell(lat-.1,.071,2)*strip(phi+1.04,.53);
    const energy=.44*bell(lat-.1,.35,4)+.40;
    for(let k=0;k<3;k++){
      const v=data[off+k];
      data[off+k]=fill+(.229-.021*k)*bell(lat+.509,.24,4)+ceiling*(.971+.029*k)+(border+rim)*(1.036-.036*k)+energy*12*v/(12+v)
    }
  }
  const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  t.colorSpace=T.LinearSRGBColorSpace;t.minFilter=t.magFilter=T.LinearFilter;
  t.mapping=T.EquirectangularReflectionMapping;t.flipY=true;t.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromEquirectangular(t).texture;
  scene.environmentIntensity=.93;scene.environmentRotation.y=-.41;
  t.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xfffdf9,0x9d8874,.24));
  for(const [x,y,z,p,c] of [[-4,6,3,.98,0xfff2e2],[3,4,-3,.62,0xe6efff],[-2,1,-2,.22,0xf0f2fe]]){
    const dir=new T.DirectionalLight(c,p);dir.position.set(x,y,z);scene.add(dir)
  }
}
function ground(){
  // Tyre contact points are derived from the loaded hubs, not the body centre.
  const tyres=['FL','FR','RL','RR'].map((id,i)=>{
    const wheel=car.getObjectByName('Wheel'+id)||car.getObjectByName(['Front_left','Front_right','Rear_left','Rear_right'][i]);
    return wheel?wheel.getWorldPosition(vec()):vec((i<2?-1:1)*wb/2,0,(i%2?-1:1)*width*.43);
  });
  const w=768,h=416,pixels=new Uint8Array(w*h*4);
  const field=(a,b,p=2)=>exp(-pow(abs(a),p)-pow(abs(b),p));
  const dx=length*1.72,dz=width*2.56;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i/w-.5)*dx,z=(.5-j/h)*dz;
    let density=.25*field((x/length-.039)/.56,z/(width*.60),2.6)
      +1.99*field(x/(length*.45),z/(width*.446),5.35)
      +.62*field((x/length-.014)/.51,(z/width+.040)/.53,4);
    for(const hub of tyres){
      const a=(x-hub.x)/max(.22,hub.y),b=(z-hub.z)/width;
      density+=1.32*field(a,b/.094)+4.1*field(a/.5,b/.065,4);
    }
    pixels[(j*w+i)*4+3]=255*(1-exp(-density));
  }
  function plane(pixels,w,h,width,height){
    const tex=new T.DataTexture(pixels,w,h);
    tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
    const shade=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));
    shade.rotation.x=-PI/2;shade.position.y=.0008;shade.renderOrder=-4;scene.add(shade);return shade;
  }
  plane(pixels,w,h,dx,dz);
  for(const d of doors){
    const pix=new Uint8Array(128*128*4);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++)pix[(y*128+x)*4+3]=Math.round(255*field((x-64)/36,(y-64)/30,2.5));
    d.shadow=plane(pix,128,128,d.rear?width*1.28:length*.41,d.rear?width*2.2:width*.70);
    d.center=d.node.worldToLocal(new T.Box3().setFromObject(d.node).getCenter(vec()));
  }
}
function shadowPose(){
  for(const d of doors){
    const p=d.node.localToWorld(d.center.clone());
    d.shadow.position.set(p.x,.001,p.z);
    d.shadow.rotation.set(-PI/2,0,d.node.rotation.y);
    d.shadow.material.opacity=(d.rear?.12:d.slide?.21:.33)*T.MathUtils.smoothstep(d.at,0,d.slide?.36:1);
  }
}
function shaderFinish(m){
  const key=m.name;
  if(/^Seat |^Cockpit |leather|suede|piping/.test(key)&&m.color &&!m.emissive.getHex())m.color.multiplyScalar(.88);
  if(m.normalMap) {
    for(const tex of [m.normalMap,m.map,m.roughnessMap])if(tex)tex.anisotropy=min(6,renderer.capabilities.getMaxAnisotropy());
  }
  if(/^Window (Rear|Front|Roof)$/.test(key)){
    m.userData.transmissionControl={value:0};
    if(key==='Window Front')m.opacity=.545;
    if(key==='Window Rear')m.opacity=.657;
    m.forceSinglePass=true;m.roughness=.051;
    m.onBeforeCompile=shader=>{
      shader.uniforms.cabinEye=m.userData.transmissionControl;
      shader.fragmentShader='uniform float cabinEye;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float normalView=abs(dot(normalize(vViewPosition),normal));
        float grazing=pow(1.-clamp(normalView,0.,1.),3.);
        float through=mix(diffuseColor.a,.45*diffuseColor.a,cabinEye);
        diffuseColor.a=mix(through,1.,grazing*.88);
        outgoingLight*=mix(.574,.305,cabinEye);
        #include <opaque_fragment>
      `);
    };
    m.customProgramCacheKey=()=> 'thin-pane';
  }else if(key.startsWith('Paint')){
    // A rasterised environment has no local reflection occlusion. Both
    // flanges face the sky in the reflection probe, even when recessed.
    const hem=key.includes('hem'),well=key.includes('inset');
    const occ=hem?'.018':well?'.35':'1.';
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 paintLocal;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        paintLocal=vec2((modelMatrix*vec4(transformed,1.)).y,abs(normal.z));
      `);
      shader.fragmentShader='varying vec2 paintLocal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float faceVisibility = ${occ};
        ${hem?'faceVisibility = mix(.17,.68,vDoorOpen);':''}
        outgoingLight*=mix(.75,1.,smoothstep(.19,1.13,paintLocal.x))*faceVisibility;
        #include <opaque_fragment>
      `);
      if(hem){
        m.userData.doorOpen??={value:0};
        shader.uniforms.vDoorOpen=m.userData.doorOpen;
        shader.fragmentShader='uniform float vDoorOpen;\n'+shader.fragmentShader;
      }
    };
    m.customProgramCacheKey=()=> 'silver-finish-'+occ;
  }
}
function initPaint(){
  const coatings=[...materials].filter(m=>m.name.startsWith('Paint'));
  if(!coatings.length){$('#color').hidden=true;return}
  for(const m of coatings)m.userData.initial={color:m.color.clone(),metal:m.metalness};
  const base=coatings.find(m=>!/hem|inset/.test(m.name))||coatings[0];
  palettes.forEach(([label,hex,metal],index)=>{
    const color=hex===null?base.color.clone():new T.Color(hex);
    const c=color.clone();
    const el=document.createElement('button');
    el.title=label;el.className='paint';el.setAttribute('aria-label',label);
    el.style.cssText='--light:#'+c.lerp(new T.Color(0xffffff),.18).getHexString()+';--tone:#'+color.getHexString()+';--shade:#'+color.multiplyScalar(.48).getHexString();
    el.append(document.createElement('i'));
    el.onclick=()=>{
      for(const m of coatings){
        if(hex===null){m.color.copy(m.userData.initial.color);m.metalness=m.userData.initial.metal}
        else{m.color.setHex(hex);m.metalness=metal;if(m.name.includes('inset')){m.color.multiplyScalar(.68);m.metalness*=.75}}
      }
      $('#tone').textContent=label;
      all('.paint').forEach((p,i)=>p.setAttribute('aria-pressed',i===index));
      dirty=true;
    };
    $('#swatches').appendChild(el);
  });
  $('.paint').click();
}
let interior=false,cutaway=false,drag=null,pan=0,pitch=0,zoom=1,mode=0;
const poses=[[-.799,.121],[0,.047],[.654,.12],null,null,null,[0,PI/2-.0001],[-.307,.095]];
const cabinCams={
  8:[[.118,1.224,.176],[-.69,.972,.235],40],
  9:[[-.336,1.155,.483],[-.474,.858,.762],27],
  3:cam.cockpit??(original?[[-.3775,1.325,0],[-1.4175,1.139,0],57]:[[-.05*length,height*.72,0],[-length*.26,.55*height,0],62]),
  4:cam.row2??(original?[[.2125,1.24,1.19],[.6325,1.122,-.07],63]:[[.012*length,height*.7,.35*width],[length*.19,.57*height,-width*.1],68]),
  5:cam.row3??(original?[[.7725,1.342,0],[-.1675,1.308,0],54]:[[length*.15,height*.71,.14*width],[length*.33,.61*height,0],67])
};
if(seats.length<3)$('[data-view="5"]').remove();
else if(original)$('[data-view="5"]').textContent='影音';
if(seats.length<2)$('[data-view="4"]').remove();
function doorUI(){
  const allOpen=doors.every(d=>d.to===1);
  $('#all').textContent=allOpen?'全部关闭':'全部开启';
  for(const d of doors){
    d.btn.setAttribute('aria-pressed',d.to?'true':'false');
    d.btn.title=(d.to?'关闭':'开启')+d.btn.textContent;
  }
}
function setDoor(d,to=1-d.to){
  if(mode===7 && to===1)setPose(1);
  if(mode===9 && to===1)setPose(3);
  d.to=to;doorUI();dirty=true;
}
function poseDoors(dt){
  const quick=matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const d of doors){
    if(d.at===d.to)continue;
    const step=quick?1:dt/d.seconds;
    d.at+=clamp(d.to-d.at,-step,step);
    for(const {value,interp} of d.tracks)value.fromArray(interp.evaluate(d.at*d.seconds));
    d.btn.dataset.state=d.at===1?'open':d.at===0?'closed':'moving';
    dirty=true;
  }
}
function setupDoors(clips){
  const labels={DoorFL:side>0?'主驾':'副驾',DoorFR:side>0?'副驾':'主驾',DoorRL:'左后门',DoorRR:'右后门',SlideL:'左滑门',SlideR:'右滑门',Liftgate:'尾门',Trunk:'行李厢'};
  for(const [name,label] of Object.entries(labels)){
    const clip=clips.find(c=>c.name==='Open_'+name);
    if(!clip)continue;
    const node=car.getObjectByName(name);
    if(!node||!clip.tracks.length||clip.duration<=0)throw Error('开合动画缺少对应车门或有效轨道 '+name);
    const btn=document.createElement('button');btn.textContent=label;
    btn.dataset.door=name;btn.dataset.state='closed';
    $('#doors i').before(btn);
    const tracks=clip.tracks.map(track=>{
      const {nodeName,propertyName}=T.PropertyBinding.parseTrackName(track.name);
      const value=T.PropertyBinding.findNode(car,nodeName)?.[propertyName];
      if(!value?.fromArray)throw Error('动画无法定位 '+track.name);
      return {value,interp:track.createInterpolant()};
    });
    const d={node,btn,tracks,at:0,to:0,seconds:clip.duration,rear:/Liftgate|Trunk/.test(name),slide:name.startsWith('Slide')};
    btn.onclick=()=>setDoor(d);doors.push(d);
  }
  if(!doors.length){$('#doors').hidden=true;return}
  $('#all').onclick=()=>{
    const to=doors.every(d=>d.to===1)?0:1;
    if(mode===7 && to===1)setPose(1);
  if(mode===9 && to===1)setPose(3);
    for(const d of doors)d.to=to;
    doorUI();dirty=true
  };
  doorUI();
}
function rotate(on){
  ctrl.autoRotate=on&&!interior;
  $('#rotate').setAttribute('aria-pressed',ctrl.autoRotate);
  if(ctrl.autoRotate){camDest=null;mark(-1)}
  dirty=true;
}
function mark(i){current=i;all('[data-view]').forEach(b=>b.setAttribute('aria-pressed',i===+b.dataset.view))}
function insideCamera(){
  const [pos,look,fov]=cabinCams[mode];
  camera.position.fromArray(pos);
  if(original&&mode===4&&!cam.row2){
    const s=T.MathUtils.smootherstep(doors.find(d=>d.node.name==='SlideL')?.at||0,.38,.83);
    camera.position.lerp(vec(.0425,1.25,.781),1-s);
  }
  camera.lookAt(vec(...look));
  const q=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');
  q.y+=pan;q.x+=pitch;
  camera.quaternion.setFromEuler(q);
  const tan=Math.tan(fov*PI/360)*1.7/clamp(camera.aspect,1.24,1.91)/zoom;
  camera.fov=clamp(Math.atan(tan)*360/PI,20,108);
  camera.updateProjectionMatrix();
}
function frame(){
  const [theta,el]=poses[mode];
  const cot=1/(2*Math.tan(camera.fov*PI/360));
  if(mode===7){
    const r=max(.827/camera.aspect,.468)*cot;
    const center=cam.seam??(original?[-.214,.966,.965]:[-.04*length,.57*height,side*.49*width]);
    return {center:vec(...center),sph:new T.Spherical(r,PI/2-el,center[2]>=0?theta:PI-theta)};
  }
  const open=max(0,...doors.filter(d=>d.rear).map(d=>d.at));
  const spread=max(0,...doors.filter(d=>!d.rear&&!d.slide).map(d=>d.at));
  const highHatch=!original&&doors.some(d=>d.node.name==='Liftgate');
  const tall=mode===6?width*(1.69+spread*1.3):height*(1.72+(highHatch?.79:.34)*open+.13*spread);
  const phone=innerWidth<=760&&innerHeight>innerWidth;
  const span=length*((mode===1||mode===6?1.202:1.147)+.18*open+.1*spread)*(phone?.91:1);
  const radius=max(span/camera.aspect,tall)*cot;
  const center=vec(length*(.079*open-.003),height*(mode===6?.47:.49+open*(highHatch?.225:.065)),0);
  return {center,sph:new T.Spherical(radius,PI/2-el,theta)};
}
function setPose(i,now=false){
  const wasInside=interior,wasCut=cutaway;
  if(i===7||i===9){for(const d of doors)if(i===7||d.node.name==="DoorFL")d.to=0;doorUI()}
  ctrl.minDistance=i===7?.48:length*.47;
  mode=i;mark(i);rotate(false);camDest=null;
  document.body.classList.toggle('detail',i===7);
  interior=!!cabinCams[i];cutaway=i===6;
  document.body.classList.toggle('inside',interior);
  $('#hint').innerHTML=interior?'拖动环视 · 滚轮缩放':(cutaway?'去顶俯视 · 拖动旋转':'拖动旋转 · 滚轮缩放')+(doors.length?'<br><span>点击车门开合</span>':'');
  if(i===7)$('#hint').innerHTML='门把手与门缝<br><span>滚轮缩放查看细节</span>';
  for(const o of windshield)o.visible=!cutaway;
  renderer.toneMappingExposure=interior?.845:cutaway?.86:.96;
  for(const m of materials.values()){
    if(m.userData.transmissionControl)m.userData.transmissionControl.value=interior?1:0;
  }
  ctrl.enabled=!interior;
  camera.near=mode===3?.134:mode===8?.242:interior?.012:.085;
  camera.far=interior?18:140;
  pan=pitch=0;zoom=1;
  viewport();dirty=true;
  if(interior){insideCamera();return}
  camera.fov=19.5;camera.updateProjectionMatrix();
  const {sph:dest,center}=frame();
  const start=new T.Spherical().setFromVector3(camera.position.clone().sub(ctrl.target));
  dest.theta=start.theta+Math.atan2(sin(dest.theta-start.theta),cos(dest.theta-start.theta));
  if(now||wasInside||wasCut||cutaway||matchMedia('(prefers-reduced-motion: reduce)').matches){
    ctrl.target.copy(center);
    camera.position.setFromSpherical(dest).add(ctrl.target);ctrl.update()
  }else camDest={dest,start,center,origin:ctrl.target.clone(),at:performance.now()};
}
function viewport(){
  let h=innerHeight,top=0;
  if(interior&&innerWidth<=620&&innerHeight>540){
    const from=$('header').getBoundingClientRect().bottom+20,to=$('footer').getBoundingClientRect().top-20;
    h=Math.max(150,Math.min(to-from,Math.round(innerWidth*.94)));
    top=Math.round((to+from-h)/2);
  }
  renderer.setSize(innerWidth,h,false);
  const style=renderer.domElement.style;style.height=h+'px';style.top=top+'px';
  camera.clearViewOffset();
  camera.aspect=innerWidth/h;
  ctrl.maxDistance=max(40,28/camera.aspect);camera.updateProjectionMatrix();
}
function resize(){
  if(current>=0)setPose(current,true);
  else{
    const old=camera.aspect;viewport();
    camera.position.sub(ctrl.target).multiplyScalar(min(old,1.8)/min(camera.aspect,1.8)).add(ctrl.target);
    ctrl.update()
  }
  dirty=true;
}
function reframe(){
  const pose=new T.Spherical().setFromVector3(camera.position.clone().sub(ctrl.target));
  const dir=sin(2*pose.theta),scale=min(1.12,length*2.31/pose.radius),tilt=sin(pose.phi);
  const x=.040*dir*scale*tilt,y=(innerWidth<=760&&innerHeight>innerWidth?.03:0)+.033*abs(dir)*scale**2*tilt;
  if(mode===7)camera.clearViewOffset();
  else camera.setViewOffset(innerWidth,innerHeight,innerWidth*x,innerHeight*y,innerWidth,innerHeight);
}
function input(){
  const canvas=renderer.domElement,points=new Map();
  let pinch;
  function pinchDistance(){
    const [a,b]=points.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  canvas.addEventListener('pointerdown',e=>{
    if(interior){
      canvas.setPointerCapture(e.pointerId);
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(points.size===2)pinch={distance:pinchDistance(),zoom};
    }
    if(!e.isPrimary||e.button!==0){drag=null;if(!interior)mark(-1);return}
    drag={x:e.clientX,y:e.clientY,pan,pitch,moved:false};
  });
  canvas.addEventListener('pointermove',e=>{
    if(interior&&points.has(e.pointerId)){
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(points.size===2&&pinch){
        zoom=clamp(pinch.zoom*pinchDistance()/pinch.distance,.79,2.0);dirty=true;return;
      }
    }
    if(!drag||!e.isPrimary)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(dx*dx+dy*dy<25&&!drag.moved)return;
    drag.moved=true;
    if(!interior){if(current>=0)mark(-1);return}
    pan=drag.pan+dx/canvas.clientHeight*1.36/zoom;
    pitch=clamp(drag.pitch+dy/canvas.clientHeight*1.36/zoom,-1.19,1.28);dirty=true
  });
  canvas.addEventListener('pointercancel',e=>{points.delete(e.pointerId);drag=null});
  canvas.addEventListener('pointerup',e=>{
    points.delete(e.pointerId);
    const pick=drag&&!drag.moved&&!interior;drag=null;if(!pick)return;
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
    const hits=ray.intersectObject(car,true);
    for(const hit of hits){
      let o=hit.object,pass=true,door;
      while(o){
        if(!o.visible){pass=false;break}
        door=door||doors.find(d=>d.node===o);o=o.parent;
      }
      if(!pass)continue;
      if(door)setDoor(door);
      break;
    }
  });
  canvas.addEventListener('wheel',e=>{
    if(!interior){mark(-1);return}
    e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),.79,2.0);dirty=true;
  },{passive:false});
}
function loop(t){
  requestAnimationFrame(loop);
  const delta=min(.20,max(0,(t-prevTime)/1000));prevTime=t;
  poseDoors(delta);
  if(!interior){
    if(camDest){
      const {dest,start,at,origin,center}=camDest;
      let f=clamp((t-at)/680,0,1);f=f*f*(3-2*f);
      const pose=new T.Spherical(...['radius','phi','theta'].map(k=>T.MathUtils.lerp(start[k],dest[k],f)));
      ctrl.target.lerpVectors(origin,center,f);camera.position.setFromSpherical(pose).add(ctrl.target);
      if(f===1)camDest=null;dirty=true
    }else if(current>=0&&dirty){
      const {center,sph}=frame();ctrl.target.copy(center);camera.position.setFromSpherical(sph).add(center);
    }
    ctrl.update(delta);
  }
  if(dirty){
    for(const {hem,owner} of returns.values()){
      const gap=owner?owner.at:max(0,...doors.filter(d=>!d.rear).map(d=>d.at));
      hem.userData.doorOpen.value=T.MathUtils.smoothstep(gap,.018,.36);
    }
    shadowPose();
    if(interior)insideCamera();else reframe();
    renderer.render(scene,camera);dirty=false
  }
}
function surface(o){
  if(/^(CanopyRoof|RoofGroup|Windscreen|Windshield|Wiper|Glass[ _](gasket|welt)|Canopy[ _]surround)/i.test(o.name))windshield.push(o);
  if(!o.isMesh)return;
  if(/^(Folded_return|Bottom_hem|Painted_door_lining|Folded_hatch_return|Latch_flange)/.test(o.name)){
    let parent=o,owner;
    while(parent&&!owner){owner=doors.find(d=>d.node===parent);parent=parent.parent}
    const id=owner?.node.name||'fixed';
    if(!returns.has(id)){
      const hem=o.material.clone();
      hem.name='Paint hem '+id;
      hem.userData.doorOpen={value:0};
      returns.set(id,{hem,owner});
    }
    o.material=returns.get(id).hem;
  }
  for(const m of [].concat(o.material)){
    if(materials.has(m))continue;
    if(m.transparent)m.depthWrite=false;
    shaderFinish(m);materials.add(m);
    if(/^(Light|LED)|车灯|尾灯|日行灯/i.test(m.name)&&m.emissive)m.userData.orig={color:m.color.clone(),em:m.emissiveIntensity};
  }
}
function failure(err){
  console.error(err);
  shell.classList.remove('done');shell.classList.add('error');loader.classList.remove('ready');
  loader.textContent='模型加载失败。请检查是否支持 WebGL 2 或使用本地查看器打开 model.glb。'+(err?.message??'');
}
async function init(){
  await progress(9,'正在解压整车模型…');
  const src=$('#source'),raw=decode64(src.textContent);src.remove();
  const data=typeof DecompressionStream==='function'
    ?new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    :gunzipSync(raw);
  await progress(33,'正在准备摄影棚灯光…');
  renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.domElement.addEventListener('webglcontextlost',()=>failure(Error('图形上下文已丢失，请刷新页面。')));
  renderer.setPixelRatio(min(devicePixelRatio,1.85,Math.max(1,Math.sqrt(3900000/(innerWidth*innerHeight)))));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  ctrl=new OrbitControls(camera,renderer.domElement);ctrl.enablePan=false;ctrl.enableDamping=true;ctrl.dampingFactor=.145;
  ctrl.autoRotateSpeed=.87;ctrl.rotateSpeed=.64;ctrl.minPolarAngle=.001;ctrl.maxPolarAngle=1.559;
  ctrl.target.set(-.016,.48*height,0);
  ctrl.addEventListener('change',()=>dirty=true);
  ctrl.addEventListener('start',()=>{camDest=null;rotate(false)});
  env();
  await progress(56,'正在装配车身与座舱…');
  const asset=await new GLTFLoader().parseAsync(data.buffer,'');
  car=asset.scene;scene.add(car);car.updateMatrixWorld(true);
  setupDoors(asset.animations);car.traverse(surface);ground();
  await progress(81,'正在准备材质和车门…');
  initPaint();input();
  $('#reset').onclick=()=>setPose(mode,true);
  all('[data-view]').forEach(b=>b.onclick=()=>setPose(+b.dataset.view));
  if(![...materials].some(m=>m.userData.orig))$('#light').hidden=true;
  $('#light').onclick=()=>{
    const on=$('#light').getAttribute('aria-pressed')!=='true';
    $('#light').setAttribute('aria-pressed',on);
    for(const m of materials)if(m.userData.orig){
      const {color,em}=m.userData.orig;
      m.emissiveIntensity=on?em:0;m.color.copy(color).multiplyScalar(on?1:.068);
    }
    dirty=true;
  };
  $('#rotate').onclick=()=>rotate(!ctrl.autoRotate);
  if(!document.fullscreenEnabled)$('#full').hidden=true;
  $('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  window.addEventListener('resize',resize);
  const order=all('[data-view]').map(b=>+b.dataset.view);
  window.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')setPose(order[(order.indexOf(mode)+(e.key==='ArrowLeft'?order.length-1:1))%order.length]);
    if(e.key==='Home')setPose(0);
  });
  setPose(0,true);shadowPose();reframe();renderer.render(scene,camera);
  await progress(100,'已就绪');
  loader.classList.add('ready');shell.classList.add('done');requestAnimationFrame(loop);
}
window.addEventListener('load',()=>init().catch(failure));
