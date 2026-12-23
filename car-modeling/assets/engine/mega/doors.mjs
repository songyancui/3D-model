// Design stations (metres) digitised from the 2026 Home side elevation,
// scaled to the wheel centres. The centre curve belongs to BOTH doors.
import {V,clamp,mix,step,seq,multi,hermite,group,grid,strand,patch,fillet,pbr,abs,cos,sin,PI,min,max,sqrt} from '../geometry.mjs';
import {doorTrim} from './trim.mjs';
export const stations=[
 [.265,1.422,2.443,3.631],[.49,1.408,2.443,3.651],[.64,1.400,2.447,3.663],
 [.82,1.395,2.452,3.675],[.93,1.398,2.460,3.678],[1.08,1.415,2.469,3.680],
 [1.17,1.439,2.477,3.678],[1.245,1.47,2.482,3.675]
];
export const cut=[1,2,3].map(i=>hermite(stations.map(r=>[r[0],r[i]])));
export const half=.0023;
export const gripXY=[[2.242,.960],[2.689,.974]];
export function atHeight(i,fn){
 let x=cut[i](1.19);
 for(let a=0;a<5;a++)x=cut[i](fn(x));
 return x;
}
export const sash=(i,v,belt)=>mix(atHeight(i,belt),[1.826,2.521,3.636][i],v)+[-.027,-.003,.006][i]*sin(v*PI);
const cavity=pbr('Handle cavity',0x141618,.09,.53);
const bottom=pbr('Paint inset • Silver',0x878e92,.56,.38,{clearcoat:.65,clearcoatRoughness:.16});
const buttonLine=pbr('Handle touch border',0x5c6164,.55,.36);
const pad=pbr('Seal • bonded edge',0x18191a,.06,.54);
const neck=.103,high=.039,rim=.022;
const delta=(v,r)=>r-sqrt(max(0,r*r-v*v));
function pull(g,k,cx,cy,A){
  const {side,paint,alloy}=A;
  const p=(x,y,h=0)=>side(cx+x,cy+y,k,h);
  const strip=(n,m,profile)=>{
    const layers=profile.map(([d,z])=>fillet(-neck+d,neck-d,-high+d,high-d,rim-d,10).map(([x,y])=>p(x,y,z)));
    grid(g,n,m,seq(0,44,44),seq(0,layers.length-1,layers.length-1),(u,v)=>layers[Math.round(v)][Math.round(u)%44],k<0)
  };
  strip('Pressed handle bevel',paint,[[0,0],[.00055,-.00008],[.0012,-.00035],[.00165,-.001],[.0019,-.0021],[.0019,-.0033]]);
  strip('Perimeter clearance',cavity,[[.0019,-.0033],[.0035,-.0041],[.0041,-.0017]]);
  // The pocket extends behind the panel. The open half has a turned lower
  // lip, a concave back and a shadow beneath the body-colour finger lever.
  strip('Pocket return',paint,[[.0041,-.0017],[.005,-.0014],[.0064,-.002],[.0082,-.0047],[.011,-.0086]]);
  strip('Grip recess',bottom,[[.011,-.0086],[.013,-.0125],[.016,-.0185],[.019,-.023],[.0215,-.024]]);
  patch(g,'Grip back',bottom,(x,y)=>p(x,y,-.024-.0045*(1-(x/.0815)**2)*cos(y*70)),-.0815,.0815,-.0175,.0175,.0005,28,9,k<0);
  patch(g,'Grip shadow',cavity,(x,y)=>p(x,y,-.009),-.094,.094,.001,.030,.010,24,6,k<0);
  const lever=(u,y,z)=>{
    const h=max(0,y-.017),dx=delta(min(h,.018),.018);
    const x=(.0988-dx)*u;
    return p(x,y,z+.00048*(1-u*u));
  };
  const rows=[.0002,.00055,.0011,.002,.013,.017,...seq(.13,PI/2,10).map(t=>.017+.018*sin(t))];
  const us=multi([-1],[-.98,4],[.98,34],[1,4]);
  const face=(u,y)=>lever(u,y,.00052-.0015*(step(.985,1,abs(u))+.55*step(.034,.035,y)+.4*step(.001,0,y)));
  grid(g,'Body-colour half handle',paint,us,rows,face,k<0);
  for(const u of [-1,1])grid(g,'Grip end return',paint,rows,3,(y,v)=>face(u,y).lerp(lever(u,y,-.0088),v),k*u<0);
  for(const y of [.0002,.035])grid(g,'Lever rolled edge',paint,us,6,(u,v)=>face(u,y).lerp(lever(u,y,-.0086),v),k*(y-.017)>0);
  grid(g,'Finger lever underside',cavity,us,3,(u,v)=>lever(u,.00021-.0015*v,-.0086-.009*v),k<0);
  const tx=(cx<2.46?1:-1)*.0735;
  patch(g,'Capacitive switch reveal',buttonLine,(x,y)=>p(x,y,.00115),tx-.0102,tx+.0102,.0113,.0216,.0029,8,3,k<0);
  patch(g,'Capacitive face',paint,(x,y)=>p(x,y,.00142),tx-.00955,tx+.00955,.01195,.021,.0026,8,3,k<0);
}
export function metalDoor(A,g,k,i){
  const {side,sideN,paint,rub,sill,belt}=A;
  const [cx,cy]=gripXY[i], L=cut[i],R=cut[i+1];
  const x0=atHeight(i,sill)+half,x1=atHeight(i+1,sill)-half;
  const base=y=>[L(y)+half,R(y)-half];
  const point=(u,y,d=0)=>{
    const [l,r]=base(y);return side(mix(l,r,u),y,k,d)
  };
  const map=(u,v,d=0)=>{
    let a=point(u,.273),b=point(u,1.202);
    for(let n=0;n<3;n++){a=point(u,sill(a.x));b=point(u,belt(b.x))}
    return point(u,mix(a.y,b.y,v),d)
  };
  // Section ends are curled into the jamb; no cylindrical seam on the outer face.
  const rolled=(x,y)=>{
    const [l,r]=base(y),h=y-sill(x),a=min(x-l,r-x),q=min(a,h);
    const bevel=.0018*(1-sqrt(max(0,1-clamp(1-q/.0026)**2)));
    const corner=.0048*step(.008,.002,h)*step(.008,.002,a);
    return side(x,y,k,-bevel-corner);
  };
  const un=multi([0],[.0005,1],[.0015,2],[.003,2],[.018,3],[.982,54],[.997,3],[.9985,2],[.9995,2],[1,1]);
  const yn=multi([0],[.0009,2],[.004,3],[.024,3],[.94,57],[1,7]);
  function face(u,y){
    const [a,b]=base(y);
    return rolled(mix(a,b,u),y);
  }
  const N=(_,v,p)=>{
    const a=min(p.x-L(p.y)-half,R(p.y)-half-p.x),h=p.y-sill(p.x);
    const dx=step(.00265,0,a)*(p.x<(L(p.y)+R(p.y))/2?-1:1);
    return sideN(p.x,p.y,k).add(V(1.25*dx,-1.35*step(.00265,0,h),0)).normalize()
  };
  // Open a radiused hole in the sheet. Its exact rim is shared by the well.
  const yb=cy-high,yt=cy+high;
  const U=multi([0],[.0009,2],[.004,3],[.029,3],[.971,42],[.996,3],[.9991,3],[1,2]);
  const Y=[...seq(-PI/2,0,10).map(a=>cy-high+rim+rim*sin(a)),...seq(cy-high+rim,cy+high-rim,5).slice(1,-1),...seq(0,PI/2,10).map(a=>cy+high-rim+rim*sin(a))];
  function border(y){
    const dx=delta(min(rim,max(0,abs(y-cy)-high+rim)),rim);
    return [cx-neck+dx,cx+neck-dx]
  }
  const edges=(y,h)=>{
    const [a,b]=base(y),[c,d]=border(h);
    return [a,c,d,b];
  };
  const e=(label,u,v,fn)=>grid(g,label,paint,u,v,fn,k<0,N);
  for(const sideIndex of [0,2]){
    e('Handle shoulder',U,Y,(u,y)=>{
      const xs=edges(y,y);return rolled(mix(xs[sideIndex],xs[sideIndex+1],u),y)
    });
  }
  for(const up of [false,true]){
    const yref=up?yt:yb;
    for(const j of [0,1,2]){
      e(up?'Door upper skin':'Door main skin',j===1?16:U,up?32:yn,(u,v)=>{
        let y=yref,x;
        for(let a=0;a<4;a++){
          const xs=edges(y,yref);
          x=mix(xs[j],xs[j+1],u);
          y=up?mix(yt,belt(x),v):mix(sill(x),yb,v)
        }
        return rolled(x,y)
      });
    }
  }
  for(const edge of [0,1]){
    grid(g,'Pressed door hem',paint,yn,[[.0018,0],[.003,.0002],[.009,.00095],[.036,.0042],[.058,.008]],(v,[d,fold])=>{
      const a=map(edge,v,-d);
      a.x+=fold*(edge?-1:1);return a;
    },(edge===1)===(k>0));
    strand(g,'Inner door gasket',rub,seq(.018,.985,42).map(v=>map(edge?.983:.017,v,-.056)),.006);
    grid(g,'Hem corner return',pad,yn,2,(v,t)=>map(edge?1-.012*t:.012*t,v,-.058),k<0);
  }
  grid(g,'Painted bottom return',paint,un,5,(u,t)=>map(u,0,-.0018-.0562*t),k<0);
  grid(g,'Lower glass slot',rub,un,4,(u,t)=>map(u,1,-.058*t),k>0);
  pull(group(g,'Semi-flush grip'),k,cx,cy,A);
  doorTrim(A,g,k,!!i,x0,x1,map);
}
export function jamb(A,body,k){
  const {side,belt,sill,paint,rub,black,steel}=A;
  for(let i=0;i<3;i++){
    const b=cut[i],y0=sill(atHeight(i,sill)),y1=belt(atHeight(i,belt));
    const ys=seq(y0,y1,64);
    const xx=(y,d=0,z=0)=>side(b(y)+d,y,k,z);
    // The seam is an actual separation of the two moving objects. The
    // recessed EPDM backing stops light leaks without a raised black bead.
    grid(body,'Recessed door seal '+i, pad,ys,3,(y,u)=>xx(y,(u-.5)*.020,-.064),k<0);
    for(const sign of [-1,1])grid(body,'Seal leg',pad,ys,2,(y,t)=>xx(y,sign*.010,-.064-.017*t),sign*k<0);
    const xw=i===1?.052:.039;
    grid(body,'Jamb closing face '+i, paint,ys,8,(y,t)=>xx(y,(t-.5)*2*xw,-.076-.003*sin(PI*t)),k<0);
    for(const sign of [-1,1]){
      strand(body,'Double lip seal',rub,ys.slice(2,-2).map(y=>xx(y,sign*(xw-.008),-.065)),.0072);
    }
    if(i===1){
      // Body-colour pillars are behind the flanges when both doors are shut.
      grid(body,'Recessed B post',paint,ys,12,(y,u)=>xx(y,(u-.5)*.097,-.072-.015*(2*u-1)**4),k<0);
      grid(body,'Upper B post',black,34,7,(v,u)=>{
        const x=sash(i,v,belt)+.096*(u-.5);return side(x,mix(belt(x),A.topY(x),v),k,-.046)
      },k<0);
      for(const sign of [-1,1]){
        const corner=seq(0,PI/2,22).map(a=>{
          const x=b(.49)+sign*(.053+.103*(1-cos(a)));return side(x,.488-.103*sin(a),k,-.089)
        });
        strand(body,'B pillar radius seal',rub,corner,.009);
      }
    }
  }
}
