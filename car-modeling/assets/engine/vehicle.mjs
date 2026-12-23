// Parametric scaffold for four side doors, a deck lid or a glazed tailgate.
// Reference stations increase rearwards. Only the inputs use millimetres.
import * as T from 'three';
import {V,box,oval,grid,patch,pbr,group,seq,step,mix,clamp,hermite,strand,PI,sin,cos,sqrt,abs,min,max,exp} from './geometry.mjs';
import {Font} from 'three/addons/loaders/FontLoader.js';
import type from 'three/examples/fonts/helvetiker_regular.typeface.json' with {type:'json'};
import {wheels} from './running.mjs';
import {cabin} from './cabin.mjs';
import {joint,innerDoor,skinWithHole} from './closures.mjs';

export function vehicle(spec){
 const car=new T.Group(),animations=[];
 car.name='Vehicle';car.userData={name:spec.name,stage:spec.stage};
 const [L,W,H,wb]=spec.size.map(n=>n/1000),s=spec.shape,sedan=spec.body==='sedan',mpv=spec.body==='mpv';
 const x0=-L*.5,x1=-x0,X=t=>L*(t-.5),U=x=>x/L+.5,axles=[x0+spec.frontOverhang*.001,x0+spec.frontOverhang*.001+wb];
 const [tw,ratio,rim]=spec.tyre,R=(tw*ratio*.01+rim*12.7)*.001,r=R+(s.archClearance??(sedan?.032:.055));
 const floor=H*s.floor,belt=H*s.belt,sill=max(.12,floor-.045),rows=s.rows.map(X);
 const a=s.windStart,b=s.windEnd,c=s.backStart,d=s.backEnd,A=X(a),B=X(b),C=X(c),D=X(d);
 const [start,mid,end]=s.doorCuts.map(X),slide=spec.doors.includes('SlideL'),trunk=spec.doors.includes('Trunk');
 const paint=pbr('Paint • Body',spec.paint,.71,.24,{clearcoat:.92,clearcoatRoughness:.092});
 const black=pbr('Piano black',0x090b0e,.22,.15,{clearcoat:.47}),seal=pbr('Panel reveals',0x11151a,.05,.52);
 const rubber=pbr('Lower body trim',0x1a1d23,.03,.67),chrome=pbr('Smoked nickel',0x969aa1,.88,.24);
 const reflector=pbr('Mirror silver',0xbac4ca,.96,.075),felt=pbr('Trunk lining',0x27272b,0,.86);
 const glass=(n,v)=>pbr('Window '+n,0x182024,.15,.075,{transparent:true,opacity:v,clearcoat:.74,depthWrite:false});
 const front=glass('Front',.51),rear=glass('Rear',.82),roof=glass('Roof',.9);
 const doorBack=pbr('Espresso trim',0x28272a,.03,.58), bolster=pbr('Nappa • quarter bolster',spec.interior,0,.53);
 const lamp=(name,color,intensity)=>pbr('Light • '+name,color,.14,.19,{emissive:color,emissiveIntensity:intensity,clearcoat:.78});
 const red=lamp('Tail',0xc31d2a,.62),white=lamp('Star ring',0xe1f0ff,.8),garnet=lamp('Deep red',0x63121b,.05);
 const steel=group(car,'Body'),canopy=group(car,'CanopyRoof'),shell=group(steel,'Quarter panels');
 const profile=hermite(s.roof??[[0,sedan?.387:.46,1.95],[a*.21,sedan?.505:.536],[a*.64,s.belt+.007,.3],
    [a,s.belt+.038,.49],[b,mpv?.977:.948,.47],[(b+c)*.5,1,0],[c,sedan?.949:.98,sedan?-.52:-.22],
    [d,s.belt+(sedan?.082:.103),-.43],[(1+d)/2,s.belt+.075,0],[1,s.belt+.033,-1.08]]);
 const shoulder=hermite(s.shoulder??[[0,sedan?.375:.44,1.62],[a*.22,s.belt-.089],[spec.frontOverhang/(L*1000),s.belt+.012,0],
    [a,s.belt,0],[.52,s.belt+.003],[.765,s.belt+.042,0],[d,s.belt+.038],[1,s.belt+.023,-.41]]);
 const high=x=>max(shoulder(U(x))*H,...axles.map(q=>(R+r+.04)*step(r*1.22,.065,abs(q-x))));
 const roofY=x=>max(high(x)+.012,profile(U(x))*H);
 const low=x=>{
    const q=min(...axles.map(t=>abs(t-x))),z=clamp((q-r)/.022);
    return q>=r?mix(R,sill,sqrt(z*(2-z))):R+sqrt(r*r-q*q);
 };
 const beam=x=>{
    const f=clamp(1-(x-x0)/(.154*L)),h=clamp(1-(x1-x)/(.111*L));
    return W/2*(1-.272*(1-sqrt(1-f*f))-.203*(1-sqrt(1-h*h)));
 };
 const breadth=(x,y)=>{
    const v=clamp((y-sill)/(high(x)-sill)),q=min(...axles.map(t=>abs(t-x)));
    const flank=.006+.009*sin(PI*v)**2+.04*step(.68,1.05,v)+.028*step(.3,0,v)-.006*exp(-((v-.68)**2)/.011);
    return beam(x)-flank*(1-.91*step(r+.32,r-.08,q))-.007*step(.5,0,q)-.027*step(.68,1,v)*step(.47,.735,U(x))-.016*step(.84,1,v)*step(.46,.32,U(x));
 };
 const side=(x,y,k,dz=0)=>V(x,y,k*(breadth(x,y)+dz));
 const cap=(x,t,k)=>{
    const rise=clamp(min((x-A)/(B-A),(D-x)/(D-C)));
    const e=rise*(2-rise),base=high(x),h=roofY(x)-base;
    const edge=breadth(x,base),glassHeight=h*(.9*e);
    const ridge=.009*exp(-((t-.755)**2)/.002)*step(A+.01,A-.14,x);
    return V(x,base+h-(h-glassHeight)*t**(3.8+e)+ridge,k*t*(edge-(s.tumble??(sedan?.31:.247))*glassHeight));
 };
 const pane=(x,v,k)=>side(x,high(x),k).lerp(cap(x,1,k),v).add(V(0,0,k*.013*sin(v*PI)*step(0,.23,roofY(x)-high(x))));
 const pivotX=trunk?D:C,tail=joint(car,trunk?'Trunk':'Liftgate',V(pivotX+.012,roofY(pivotX)+.008,0),spec,animations);
 const cut=s.gap??.0046;
 const boundaries=[start,mid,end].map((q,i)=>{
   if(s.seams?.[i])return hermite(s.seams[i].map(([height,station])=>[height*H,X(station)]));
   return y=>{const v=clamp((y-sill)/(high(q)-sill));return q+[-.018+.042*v-.05*v**4,.019*(1-v)**2,
      -(slide?.008:.085)*(1-v)**2+.024*sin(v*PI)][i]};
 });
 const [first,divide,last]=boundaries;
 const line=(g,n,m,from,to,fn,rad=.004,N=40)=>strand(g,n,m,seq(from,to,N).map(fn),rad);
 const upper=(g,n,m,l,h,t0,t1,k,lift=0)=>{
  grid(g,n,m,38,19,(u,v)=>cap(mix(l,h,u),mix(t0,t1,v),k).add(V(0,lift,0)),k>0);
 };
 // Deck and glass are different moving parts on a sedan.
 for(const k of [1,-1]){
   upper(steel,'Bonnet',paint,x0,A,0,1,k);
   const wind=group(canopy,'Windscreen');
   upper(wind,'Front glass',front,A,B,0,1,k);
   upper(canopy,'Sun roof',roof,B,C,0,.94,k);
   upper(canopy,'Roof side',paint,B,C,.94,1,k);
   upper(trunk?canopy:tail,'Backlight',rear,C+(trunk?0:.012),D,0,1,k);
   upper(tail,'Deck lid',paint,D+(trunk?.009:0),x1,0,.835,k);
   upper(steel,'Spoiler shoulder',paint,D,x1,.835,1,k);
   line(steel,'Bonnet return',seal,x0+.19,A,x=>cap(x,.68+.27*step(x0,A,x),k),.0022);
   line(steel,'Deck seam',seal,D,x1,x=>cap(x,.835,k),.0025);
   for(const [x,p] of [[A,wind],[B,canopy],[C,canopy],[D,trunk?canopy:tail]])
     line(p,'Glass edge',black,0,1,t=>cap(x,t,k),.013);
   line(wind,'Wiper',seal,.08,.86,t=>cap(A+.038+t*.062,t,k).add(V(0,.007,0)),.009);
   line(canopy,'Roof rail',paint,A,D,x=>cap(x,1,k),.018);
   line(canopy,'Rain channel',black,A,D,x=>cap(x,.959,k),.006);
   line(steel,'Pillar inner',seal,A,D,x=>pane(x,.96,k).add(V(0,-.015,-k*.043)),.029);
   for(const [x,depth] of [[mid,.10],[end,.075]]){
     grid(steel,'Pillar',seal,5,22,(u,v)=>{
      const q=x+(u-.5)*depth;
      return pane(q,v,k).add(V(0,0,-k*.034));
     },k<0);
   }
   const sideGlass=(g,l,h,mat,frame)=>{
    const lo=max(l,A+.001),hi=min(h,D-.001);
    if(hi-lo<.005)return;
    grid(g,'Side light',mat,48,9,(u,v)=>pane(mix(lo,hi,u),v*.948,k),k<0);
    line(g,'Belt moulding',chrome,lo+.002,hi-.002,x=>pane(x,.012,k),.005);
    line(g,'Lower seal',black,lo+.002,hi-.002,x=>pane(x,.034,k),.006);
    const inset=min(.013,(hi-lo)*.23);
    line(g,'Glass header',black,lo+inset,hi-inset,x=>pane(x,.944,k),frame?.012:.005);
    if(frame && hi-lo>.042)for(const x of [lo+.016,hi-.016])
      line(g,'Window post',black,.032,.956,v=>pane(x,v,k),.0155,12);
   };
   const q0=first(high(start)),q1=divide(high(mid)),q2=last(high(end));
   grid(steel,'Fixed quarter lining',doorBack,56,11,(u,v)=>{
      let x=mix(q2,x1-.12,u),y;
      for(let j=0;j<4;j++){
        y=mix(low(x)+.006,high(x)-.006,v);
        x=mix(last(y)+.011,x1-.12,u);
      }
      return side(x,y,k,-.068)
   },k>0);
   sideGlass(steel,A,q0,front,true);sideGlass(steel,q2,D,rear,true);
   for(const i of [0,1]){
     const left=y=>boundaries[i](y)+cut*.5,right=y=>boundaries[i+1](y)-cut*.5;
     const p=[q0,q1][i],q=[q1,q2][i],glide=slide&&i===1;
     const id=(i?(glide?'Slide':'DoorR'):'DoorF')+(k===1?'L':'R');
     // Place the hinge ahead of the leading return, close to the outer flange.
     const hinge=V(p-(i?.045:.041),belt,k*(W*.5-(i?.008:.014)));
     const g=joint(car,id,hinge,spec,animations);
     const cx=glide?p+.15:q-.169,cy=high(cx)-.073;
     skinWithHole(g,k,paint,left,right,side,low,high,cx,cy);
     sideGlass(g,p+cut/2,q-cut/2,i?rear:front,!s.frameless);
     const innerEnd=min(q,axles[1]-r-.012),innerStart=max(p,axles[0]+r+.012);
     innerDoor(g,k,innerStart,innerEnd,sill,belt,spec,side,glide,!i);
     // Carry the lining over the arch and behind the outside grip. The lower
     // pocket stops at the wheel, but the upper trim follows the entire door.
     const inner=(u,v,depth)=>{
       let x=mix(p,q,u),y;
       for(let j=0;j<5;j++){
          y=mix(low(x)+.009,high(x)-.002,v);
          x=mix(left(y)+.007,right(y)-.007,u);
       }
       return side(x,y,k,-depth);
     };
     grid(g,'Inner door liner',doorBack,100,24,(u,v)=>inner(u,v,.059),k>0);
     grid(g,'Lower window ledge',doorBack,72,6,(u,v)=>inner(u,1,.019+.059*v),k<0);
     if(i&&q>innerEnd+.038){
        const archPad=(u,v,d)=>{
          const x=mix(innerEnd-.039,q-.051,u);
          const hi=min(belt-.105,high(x)-.081),lo=max(low(x)+.029,sill+(belt-sill)*.352);
          return side(x,mix(min(lo,hi-.01),hi,v),k,-d);
        };
        grid(g,'Inner arch bolster',bolster,56,10,(u,v)=>archPad(u,v,.087+.008*sin(v*PI)),k>0);
        line(g,'Edge piping',chrome,0,1,u=>archPad(u,1,.091),.0025);
     }
     for(const top of [true,false]){
       grid(g,'Folded sill',rubber,65,2,(u,v)=>{
          let x=mix(p,q,u);
          for(let n=0;n<4;n++){const y=top?high(x):low(x);x=mix(left(y),right(y),u)}
          return side(x,top?high(x):low(x),k,-v*.079)
       },top===(k<0));
     }
     for(const bound of [left,right]){
       const xs=bound(belt);let base=low(xs);
       for(let n=0;n<8;n++)base=low(bound(base));
       grid(g,'Door hem',seal,22,3,(u,v)=>{const y=mix(base,high(xs),u);return side(bound(y),y,k,-.081*v)},k<0);
     }
     if(i===0){
       const mirror=group(g,'Mirror'),x=p+.209,y=high(x)+.071,z=W*.5+.106;
       strand(mirror,'Mirror bracket',black,[side(x-.09,y-.114,k,-.025),V(x-.045,y-.04,k*(z-.078)),V(x,y,k*z)],.032);
       oval(mirror,'Painted housing',paint,V(x,y,k*z),.159,.123,.227);
       oval(mirror,'Surround',black,V(x+.036,y-.01,k*z),.108,.116,.213);
       oval(mirror,'Mirror',reflector,V(x+.074,y-.006,k*z),.047,.094,.188);
       line(mirror,'Repeater',white,-.07,.09,t=>V(x-.077+.035*(t/.09)**2,y-.014,k*(z+t)),.004);
     }
   }
   // Exterior spine and visible trim continue into the jamb.
   grid(steel,'Inset B pillar',black,4,18,(u,v)=>pane(mid+.049*(u-.5),v,k).add(V(0,0,-k*.012)),k<0);
   for(const f of boundaries){
     const x=f(belt);
     line(steel,'Door seal',seal,low(x),high(x),y=>side(f(y),y,k,-.007),.006);
   }
   // A return wall masks the cavity at the wheel arches. Keep it fixed when doors open.
   for(const [i,ax] of axles.entries()){
     const xl=ax-r-.022,xh=ax+r+.022;
     const archPoints=[...seq(xl,xl+.022,12),...seq(PI,0,76).slice(1,-1).map(t=>ax+r*cos(t)),...seq(xh-.022,xh,12)];
     grid(steel,'Wheel well',rubber,archPoints,3,(x,v)=>side(x,low(x),k,-(breadth(x,low(x))-W*.33)*v),k<0);
     grid(steel,'Wheel liner',rubber,archPoints,3,(x,v)=>V(x,mix(sill,low(x)+.012,v),k*W*.33),k<0);
     strand(steel,'Arch piping',sedan?paint:rubber,archPoints.map(x=>side(x,low(x),k,-.006)),sedan?.006:.013);
     const from=i?xh:x0,to=i?x1:xl;
     const spans=i?[seq(0,1,166),seq(0,1,56)]:[seq(0,1,60),seq(0,1,145)];
     for(const [j,uv] of spans.entries()){
       const inner=i?!j:j;
       grid(shell,'Fender',paint,uv,36,(u,v)=>{
          let x=inner?(i?mix(q2,xh,u):mix(xl,q0,u)):mix(from,to,u);
          if(inner)for(let n=0;n<6;n++){
             const y=mix(low(x),high(x),v);
             x=i?mix(last(y)+cut*.5,xh,u):mix(xl,first(y)-cut*.5,u);
          }
          return side(x,mix(low(x),high(x),v),k);
       },k<0);
     }
   }
   const l=axles[0]+r+.022,h=axles[1]-r-.022;
   grid(steel,'Rocker',sedan?paint:rubber,45,8,(u,v)=>side(mix(l,h,u),sill-.035+v*.034,k,.008*sin(v*PI)),k<0);
   line(steel,'Rocker accent',chrome,l,h,x=>side(x,sill-.022,k,.006),.004);
   box(steel,'Sill step',rubber,V((l+h)/2,sill-.022,k*W*.4),h-l,.051,W*.147,.018);
   box(steel,'B post',seal,V(mid,sill+(belt-sill)*.5,k*(W*.5-.149)),.072,belt-sill,.052,.012);
   if(slide)line(steel,'Slide guide',seal,q2,x1-.28,x=>side(x,high(x)-.063,k),.009);
 }
 box(steel,'Underpan',rubber,V(0,sill-.011,0),L-.34,.052,W*.57,.02);
 const cabinFront=min(rows[0]-.68,axles[0]+R+.056),cabinBack=min(rows.at(-1)+.36,x1-.21);
 const layout={L,W,H,R,axles,rows,floor,belt,cabinFront,cabinBack,roofY};
 wheels(car,spec,layout);cabin(group(car,'Cabin'),spec,layout);
 const mirror=group(canopy,'CabinMirror');
 const mount=B-.105, mirrorY=roofY(mount)-.085;
 strand(mirror,'Mirror mount',black,[V(mount,mirrorY+.079,0),V(mount+.024,mirrorY+.035,0),V(mount+.076,mirrorY,0)],.012);
 box(mirror,'Mirror housing',black,V(mount+.08,mirrorY,0),.038,.076,.252,.016);
 box(mirror,'Mirror glass',reflector,V(mount+.1,mirrorY,0),.005,.065,.239,.002);
 const cargo0=cabinBack-.02,cargo1=x1-.067;
 box(steel,'Luggage floor',felt,V((cargo0+cargo1)/2,floor+.045,0),cargo1-cargo0,.078,W*.62,.013);
 for(const k of [1,-1])box(steel,'Trunk side',felt,V((cargo0+cargo1)/2,(floor+belt)/2,k*W*.316),cargo1-cargo0,belt-floor,.033,.01);
 // Fascia UV rectangle. Side returns meet both the deck and bumper edge.
 for(const aft of [false,true]){
   const x=aft?x1:x0,k=aft?1:-1;
   const badge = spec.plate;
   if(badge){
      const cy=mix(sill,roofY(x),aft?.493:.56),g=aft?tail:steel,dx=aft?.016:.021;
      box(g,'Registration frame',rubber,V(x+k*dx,cy,0),.026,.124,.445,.008);
      box(g,'Registration plate',black,V(x+k*(dx+.014),cy,0),.004,.11,.424,.001);
      const letters=new T.ShapeGeometry(new Font(type).generateShapes(badge,.056),6);
      letters.computeBoundingBox();const width=letters.boundingBox.max.x-letters.boundingBox.min.x;
      letters.center();letters.scale(min(1,.366/width),1,1);letters.rotateY(k*PI/2);
      const text=new T.Mesh(letters,pbr('Plate marking',0xeceff3,.19,.3,{emissive:0x555555,emissiveIntensity:.35}));
      text.name='Model designation';text.position.set(x+k*(dx+.017),cy,0);g.add(text);
   }
   const fascia=(t,v,dz=0)=>{
     const top=cap(x,abs(t),Math.sign(t)||1),y=mix(sill,top.y,v);
     return V(x+k*(dz-.012*(1-t*t)*sin(PI*v)**2),y,t*breadth(x,y));
   };
   const face=(g,n,m,lo,hi,y0,y1,add=0,r=0)=>patch(g,n,m,(t,v)=>fascia(t,v,add),lo,hi,y0,y1,r,48,14,aft);
   const tip=aft?.835:1,split=aft?.324:0;
   face(aft?tail:steel,'Body panel',paint,-tip,tip,split,1);
   if(aft){
      for(const z of [-1,1]){
        face(steel,'Quarter return',paint,z>0?tip:-1,z>0?1:-tip,split,1);
        line(steel,'Lid shutline',seal,split,1,v=>fascia(z*tip,v),.0026);
        if(z>0)grid(tail,'Tail lower hem',rubber,24,2,(u,v)=>fascia((2*u-1)*tip,split,-.04*v));
      }
      face(steel,'Rear bumper',paint,-1,1,0,split);
      line(steel,'Bumper gap',seal,-1,1,t=>fascia(t,split),.003);
      grid(tail,'Inside tail lining',felt,32,9,(t,v)=>fascia((t*2-1)*.795,mix(split,.948,v),-.038),false);
      for(const z of [-1,1]){
         grid(tail,'Tailgate rim',rubber,22,3,(u,v)=>fascia(z*tip,mix(split,1,u),-.041*v));
         line(tail,'Tail inner seal',black,D+(trunk?.036:.005),x1,x=>cap(x,.81,z).add(V(0,-.015,0)),.013);
         if(!trunk)line(tail,'Lift glass rail',black,C,D,x=>cap(x,.989,z).add(V(0,-.018,0)),.023);
      }
      face(tail,'Registration recess',seal,-.315,.315,.397,.574,.002,.028);
      face(tail,'Rear plate',rubber,-.295,.295,.408,.562,.005,.022);
      face(steel,'Diffuser',rubber,-1,1,0,.128,.003,.031);
      for(const z of [-1,1])for(const [g,t0,t1] of [[tail,0,tip-.005],[steel,tip+.005,1]]){
        grid(g,'Lamp cover',garnet,48,9,(u,v)=>{
           const t=mix(t0,t1,u);return fascia(t*z,.81+.039*t*t+(v-.5)*(.067+.112*t**4),.003)
        },(z>0));
        for(const offset of [-.012,.012])line(g,'Tail ribbon',red,t0,t1,t=>fascia(t*z,.81+.039*t*t+offset,.009),.006);
      }
      for(const z of [-1,1]){
         const p=(u,v)=>side(x1-u,high(x1-u)-.096+v+.064*step(.0,.295,u),z,.004);
         grid(steel,'Lamp wing',garnet,26,9,(u,v)=>p(u*.294,(v-.5)*(.11-.105*u)),z===1);
         line(steel,'Light signature',red,0,.277,u=>p(u,0),.007);
      }
   }else{
      const inlet=(t,v,z)=>fascia(t*(.672-.125*v),.056+.351*v-.044*t*t,z);
      grid(steel,'Lower intake',black,54,14,(u,v)=>inlet(2*u-1,v,.003));
      for(const v of [.16,.32,.48,.64,.8])line(steel,'Grille blade',rubber,-.972,.972,t=>inlet(t,v,.008),.005);
      line(steel,'Lip',rubber,-.986,.986,t=>fascia(t,.039,.005),.018);
      if(s.lamp==='bar'){
        face(steel,'Light aperture',black,-1,1,.798,.913,.004,.025);
        line(steel,'Running strip',white,-1,1,t=>fascia(t,.873,.009),.016);
      }
      for(const z of [-1,1]){
        const onSide=(u,v)=>side(x0+u,high(x0+u)-.067+v,z,.004);
        if(s.lamp==='bar'){
          line(steel,'Bar return',white,0,.287,u=>onSide(u,.016),.015);
          patch(steel,'Low beam',black,(t,y)=>fascia(z*t,y,.004),.742,.979,.216,.564,.063,28,14,z<0);
          for(const v of [.322,.436])line(steel,'Projector',reflector,.783,.94,t=>fascia(t*z,v,.011),.016);
        }else{
          const lens=(u,v,h=0)=>{
            const w=.126*sqrt(max(.002,1-((u-.5)*2)**2))*(1.21-.57*u);
            return cap(x0+.079+.48*u+.032*v,.685+.151*u+1.24*w*v,z).add(V(-.004,.005+h,0))
          };
          grid(steel,'Swept lens',black,56,20,(u,v)=>lens(u,v*2-1),z===1);
          for(const v of [-.87,.87])line(steel,'Daylight arc',white,.024,.969,u=>lens(u,v,.008),.009);
          for(const u of [.237,.39,.53])line(steel,'Matrix optic',reflector,-.55,.54,v=>lens(u,v,.008),.016);
          grid(steel,'Air curtain',black,16,16,(u,v)=>fascia(z*(.725+.114*v+.084*u),.141+.455*v,.004),z<0);
        }
      }
   }
 }
 // Round the bumper faces into the quarter panels in shared body space,
 // leaving wheel hubs, cargo trim and the axle datum untouched.
 const blendEnd=(obj)=>{
    if(!obj.isMesh||/Registration|designation/.test(obj.name))return;
    const pos=obj.geometry.attributes.position;
    let changed=false;
    for(let i=0;i<pos.count;i++){
       const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),dist=x1-abs(x);
       if(dist>.47)continue;
       const aft=x>0,k=aft?1:-1,v=clamp((y-sill)/(roofY(k*x1)-sill));
       const sweep=(aft?.025:.034)*(spec.plate?1:0)+.074*(z/(W*.51))**2+.068*step(.4,0,v)+.056*step(.71,1,v);
       pos.setX(i,x-k*sweep*step(.47,0,dist));changed=true;
    }
    if(changed)obj.geometry.computeVertexNormals();
 };
 for(const part of [steel,tail,canopy])part.traverse(blendEnd);
 // Match the plate to the local bumper tangent.
 for(const part of [steel,tail])for(const obj of part.children){
   if(!/Registration frame|Registration plate|designation/.test(obj.name))continue;
   obj.position.x-=Math.sign(obj.position.x)*(obj.position.x>0?.028:.037);
 }
 const driver=spec.steering==='right'?-1:1;
 const cameras={cockpit:[[rows[0]+.133,belt+.29,0],[rows[0]-.63,belt-.05,driver*W*(spec.dash==='panoramic'?.036:.056)],66],
   seam:[mid-.135,high(mid)-.073,driver*W*.49]};
 for(let i=1;i<rows.length;i++)
   cameras['row'+(i+1)]=[[max(rows[i-1]+.165,rows[i]-.834),belt+.222,0],[rows[i]+.118,floor+(roofY(rows[i]+.31)-floor)*.461,0],70];
 return {car,animations,layout,cameras};
}
