import {V,group,grid,pbr,box,oval,seq,sin,cos,PI,fillet,patch,strand} from './geometry.mjs';
import {skylight,shield,head,seal,ink,nickel,chrome,bezel} from './surfaces.mjs';

const lining=pbr('Warm grey leather • sun visor',0xd9d1c3,.01,.57);
const gasket=pbr('Warm grey leather • molding',0xa69e90,.03,.47);
const pad=pbr('Warm grey leather • control',0xc4bcaf,.02,.41);
const mirror=pbr('Mirror • day night',0x959da4,.98,.054,{clearcoat:.48,clearcoatRoughness:.047});
const light=pbr('Ceiling • reading lens',0xe4decf,.04,.31,{emissive:0xffeed7,emissiveIntensity:.16});
const warning=pbr('Visor • airbag advisory',0xcab24a,.08,.65);
const stop=pbr('Visor • prohibition',0x932d28,.07,.64);
const B=(g,n,m,x,y,z,w,h,d,r=.003,s=2)=>box(g,n,m,V(x,y,z),w,h,d,r,s);
function frame(g,n,v){
  const f=group(g,n);f.position.copy(v);return f;
}
// Capsule-shaped shell, glass on a shallow compound curve, and dimmer paddle.
function rearView(g){
  const base=shield(0,.804);
  const shoe=frame(g,'Windscreen attachment',base);
  shoe.rotation.z=.291;
  B(shoe,'Adhesive pad',ink,0,-.003,0,.102,.006,.082,.003);
  B(shoe,'Sensor hood',seal,.011,-.017,0,.114,.029,.073,.014,3);
  B(shoe,'Cable cover',seal,.119,-.013,0,.124,.022,.033,.01,3);
  const pivot=V(-.422,1.401,.004);
  strand(g,'Mirror support',seal,[base.clone().add(V(.011,-.015,0)),base.clone().add(V(.027,-.072,0)),pivot.clone().add(V(-.021,.002,0)),pivot],.0114,false,14);
  oval(g,'Ball joint',ink,pivot,.036,.037,.046);
  const f=frame(g,'Rear view mirror',pivot);
  f.rotation.y=-.079;f.rotation.z=.038;
  const shape=(z,y,d=0)=>V(d-.004*(z/.121)**2,y,z*(1+.956*y));
  const loops=[[.008,-.012],[.003,-.007],[0,.004],[0,.021],[.001,.025],[.004,.0265],[.0055,.0265],[.006,.025]];
  const rings=loops.map(([r,d])=>fillet(-.121+r,.121-r,-.037+r,.037-r,.014-r,10).map(([z,y])=>shape(z,y,d)));
  grid(f,'Soft perimeter',head,seq(0,44,44),rings,(i,ring)=>ring[Math.round(i)%44],true);
  patch(f,'Mirror backing',head,(z,y)=>shape(z,y,-.012),-.113,.113,-.029,.029,.006,18,8);
  patch(f,'Electrochromic mirror',mirror,(z,y)=>shape(z,y,.025),-.115,.115,-.031,.031,.008,28,8,true);
  bezel(f,'Glass gasket',nickel,(z,y)=>shape(z,y,.0252),-.115,.115,-.031,.031,.008,.00056);
  B(f,'Day/night tab',pad,.016,-.04,0,.021,.012,.019,.004,3);
}
function visor(g,k){
  const center=skylight(-.192,k*.512);center.y-=.063;
  const f=frame(g,k>0?'Driver visor':'Passenger visor',center);
  f.rotation.order='ZXY'; f.rotation.z=.134; f.rotation.x=k*.065;
  B(f,'Foam core',lining,0,0,0,.151,.028,.363,.0135,5);
  bezel(f,'Bound edge',gasket,(x,z)=>V(x,-.011,z),-.071,.071,-.177,.177,.011,.0008);
  B(f,'Hinge foot',pad,-.055,.011,k*.156,.042,.022,.045,.008);
  B(f,'Visor pin',chrome,-.056,-.002,k*.143,.012,.01,.062,.004,3);
  B(f,'Inner holder',pad,-.054,.005,-k*.153,.034,.033,.032,.008,3);
  B(f,'Vanity bezel',pad,.002,-.014,0,.097,.006,.164,.0025);
  B(f,'Sliding door',lining,.002,-.017,0,.092,.003,.158,.0012);
  B(f,'Pull',gasket,.002,-.019,k*.066,.042,.003,.006,.0013);
  if(k<0){
    B(f,'Safety label',light,.002,-.0145,-.128,.078,.001,.074,.00046,1);
    B(f,'Advisory strip',warning,-.029,-.0151,-.128,.014,.0005,.073,.00021,1);
    const path=seq(0,PI*2,30).slice(1).map(a=>V(.008+.02*cos(a),-.0156,-.133+.02*sin(a)));
    strand(f,'Warning outline',stop,path,.0016,true,5);
    B(f,'Warning bar',stop,.008,-.0157,-.133,.041,.0006,.003,.00025,1).rotation.y=.77;
    for(let i=0;i<4;i++)B(f,'Instruction row',ink,.015-i*.005,-.0157,-.101,.0011,.0006,.014,.00028,1);
  }
}
function overhead(g){
  const center=skylight(-.222,0);center.y-=.053;
  const f=frame(g,'Reading lights and roof controls',center);f.rotation.z=.127;
  B(f,'Roof console',head,0,0,0,.16,.042,.232,.019,4);
  B(f,'Switch panel',gasket,0,-.021,0,.122,.011,.216,.005,3);
  B(f,'Button deck',pad,0,-.026,0,.117,.006,.211,.0029,3);
  B(f,'Call key',lining,-.025,-.029,0,.028,.004,.051,.0018);
  for(const k of [-1,1]){
    B(f,'Map lamp',light,.009,-.03,k*.069,.076,.003,.049,.0014);
    bezel(f,'Map lamp rim',chrome,(x,z)=>V(x,-.031,z),-.031,.049,k*.069-.026,k*.069+.026,.011,.0011);
    for(let j=-3;j<=3;j++)B(f,'Fresnel rib',lining,.007,-.0316,k*.069+j*.005,.056,.0006,.0007,.00026,1);
    B(f,'Control',lining,.018,-.029,k*.017,.036,.004,.029,.0017);
    B(f,'Indicator',nickel,.018,-.0313,k*.017,.009,.0009,.003,.0004);
  }
}
function handle(g,x,k){
  const center=skylight(x,k*.883);center.y-=.047;
  const f=frame(g,'Grab handle',center);
  f.rotation.x=k*.196;
  f.rotation.z=x<0?.086:-.019;
  for(const j of [-1,1]){
    B(f,'Base',pad,j*.081,0,0,.042,.021,.037,.01,3);
    B(f,'Cover',head,j*.081,-.01,0,.038,.012,.031,.005,3);
    B(f,'Pin',nickel,j*.081,-.017,0,.024,.007,.013,.003);
  }
  const path=[[-.084,-.013],[-.085,-.022],[-.078,-.031],[-.057,-.036],[0,-.037],[.057,-.036],[.078,-.031],[.085,-.022],[.084,-.013]];
  strand(f,'Grip',lining,path.map(([a,y])=>V(a,y,0)),.0118,false,12);
}
export function headliner(g){
  rearView(g);
  overhead(g);
  for(const k of [-1,1]){
    visor(g,k);
    handle(g,.756,k);
    if(k<0)handle(g,-.072,k);
  }
}
