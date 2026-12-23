// Profile stations from side-photo.json. Values in metres in a Y-up frame.
import {V,pbr,hermite,clamp,step,mix,exp,sqrt,abs,min,max,PI,sin,cos,seq,grid,strand,patch,fillet,box,group} from './geometry.mjs';
export const ink=pbr('Panel reveals',0x0c0d10,.04,.54),black=pbr('Piano black',0x0a0c10,.065,.115,{clearcoat:.86,clearcoatRoughness:.097}),
 trim=pbr('Lower body trim',0x333336,.025,.51),seal=pbr('Window seals',0x18191b,0,.46),felt=pbr('Trunk lining',0x17171b,0,.92),
 chrome=pbr('Polished alloy',0xdfe2e5,.87,.163),nickel=pbr('Smoked nickel',0x707276,.73,.26), head=pbr('Cashmere suede',0xd8d1c6,.01,.71),
 white=pbr('Light • Star ring',0xe5efff,.16,.21,{emissive:0xc6e4ff,emissiveIntensity:1.46}),red=pbr('Light • Tail stop',0x9b0710,.27,.23,{emissive:0xe50003,emissiveIntensity:.49}),
 front=pbr('Window Front',0x17282e,.13,.1,{transparent:true,opacity:.51,clearcoat:.71}),
 rear=pbr('Window Rear',0x122226,.13,.1,{transparent:true,opacity:.78,clearcoat:.71}),
 pano=pbr('Window Roof',0x132026,.13,.1,{transparent:true,opacity:.83,clearcoat:.71});
export let paint,hem,well;
export function colors(spec){
 paint=pbr('Paint • Body',spec.paint,.68,.26,{clearcoat:.86,clearcoatRoughness:.105});
 hem=pbr('Paint • hem',spec.paint,.53,.353,{clearcoat:.31,clearcoatRoughness:.17});
 well=pbr('Paint • inset',spec.paint,.43,.36,{clearcoat:.45,clearcoatRoughness:.18});well.color.multiplyScalar(.79)
}
export const axles=[-1.365,1.24], R=.3361, sill=.266, F=-1.855,B=1.744;
export const roofY=hermite([[-1.12,1.13],[-.74,1.39],[-.41,1.548],[-.21,1.589],[.33,1.612,0],[.98,1.606],[1.36,1.59],[1.61,1.562],[1.88,1.22]]);
export const high=hermite([[F,1.011],[-1.64,1.068],[-1.26,1.098],[-.89,1.122],[-.23,1.146],[.21,1.162],[1.18,1.186],[B,1.193]]);
export const edges=[hermite([[.26,-.864],[.56,-.896],[.786,-.924,0],[.94,-.916],[1.024,-.897],[1.12,-.836,.89]]),
 hermite([[.26,.134],[.7,.128,0],[.902,.136],[1.02,.149],[1.16,.178]]),
 hermite([[.65,1.119,0],[.79,1.174],[.988,1.22],[1.037,1.222,0],[1.114,1.20],[1.19,1.16]])];
export function corner(fn,h){
 let x=fn(1.15);for(let i=0;i<10;i++)x=fn(h(x));return x
}
export const topX=edges.map(f=>corner(f,high));
export const archR=.471, opening=.393;
const bell=(x,d)=>exp(-((x/d)**2));
export function low(x){
 let a=min(...axles.map(p=>abs(x-p)));
 if(a>archR)return sill;
 if(a>archR-.004)return mix(sill,R+.06125,1-(a-archR+.004)/.004);
 return R+sqrt(max(0,archR**2-a*a))
}
export const flow=x=>.323+.052*step(-.91,-.365,x)+.016*step(-.46,.46,x)-.049*step(.41,.82,x);
const section=hermite([[-.1,.806],[0,.842],[.06,.856],[.17,.869],[.34,.878],[.53,.884],[.72,.885],[.816,.881],[.88,.871],[.943,.853],[.992,.83],[1,.821],[1.025,.802]]);
export const breadth=(x,y)=>{
 const t=(y-sill)/(high(x)-sill);
 const flare=bell(x-axles[0],.486)+bell(x-axles[1],.492);
 return section(t)+.0134*flare*(1-step(.79,1,t))-.0066*bell(y-flow(x)-.156,.103)*(1-.9*flare)
    -.0029*bell(y-flow(x)-.019,.056)+.00215*bell(t-.817,.075)-.008*(step(-1.56,F,x)+step(1.468,B,x))
};
export const side=(x,y,k,d=0)=>V(x,y,k*(breadth(x,y)+d));
export const sn=(x,y,k)=>V((breadth(x-.001,y)-breadth(x+.001,y))/.002,(breadth(x,y-.001)-breadth(x,y+.001))/.002,k).normalize();
export const topZ=x=>.651+.01*step(-.1,.52,x)-.017*step(1.17,1.65,x);
export const upper=x=>roofY(x)-.057;
export const aLine=t=>mix(topX[0],-.15,t)-.040*sin(t*PI)-.012*sin(t*PI*2)*step(.47,1,t);
export const bLine=t=>mix(topX[1],.235,t);
export const cLine=t=>mix(topX[2],.982,t);
export const dLine=t=>mix(B,1.531,t)+.018*sin(PI*t);
export const rails=[aLine,bLine,cLine,dLine];
export function windowPoint(i,k,u,t,d=0){
 const x=mix(rails[i](t),rails[i+1](t),u);
 const from=mix(rails[i](0),rails[i+1](0),u);
 const to=mix(rails[i](1),rails[i+1](1),u);
 const lift=(i===0?.040*(1-step(0,.56,u)):0);
 const y=mix(high(from),upper(to),t)+lift*sin(PI*t);
 const z=mix(breadth(from,high(from)),topZ(to),t)+.019*sin(PI*t);
 return V(x,y,k*(z+d));
}
// Bumper section. The last 12% of the wrap turns through the wing into the arch.
export const topFront=t=>.957+.054*Math.pow(abs(t),3);
export const topBack=t=>1.206-.013*t*t;
const fspine=hermite([[.193,-2.003],[.229,-2.088],[.275,-2.11],[.348,-2.106],[.486,-2.101],[.601,-2.106],[.734,-2.123,0],[.846,-2.116],[.955,-2.088],[1.05,-2.041]]);
const rspine=hermite([[.207,2.012],[.25,2.102],[.31,2.125],[.344,2.133,0],[.402,2.133,0],[.551,2.13],[.625,2.102],[.70,2.062],[.81,2.071],[1.06,2.058],[1.126,2.04],[1.175,1.982],[1.21,1.914]]);
export function cap(f,t,y,d=0){
 const j=f?F:B,sg=f?-1:1,q=abs(t),spine=f?fspine(y):rspine(y);
 const v=(f?.358:.26)*q*q+(f?.308:.313)*q**6+(f?.334:.427)*q**19;
 const w=breadth(j,y)-.037*step(.269,.193,y);
 // A soft reveal around the rear numberplate. Analytic rounded corner follows
 // the stamping instead of a rectangular bump in the lower apron.
 const lip=.363+.022*step(.422,.57,y);
 const ry=abs(y-.491)-.092,rz=abs(t)*w-(lip-.032);
 const sd=min(max(ry,rz),0)+sqrt(max(0,ry)**2+max(0,rz)**2)-.032;
 const depth=f?0:.040*step(.017,-.013,sd);
 const x=mix(spine,j,v)-depth,z=t*w;
 return V(x+sg*d*(1-.87*q**12),y,z+d*t*q**3);
}
export const nose=(z,y,d=0)=>cap(true,z/.874,y,d);
export const tail=(z,y,d=0)=>cap(false,z/.874,y,d);
export const wind=(t,k=1,d=0)=>{
 const v=windowPoint(0,k,0,t);
 return v.add(V(-.084+.022*t,.013-.003*t,-k*.025)).add(V(0,d,0))
};
export const shield=(s,t)=>{
 const p=wind(t,s<0?-1:1),q=1-s*s;
 return V(p.x-q*(.157-.069*t),p.y+q*(.021+.026*t),p.z*abs(s));
};
export const skylight=(x,s)=>V(x,roofY(x)-.057*(.66*s*s+.34*s**8),topZ(x)*s);
export function band(g,n,m,path,r=.002,closed=false){if(path.length>1)return strand(g,n,m,path,r,closed,6)}
export function bezel(g,n,m,f,a,b,c,d,r,w=.0014){band(g,n,m,fillet(a,b,c,d,r,9).map(([x,y])=>f(x,y)),w,true)}
