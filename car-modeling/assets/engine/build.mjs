import * as T from 'three';
import fs from 'node:fs';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import validator from 'gltf-validator';
const spec=JSON.parse(fs.readFileSync('spec.json','utf8'));
globalThis.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(data=>{this.result=data;this.onloadend()})}};
let car,animations;
if(spec.generator==='mega-home'){
 const {model}=await import('./mega/car.mjs'),{clips}=await import('./mega/motion.mjs');
 car=model();animations=clips();
}else if(spec.generator==='parametric'){
 const result=(await import('./vehicle.mjs')).vehicle(spec);
 car=result.car;animations=result.animations;
 // Derived views live with the mesh. Explicit camera overrides take priority.
 const cameras={...result.cameras,...spec.viewer?.cameras};
 fs.writeFileSync('layout.json',JSON.stringify({...result.layout,cameras},null,2)+'\n');
 car.userData.cameras=cameras;
}else throw Error('未知模型生成器');
const scene=new T.Scene();scene.name=spec.generator==='mega-home'?'MEGA Home':spec.name;scene.add(car);scene.updateMatrixWorld(true);
const glb=await new GLTFExporter().parseAsync(scene,{binary:true,trs:true,animations});
const {info,issues}=await validator.validateBytes(new Uint8Array(glb),{maxIssues:50});
console.log('glTF 资源统计（共享网格计一次）',info.totalTriangleCount,'三角面',info.materialCount,'材质',info.animationCount,'动画');
if(issues.numErrors){console.error(issues.messages.slice(0,8));throw Error('未通过 glTF 校验')}
fs.writeFileSync('raw.glb',Buffer.from(glb));
