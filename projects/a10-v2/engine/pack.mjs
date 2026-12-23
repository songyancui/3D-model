// Run in the vehicle's project directory. All media and JavaScript are embedded.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';

const asset=name=>new URL(name,import.meta.url);
const {name,stage,body,seats,size,steering,viewer}=JSON.parse(fs.readFileSync('spec.json','utf8'));
if(!Array.isArray(size)||size.length<4||!size.every(v=>Number.isFinite(v)&&v>0)
  ||!Array.isArray(seats)||!seats.length||typeof name!=='string')throw Error('请检查 spec.json 的 name、size、seats');
const layout=fs.existsSync('layout.json')?JSON.parse(fs.readFileSync('layout.json','utf8')):{};
const cameras={...layout.cameras,...viewer?.cameras};
const meta=JSON.stringify({name,stage,body,seats,size,steering,cameras}).replaceAll('<','\\u003c');
const glb=fs.readFileSync('model.glb');
if(glb.toString('ascii',0,4)!=='glTF'||glb.readUInt32LE(4)!==2||glb.readUInt32LE(8)!==glb.length)throw Error('请先生成完整的 glTF 2.0 二进制 model.glb');
const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
if([...(doc.buffers||[]),...(doc.images||[])].some(item=>item.uri&&!item.uri.startsWith('data:')))throw Error('模型引用了外部文件。请先将所有网格和贴图嵌入 GLB。');
const {outputFiles:[bundle]}=await build({entryPoints:[fileURLToPath(asset('viewer.mjs'))],format:'iife',bundle:true,minify:true,target:'es2020',write:false,legalComments:'inline'});
const notice=fs.readFileSync(new URL('../LICENSE',import.meta.resolve('three')),'utf8');
const data={
  SPEC:meta,
  HDR:fs.readFileSync(asset('softbox.hdr')).toString('base64'),
  CAR_SOURCE:gzipSync(glb,{level:8}).toString('base64'),
  APP:'/* '+notice+' */\n'+bundle.text.replace(/<\/script/gi,'<\\/script')
};
const html=fs.readFileSync(asset('viewer.html'),'utf8').replace(/__(SPEC|HDR|CAR_SOURCE|APP)__/g,(_,key)=>data[key]);
fs.writeFileSync('index.html',html);
console.log('离线预览 index.html  '+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
