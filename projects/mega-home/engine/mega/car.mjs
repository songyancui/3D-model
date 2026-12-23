import * as T from 'three';
import {V,clamp,step,seq,mix,multi,segment,hermite,group,pbr,mesh,box,oval,grid,strand,fillet,patch,sin,cos,sqrt,abs,exp,PI,max,min,hypot} from '../geometry.mjs';
import {makeLiBadge,makeWheel} from './wheel.mjs';
import {lettering} from './lettering.mjs';

const paint=pbr('Paint • Silver',0xbac0c7,.71,.27,{clearcoat:.62,clearcoatRoughness:.16});
const smoke=pbr('Glass • Smoke',0x101b28,.26,.115,{clearcoat:.28,clearcoatRoughness:.08});
const wind=pbr('Glass • Windscreen',0x162233,.29,.135,{clearcoat:.36,clearcoatRoughness:.08});
const shadow=pbr('Glass • Privacy',0x090f19,.22,.12,{clearcoat:.3,clearcoatRoughness:.08});
const black=pbr('Piano black',0x090c12,.23,.205,{clearcoat:.46,clearcoatRoughness:.12});
const rub=pbr('Window seals',0x101217,.13,.41);
const seam=pbr('Panel reveals',0x242630,.12,.46);
const steel=pbr('Crystal grey • Polished',0x858b92,.89,.185);
const alloy=pbr('Satin chrome',0xc7cbd2,.9,.235);
const dark=pbr('Satin graphite',0x30343c,.71,.305);
const trim=pbr('Lower body trim',0x14161b,.18,.39);
const shade=pbr('Wheelhouse felt',0x08090b,0,.87);
const led=pbr('Light • Star ring',0xe3f5ff,.1,.19,{emissive:0xc4e8ff,emissiveIntensity:3.45});
const red=pbr('Light • Tail bar',0xfe1627,.18,.17,{emissive:0xff0514,emissiveIntensity:2.1});
const ruby=pbr('Lens • Ruby',0x760618,.55,.19,{emissive:0x9a0012,emissiveIntensity:.29});
const lens=pbr('Lens • Projector',0x243243,.54,.115,{clearcoat:1});
const silk=pbr('Printed type',0xe6ebf0,.12,.34);
const mirror=pbr('Mirror silver',0xa9b7c6,.98,.07);
import {createDoors} from './motion.mjs';
import {cut,half,atHeight,sash,metalDoor,jamb} from './doors.mjs';
import {aft} from './aft.mjs';
import {cabinTrim, ceiling, hatchTrim, rearQuarter} from './trim.mjs';
import {cockpit} from './cockpit.mjs';
import {seats} from './seats.mjs';
const car=new T.Group();
car.name='Li Auto • MEGA Home 2026';
const root=group(car,'Body datum');root.position.x=-2.6775;
const door=createDoors(root);
const interior=group(root,'Cabin');
const roof=group(root,'CanopyRoof');
const tail=door.Liftgate;
const body=group(root,'01  Bodywork'), greenhouse=group(root,'02  Glass and roof'), nose=group(root,'03  Front fascia'),lower=group(root,'05  Underbody');
const axles=[.900,4.200], R=.435, YC=.3756, S=5.20;
const glassMaterial=(name,opacity,color)=>pbr('Window '+name,color,.18,.13,{clearcoat:.32,clearcoatRoughness:.075,transparent:true,opacity,depthWrite:false});
const clear=glassMaterial('Front',.295,0x23313f), tint=glassMaterial('Rear',.465,0x17212c),sun=glassMaterial('Roof',.57,0x192333);
const gauss=(a,b,c)=>exp(-(((a-b)/c)**2));
const sill=x=>.278-.011*step(.65,1.4,x)+.021*step(1.2,3.75,x)+.093*step(4.56,5.23,x)+.055*step(4.97,5.13,x)-.002*step(.45,.375,x);
const arch=x=>abs(x-.9)<abs(x-4.2)?.9:4.2;
function base(x){
  const d=abs(x-arch(x));
  return d<=R+1e-7?YC+sqrt(max(0,R*R-d*d)):sill(x)
}
// Smooth longitudinal and transverse sections. All distances are in metres.
const sideSection=hermite([[.17,.893,.37],[.28,.934,.236],[.41,.954,.106],[.65,.969,.038],[.86,.9735,0],[.93,.9729,-.019],[1.15,.950,-.168],[1.29,.922,-.216],[1.52,.867,-.258],[1.68,.822,-.35],[1.8,.764,-.68],[1.87,.698,-1.2]]);
function width(x,y){
  const h=hypot(x-arch(x),max(0,y-YC))-R;
  const flare=.0064*(1-step(.021,.089,h))+.0017*gauss(h,.022,.016)-.0011*gauss(h,0,.005);
  return sideSection(y)+flare-.0012*gauss(x,2.55,.82)*gauss(y,.65,.44)-.039*step(.97,.13,x)-.046*step(4.3,5.39,x)-.025*step(4.7,5.25,x)*step(1.1,1.7,y);
}
const side=(x,y,k=1,b=0)=>V(x,y,k*(width(x,y)+b));
const sideN=(x,y,k=1)=>V(width(x-.0005,y)-width(x+.0005,y),width(x,y-.0005)-width(x,y+.0005),.001*k).normalize();
// The center profile and the drip rail are independent cubic splines.
// Their derivatives meet the vertical bumper and D-pillar at the two ends.
const profile=[
 // station, crown X,Y,   outer X,Y
 [0,.036,.76,.375,.76],
 [.065,.045,.818,.381,.791],
 [.14,.084,.878,.406,.837],
 [.24,.171,.952,.465,.900],
 [.40,.328,1.064,.575,1.011],
 [.56,.491,1.17,.704,1.122],
 [.87,.816,1.365,.974,1.293],
 [1.26,1.245,1.575,1.333,1.483],
 [1.65,1.65,1.719,1.693,1.611],
 [2.07,2.07,1.809,2.082,1.687],
 [2.51,2.51,1.844,2.51,1.714],
 [2.77,2.77,1.848,2.77,1.716],
 [3.44,3.44,1.837,3.44,1.706],
 [4.17,4.17,1.789,4.17,1.669],
 [4.72,4.72,1.716,4.72,1.609],
 [5.02,5.02,1.663,5.01,1.57],
 [5.11,5.111,1.643,5.099,1.547],
 [5.16,5.151,1.621,5.144,1.523],
 [5.2,5.17,1.58,5.163,1.482]
];
const [cx,cy,ex,ey]=[1,2,3,4].map(col=>hermite(profile.map((p,i)=>[p[0],p[col],i===0?[0,0,.89,0,.55][col]:i===7&&col===2?.475:i===11&&col===2?0:undefined])));
const frontX=hermite([[.2,.113],[.269,.037],[.29,.027],[.325,.032,0],[.54,.029,0],[.76,.036,.061]]);
const backX=hermite([[.275,5.174],[.307,5.264],[.362,5.307],[.458,5.342],[.49,5.346],[.56,5.326],[.64,5.334],[.87,5.351],[1.09,5.355,0],[1.185,5.347],[1.39,5.259],[1.58,5.17]]);
const backSideX=hermite([[.25,5.013],[.39,5.044],[.48,5.07],[.64,5.089],[.89,5.115],[1.23,5.146],[1.482,5.163]]);
function back(y,t){
  const a=1-sqrt(max(0,1-t*t)), q=y-.098*a**4*step(1.13,1.58,y);
  let x=mix(backX(y),backSideX(q),.3*a+.7*a**3);
  x-=.022*(1-step(.34,.618,abs(t)))*step(.797,.905,y)*(1-step(1.033,1.09,y));
  x-=.007*step(5.175,5.328,x);
  x-=.004*step(.59,.66,y)*(1-step(.66,.74,y));
  return V(x,q,width(x,q)*t);
}
function front(y,t){
  const a=1-sqrt(max(0,1-t*t));
  let x=mix(frontX(y),.375,.33*a+.67*a**3);
  x+=.061*(1-step(.48,.506,abs(t)))*step(.292,.31,y)*(1-step(.459,.486,y));
  return V(x,y,width(x,y)*t);
}
function hull(s,t){
  if(s<=0)return front(.76+s,t);
  if(s>=S)return back(1.58-(s-S),t);
  const a=1-sqrt(max(0,1-t*t)),blend=step(.42,1.89,s);
  const x=mix(cx(s),ex(s),mix(mix(.33*a+.67*a**3,.28*t*t+.72*a**3,blend),.3*a+.7*a**3,step(4.99,S,s)));
  const y=mix(cy(s),ey(s),mix(.15*t*t+.85*a**3,.24*t*t+.76*a**4,blend)*(1-step(4.97,S,s))+a**4*step(4.97,S,s));
  return V(x,y,width(x,y)*t);
}
function hullN(s,t){
  const d=.0002;
  return hull(s,t+d>1?1:t+d).sub(hull(s,max(t-d,-1))).cross(hull(s+d,t).sub(hull(s-d,t))).normalize()
}
function hullAt(s,t,h=0){return hull(s,t).addScaledVector(hullN(s,t),h)}
const ss=multi([0],[.24,20],[.46,14],[.62,12],[1.8,46],[2.49,24],[3.678,32],[4.734,32],[5.1,16],[S,14]);
const path=seq(-PI/2,PI/2,116).map(sin);

function topY(x){let a=0,b=S;for(let i=0;i<24;i++){const s=(a+b)/2;if(ex(s)<x)a=s;else b=s}return ey((a+b)/2)}
const belt=hermite([[.735,1.128,.065],[1.44,1.168,.053],[2.48,1.213,.034],[3.68,1.243,.015],[4.6,1.251,.006],[5.18,1.25,0]]);
const geom={side,cut,sash,belt,width,sideN,hullAt,hullN,back,topY,sill,paint,black,trim,steel,alloy,rub,dark,root,roof};
function shell(){
  grid(body,'Bonnet',paint,ss.filter(s=>s<.461),path,hull,true,hullN);
  grid(roof,'Roof spoiler',paint,ss.filter(s=>s>4.7339),path,hull,true,hullN);
  function pane(g,tag,a,b,edge,m){
    const us=seq(a,b,Math.ceil(38*(b-a))+3);
    const band=(mat,ua,va,label)=>grid(g,label,mat,ua,va,hull,true,hullN);
    if(!edge){band(black,us,path,tag);return}
    band(m,us,seq(-edge,edge,76),tag);
    for(let k of [-1,1]){
      const vs=seq(Math.asin(edge),PI/2,16).map(v=>sin(v)*k).sort((x,y)=>x-y);
      band(black,us,vs,'Canopy surround');
      strand(g,'Glass gasket',rub,us.map(s=>hullAt(s,k*edge,.0002)),.0052);
    }
    for(const s of [a,b])strand(g,'Glass welt',rub,seq(-edge,edge,56).map(t=>hullAt(s,t,-.006)),.006);
  }
  pane(greenhouse,'Upper cowl',.46,.753);
  pane(greenhouse,'Windscreen',.753,1.84,.918,clear);
  pane(roof,'Headliner front',1.84,1.964);
  pane(roof,'Front roof pane',1.964,2.275,.797,sun);
  pane(roof,'TV bay',2.275,2.758);
  pane(roof,'Observation windows',2.758,4.585,.801,sun);
  pane(roof,'Header',4.585,4.734);
  grid(body,'Rear bumper',black,multi([.297],[.515,15],[.581,8]),path,back);
  for(let k of [-1,1]){
    let A=seq(Math.asin(.979),PI/2,12).map(t=>sin(t)*k).sort((a,b)=>a-b);
    grid(body,'D pillar fin',black,seq(.581,1.58,60),A,back);
  }
  grid(tail,'Liftgate shell',black,seq(.581,1.217,40),seq(-.978,.978,92),back);
  grid(tail,'Hatch header',black,seq(1.513,1.58,12),seq(-.978,.978,92),back);
  const hatchWindow=(u,v)=>back(1.217+.296*v,u*(.933-.068*v**5));
  grid(tail,'Heated backlight',tint,seq(-1,1,70),23,hatchWindow,true);
  for(let k of [-1,1]){
    grid(tail,'Tailgate inner border',black,13,23,(u,v)=>back(1.217+.296*v,k*mix(.933-.068*v**5,.978,u)),k>0);
  }
  hatchTrim(geom,tail);
  grid(body,'Front bumper',paint,multi([.276],[.322,9],[.76,45]),path,front,true);

  grid(lower,'Rear valance',trim,seq(.298,.493,20),path,(y,t)=>back(y,t).add(V(.002,0,0)));
  // Follow both openings continuously. Rounded returns extend inside the wheel wells.
  for(const k of [1,-1]){
    const lipY=y=>backSideX(y);
    
    function topY(x){let a=0,b=S;for(let i=0;i<25;i++){const s=(a+b)/2;if(ex(s)<x)a=s;else b=s}return ey((a+b)/2)}
    const aft0=lipY(.422);
    const xs=[...seq(.375,.9-R,9).slice(0,-1),...seq(PI,0,72).map(a=>.9+R*cos(a)),...seq(.9+R,4.2-R,99).slice(1,-1),...seq(PI,0,72).map(a=>4.2+R*cos(a)),...seq(4.2+R,aft0,27).slice(1)];
    const vals=xs.map(x=>[x,base(x),topY(x)]);
    // A thin return behind the edge bridges the two independent surface grids.
    grid(body,'Fender roll',paint,ss.filter(s=>s<.645),3,(s,t)=>{
      const y=ey(s)-.011*t;
      return side(ex(s),y,k,-.0008-.003*t)
    },k>0);
    grid(body,'Wing underlap',paint,seq(.276,.77,28),2,(y,f)=>{
      const x=.363+.024*f;
      return side(x,y,k,-.0014)
    },k>0);
    for(const x of [.9-R,.9+R,4.2-R,4.2+R]){
      const i=vals.findIndex(row=>abs(row[0]-x)<1e-5);
      const dh=.0035*Math.sign(x-arch(x));
      vals.splice(i+(dh>0?1:0),0,[x+dh,sill(x),topY(x)])
    }
    // Paint and glass share the same section at the drip rail.
    const XF=atHeight(0,sill)-half,XR=atHeight(2,sill)+half;
    const station=x=>[x,sill(x),topY(x)];
    for(const [i,rows] of [[0,[...vals.filter(([x])=>x<1.345),...seq(1.348,XF,12).map(station)]],
    [1,[...seq(XR,3.756,16).map(station),...vals.filter(([x])=>x>3.757&&x<4.734),[4.736,sill(4.736),topY(4.736)],[4.7361,sill(4.7361),topY(4.7361)],...vals.filter(([x])=>x>4.738)]]]){
    grid(body,'Wing '+k+' '+i,paint,rows,52,([x,y0,y1],t)=>{
      if(!i&&x>.738)y1=min(y1,belt(x));
      let y=mix(y0,y1,t);
      x+=step(4.8,aft0,x)*(lipY(min(y,1.482))-aft0);
      const ht=topY(x);
      if(i){
        if(x<=4.736)y=mix(y0,belt(x),t);
        else y+=t*(ht-y1);
      }
      if((!i&&x>1.34)||(i&&x<3.76)){
        const x0=x,w=i?clamp((3.76-x)/(3.76-XR)):clamp((x-1.34)/(XF-1.34));
        for(let j=0;j<5;j++){
          x=x0+w*(i?cut[2](y)+half-XR:cut[0](y)-half-XF);
          y=mix(sill(x),belt(x),t)
        }
      }
      return side(x,y,k)
    },k<0,(_,t,p)=>sideN(p.x,p.y,k));
    const index=i*2,L=cut[index];
    grid(body,'Rolled arch return',paint,seq(sill(atHeight(index,sill)),belt(atHeight(index,belt)),78),[[0,0],[.0006,.00012],[.001,.00044],[.0015,.0011],[.00165,.0023],[.002,.009],[.006,.056],[.012,.073]],(y,[fold,d])=>side(L(y)+(i?1:-1)*(half-fold),y,k,-d),i? k<0:k>0);
    }
    for(const X of axles){
      const perimeter=r=>[[X-r,sill(X-r)],...seq(PI,0,80).map(a=>[X+r*cos(a),YC+r*sin(a)]),[X+r,sill(X+r)]];
      const arc=perimeter(R);
      grid(body,'Turned wheel lip',paint,arc,[0,.25,.5,.75,1],([x,y],f)=>{
        const w=side(x,y,k,-.012*f*f);
        w.x-=(x-X)*.007*sin(f*PI/2);
        w.y-=max(0,y-YC)*.007*sin(f*PI/2);
        return w;
      },k<0);
      grid(lower,'Arch liner',shade,arc,1,([x,y],f)=>V(x,y,k*mix(width(x,y)-.008,.648,f)),k<0);
      // Close the shoulder above the tyre, behind the outer edge of the tread.
      if(X===axles[0]){
        grid(lower,'Wheelhouse splash guard',shade,seq(PI,0,80),6,(a,v)=>{
          const r=mix(.379,R+.001,v);
          return V(X+r*cos(a),YC+r*sin(a),k*(.835+.002*sin(a)));
        },k<0);
      }
      for(let j of [-1,1]){
        const x=X+j*R;
        grid(lower,'Wheelwell closing panel',shade,6,8,(v,t)=>{
          const y=sill(x)-.086+t*(YC-sill(x)+.098);
          return V(x+j*.005,y,mix(.644,width(x,sill(x))-.003+.06*(y-sill(x)),v)*k)
        },j*k<0);
        grid(lower,'Arch to sill',trim,2,8,(v,t)=>{
          const xx=x+j*(v*.018-.0025), yy=mix(sill(xx)-.08,sill(xx),t);
          return side(xx,yy,k,-.004-.018*(1-t));
        },j*k<0)
      }
      grid(lower,'Inner fender',shade,arc.slice(1,-1),1,([x,y],f)=>V(x,mix(y,.199,f),k*.648),k<0);
    }
    for(let [x0,x1] of [[.375,.9-R],[.9+R,4.2-R],[4.2+R,aft0]]){
      grid(lower,'Rocker moulding',trim,seq(x0,x1,48),[[0,0],[.002,.005],[.003,.014],[.015,.06],[.027,.073],[.045,.079],[.29,.085]],(x,[d,h])=>V(x,sill(x)-h,k*(width(x,sill(x))-d)),k>0);
      strand(lower,'Sill reveal',rub,seq(x0,x1,50).map(x=>side(x,sill(x)+.001,k)),.0026)
    }
  }
  box(lower,'Floorpan',shade,V(2.537,.296,0),4.36,.202,1.31,.044);
  box(lower,'Battery undertray',trim,V(2.55,.207,0),2.402,.029,1.728,.012);
  for(let k of [-1,1]){
    grid(lower,'Front lip return',trim,9,8,(v,t)=>{
      const x=.362+.099*v, y=.277-.076*t;
      return V(x,y,k*(width(x,.277)-.001-.024*t));
    },k>0)
  }
  grid(lower,'Air dam',trim,path,[[.276,0],[.255,.064],[.213,.225],[.197,.362]],(t,[y,depth])=>{
    const a=front(.276,t);return V(a.x+depth*(1-.73*abs(t)**10),y,a.z*(1-depth*.17));
  });
  grid(lower,'Diffuser',trim,path,1,(t,f)=>{const a=back(.297,t);return V(a.x-f*.47,.297-f*.089,a.z*(1-.11*f))});
}

function glasshouse(){
  for(const s of [2.545,4.735]){
    strand(roof,'Canopy reveal',rub,seq(-1.568,1.568,59).map(a=>hullAt(s,sin(a),.0017)),.003);
  }
  for(const k of [1,-1]){
    const frontDoor=k===1?door.DoorFL:door.DoorFR,slideDoor=k===1?door.SlideL:door.SlideR;
    for(const t of [.936,.961,.984]){
      for(const [g,u,v] of [[greenhouse,.46,1.84],[roof,1.84,4.73]])
        strand(g,t===.961?'Bright roof finisher':'Roof weatherstrip',t===.961?black:rub,seq(u,v,82).map(s=>hullAt(s,t*k,.0015)),t===.961?.003:.0022);
    }
    function light(g,tag,L,H,mat,edges,offset=.0008){
      const [a,b,c,d]=edges;
      const map=(u,v,h=offset)=>{
        const x=mix(L(v),H(v),u),y=mix(belt(x),topY(x),v);
        return side(x,y,k,h);
      }
      const norm=(_,v,p)=>sideN(p.x,p.y,k);
      const sub=(name,m,u0,u1,v0,v1,xn,yn)=>{
        grid(g,name,m,seq(u0,u1,xn),seq(v0,v1,yn),(u,v)=>map(u,v),k<0,norm);
      }
      const edge=(name,m,r,points)=>strand(g,name,m,points,r);
      sub(tag,mat,a,b,c,d,38,19);
      sub('Front channel',black,0,a,0,1,5,20);
      sub('Rear channel',black,b,1,0,1,7,20);
      sub('Lower channel',black,a,b,0,c,38,2);
      sub('Upper channel',black,a,b,d,1,38,4);
      for(const u of [a,b])edge('Window seal',rub,.0042,seq(c,d,16).map(v=>map(u,v)));
      for(const v of [c,d])edge('Run channel',rub,.004,seq(a,b,28).map(u=>map(u,v)));
      edge('Beltline',rub,.0021,seq(0,1,36).map(u=>map(u,0,.003)));
      for(const s of [0,1]){
        grid(g,'Sash return',rub,seq(0,1,22),2,(v,u)=>map(s,v,mix(offset,-.031,u)));
        edge('Sash',black,.006,seq(0,1,24).map(v=>map(s,v,-.02)))
      }
      grid(g,'Upper sash return',black,32,2,(u,t)=>map(u,1,-t*.03));
      edge('Upper seal',rub,.007,seq(0,1,32).map(u=>map(u,1,-.026)));
      return map;
    }
    const fixed=group(greenhouse,'Quarter windows '+k);
    const pillar=v=>sash(0,v,belt);
    light(fixed,'Quarterlight',()=>.738,v=>pillar(v)-half,clear,[.106,.938,.12,.875]);
    light(frontDoor,'Front door window',v=>pillar(v)+half,v=>sash(1,v,belt)-half,clear,[.042,.918,.035,.918]);
    const rearCurve=v=>4.736-.104*(1-v)-.143*(1-v)**8;
    light(slideDoor,'Sliding glass',v=>sash(1,v,belt)+half,v=>sash(2,v,belt)-half,tint,[.09,.835,.036,.935]);
    const rearWin=light(fixed,'Rear quarter',v=>sash(2,v,belt)+half,rearCurve,tint,[.018,.972,.075,.942]);
    for (const [name,m,profile] of [
      ['Track rebate',shade,[[.005,.0013],[.066,.0013]]],
      ['Upper track lip',black,[[.042,.0015],[.045,.0039],[.054,.004],[.066,.0013]]],
      ['Lower track lip',rub,[[.006,.0014],[.013,.0037],[.022,.0037],[.024,.0015]]]]){
       grid(fixed,name,m,seq(.002,.978,68),profile,(u,[v,h])=>rearWin(u,v,h),k<0)
    }
    grid(body,'Sail panel',paint,21,24,(u,v)=>{
      const x=mix(rearCurve(v),4.7363,u);
      return side(x,mix(belt(x),topY(x),v),k)
    },k<0,(u,v,p)=>sideN(p.x,p.y,k));
    metalDoor(geom,frontDoor,k,0);metalDoor(geom,slideDoor,k,1);
    jamb(geom,body,k);
    rearQuarter(geom,interior,k,rearCurve,pillar,belt);
    const g=group(body,'Side perception '+k);
    patch(g,'Repeater bezel',alloy,(x,y)=>side(x,y,k,.007),1.18,1.333,.95,.993,.019,12,4,k<0);
    patch(g,'Side repeater',paint,(x,y)=>side(x,y,k,.009+.012*step(1.18,1.31,x)),1.178,1.321,.963,.996,.014,14,3,k<0);
    patch(g,'Camera pod',black,(x,y)=>side(x,y,k,.023),1.292,1.329,.959,.99,.009,6,4,k<0);
    patch(g,'Lateral sensor',black,(x,y)=>side(x,y,k,.004),1.294,1.321,.891,.946,.013,8,4,k<0);
    oval(g,'Optical glass',lens,side(1.309,.927,k,.005),.019,.02,.006);
    if(k===1){
      strand(g,'Charge door',seam,fillet(4.37,4.579,.943,1.096,.045).map(([x,y])=>side(x,y,k,-.00035)),.00175,true)
    }
    const q=group(frontDoor,'Rear-view mirror '+k);
    // Rounded, wing-shaped mirror swept from stalk to the outside cap.
    const support=box(q,'Pivot arm',black,side(1.605,1.201,k,.073),.13,.049,.191,.022);
    support.rotation.x=-k*.246;
    oval(q,'Mount',rub,side(1.571,1.218,k),.157,.075,.077);
    const ref=side(1.635,1.291,k,.137);
    function pod(a,t){
      let u=cos(a),v=sin(a),r=sqrt(max(0,1-(t-.91)**2/.918**2))*(1-.073*step(.86,1,t));
      let z=.118*r*Math.sign(u)*abs(u)**.8;
      return V(ref.x-.108+.16*t+.26*z,ref.y+.08*r*Math.sign(v)*abs(v)**.76-.14*z-.012*(z/.12)**2,k*(abs(ref.z)+z));
    }
    const angles=seq(0,PI*2,54);
    grid(q,'Streamlined mirror shell',black,angles,24,pod,k>0);
    oval(q,'Nose cap',black,V(ref.x-.106,ref.y,ref.z),.01,.028,.04);
    grid(q,'Mirror glass',mirror,angles,seq(.002,.923,6),(a,r)=>{
      const p=pod(a,1);return V(ref.x+.054+.26*(abs(p.z)-abs(ref.z))*r, mix(ref.y,p.y,r),mix(ref.z,p.z,r))
    },k<0);
    strand(q,'Mirror outer lip',rub,angles.slice(1).map(a=>pod(a,1)),.006,true);
    strand(q,'Turn signal',steel,seq(0,1,45).map(t=>{const a=mix(.02,.83,t);const p=pod(-.215-1.19*(1-t)**5,a);p.x-=.001;p.z+=k*.001;return p}),.0038);
    oval(q,'Mirror camera',black,V(ref.x,ref.y-.083,ref.z),.032,.019,.032);
    oval(q,'Optic',lens,V(ref.x,ref.y-.091,ref.z),.019,.007,.019);
  }
  // The scanner projects out of the smoothly rising header.
  const lidar=group(roof,'Roof scanner');
  box(lidar,'Scanner housing',black,V(1.98,1.781,0),.248,.074,.193,.036,6);
  box(lidar,'Scanner window',lens,V(1.855,1.79,0),.017,.042,.153,.009);
  box(lidar,'Top cap',steel,V(1.989,1.814,0),.195,.009,.135,.004);
  for(let k of [-1,1]){
    let pts=seq(.02,.852,26).map(t=>hullAt(.76+.01*cos(4*t)+k*.007,t*k,.005));
    strand(greenhouse,'Wiper rubber',rub,pts,.006);
    strand(greenhouse,'Wiper frame',black,pts.map(p=>p.clone().add(V(-.003,.004,0))),.005);
    strand(greenhouse,'Wiper pivot',black,[hullAt(.727,.054*k,.007),hullAt(.742,.356*k,.008),pts[12]],.008)
  }
}
function wheels(){
  for(let i=0;i<2;i++)for(const k of [1,-1]){
    const w=makeWheel();
    w.name=(i?'Rear':'Front')+(k===1?' left':' right');
    w.position.set(axles[i],YC,k*(i?.865:.8515));
    w.rotation.y=k<0?PI:0;
    root.add(w);
  }
}
export function model(){
  shell();glasshouse();wheels();frontEnd();
  cabinTrim(geom,interior);ceiling(geom,roof);
  aft({tail,body,back,lipY:backSideX,side,belt,topY,paint,black,rub,seam,steel,alloy,dark,trim,led,red,ruby,lens,silk,lower});
  cockpit(interior);seats(interior);
  const rearMirror=interior.getObjectByName('Digital rear-view mirror');
  if(rearMirror)roof.add(rearMirror);
  car.userData={vehicle:'Li Auto MEGA Home',year:2026,units:'m',length:5.355,bodyWidth:1.965,bodyHeight:1.85,wheelbase:3.3,description:'Interior and exterior study with five animated closures'};
  return car;
}

function plate(g,sign,x,y){
  const a=sign*PI/2;
  box(g,'Show plate',trim,V(x,y,0),.016,.141,.484,.007);
  box(g,'Graphite face',black,V(x+sign*.008,y,0),.004,.135,.478,.0019);
  lettering(g,'MEGA',.207,.041,.0016,silk,V(x+.011*sign,y,.063*sign),a,123);
  lettering(g,'Home',.11,.048,.0016,silk,V(x+.011*sign,y+.002,-.134*sign),a);
}
function frontEnd(){
  const face=(t,y,h=.004)=>front(y,t).add(V(-h,0,0));
  const f=(t,y,h)=>{
    const p=front(.643,t);
    const x=mix(.03,p.x,step(.1,.61,abs(t)));
    const depth=(1-step(.466,.514,abs(t)))*.036*step(.279,.329,y)*(1-step(.434,.486,y));
    return V(x-h+depth,y,width(x,y)*t);
  };
  const star=(t,v)=>hullAt(.554+.016*t*t+v,t,.0043);
  grid(nose,'Light channel',steel,seq(-.913,.913,82),[-.017,.017],star);
  grid(nose,'Star ring',led,seq(-.908,.908,112),[-.011,0,.011],(t,v)=>star(t,v).add(V(-.001,.001,0)));
  strand(nose,'Lower windshield gasket',rub,seq(-.984,.984,80).map(t=>hullAt(.46,t,.001)),.0025);
  const badge=makeLiBadge(.077,dark);nose.add(badge);
  badge.position.copy(hullAt(.494,0,.005));
  badge.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,1),hullN(.494,0).cross(V(0,0,1)).normalize(),hullN(.494,0)));
  const hood=[];
  for(const k of [-1,1]){
    const outline=[...seq(.473,.184,24).map(s=>hullAt(s,k*.898,.0015)),
      ...seq(0,1,9).slice(1).map(t=>hullAt(.184-.062*sin(t*PI/2),k*(.898-.061*(1-cos(t*PI/2))),.0015)),
      ...seq(.837,.002,45).slice(1).map(t=>hullAt(.122,k*t,.0015))];
    hood.push(...(k<0?outline:outline.reverse()));
    const line=[...seq(.898,.999,12).map(t=>hullAt(.183+.021*(t-.898)*10,k*t,.0004)),...[[.473,.878],[.549,.871],[.603,.852],[.646,.808],[.683,.752]].map(([x,y])=>side(x,y,k,.0003))];
    strand(nose,'Bumper parting',seam,line,.0017);
    const lights=group(nose,'Headlight '+k);
    const ls=(t,y,h=.005)=>face(k*t,y+.024*(t-.8)/.181,h);
    patch(lights,'Vertical light shroud',black,(t,y)=>ls(t,y),.78,.969,.312,.714,.019,20,16,k<0);
    patch(lights,'Lower black trim',trim,(t,y)=>ls(t,y,.0066),.785,.966,.315,.489,.012,20,6,k<0);
    patch(lights,'Top light housing',smoke,(t,y)=>ls(t,y,.007),.79,.961,.505,.701,.017,24,12,k<0);
    patch(lights,'Reflector surround',dark,(t,y)=>ls(t,y,.009),.829,.938,.577,.681,.023,20,5,k<0);
    for(const cy of [.604,.652]){
      patch(lights,'Matrix module',black,(t,y)=>ls(t,y,.011),.837,.933,cy-.022,cy+.022,.019,14,2,k<0);
      patch(lights,'Projector lens',lens,(t,y)=>ls(t,y,.012+.003*cos((t-.885)*40)*cos((y-cy)*85)),.849,.926,cy-.017,cy+.017,.016,12,4,k<0);
      strand(lights,'Lens bevel',steel,seq(.868,.912,12).map(t=>ls(t,cy+.01,.017)),.0016);
    }
    patch(lights,'Lamp chrome',steel,(t,y)=>ls(t,y,.013),.807,.945,.534,.559,.009,24,4,k<0);
    patch(lights,'Lamp diffuser',alloy,(t,y)=>ls(t,y,.015),.819,.941,.544,.552,.003,16,3,k<0);
    patch(lights,'Lower reflector',dark,(t,y)=>ls(t,y,.012),.814,.944,.511,.525,.006,23,2,k<0);
    strand(lights,'Corner moulding',rub,seq(.79,.96,24).map(t=>ls(t,.49,.01)),.002);
  }
  strand(nose,'Bonnet shutline',seam,hood,.00245);
  const b=group(nose,'Air inlet');
  patch(b,'Grey chrome surround',steel,(t,y)=>f(t,y,.006),-.606,.606,.278,.501,.031,104,24);
  patch(b,'Intake throat',shade,(t,y)=>f(t,y,.008),-.51,.51,.294,.481,.014,104,23);
  patch(b,'Radiator',black,(t,y)=>f(t,y,.011),-.408,.408,.299,.469,.005,64,21);
  for(let k of [1,-1]){
    grid(b,'Trim end',steel,seq(.31,.46,28),2,(y,u)=>f(.606*k,y,.006-.013*u),k<0);
    grid(b,'Inlet vane',dark,10,4,(t,v)=>f(k*mix(.408,.505,t),.298+.176*v,.0105+.007*t),k<0);
    for(let y of [.322,.364,.406,.448]){
      grid(b,'Louvre',trim,18,[0,.4,.8,1],(t,v)=>f(k*mix(.075,.401,t),y-.009+v*.022,.011+sin(PI*v)*.009),k<0);
      strand(b,'Louvre leading edge',dark,seq(.085,.399,26).map(t=>f(t*k,y+.006,.019)),.0023);
    }
    strand(b,'Inlet perimeter',steel,seq(.297,.47,17).map(y=>f(.502*k,y,.012)),.0034);
  }
  box(b,'Long range sensor',trim,V(.032,.38,0),.026,.142,.171,.012);
  strand(nose,'Front splitter',steel,seq(-.986,.986,93).map(t=>face(t,.28,.002)),.0052);
  const optic=face(0,.684,.003);
  oval(nose,'Forward camera',black,optic,.015,.022,.022);
  oval(nose,'Camera lens',lens,optic.clone().add(V(-.006,0,0)),.005,.014,.014);
  strand(nose,'Towing cover',seam,fillet(-.584,-.52,.582,.645,.01).map(([t,y])=>face(t,y,.0007)),.0013,true);
  box(nose,'Plate carrier',trim,V(.024,.584,0),.026,.126,.422,.009);
  plate(nose,-1,.0118,.584);
}
