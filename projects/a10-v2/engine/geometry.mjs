import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V=(x,y,z)=>new T.Vector3(x,y,z);
export const {sin,cos,sqrt,abs,exp,PI,max,min,hypot}=Math;
export const clamp=(n,a=0,b=1)=>max(a,min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
export const step=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const seq=(a,b,n)=>Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
export const multi=(...pairs)=>pairs.slice(1).flatMap(([b,n],i)=>seq(pairs[i][0],b,n).slice(i?1:0));
export const segment=(p0,p1,p2,p3,t)=>{const a=1-t;return p0*a*a*a+3*a*a*t*p1+3*a*t*t*p2+t*t*t*p3};
export function hermite(list){
  const k=list.map(([x,y,s],i)=>{
    if(s!==undefined)return s;
    const a=list[Math.max(i-1,0)], b=list[Math.min(i+1,list.length-1)];
    return (b[1]-a[1])/(b[0]-a[0]);
  });
  return x=>{
    if(x<=list[0][0])return list[0][1];
    for(let i=1;i<list.length;i++)if(x<=list[i][0]){
      const [a,v]=list[i-1], [b,w]=list[i];
      return segment(v,v+(b-a)*k[i-1]/3,w-(b-a)*k[i]/3,w,(x-a)/(b-a));
    }
    return list.at(-1)[1]
  }
}
export function group(parent,name){
  const g=new T.Group();g.name=name;parent.add(g);return g;
}
export function pbr(name,color,metalness,roughness,opts={}){
  return new T.MeshPhysicalMaterial({name,color,metalness,roughness,side:T.DoubleSide,...opts});
}
export function mesh(g,name,mat,geo){
  geo.deleteAttribute('uv');geo.clearGroups();
  const obj=new T.Mesh(geo,mat);obj.name=name;g.add(obj);return obj;
}
export function box(g,name,m,pos,dx,dy,dz,r=.003,segments=3){
  let obj=mesh(g,name,m,r?new RoundedBoxGeometry(dx,dy,dz,segments,r):new T.BoxGeometry(dx,dy,dz));
  obj.position.copy(pos);return obj;
}
export function oval(g,name,m,pos,dx,dy,dz){
  let geo=new T.SphereGeometry(1,28,16);
  geo.scale(dx/2,dy/2,dz/2);const a=mesh(g,name,m,geo);a.position.copy(pos);return a;
}
export function grid(g,name,mat,u,v,f,flip=false,normal=null){
  if(typeof u==='number')u=seq(0,1,u);
  if(typeof v==='number')v=seq(0,1,v);
  let points=[],idx=[],normals=[],cols=u.length;
  for(let j=0;j<v.length;j++)for(let i=0;i<cols;i++){
    let p=f(u[i],v[j]);
    if(!Number.isFinite(p.x+p.y+p.z))throw Error('Invalid geometry '+name);
    points.push(p.x,p.y,p.z);
    if(normal){let n=normal(u[i],v[j],p);normals.push(n.x,n.y,n.z)}
    if(i&&j){
      const a=j*cols+i,b=a-1,c=a-cols,d=c-1;
      if(flip)idx.push(d,b,c,c,b,a);else idx.push(d,c,b,b,c,a);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(idx);
  if(normal)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  else geo.computeVertexNormals();
  return mesh(g,name,mat,geo);
}
export function strand(g,name,mat,points,r=.003,close=false,res=6){
  const c=new T.CatmullRomCurve3(points,close);
  return mesh(g,name,mat,new T.TubeGeometry(c,max(12,points.length*2),r,res,close))
}
export function fillet(x0,x1,y0,y1,r,s=7){
  return [[x1-r,y1-r,0],[x0+r,y1-r,1],[x0+r,y0+r,2],[x1-r,y0+r,3]].flatMap(([x,y,j])=>
    seq(j*PI/2,(j+1)*PI/2,s).map(a=>[x+r*cos(a),y+r*sin(a)]))
}
export function patch(g,name,mat,f,x0,x1,y0,y1,r,nx=20,ny=16,flip=false){
  r=Math.min(r,(y1-y0)*.499,(x1-x0)*.499);
  let ys=r>0?[...seq(-PI/2,0,6).map(a=>y0+r+r*sin(a)),...seq(y0+r,y1-r,ny).slice(1,-1),...seq(0,PI/2,6).map(a=>y1-r+r*sin(a))]:seq(y0,y1,ny);
  return grid(g,name,mat,nx,ys,(u,y)=>{
    const d=max(y0+r-y,y-y1+r,0),xoff=r-sqrt(max(0,r*r-d*d));
    return f(mix(x0+xoff,x1-xoff,u),y)
  },flip);
}
