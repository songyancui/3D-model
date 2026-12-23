import {V,grid,group,clamp,step,mix,seq,hermite,sqrt,abs,max,min,PI,sin,cos,patch,fillet,box,oval} from './geometry.mjs';
import {axles,archR,opening,R,F,B,sill,edges,topX,high,low,side,sn,breadth,flow,paint,hem,well,trim,black,seal,ink,chrome,nickel,head,front,rear,band,bezel,windowPoint,corner,cap} from './surfaces.mjs';
import {joint} from './closures.mjs';
import {doorCard} from './cards.mjs';
import {mirror} from './mirrors.mjs';
const arc=(y,r)=>sqrt(max(0,r*r-max(0,y-R)**2));
const backLimit=y=>y>=R+archR?edges[2](y):min(edges[2](y),axles[1]-arc(y,archR));
const ys=[sill,.274,.31,R,...seq(.35,.716,21),...seq(.731,.784,6),.79,.793,.795,.796,.797,.798,.799,.8,.803,.808,.815,.824,.837,.848];
// Four halves of one continuous stamping, split only where the actual lever sits.
function doorSkin(g,k,left,right,cx,cy,back){
 const w=.115,h=.043,r=.034;
 const pt=(x,y,z=0)=>side(cx+x,cy+y,k,z);
 const hole=y=>w-r+sqrt(max(0,r*r-max(0,abs(y-cy)-h+r)**2));
 const strip=(vs,l,rgt,dy=null)=>{
   const xp=(u,v)=>mix(l(v),rgt(v),u);
   grid(g,'Door outer skin',paint,44,vs,(u,y)=>{
     const x=xp(u,y);
     return side(x,y,k)
   },k<0,(u,v,p)=>sn(p.x,p.y,k));
 };
 const yy=[...seq(-PI/2,0,9).map(v=>cy-h+r+r*sin(v)),cy,...seq(0,PI/2,9).map(v=>cy+h-r+r*sin(v))];
 strip(yy,left,y=>cx-hole(y));strip(yy,y=>cx+hole(y),right);
 const y0=cy-h,y1=cy+h,lim=back?y=>min(right(y),backLimit(y)-.0023):right;
 strip([...ys,...seq(.855,y0,7)],left,lim);
 grid(g,'Upper shoulder',paint,56,17,(u,v)=>{
   let a=y1,x;
   for(let i=0;i<6;i++){x=mix(left(a),right(a),u);a=mix(y1,high(x),v)}
   return side(x,a,k)
 },k<0,(u,v,p)=>sn(p.x,p.y,k));
 const rim=(n,m,levels)=>{
   const loops=levels.map(([d,z])=>fillet(-w+d,w-d,-h+d,h-d,r-d,9).map(([x,y])=>pt(x,y,z)));
   grid(g,n,m,seq(0,40,40),loops,(i,row)=>row[Math.round(i)%40],k<0)
 };
 rim('Deep drawn finger cup',paint,[[0,0],[.0012,-.00026],[.0032,-.0013],[.006,-.0045],[.0135,-.011],[.020,-.0175],[.026,-.0218],[.029,-.024]]);
 rim('Release cavity',well,[[.029,-.024],[.03,-.026],[.032,-.029]]);
 patch(g,'Release shadow',ink,(x,y)=>pt(x,y,-.029),-.084,.084,-.011,.011,.006,16,6,k<0);
 const yb=.001, yt=h-.004;
 const lever=(x,y,d=0)=>pt(x,y,-.0001-.0007*(x/.11)**2+.00062*sin(PI*y/.039)+d);
 const curve=y=>w-.004-(y>.009?.03-sqrt(max(0,.03**2-(y-.009)**2)):.008-sqrt(max(0,.008**2-(y-.009)**2)));
 const vy=seq(-PI/2,0,6).map(t=>.009+.008*sin(t)).concat(seq(0,PI/2,12).slice(1).map(t=>.009+.03*sin(t)));
 grid(g,'Semi flush lever',paint,28,vy,(u,y)=>lever(curve(y)*(2*u-1),y),k<0);
 const corners=[...vy.map(y=>[curve(y),y]),...vy.map(y=>[-curve(y),y]).reverse(),[curve(yb),yb]];
 grid(g,'Finger pad chamfer',paint,corners,[[0,0],[.0008,-.00028],[.0012,-.0018],[.0009,-.010],[0,-.016]],([x,y],[d,z])=>lever(x*(1+9*d),y+d*(y-.021)*50,z),k>0);
 if(k>0&&!back){
   patch(g,'Keyless sensor',well,(x,y)=>lever(x,y,.0008),-.068,-.052,.016,.025,.003,6,3,k<0);
   bezel(g,'Keyless sensor edge',nickel,(x,y)=>lever(x,y,.001),-.068,-.052,.016,.025,.003,.00042)
 }
 
 
 const vv=[...ys,...seq(.852,1.086,11),1.098,1.109];
 const xy=(u,v)=>{
  let y=v,x=mix(left(y),lim(y),u);
  if(v>1.105)for(let j=0;j<7;j++){y=high(x);x=mix(left(y),lim(y),u)}
  return [x,y]
 };
 const foldFace=(u,v,d)=>{const [x,y]=xy(u,v);return side(x+(1-2*u)*.008*step(0,.061,d),y,k,-d)};
 grid(g,'Painted door lining',hem,22,vv,(u,v)=>foldFace(u,v,.061),k>0);
 for(let j=0;j<2;j++){
  grid(g,'Folded return',hem,vv,[0,.003,.015,.04,.061],(v,d)=>foldFace(j,v,d),j===0?k>0:k<0);
  grid(g,j?'Belt return':'Bottom hem',j?seal:hem,28,[0,.004,.014,.039,.061],(u,d)=>foldFace(u,j?1.109:sill,d),j===0?k<0:k>0);
  band(g,'Crimp seal',seal,vv.map(v=>foldFace(j?.985:.015,v,.0615)),.004);
 }
 const innerX=right(.873)-.026;
 box(g,'Mortise',ink,side(innerX,.873,k,-.038),.034,.051,.032,.006);
 box(g,'Safety pawl',chrome,side(innerX+.012,.878,k,-.038),.012,.013,.029,.002);
 const x0=left(.41)+.0025,x1=back?axles[1]-archR-.003:right(.4)-.0025;
 grid(g,'Mud deflector',trim,45,6,(u,v)=>{
   let x=mix(x0,x1,u),y=mix(sill+.003,flow(x),v);
   x=mix(left(y),back?lim(y):right(y),u);
   return side(x,y,k,.0045)
 },k<0);
 band(g,'Deflector bead',trim,seq(x0,x1,38).map(x=>side(x,flow(x),k,.004)),.0022);
}
function glass(g,k,i){
 const p=(u,v,d=0)=>windowPoint(i,k,mix(i?.008:.022,.993,u),v*.973,d*(1-.65*step(.78,.94,v)));
 const back=i===1,c=.037;
 const offset=(y,r)=>r-sqrt(max(0,r*r-max(0,y)**2));
 const left=t=>(back?.055:.029)+offset(t-.795,.135)*.53+(back?0:.107*step(.23,.005,t));
 const right=t=>(back?.872:.934)-offset(t-.8,.131)*.43;
 const winT=[.013,.041,...seq(.065,.78,15),.8,.835,.861,.88,.897,.907,.917,.922,.926,.929,.93];
 grid(g,'Side glass',back?rear:front,27,winT,(u,t)=>p(mix(left(t),right(t),u),t,-.005),k<0);
 for(const j of [0,1]){
   const v=j?right:left;
   const xy=(u,t,d)=>p(mix(j,v(t),u),t,d);
   grid(g,'Pillar applique',black,8,winT,(u,t)=>xy(u,t,-.0007),j?k>0:k<0);
   grid(g,'Inside frame',seal,6,winT,(u,t)=>xy(u,t,-.035),j?k<0:k>0);
   for(const a of [0,1])grid(g,'Frame channel',seal,winT,[0,.036],(t,d)=>xy(a,t,-d),k>0);
   band(g,'Weatherstrip',seal,winT.filter(t=>t>.02).map(t=>p(v(t),t,-.003)),.0047);
 }
 const trimBand=(n,m,t0,t1,d)=>grid(g,n,m,33,3,(u,t)=>p(u,mix(t0,t1,t),d),k<0);
 trimBand('Cantrail strip',black,.93,1,0);
 trimBand('Head frame',seal,.93,1,-.034);
 trimBand('Outer belt',black,0,.035,.0008);
 for(let t of [.93,1,.013])grid(g,'Rolled glazing flange',seal,31,[0,.035],(u,d)=>p(u,t,-d),k>0);
 for(let t of [.031,.929,.994])band(g,'Glass weatherstrip',seal,seq(0,1,36).map(u=>p(u,t,-.001)),t>.99?.0025:.005);
 if(!i)grid(g,'Mirror sail',seal,4,6,(u,v)=>p(mix(.005,left(.28*v),u),v*.28,-.037),k>0);
}
function quarter(body,k,i){
 const f=!i,j=f?F:B,fn=f?edges[0]:edges[2],a=axles[i],d=f?-1:1;
 const fn2=y=>fn(y)+d*.0023;
 const upperY=R+archR;
 // Parameter along the complete outer arch, including its almost vertical feet.
 const arcpts=(r)=>[[a-r,sill],...[...seq(PI,0,94)].map(t=>[a+r*cos(t),R+r*sin(t)]),[a+r,sill]];
 const profile=[[archR,-.001],[archR-.003,.003],[archR-.008,.004],[archR-.026,.0054],[opening+.012,.00692],[opening+.002,.0051],[opening,.004],[opening,-.012],[opening,-.034]];
 const rows=profile.map(([r,d])=>arcpts(r).map(([x,y])=>side(x,y,k,d)));
 grid(body,'Stone guard',trim,seq(0,96,96),rows,(i,row)=>row[Math.round(i)],k>0);
 grid(body,'Wheelhouse felt',felt,seq(0,96,96),5,(i,t)=>{
    const p=rows.at(-1)[i].clone();p.z=mix(p.z,k*.595,t);return p;
 },k>0);
 grid(body,'Wheel splash shield',felt,arcpts(opening),[0,1],([x,y],t)=>V(x,mix(.205,y,t),k*.595),k<0);
 // Slice the wheel cut-out horizontally. Above the arch the skin runs unbroken.
 const jointY=high(corner(fn2,high));
 const xs=seq(0,1,44);
 const theta=seq(0,PI/2,42);
 grid(body,'Arch crown lining',felt,seq(.28,PI-.28,62),6,(t,v)=>{
   const x=a+.387*cos(t), y=R+.387*sin(t);
   return V(x,y,k*mix(.594,min(.852,breadth(x,y)-.045),v))
 },k<0);
 let yy=[sill,.305,...theta.map(v=>R+archR*sin(v))];
 const surface=(y,u)=>mix(j,fn2(y),u);
 const wrap=(n,vs,fun)=>grid(body,n,paint,32,vs,(u,y)=>side(fun(y,u),y,k),f?k<0:k>0,(u,v,p)=>sn(p.x,p.y,k));
 wrap('Wing lower',yy,(y,u)=>mix(j,a+d*arc(y,archR),u));
 if(f)wrap('Wing foot',yy,(y,u)=>mix(a+arc(y,archR),fn2(y),u));
 else{
  let start=.796;for(let n=0;n<8;n++)start=R+sqrt(archR**2-(fn2(start)-a)**2);
  wrap('Rear haunch tip',seq(start+.0001,upperY,10),(y,u)=>mix(a-arc(y,archR),fn2(y),u))
 }
 grid(body,'Wing upper',paint,xs,28,(u,t)=>{
   let x,y=upperY;for(let z=0;z<8;z++){x=surface(y,u);y=mix(upperY,high(x),t)}
   return side(x,y,k)
 },f?k<0:k>0,(u,v,p)=>sn(p.x,p.y,k));
 const ends=seq(f?sill:.799,jointY,38).map(y=>side(fn2(y),y,k,-.013));
 grid(body,'Wing return',hem,ends,[.0128,-.042],(v,z)=>v.clone().add(V(0,0,k*z)),k<0);
 grid(body,'Jamb closure',hem,ends,3,(v,u)=>v.clone().lerp(V(v.x+.003*d,v.y,k*(min(.766,abs(v.z)-.072))),u),k>0);
 const edge=a+d*archR;
 grid(body,'Bumper spat',trim,13,6,(u,v)=>{
  const x=mix(j,edge,u);return side(x,mix(sill,f?.318:.424,v),k,.002)
 },f?k<0:k>0);
 const xA=a+d*.39;
 const seam=seq(0,1,25).map(t=>{let x=mix(xA,f?-1.726:1.889,t);return side(x,mix(R+.272,f?.932:1.017,t),k,.0005)});
 if(!f){
   seam.splice(seam.findIndex(p=>p.x>B));
   const end=seam.at(-1);
   for(let i=1;i<=20;i++){
     const t=i/20;
     seam.push(cap(false,k*(1-.052*t),mix(end.y,1.037,t),.0003))
   }
 }band(body,'Apron joint',well,seam,.00118);
}
function aperture(g,k){
 const foot0=-.915,foot1=.787;
 grid(g,'Rocker panel',trim,49,[[.262,-.014],[.257,.002],[.229,.001],[.218,-.008],[.207,-.068],[.193,-.204]],(u,[y,d])=>side(mix(foot0,foot1,u),y,k,d),k>0);
 const A=-.938,C=1.165;
 grid(g,'Sill backing',seal,48,[0,1],(u,t)=>V(mix(A,.795,u),mix(.225,.260,t),k*.814),k<0);
 grid(g,'Front door jamb wall',trim,seq(.27,1.108,32),4,(y,t)=>V(edges[0](y)-.037-.084*t,y,k*(.736-.149*t)),k<0);
 grid(g,'Arch reveal',trim,seq(0,1,36),5,(u,t)=>{
   const x=.77+.42*u,y=R+sqrt(max(0,.47**2-(x-1.24)**2));
   return V(x,y-.023+.002*t,k*(.861-.154*t))
 },k<0);
 grid(g,'Rocker flange',hem,34,[[.264,.836],[.264,.777],[.293,.76],[.329,.741],[.33,.68],[.284,.66]],(u,[y,z])=>V(mix(A,C,u),y,k*z),k<0);
 for(let i=0;i<2;i++){
  let start=i?.178:-.816,end=i?.709:.084;
  box(g,'Scuff step',seal,V((start+end)/2,.331,k*.713),end-start,.027,.087,.012);
  box(g,'Sill insert',nickel,V((start+end)/2,.346,k*.709),end-start-.051,.003,.033,.001);
 }
 for(let j=0;j<3;j++){
  const yb=j===2?.679:.268,yt=high(topX[j]);
  const slot=(y,u,d)=>{
   const x=edges[j](y)+(j===0?mix(-.091,.009,u):j===1?mix(-.037,.036,u):mix(-.009,.083,u));
   return V(x,y,k*(min(.774,breadth(x,y)-.073)-d));
  };
  const pts=seq(yb,yt,32);
  grid(g,'Jamb pressing',hem,8,pts,(u,y)=>slot(y,u,0),k<0);
  for(const u of [0,1]){
   grid(g,'Pillar return',hem,[0,.072],pts,(d,y)=>slot(y,u,d),k<0);
   band(g,'Jamb weatherproofing',seal,pts.map(y=>slot(y,u,.033)),.010);
  }
  grid(g,'Pillar inner liner',j===0?trim:head,8,pts,(u,y)=>slot(y,u,.077),k>0);
  if(j>0){
    box(g,'Catch foot',nickel,slot(.882,.285,-.003),.029,.051,.004,.002);
    for(let t of [-.018,.018])oval(g,'Striker screw',chrome,slot(.882+t,.285,-.005),.0073,.0073,.0024);
    if(j===1){
      box(g,'Jamb aperture plug',seal,slot(.661,.509,-.002),.024,.036,.002,.00094,2);
      box(g,'Wiring grommet',trim,slot(.768,.605,-.003),.026,.046,.003,.001,1);
    }
    band(g,'Striker',chrome,[[0,-.015],[.019,-.013],[.019,.013],[0,.015]].map(([z,y])=>slot(.882+y,.285,-z)),.0035)
  }
  if(j<2)for(const y of [.497,.973]){
   box(g,'Hinge base',nickel,slot(y,.51,.002),.028,.045,.014,.004)
  }
 }
 for(const t of [0,1,2]){
  const p=v=>windowPoint(t,k,0,v,-.108);
  if(t)grid(g,'Glazing divider',black,8,seq(.005,.98,26),(u,v)=>windowPoint(t,k,0,v,-.061).add(V((u-.5)*.098,0,0)),k<0);
  band(g,'Pillar core',head,seq(0,1,18).map(p),t===2?.035:.032);
 }
}
import {felt} from './surfaces.mjs';
export function flanks(car,body,spec,animations){
 for(const k of [1,-1]){
  aperture(body,k);
  for(let i of [0,1]){
   quarter(body,k,i);
   const g=joint(car,'Door'+(i?'R':'F')+(k>0?'L':'R'),V(i?.113:-.938,1.1,k*(i?.904:.901)),spec,animations);
   const left=y=>edges[i](y)+.0023,right=y=>edges[i+1](y)-.0023;
   doorSkin(g,k,left,right,i?.954:-.079,i?.994:.963,!!i);
   glass(g,k,i);
   doorCard(g,k,i,{side,left,right,low,high});
   for(const y of [.497,.973]){
    const L=left(y),z=breadth(L,y);
    const P=(dx,z0)=>V(L+dx,y,k*z0);
    for(let s of [-1,1]){
     band(g,'Concealed hinge arm',nickel,[[.03,z-.056],[.029,z-.067],[.018,z-.073],[.014,z-.076]].map(([x,r])=>P(x,r).add(V(0,s*.011,0))),.005);
    }
    box(g,'Hinge pin',nickel,P(.014,z-.076),.013,.042,.013,.005);
   }
   if(!i)mirror(g,k,side)
  }
  if(k>0){
   const fn=(x,y,d=.0012)=>side(x,y,k,d);
   bezel(body,'AC DC inlet',ink,fn,-1.261,-1.011,.821,1.014,.069,.0021);
   patch(body,'Charging lid',paint,fn,-1.259,-1.013,.824,1.012,.067,31,19);
  }
  patch(body,'Side repeater',chrome,(x,y)=>side(x,y,k,.002+.013*step(-1.131,-1.022,x)),-1.141,-1.017,.826,.845,.009,21,4,k<0);
  oval(body,'Side perception camera',black,side(-1.041,.822,k,.01),.022,.025,.022);
 }
}
