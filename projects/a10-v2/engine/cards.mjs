// Leapmotor A10, Oat Grey. Door trim in assembly coordinates (metres).
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {V,grid,box,seq,step,hermite,mix,min,max,abs,sqrt,sin,cos,PI,fillet,pbr,patch,strand,mesh} from './geometry.mjs';
const foam=pbr('Door • Nappa Oat',0xd6cec3,0,.57),
      shell=pbr('Door • Warm taupe shell',0xd3cbc1,0,.49),
      pad=pbr('Door • Nappa Indigo',0x444753,0,.53),
      base=pbr('Door • Nappa Graphite',0x30313b,0,.61),
      bin=pbr('Door • Charcoal pocket',0x2c2d35,0,.71),
      gap=pbr('Door • Shadow',0x0f1015,0,.61),
      rib=pbr('Door • Grille',0x393b45,.08,.42),
      alloy=pbr('Door • Satin aluminium',0xd3d0cb,.79,.25),
      light=pbr('Door • Edge polish',0xefeeeb,.85,.18),
      gun=pbr('Door • Smoked nickel',0x706f70,.75,.31),
      reveal=pbr('Door • Latch well',0x393837,.3,.46);

export function doorCard(g,k,i,{side,left,right,low,high}){
 const driver=!i&&k>0, a=left(.78)+.043,b=right(.91)-.05,w=b-a;
 const bottom=max(.345,low(a+.13)+.051),belt=high(a+w/2),deck=bottom+.598*(belt-bottom),cut=deck-.121;
 const x0=y=>left(y)+.042;
 // Adapt the pad thickness to the 64 mm door return at the waist and arch.
 const pt=(x,y,z)=>{
    const back=abs(side(x,y,k).z)-.064;
    const scale=max(.27,min(1.08,(back-.753)/.071));
    const d=z<=.753?z:.753+min(.083+max(0,z-.836)*.093,z-.753)*scale;
    return V(x,y,k*d);
 };
 const x1=y=>{
   let r=right(y)-.043;
   if(!i)return r;
   // Rounded relief ahead of the rear arch. Retain clearance at the tyre crown.
   r=min(r,a+w*mix(.53,1.07,(y-bottom)/(belt-bottom)));
   if(low(r+.024)>y-.033){
     let l=a+.29;
     for(let j=0;j<13;j++){
       const mid=(l+r)*.5;
       if(low(mid+.024)>y-.033)r=mid;else l=mid;
     }
     r=l;
   }
   return r;
 };
 
 const corners=(y,r=.083)=>r-sqrt(max(0,r*r-max(0,bottom+r-y)**2));
 const run=(u,y,edge=0)=>mix(x0(y)+edge+corners(y)*.51,x1(y)-edge-corners(y),u);
 // Closed returns wrap over the metal backing. Edge samples describe the roll-off.
 function panel(name,mat,U,profile,fn){
   grid(g,name,mat,U,profile,(u,row)=>fn(u,...row),k>0);
 }
 const U=[0,.008,.019,.038,...seq(.06,.94,16),.962,.981,.992,1];
 const roll=u=>.014*(1-step(0,.026,min(u,1-u)));
 const baseRows=[[bottom,.845],[bottom+.002,.827],[bottom+.009,.819],[bottom+.021,.815],
 ...seq(bottom+.041,cut-.012,10).map(y=>[y,.814]),[cut,.816],[cut+.01,.825],[cut+.012,.85]];
 panel('Door moulding',bin,U,baseRows,(u,y,z)=>{
   const x=run(u,y);return pt(x,y,z+roll(u)*2.6)
 });
 panel('Door bolster',foam,U,[[cut-.005,.849],[cut-.003,.818],[cut+.004,.808],[deck-.025,.803],[deck+.025,.798],[deck+.081,.803],[deck+.132,.806],[belt-.105,.805],[belt-.085,.846]],(u,y,z)=>{
    const x=run(u,y);return pt(x,y,z+roll(u)*3-.004*sin(u*PI))
 });
 // Padded belt, two pressed ribs with a soft fade before the lower welt.
 const ribU=i?[.273,.591]:[.362,.653];
 const capU=[...U.filter(u=>ribU.every(c=>abs(c-u)>.06)),...ribU.flatMap(c=>[-.058,-.025,-.013,-.008,-.004,0,.004,.008,.013,.025,.058].map(t=>t+c))].sort((a,b)=>a-b);
 panel('Indigo belt pad',pad,capU,[[-.151,.841],[-.15,.807],[-.148,.791],[-.143,.782],[-.132,.779],[-.12,.777],[-.107,.777],[-.074,.778],[-.043,.782],[-.024,.786],[-.016,.792],[-.012,.802],[-.009,.828],[-.007,.838]],(u,dy,z)=>{
   let x=run(u,belt+dy);
   const y=high(x)+dy,groove=step(-.132,-.107,dy)*step(-.009,-.028,dy)*ribU.reduce((d,c)=>d+.009*Math.exp(-(((u-c)/.0085)**2)),0);
   return pt(x,y,z+roll(u)*3+groove-.0032*sin(PI*u));
 });
 // Dark production joint between the upper moulding and the light bolster.
 strand(g,'Upper pad joint',gap,seq(.018,.98,50).map(u=>{
   const x=run(u,belt-.15);return pt(x,high(x)-.1502,.792);
 }),.00125);
 // Storage bin. An open trough runs behind the lip and ends at the bottle support.
 const lip=hermite([[0,.273,0],[.118,.273,0],[.169,.257],[.276,.139],[.322,.128,0],[i?.378:.601,.128,0],[i?.432:.64,.148],[i?.578:.726,cut-bottom-.017,0],[1,cut-bottom-.013,0]]);
 const binU=[0,.008,.019,...seq(.032,.968,68),.981,.992,1];
 panel('Bottle pocket return',base,binU,[[0,.824],[.014,.793],[.05,.776],[.128,.764],[.28,.761],[.55,.758],[.8,.758],[.93,.759],[.968,.761],[.993,.764],[1,.768],[1,.7695],[.993,.7718],[.96,.7735],[.88,.774],[.206,.779],[.18,.781],[.14,.787],[.12,.82]],(u,h,z)=>{
    let y=bottom+h*lip(u*(i?.71:1));
    let edge=roll(u),x=run(u,y,.005);
    return pt(x,y,z+edge*4.2);
 });
 // The finger well is recessed into the top of the armrest, between the rounded edges.
 const bend=i?.182:.258, sw=a+(i?.253:.36), grip=sw+(driver?.129:.112);
 const cushion=u=>(i?.048:.082)*step(bend+.06,bend-.113,u)+(i?.018:.035)*step(bend-.054,bend-.154,u);
 const sill=u=>.039+.038*step(1,bend+.004,u)+(i?.04:.075)*step(bend+.091,bend-.067,u);
 const armU=[...U,...seq(bend-.147,bend+.10,20),...[-.083,-.076,-.073,-.069,-.063,-.052,-.036,0,.036,.052,.063,.069,.073,.076,.083].map(t=>(grip+t-x0(deck)-.004)/(x1(deck)-x0(deck)-.008))].sort((a,b)=>a-b).filter((u,j,t)=>u>=0&&(!j||u-t[j-1]>.001));
 strand(g,'Cushion split',reveal,armU.filter(u=>u>=.018&&u<=.978).map(u=>{
    const y=cut+sill(u),x=run(u,y,.004);
    return pt(x,y,.7305)
 }),.0007);
 panel('Rising door pull',shell,armU,[[0,.823],[.015,.765],[.048,.741],[.123,.73],[.28,.725],[.8,.724],[.925,.727],[1,.733],[1.03,.755]],(u,h,z)=>{
   const y=cut+h*sill(u),x=run(u,y,.004);return pt(x,y,z+roll(u)*5.7)
 });
 const topRows=[[0,.755],[.025,.735],[.09,.727],[.23,.723],[.5,.722],[.74,.724],[.875,.727],[.945,.732],[.986,.739],[1,.746],[1,.7475],[1,.7495],[1,.7525],[1,.757],[1,.763],[1,.769],[1,.775],[1,.781],[1,.7855],[1,.7885],[1,.7905],[1,.792],[1,.795],[1.018,.803],[1.12,.813]];
 panel('Armrest cushion',foam,armU,topRows,(u,h,z)=>{
   const y0=cut+sill(u)+.00045,y=mix(y0,deck+cushion(u),h),x=run(u,y,.004);
   const well=step(.019,.010,Math.hypot(max(0,abs(x-grip)-.058),max(0,abs(z-.769)-.004)));
   // Form the well in the foam itself, extending under the return lip.
   const drop=step(-.003,.012,min(.079-abs(x-grip),.025-abs(z-.769)));
   const scoop=(!i?.022:0)*step(.121,.081,u)*step(.008,.022,u)*step(.858,.898,y)*step(.929,.912,y)*step(.779,.74,z);
   return pt(x,y-(.043*well+.003*drop)*step(.986,1,h),z+roll(u)*5.7+scoop);
 });
 // Rounded nested contours form a section through each bezel, lens and latch.
 function trim(name,m,fn,dx,dy,r,rows,n=4){
   const loops=rows.map(([d,z])=>fillet(-dx+d,dx-d,-dy+d,dy-d,min(r-d,dy-d-.00001,dx-d-.00001),n).map(([x,y])=>fn(x,y,z)));
   const count=loops[0].length;
   grid(g,name,m,seq(0,count,count),loops,(u,row)=>row[u%count],k>0);
 }
 const hx=a+(i?.225:.369),hy=high(hx)-.222;
 const H=(x,y,z)=>pt(hx+x,hy+y,z);
 trim('Release surround',foam,H,.089,.054,.032,[[0,.81],[.006,.801],[.012,.794],[.015,.794],[.019,.797]],8);
 trim('Latch chrome lip',light,H,.073,.04,.021,[[0,.798],[.001,.792],[.003,.787],[.005,.786],[.008,.787],[.011,.792]],8);
 trim('Finger recess',gun,H,.064,.03,.012,[[0,.789],[.002,.791],[.004,.793],[.009,.797],[.01,.798]],8);
 patch(g,'Latch shadow',reveal,(x,y)=>H(x,y,.798),-.055,.055,-.021,.021,.003,2,1,k>0);
 const L=(x,y,z)=>H(x+.011,y,z-.11*x);
 trim('Release blade edge',light,L,.028,.033,.022,[[0,.798],[.0005,.781],[.002,.778],[.0035,.778],[.005,.780]]);
 patch(g,'Release blade',gun,(x,y)=>L(x,y,.78+.003*(1-(x/.025)**2)), -.025,.025,-.029,.029,.017,8,4,k>0);
 if(i){
   const T=(x,y,z)=>pt(a+.074+x,hy+y,z);
   trim('Tweeter bezel',light,T,.027,.039,.016,[[0,.806],[.001,.797],[.0022,.792],[.003,.792],[.005,.796]],7);
   patch(g,'Tweeter mesh',alloy,(x,y)=>T(x,y,.795),-.024,.024,-.036,.036,.014,6,4,k>0);
   const verts=[],ids=[];
   for(let j=-13;j<=13;j++)for(let n=-8;n<=8;n++){
     const x=(n+(j%2)*.5)*.00271,y=j*.00235;
     if(Math.hypot(max(0,abs(x)-.010),max(0,abs(y)-.022))>.0108)continue;
     const c=verts.length/3;
     for(let r=0;r<6;r++)verts.push(...T(x+cos(PI*r/3)*.00089,y+sin(PI*r/3)*.00089,.7946).toArray());
     for(let r=1;r<=4;r++)ids.push(c,c+r,c+r+1);
   }
   const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();
   mesh(g,'Staggered tweeter perforations',reveal,geo)
 }
 const angle=i?-.906:-.931,c=cos(angle),s=sin(angle);
 const P=(x,y,z)=>pt(a+(i?.146:.218)+x*c-y*s+.018*step(.061,.124,x),cut+(i?.086:.108)+(x*s+y*c)*(i?.77:.943)+.004*step(.10,.129,x),z+.002*step(-.081,.125,x));
 trim('Raked satin pull',gun,P,.133,.015,.014,[[0,.744],[.001,.725],[.003,.7198],[.006,.7195],[.012,.7196]],9);
 patch(g,'Raked pull face',gun,(x,y)=>P(x,y,.7196),-.123,.123,-.004,.004,.003,1,1,k>0);
 const Q=(x,y,z)=>P(x-.045,y,z);
 trim('Inset detail',gap,Q,.069,.010,.009,[[0,.722],[.001,.7188],[.003,.7188]],8);
 trim('Bright inlay',light,Q,.0665,.0076,.0075,[[0,.720],[.001,.7183],[.002,.7173],[.003,.7170],[.005,.7175]],9);
 patch(g,'Brushed inlay',alloy,(x,y)=>Q(x,y,.7172-.0006*(1-(y/.004)**2)),-.063,.063,-.004,.004,.003,1,1,k>0);
 // Driver has two paired paddles, passenger and rear doors have a
 // single paddle. The recessed island and tray share one moulded edge.
 const C=(x,y,z)=>pt(sw+x,deck+z,.769+k*y);
 const dx=driver?.048:.029;
 const plate=(x,y,z)=>C(x+((grip-sw+.078-dx)/2),y,z);
 const len=(grip-sw+.078+dx)/2;
 trim('Armrest pad joint',reveal,plate,len,.025,.023,[[0,-.001],[.0005,.0007],[.0015,.00065],[.002,.0001]],8);
 trim('Armrest pad rolled edge',shell,plate,len-.0008,.024,.022,[[0,.0004],[.001,.0017],[.002,.0022],[.0035,.0022],[.0045,.0001]],8);
 trim('Switch collar',shell,C,dx-.001,.024,.02,[[0,.0005],[.001,.0018],[.002,.0023],[.0035,.0023],[.005,.0017],[.007,.0011],[.01,.00068]],8);
 patch(g,'Switch pocket',shell,(x,y)=>C(x,y,.00062),-dx+.009,dx-.009,-.016,.016,.009,6,4,true);
 for(const t of driver?[-.019,.019]:[0]){
    const button=(x,y,z)=>C(t+x,y,z);
    trim('Switch gasket',gap,button,.0068,.0196,.0067,[[0,.0003],[.0004,.0018],[.001,.0021],[.002,.0021]],6);
    box(g,'Switch kerf',gap,button(0,0,.0020),.010,.0024,.036,.0011,1);
    for(const offset of driver?[-.0093,.0093]:[0]){
      const hinge=(x,y,z)=>button(x,offset+y,z+x*.087);
      const dy=driver?.0090:.0183;
      trim('Rocker lip',light,hinge,.0057,dy,.0051,[[0,.0018],[.00038,.0035],[.001,.0047],[.0019,.0059],[.0029,.00635]],6);
      patch(g,'Satin rocker',alloy,(x,y)=>hinge(x,y,.00635+.00042*(1-(x/.003)**2)),-.003,.003,-dy+.0026,dy-.0026,.002,4,3,true);
      box(g,'Etched stroke',light,hinge(0,0,.00680),.00068,.00018,.0083,0);
    }
 }
 // Recessed non-slip mat and diagonal ribs in the bottom of the grab pocket.
 const well=(x,y,z)=>pt(grip+x,deck+z,.769+k*y);
 trim('Grab recess bead',shell,well,.063,.015,.011,[[0,-.047],[.001,-.043],[.0025,-.0426],[.0034,-.044]],6);
 patch(g,'Recess liner',foam,(x,y)=>well(x,y,-.0439),-.06,.06,-.012,.012,.008,6,2,true);
 for(let j=-16;j<=16;j++){
   const w=.009*step(.059,.044,abs(j)*.0033);
   box(g,'Mat relief',shell,well(j*.0033,0,-.04355),.00063,.00053,w*2.42,0).rotation.y=.57;
 }
 // Clipped diagonals, parallel to the production grille. Staggered starts catch grazing light.
 const G=(x,y,z)=>pt(x0(bottom+.155)+.147+x,bottom+.143+y,z);
 function shape(t,h){
    const x=Math.sign(cos(t))*abs(cos(t))**.47,y=Math.sign(sin(t))*abs(sin(t))**.52;
    return [(x-.437*max(0,y)*max(0,x)-.10*y)*h*.118,y*h*.105]
 }
 grid(g,'Lower speaker grille',gap,seq(0,2*PI,48),[[1,.77],[.99,.759],[.967,.755],[.94,.754],[.005,.754]],(t,[h,z])=>G(...shape(t,h),z),k<0);
 const boundary=seq(0,2*PI,72).map(t=>shape(t,.926));
 for(let j=-22;j<=22;j++){
    const line=([x,y])=>x+.704*y-j*.00665,ends=[];
    for(let n=1;n<boundary.length;n++){
      const p=boundary[n-1],q=boundary[n],p0=line(p),q0=line(q);
      if((p0<0)!=(q0<0))ends.push(p.map((v,r)=>mix(v,q[r],p0/(p0-q0))));
    }
    if(ends.length!==2)continue;
    const [[x,y],[xx,yy]]=ends;
    box(g,'Grille slat',rib,G((x+xx)/2,(y+yy)/2,.753),.00295,Math.hypot(x-xx,y-yy),.0022,.00076,1).rotation.z=.613;
 }
}
