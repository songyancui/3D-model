// Offline checks against exported geometry and animation, independent of the source parameters.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import validator from 'gltf-validator';

const V = () => new T.Vector3();
const mm = n => Math.round(n * 10000) / 10;
const round = n => Math.round(n * 10000) / 10000;
const xyz = v => v.toArray().map(mm);
const middle = box => box.getCenter(V());
const size = box => box.getSize(V());
const doors = ['DoorFL','DoorFR','DoorRL','DoorRR','SlideL','SlideR','Liftgate','Trunk'];
const wheels = {FL:'Front left', FR:'Front right', RL:'Rear left', RR:'Rear right'};
const report = {
  pass:false, errors:[], warnings:[],
  scope:'仅检查导出模型的结构、尺寸和动作采样。技术通过不代表外观已核准，也不代表具有制造精度。',
  manualReview:[
    '对照同年款照片，核实轮廓、门缝、把手开孔、滑轨、门板纹理、座位数和内饰细节。',
    '逐门检查门框、车身、密封件和相邻门的穿插，检查全开与中途反向。离散采样不能证明无碰撞。',
    '实看车漆反射、玻璃通透度与贴图清晰度，复核去顶和驾驶舱机位。脚本不解码贴图或评价画质。'
  ]
};
const fail = s => report.errors.push(s);
const warn = s => report.warnings.push(s);
function tolerance(label, delta, advisory, limit) {
  const d = Math.abs(delta);
  if (d > advisory) (d > limit ? fail : warn)(label+'偏差 '+round(d)+' mm，'+
    (d > limit ? '超过检查上限 '+round(limit) : '建议复核，提示阈值 '+round(advisory))+' mm');
}
function measure(scene, parser, spec) {
  scene.updateMatrixWorld(true);
  const byName = new Map(), boxes = new Map(), materials = new Set();
  const body = new T.Box3(), withSensors = new T.Box3(), full = new T.Box3();
  const rawName = o => parser.json.nodes[parser.associations.get(o)?.nodes]?.name || o.name;
  const wheelNames = new Set([...Object.values(wheels), ...Object.keys(wheels).map(x=>'Wheel'+x)]);
  let count = 0, triangles = 0, noNormals = 0;
  scene.traverse(o => {
    const n = rawName(o);
    if (!byName.has(n)) byName.set(n, []);
    byName.get(n).push(o);
    if (!o.isMesh) return;
    const g = o.geometry, positions = g.attributes.position;
    const faces = Math.floor((g.index?.count ?? positions?.count ?? 0)/3);
    if (!faces || !positions?.count) return fail(n+' 缺少三角面或顶点');
    if (o.isSkinnedMesh || o.isInstancedMesh || g.morphAttributes?.position?.length)
      return fail(n+' 含骨骼、实例或形变，需先烘焙再做当前尺寸检查');
    if (!g.attributes.normal) noNormals++;
    for (const m of [o.material].flat()) materials.add(m);
    // Read actual vertex positions rather than trusting accessor min/max or declared dimensions.
    const b = new T.Box3(), point = V();
    for (let i=0; i<positions.count; i++) {
      b.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld));
    }
    if (![...b.min.toArray(),...b.max.toArray()].every(Number.isFinite))
      throw Error('网格含非有限坐标 '+n);
    let exclude = false, sensor = false;
    for (let p=o; p; p=p.parent) {
      if (!boxes.has(p)) boxes.set(p, new T.Box3());
      boxes.get(p).union(b);
      const tag = rawName(p);
      exclude ||= wheelNames.has(tag) || /mirror|后视镜/i.test(tag);
      sensor ||= /side[ _]?perception|camera[ _]?pod|side[ _]?repeater|侧摄像/i.test(tag);
    }
    full.union(b);
    if (!exclude) withSensors.union(b);
    if (!exclude && !sensor) body.union(b);
    count++;
    triangles += faces;
  });
  if (!count || body.isEmpty() || size(body).toArray().some(v=>v<=0))
    throw Error('默认场景没有有效的立体车身网格');
  report.geometry = {meshes:count, triangles,triangleCountBasis:'按场景中实际出现次数累计，包含共享网格的每个实例', meshesWithoutNormals:noNormals,
    closedMinMm:xyz(full.min), closedMaxMm:xyz(full.max), fullWidthMm:mm(size(full).z),
    widthWithSideSensorsMm:mm(size(withSensors).z), groundMm:mm(full.min.y)};
  if (noNormals) warn(noNormals+' 个网格缺少法线，需检查车身折光');
  const dims = [size(body).x, size(body).z, body.max.y].map(mm);
  report.dimensions = {targetMm:spec.size, measuredMm:[...dims,null],
    order:['长','车身宽','离地总高','轴距'],
    method:'关门姿态，以米为单位读取世界坐标。车身排除轮组、命名含 Mirror 的镜体和有标记的侧摄像头组件。轴距取前后轮心组 X 坐标差。',
    thresholds:'展示项目复核阈值，长宽高偏差超过 1% 提示、3% 报错，轴距偏差超过 5 mm 提示、20 mm 报错。'};
  dims.forEach((d,i)=>tolerance(report.dimensions.order[i],d-spec.size[i],spec.size[i]*.01,spec.size[i]*.03));
  tolerance('车身纵向中心', mm(middle(body).x), 10, 50);
  tolerance('车身横向中心', mm(middle(body).z), 10, 50);
  tolerance('最低点距地面', mm(full.min.y), 5, 20);
  function unique(...names) {
    const a = names.flatMap(n=>byName.get(n) || []);
    if (a.length !== 1) { fail(names[0]+(a.length?' 节点重名':' 缺失')); return; }
    if (!boxes.has(a[0])) { fail(names[0]+' 没有随动网格'); return; }
    return a[0];
  }
  const wheel = report.wheels = {};
  for (const [id,name] of Object.entries(wheels)) {
    const node = unique('Wheel'+id,name);
    if (!node) continue;
    const center = node.getWorldPosition(V()), b = boxes.get(node), d = size(b);
    wheel[id] = {node:rawName(node), centerMm:xyz(center), dimensionsMm:xyz(d), groundMm:mm(b.min.y)};
    if (center.z * (id.endsWith('L') ? 1 : -1) <= 0) fail(id+' 轮心左右方向错误');
    tolerance(id+' 轮胎接地',mm(b.min.y),5,20);
    tolerance(id+' 轮心与轮组几何中心的 XY 距离',mm(Math.hypot(center.x-middle(b).x,center.y-middle(b).y)),5,20);
    if (d.y < .2 || d.z < .04 || Math.abs(d.x/d.y-1) > .1) fail(id+' 轮组几何尺寸异常');
    if (Array.isArray(spec.tyre) && spec.tyre.length===3 && spec.tyre.every(Number.isFinite)) {
      const [width,ratio,inches] = spec.tyre;
      const diameter = inches*25.4 + 2*width*ratio/100;
      wheel[id].targetDiameterMm = round(diameter);
      tolerance(id+' 轮胎直径',mm(d.y)-diameter,diameter*.015,diameter*.05);
    }
  }
  if (Object.keys(wheel).length===4) {
    const c = id=>wheel[id].centerMm;
    const wb = ['L','R'].map(side=>c('R'+side)[0]-c('F'+side)[0]);
    report.dimensions.measuredMm[3]=round((wb[0]+wb[1])/2);
    report.dimensions.tracksMm=['F','R'].map(axle=>round(c(axle+'L')[2]-c(axle+'R')[2]));
    report.dimensions.frontOverhangMm=round((c('FL')[0]+c('FR')[0])/2-mm(body.min.x));
    if (Number.isFinite(spec.frontOverhang))
      tolerance('前悬',report.dimensions.frontOverhangMm-spec.frontOverhang,10,35);
    report.dimensions.tracksMm.forEach((w,i)=>{
      if (Number.isFinite(spec.tracks?.[i])) tolerance((i?'后':'前')+'轮距',w-spec.tracks[i],5,20);
    });
    wb.forEach((v,i)=>tolerance((i?'右':'左')+'轴距',v-spec.size[3],5,20));
    for (const axle of ['F','R']) {
      const a=c(axle+'L'), b=c(axle+'R');
      for (let k=0;k<3;k++) tolerance(axle+' 轮组对称 '+['X','Y','Z'][k],a[k]-(k===2?-b[k]:b[k]),5,20);
    }
  }
  const cabin = unique('Cabin');
  unique('CanopyRoof');
  const seats = [];
  for (const [name, nodes] of byName) {
    const s = name.match(/^Seat_(\d+)_([LCR])$/);
    const legacy = {FrontSeatL:[1,'L'],FrontSeatR:[1,'R'],CaptainL:[2,'L'],CaptainR:[2,'R'],RearBench:[3,'bench']}[name];
    if (!s && !Array.isArray(legacy)) continue;
    const [row,side] = s ? [+s[1],s[2]] : legacy;
    const n = unique(name);
    if (!n) continue;
    const pos = middle(boxes.get(n));
    if ((side==='L'&&pos.z<=0)||(side==='R'&&pos.z>=0)) fail(name+' 左右位置错误');
    if (cabin && cabin.getObjectById(n.id)!==n) fail(name+' 没有归入 Cabin');
    seats.push({name,row,side,centerMm:xyz(pos)});
  }
  report.seating = {target:spec.seats, nodes:seats};
  if (seats.some(s=>s.row<1||s.row>spec.seats.length)) fail('存在座位配置之外的座位排');
  let previous = -Infinity;
  spec.seats.forEach((expected,i)=>{
    const row = seats.filter(s=>s.row===i+1);
    if (row.some(s=>s.side==='bench')) {
      if (row.length!==1) fail('后排连座与独立座位重叠登记');
      warn('后排连座使用整体网格，需人工确认第 '+(i+1)+' 排为 '+expected+' 座');
    } else if (row.length!==expected) fail('第 '+(i+1)+' 排应有 '+expected+' 个座位节点，实得 '+row.length);
    if (row.length && Math.min(...row.map(s=>s.centerMm[0]))<=previous) fail('座位排次前后异常');
    if (row.length) previous=Math.max(...row.map(s=>s.centerMm[0]));
  });
  const mats = [...materials], paint = mats.filter(m=>/^Paint/i.test(m.name));
  const glass = mats.filter(m=>/window|glass|windscreen|windshield|玻璃/i.test(m.name) &&
    ((m.transparent && m.opacity>0 && m.opacity<1) || m.transmission>0));
  report.materials = {used:mats.length, images:parser.json.images?.length??0,
    normalMapped:mats.filter(m=>m.normalMap).length, paint:paint.map(m=>m.name), transparentGlass:glass.map(m=>m.name)};
  if (!paint.length) fail('缺少预览器可识别的 Paint 车漆材质');
  if (!glass.length) fail('没有识别到可透视的 Window / Glass 车窗材质');
  if (!paint.some(m=>m.clearcoat>0)) warn('车漆未见清漆层，检查斜角高光');
  if (!report.materials.normalMapped) warn('未见法线贴图，需核对漆面和内饰近景');
  if (glass.length===1) warn('仅识别到一种玻璃，人工核对前后排透光差异');
  return {unique, boxes, byName, rawName};
}

function motion({scene, animations, parser}, spec, {unique, boxes, byName, rawName}) {
  const clips = parser.json.animations ?? [];
  const wanted = spec.doors;
  for (const name of doors)
    if (byName.has(name) && !wanted.includes(name)) fail('存在未声明的活动门 '+name);
  for (const clip of clips)
    if (clip.name?.startsWith('Open_') && !wanted.includes(clip.name.slice(5))) fail('存在未声明的开门动作 '+clip.name);
  report.motion = {};
  const nodes = wanted.map(name=>unique(name)).filter(Boolean);
  for (const node of nodes) {
    const name = rawName(node), label = 'Open_'+name;
    const clip = animations.filter(a=>a.name===label);
    const target = clips.find(a=>a.name===label);
    if (clip.length!==1 || !(clip[0].duration>0) || !target) {fail(label+' 不存在、不唯一或时长错误');continue;}
    const index = parser.associations.get(node)?.nodes;
    const slide = name.startsWith('Slide'), tail = ['Trunk','Liftgate'].includes(name);
    const side = name.endsWith('L') ? 1 : -1;
    const bindings=new Map([[index,slide?'translation':'rotation']]);
    if(name==='Liftgate')for(const k of ['StrutL','StrutR','RodL','RodR']){
      const part=unique(k);
      if(part)bindings.set(parser.associations.get(part).nodes,k.startsWith('Strut')?'rotation':'scale');
    }
    if (target.channels.length!==bindings.size ||
      [...bindings].some(([i,path])=>target.channels.filter(c=>c.target.node===i&&c.target.path===path).length!==1)) {
      fail(label+' 目标节点或动画类型错误'); continue;
    }
    if (nodes.some(other=>other!==node && node.getObjectById(other.id))) fail(name+' 包含另一扇活动门');
    const b=boxes.get(node), c=middle(b), d=size(b);
    if (name.startsWith('DoorR') || slide) {
      const front=byName.get('DoorF'+name.at(-1))?.[0];
      if (front && boxes.has(front) && c.x<=middle(boxes.get(front)).x) fail(name+' 的后门位置在前门之前');
    }
    if (tail ? c.x<=0 || d.z<.2 : c.z*side<=0 || d.x<.2 || d.y<.2)
      fail(name+' 的门体位置或随动几何异常');
    const mixer = new T.AnimationMixer(scene), action = mixer.clipAction(clip[0]);
    const rest=node.matrixWorld.clone(), probe=c.clone().applyMatrix4(rest.clone().invert());
    const frames = [];
    const sample = u=>{
      action.time=u*clip[0].duration;
      mixer.update(0);
      scene.updateMatrixWorld(true);
      return node.matrixWorld.clone();
    };
    const error=(a,b)=>Math.max(...a.elements.map((x,j)=>Math.abs(x-b.elements[j])));
    action.setLoop(T.LoopOnce,1).play();
    action.paused=true;
    const times=[0,.25,.5,.75,1];
    const matrices=times.map(sample);
    if (error(matrices[0],rest)>1e-5) fail(label+' 首帧与静止姿态不符');
    for (const m of matrices) frames.push(probe.clone().applyMatrix4(m).sub(c));
    const endpoint=frames[4], half=frames[2];
    const rotation=matrices[4].clone().multiply(rest.clone().invert());
    const rotationDeg=round(T.MathUtils.radToDeg(new T.Quaternion().setFromRotationMatrix(rotation).angleTo(new T.Quaternion())));
    if (!slide && rotationDeg<5) fail(label+' 铰链转角过小');
    if (half.length()<.01 || half.distanceTo(endpoint)<.01) fail(label+' 半开时无有效中间姿态');
    if (tail) {
      if (endpoint.y<=.05) fail(label+' 尾盖未向上打开');
    } else {
      if (side*endpoint.z<.015 || frames.some(v=>v.z*side<-.002)) fail(label+' 未向对应车侧外开');
      if (slide && (endpoint.x<.10 || frames.some(v=>v.x<-.002))) fail(label+' 滑门未向车尾移动');
      if (slide && endpoint.z*side>=.015 && frames[1].z*side<.005) warn(label+' 外摆较迟，检查滑门与后翼子板的干涉');
    }
    const reverseError = Math.max(...[3,2,1,0].map(i=>error(sample(times[i]),matrices[i])));
    if(name==='Liftgate'){
      report.struts={};
      for(const k of ['L','R']){
        const top=unique('Upper socket '+k),bottom=unique('Lower socket '+k),rod=unique('Rod'+k),tube=unique('Strut'+k);
        const distances=[],dev=[];
        for(let i=0;i<=240;i++){
          sample(i/240);
          const end=top.getWorldPosition(V()),a=bottom.getWorldPosition(V());
          distances.push(a.distanceTo(end));
          dev.push(rod.localToWorld(new T.Vector3(0,1,0)).distanceTo(end),tube.getWorldPosition(V()).distanceTo(a));
        }
        const worst=Math.max(...dev);
        if(worst>.0008 || !Number.isFinite(worst))fail('尾门支杆端点错位 '+k);
        report.struts[k]={samples:241,closedMm:mm(distances[0]),openMm:mm(distances.at(-1)),maxEndpointDeviationMm:round(1000*worst)};
        sample(0);
      }
    }
    const closedError = error(node.matrixWorld,rest);
    if (!Number.isFinite(reverseError+closedError) || Math.max(reverseError,closedError)>1e-5)
      fail(label+' 反向采样或复位偏差超限');
    report.motion[name]={clip:label, seconds:round(clip[0].duration), rotationDeg, sampleFractions:times,
      centerDisplacementMm:frames.map(xyz), reverseMatrixError:reverseError, closedMatrixError:closedError};
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    scene.updateMatrixWorld(true);
  }
}

async function audit() {
  const spec=JSON.parse(fs.readFileSync('spec.json','utf8'));
  report.name=spec.name;
  report.stage=spec.stage;
  if (!Array.isArray(spec.size)||spec.size.length!==4||!spec.size.every(v=>Number.isFinite(v)&&v>0)||spec.size[3]>=spec.size[0])
    throw Error('spec.size 需要以毫米表示的长、宽、高、轴距');
  if (!Array.isArray(spec.doors)||!spec.doors.length||!spec.doors.every(x=>doors.includes(x))||new Set(spec.doors).size!==spec.doors.length)
    throw Error('spec.doors 应包含互不重复的有效门名');
  if (!Array.isArray(spec.seats)||!spec.seats.length||!spec.seats.every(n=>Number.isInteger(n)&&n>0))
    throw Error('spec.seats 需要各排座位数');
  const bytes=fs.readFileSync('model.glb');
  report.bytes=bytes.length;
  report.sha256=createHash('sha256').update(bytes).digest('hex');
  if (bytes.length<20 || bytes.toString('ascii',0,4)!=='glTF' ||
      bytes.readUInt32LE(4)!==2 || bytes.readUInt32LE(8)!==bytes.length)
    throw Error('glTF 2.0 二进制文件头错误或长度与实际不符');
  const result=await validator.validateBytes(bytes,{format:'glb',maxIssues:100,writeTimestamp:false});
  report.validator=result.issues;
  if (result.issues.numErrors || result.issues.truncated)
    throw Error('glTF 校验发现错误或报告已截断，见 validator.messages');
  if (result.issues.numWarnings) warn('glTF 校验有 '+result.issues.numWarnings+' 条警告');
  const loader=new GLTFLoader(new T.LoadingManager().setURLModifier(()=>{throw Error('不允许外部资源')}));
  // Validate the original bytes above. In Node no canvas or image decoder is required to sample geometry.
  loader.register(parser=>{
    for (const a of parser.json.images||[])
      if (a.uri!==undefined && !a.uri.startsWith('data:')) throw Error('检测到外部贴图引用');
    for (const a of parser.json.buffers||[])
      if (a.uri!==undefined) throw Error('几何应保存在 GLB 内嵌二进制块');
    return {name:'audit_material_slots',loadTexture:()=>Promise.resolve(new T.Texture())};
  });
  const loaded=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const geometry=measure(loaded.scene,loaded.parser,spec);
  motion(loaded,spec,geometry);
}
try { await audit(); report.pass=!report.errors.length; }
catch(e) { fail(e.message || String(e)); }
fs.writeFileSync('audit.json', JSON.stringify(report,null,2)+'\n');
console.log('GLB 技术检查'+(report.pass?'通过':'未通过')+' · '+report.errors.length+' 项错误 · '+report.warnings.length+' 项提示 · audit.json');
for (const s of report.errors) console.error('错误　'+s);
for (const s of report.warnings) console.warn('提示　'+s);
if (!report.pass) process.exitCode=1;
