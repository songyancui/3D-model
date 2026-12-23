import * as T from 'three';
import {V,clamp,step,seq,mix,multi,segment,hermite,group,pbr,mesh,box,oval,grid,strand,fillet,patch,sin,cos,sqrt,abs,exp,PI,max,min,hypot} from '../geometry.mjs';
import {makeLiBadge} from './wheel.mjs';
const ivory=pbr('Porcelain • Soft leather',0xe5d5be,.015,.57);
const welt=pbr('Linen piping',0xeee3d1,.015,.59);
const taupe=pbr('Cashmere suede',0xb4a290,.03,.69);
const grey=pbr('Dove grey leather',0x897f79,.02,.61);
const mocha=pbr('Espresso trim',0x493f3b,.07,.56);
const floor=pbr('Woven floor',0x413a36,0,.95);
const felt=pbr('Trunk lining',0x29272a,0,.94);
const graphite=pbr('Charcoal moulding',0x37373b,.13,.46);
const gold=pbr('Satin champagne',0xc3ad90,.71,.32);
const line=pbr('Ambient • warm',0xffd39d,.22,.21,{emissive:0xffb360,emissiveIntensity:.85});
const white=pbr('Ceiling luminaire',0xffefe1,.04,.35,{emissive:0xffe0b5,emissiveIntensity:2});
const red=pbr('Door reflector',0xa31421,.3,.19,{emissive:0xbd1908,emissiveIntensity:.6});
const b=(g,n,m,x,y,z,w,h,d,r=.005,s=1)=>box(g,n,m,V(x,y,z),w,h,d,r,s);
function rod(g,name,m,a,b,r,res=10){
  const dir=b.clone().sub(a);
  const o=mesh(g,name,m,new T.CylinderGeometry(r,r,dir.length(),res));
  o.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());o.position.copy(a).lerp(b,.5);return o;
}
export function doorTrim(A,g,k,slide,x0,x1,map){
  const {steel,trim,alloy,black,rub}=A;
  const panel=group(g,'Trim panel'),dx=x1-x0;
  grid(panel,'Hem and cavity',graphite,24,29,(u,v)=>map(u,v,-.058),k>0);
  for(const u of [.023,.974])strand(panel,'Inner seal',rub,seq(.01,.991,34).map(v=>map(u,v,-.059)),.007);

  // Work in the plane of the inner door. Lateral distances are measured
  // from the centreline. The cards use separate radii for edges and corners.
  const point=(x,y,z)=>V(x0+x,y,k*z);
  const pad=(n,m,x,y,w,h,d,z,r=.004,s=1)=>b(panel,n,m,x0+x,y,k*z,w,h,d,r,s);
  const outline=([x,y,w,h,r],d=0)=>fillet(x+d,x+w-d,y+d,y+h-d,min(r-d,(w-2*d)*.499,(h-2*d)*.499),6);
  const path=pts=>pts.map(([x,y])=>new T.Vector2(x,y));
  const band=(n,m,dims,profile)=>{
    const loops=profile.map(([d,z])=>outline(dims,d).map(([x,y])=>point(x,y,z)));
    return grid(panel,n,m,seq(0,28,28),seq(0,profile.length-1,profile.length-1),
      (i,j)=>loops[j][i%28],k>0)
  };
  function face(n,m,dims,z,holes=[],d=0) {
    const shape=new T.Shape(path(outline(dims,d)));
    for(const h of holes)shape.holes.push(new T.Path(path(outline(h))));
    const geo=new T.ShapeGeometry(shape,3);
    if(k>0){
      const a=geo.index.array;
      for(let i=0;i<a.length;i+=3)[a[i],a[i+1]]=[a[i+1],a[i]];
      geo.computeVertexNormals()
    }
    const o=mesh(panel,n,m,geo);o.position.set(x0,0,k*z);
  }
  // Rolled leather returns, undercuts and properly recessed speaker grilles.
  function card(n,m,dims,z0,z1,r,holes=[]){
    const d=min(r,(z0-z1)*.92,dims[4]*.85);
    band(n+' • roll',m,dims,[[0,z0],[0,z1+d],[.077*d,z1+.617*d],[.293*d,z1+.293*d],[.617*d,z1+.077*d],[d,z1]]);
    face(n,m,dims,z1,holes,d);
  }
  function well(n,m,base,dims,z0,z1,r=.005){
    band(n,m,dims,[[0,z0],[r*.63,z0+r*.21],[r,z0+r],[r,z1-r],[1.25*r,z1-.33*r],[2*r,z1]]);
    face(n+' • liner',base,dims,z1,[],2*r);
  }
  const cord=(n,m,pts,r)=>{
    const c=new T.CatmullRomCurve3(pts.map(p=>point(...p)));
    mesh(panel,n,m,new T.TubeGeometry(c,max(12,Math.round(c.getLength()/.008)),r,6,false))
  };
  function lightSeam(x0,y0,x1,y1,r,z){
    const pts=[
      ...seq(x0,x1-r,8).map(x=>[x,y0,z]),
      ...seq(PI/2,0,10).slice(1).map(a=>[x1-r+r*cos(a),y0-r+r*sin(a),z]),
      [x1,y1,z]
    ];
    cord('Fine reveal',mocha,pts,.0024);
    cord('Hidden cove',line,pts.map(([x,y,z])=>[x,y-.0016,z-.0018]),.00105)
  }
  // Fine marks at the leather surface reproduce staggered perforation bands.
  // One indexed mesh per pattern keeps draw calls independent of hole count.
  function holes(n,m,z,samples){
    const p=[],idx=[];
    for(const [x,y,r] of samples){
      const j=p.length/3;
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        p.push(x0+x+r*cos(a),y+r*sin(a),z*k);
      }
      for(let i=1;i<5;i++)idx.push(j,j+i+(k>0?1:0),j+i+(k<0?1:0));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(idx);geo.computeVertexNormals();mesh(panel,n,m,geo)
  }
  function perforate(a,b,c,d,z){
    const pts=[],spacing=.00725;
    for(let i=0;i<(b-a)/spacing;i++)for(let j=0;j<(d-c)/spacing;j++){
      const x=a+i*spacing,y=c+j*spacing;
      const slant=v=>min(abs(v%30-10),abs(v%30-15));
      const span=min(slant(i+j),slant(i-j+120));
      if(span>1)continue;
      const scale=step(0,.055,min(x-a,b-x,y-c,d-y));
      if(scale>.12)pts.push([x,y,(span?.00085:.00097)*scale]);
    }
    holes('Diagonal leather perforations',mocha,z-.00027,pts)
  }
  function speaker(n,rect,z){
    const [x,y,w,h,r]=rect;
    card(n+' • surround',darkMetal,rect,z+.004,z,.0024);
    card(n+' • screen',graphite,[x+.003,y+.003,w-.006,h-.006,r-.003],z+.0003,z-.0018,.0015);
    const pts=[],pitch=.0058;
    for(let j=0;j<(h-.022)/pitch;j++)for(let i=0;i<(w-.022)/pitch;i++){
      const a=x+.011+pitch*(i+.5*(j%2)),b=y+.011+pitch*j;
      if(hypot(max(0,abs(a-x-w/2)-w/2+r),max(0,abs(b-y-h/2)-h/2+r))<r-.009)pts.push([a,b,.00164]);
    }
    holes(n+' • mesh',rub,z-.00205,pts)
  }

  // A continuous seal sits under the glass. The rolled top follows the beltline.
  const top=slide?1.092:1.132;
  const cap=(u,d,h=0)=>{
    const p=map(u,1,-d);
    p.y+=h;return p;
  };
  grid(panel,'Window ledge',grey,seq(.036,.966,46),[[.009,-.002],[.053,-.002],[.064,-.004],[.072,-.009],[.078,-.018],[.079,-.025]],(u,[d,h])=>cap(u,d,h),k<0);
  strand(panel,'Window felt',rub,seq(.042,.958,45).map(u=>cap(u,.009,.001)),.0045);
  grid(panel,'Upper pad',grey,seq(.036,.966,46),9,(u,t)=>{
    const p=cap(u,.079,-.025);
    p.y=mix(p.y,top-.021,t);p.z=mix(p.z,.852*k,t)-k*.003*sin(PI*t);return p;
  },k>0);
  for(const u of [.036,.966])grid(panel,'Cap return',grey,8,2,(t,v)=>{
    const p=cap(u,.079,-.025);p.y=mix(p.y,top-.021,t);
    p.z=mix(mix(p.z,.852*k,t)-k*.003*sin(PI*t),k*.903,v);return p
  },(u<.5)===(k>0));
  if(!slide){
    const bin=[.114,.491,.462,.218,.052];
    const grab=[.291,.73,.541,.124,.044];
    card('Inner carrier',grey,[.045,.731,dx-.084,.401,.047],.906,.867,.017);
    // An ivory lower shell surrounds the bottle pocket. Its separate rear
    // grille and the front speaker on the dark bridge match the two levels.
    card('Lower shell',ivory,[.049,.374,dx-.099,.51,.108],.906,.812,.032,[bin]);
    well('Lower door bin',ivory,taupe,bin,.812,.888,.011);
    pad('Pocket divider',ivory,.294,.532,.012,.079,.068,.856,.0058,2);
    speaker('Lower speaker',[.615,.451,.226,.188,.052],.8095);
    card('Upper leather',ivory,[.058,.795,dx-.176,.338,.089],.884,.836,.022);
    perforate(.217,.829,.946,1.117,.836);
    // An illuminated seam turns down around the rear corner of the insert.
    lightSeam(.142,1.1315,dx-.119,.975,.0875,.842);
    // Circular outlet below the small quarter window.
    const centre=point(.141,1.041,.835);
    for(const [m,r,z] of [[taupe,.033,.836],[alloy,.03,.833],[rub,.027,.831]]){
      const c=mesh(panel,'Side demister',m,new T.CylinderGeometry(r,r,.003,36));
      c.rotation.x=PI/2;c.position.set(centre.x,centre.y,k*z)
    }
    for(let i=-2;i<=2;i++)pad('Louvre',gold,.141,1.041+.009*i,.052*Math.sqrt(1-(i*.345)**2),.00265,.003,.829,.0012);
    card('Armrest casing',grey,[.215,.683,dx-.273,.286,.05],.868,.781,.019,[grab]);
    well('Open tray',mocha,felt,grab,.781,.808,.008);
    card('Forward audio enclosure',mocha,[.093,.684,.186,.297,.051],.849,.78,.024);
    speaker('Front audio',[.125,.728,.128,.2,.032],.778);
    // The soft fascia and the control deck are separate. The release
    // switch is on the vertical face, below the window rocker panel.
    card('Padded pull',grey,[.225,.826,dx-.28,.155,.042],.858,.746,.031);
    card('E-latch surround',darkMetal,[.46,.906,.053,.028,.011],.749,.744,.0023);
    card('E-latch',mocha,[.462,.908,.049,.024,.009],.744,.743,.0007);
    cord('Door symbol',welt,[[.478,.917,.7425],[.478,.923,.7425],[.486,.925,.7425],[.494,.924,.7425],[.496,.917,.7425],[.487,.916,.7425]],.00052);
    pad('Control deck',darkMetal,.374,.981,.487,.013,.07,.81,.006,2);
    pad('Deck insert',grey,.393,.987,.438,.004,.064,.81,.0019);
    pad('Grip well',mocha,.522,.989,.166,.004,.053,.81,.00195);
    pad('Grip lining',graphite,.522,.991,.154,.003,.042,.81,.0014);
    pad('Lock bezel',black,.187,.989,.088,.006,.056,.81,.0029);
    const rocker=(x,z)=>{
      pad('Rocker',darkMetal,x,.995,.041,.014,.025,z,.006,2);
      pad('Window mark',welt,x,1.002,.010,.0007,.008,z,0);
      pad('Window centre',darkMetal,x,1.00245,.007,.0004,.005,z,0);
    };
    if(k>0){
      for(const m of [-1,1])for(const j of [-1,1])rocker(.369+.031*m,.81+.013*j);
      const knob=(m,y,r)=>{
        const o=mesh(panel,'Mirror switch',m,new T.CylinderGeometry(r,r,.004,32));
        o.position.set(x0+.266,y,k*.81);
      };
      pad('Adjuster surround',mocha,.266,.991,.065,.008,.058,.81,.0038);
      knob(steel,.996,.023);knob(black,.998,.0218);knob(darkMetal,1,.0189);
      for(let i=0;i<4;i++)pad('Selector dot',welt,.266+.014*cos(i*PI/2),1.002,.002,.0007,.002,.81+.014*sin(i*PI/2),0);
    }else rocker(.369,.81);
  }else{
    // The moving door has a broad grey frame, a light quilt insert and a
    // dark vertical console around a recessed ivory bottle cavity.
    card('Sliding door shell',grey,[.049,.383,dx-.102,.748,.085],.906,.857,.022);
    card('Ivory bolster',ivory,[.243,.451,dx-.367,.643,.091],.862,.83,.021);
    perforate(.318,dx-.179,.526,1.076,.83);
    lightSeam(.281,1.0925,dx-.1255,.975,.0895,.836);
    const lever=[.083,.935,.165,.137,.025];
    const bottle=[.084,.638,.158,.244,.024];
    card('Vertical console',graphite,[.053,.39,.225,.778,.045],.897,.792,.016,[lever,bottle]);
    well('Bottle niche',ivory,ivory,bottle,.792,.852,.008);
    band('Pocket return',darkMetal,bottle,[[0,.792],[.002,.792],[.0035,.793],[.005,.794]]);
    well('Sliding door release',mocha,rub,lever,.792,.828,.008);
    card('Release paddle',darkMetal,[.146,.939,.044,.13,.01],.834,.783,.005);
    card('Bright inlay',alloy,[.15,.944,.035,.121,.008],.784,.781,.002);
    speaker('Upper speaker',[.075,1.102,.182,.049,.017],.791);
    speaker('Bass grille',[.083,.428,.163,.151,.029],.791);
    // Slim paired controls in the beltline, with three status dots on the key.
    const x=.52;
    pad('Window control mount',grey,x,1.155,.178,.062,.026,.854,.012,2);
    card('Rocker surround',darkMetal,[x-.079,1.13,.158,.048,.014],.85,.839,.003);
    card('Rocker frame',grey,[x-.0765,1.1325,.153,.043,.012],.841,.838,.0016);
    for(const j of [-1,1]){
      const cx=x+j*.034;
      card('Switch return',rub,[cx-.023,1.146,.046,.016,.007],.839,.836,.0014);
      card('Switch cap',j>0?alloy:darkMetal,[cx-.02,1.148,.04,.012,.005],.836,.834,.001);
      if(j>0)holes('Status dots',black,.8336,[-.009,-.003,.003].map(u=>[cx+u,1.154,.0015]));
      else pad('Knurled edge',steel,cx,1.154,.032,.002,.0015,.833,.0007);
    }
    for(const h of [.37,1.197]){
      pad('Sliding carriage',trim,dx-.064,h,.105,.049,.061,.876,.016);
      pad('Guide roller',steel,dx-.058,h,.058,.038,.067,.88,.013)
    }
  }
  const marker=map(.924,.201,-.078);
  oval(panel,'Courtesy marker',red,marker,.067,.031,.008);
  for(const y of [.659,.907]){
    const xx=A.cut[slide?2:1](y)-.006,zz=k*(A.width(xx,y)-.027);
    b(panel,'Strike plate',steel,xx,y,zz,.003,.052,.032,.001);
    b(panel,'Latch',rub,xx+.001,y,zz,.004,.026,.02,.001)
  }
}
const darkMetal=pbr('Brushed titanium',0x645e5a,.71,.31);
export function rearQuarter(A,inside,k,rearCurve,pillar,belt){
  const {side,width,steel,rub,black,alloy,trim,paint,topY}=A;
  const g=group(inside,'Interior side '+k);
  const part=(n,m,x,y,z,w,h,d,r=.006,steps=1)=>b(g,n,m,x,y,k*z,w,h,d,r,steps);
  // Jamb returns, C-pillar belt anchorage and lower boarding step.
  for(const [ix,baseX,capX] of [[0,1.421,1.718],[1,2.482,2.517],[2,3.667,3.654]]){
    const xAt=t=>A.sash(ix,t,belt);
    const bottom=ix===1?.29:.323;
    const upright=(v,e,d)=>{
      let x=xAt(max(0,(v-.65)/.35))+e;
      const y=v<.65?mix(bottom,belt(x),v/.65):mix(belt(x),topY(x),(v-.65)/.35);
      if(v<.65) x=A.cut[ix](y)+e;
      return side(x,y,k,-d)
    };
    const a=ix===1?-.04:ix===0?-.081:0, c=ix===1?.04:ix===0?0:.091;
    for(let e of [a,c]){
      grid(g,'Rebate',paint,45,6,(v,t)=>upright(v,e,.077+.04*t));
      strand(g,'Jamb bulb seal',rub,seq(.01,1,38).map(v=>upright(v,e,.084)),.011);
      strand(g,'Inner bead',trim,seq(0,.993,45).map(v=>upright(v,e,.112)),.008);
    }
    grid(g,'Pillar pad',ix===0?ivory:graphite,7,45,(u,v)=>upright(v,mix(a,c,u),.116+.008*sin(u*PI)),k>0);
    if(ix===0){
      for(let y of [.558,.99])part('Hinge leaf',steel,1.424,y,.888,.038,.073,.054,.009);
    }else{
      const x=ix===1?2.481:3.705;
      part('Striker',alloy,x-.045,.817,.90,.033,.046,.026);
      part('Height adjuster',trim,x,1.413,.788,.072,.141,.044,.019);
      part('Upper guide',steel,x,1.451,.759,.069,.036,.028,.01);
      grid(g,'Belt webbing',graphite,1,16,(u,t)=>V(x+(u-.5)*.045+.012*sin(PI*t),mix(.505,1.447,t),k*(.788+.031*sin(t*PI)-.04*t)),k>0);
      part('Buckle tongue',alloy,x,1.219,.783,.068,.045,.015)
    }
  }
  for(const [x0,x1] of [[1.422,2.459],[2.514,3.667]]){
    let x=(x0+x1)/2,dx=x1-x0;
    part('Boarding ramp',trim,x,.302,.849,dx,.109,.166,.02,2);
    part('Step well',graphite,x,.362,.849,dx-.047,.025,.147,.011);
    for(let i=0;i<6;i++)part('Traction rail',rub,x,.375,.8+.017*i,dx-.117,.006,.006,.002);
    part('Bright threshold',steel,x,.376,.918,dx-.128,.005,.022,.002);
    part('Sill pinstripe',line,x,.378,.908,dx*.62,.004,.003,.001);
    part('Carpet edge',mocha,x,.397,.765,dx,.066,.105,.01);
    part('Step lamp',white,x,.394,.82,.145,.009,.005,.002)
  }
  // Rear third-row armrest, charging ports, speaker and luggage compartment.
  part('Quarter base',felt,4.414,.611,.752,1.462,.469,.242,.048,2);
  part('Wheelhouse pad',graphite,4.24,.835,.757,.944,.109,.241,.047);
  part('Rear bolster',taupe,4.138,1.019,.825,.896,.339,.133,.055,3);
  part('Padded rail',ivory,4.102,.922,.776,.708,.139,.15,.06,3);
  part('Cup holder rim',gold,3.906,.991,.771,.123,.013,.122,.006);
  oval(g,'Cup holder',trim,V(3.906,.998,k*.771),.096,.012,.095);
  part('USB bezel',mocha,4.111,.921,.698,.112,.04,.008,.003);
  for(let j of [-1,1])part('USB-C',alloy,4.111+.023*j,.922,.693,.025,.009,.004,.001);
  part('Trim cap',mocha,4.136,1.194,.832,.875,.072,.107,.025);
  grid(g,'Rear wall',graphite,43,22,(u,v)=>{
    const x=mix(3.68,5.117,u);
    return side(x,mix(.646,1.243,v),k,-.069)
  },k>0);
  grid(g,'D pillar trim',graphite,19,22,(u,v)=>{
    const x=mix(rearCurve(v),5.125,u);
    return side(x,mix(belt(x),topY(x)-.022,v),k,-.053)
  },k>0);
  part('Cargo side liner',felt,4.898,.939,.76,.582,.714,.143,.036,2);
  part('Trunk lamp surround',graphite,4.881,1.054,.683,.183,.068,.023,.011);
  part('Reading lamp',white,4.881,1.063,.668,.118,.013,.008,.003);
  part('Cargo ring',steel,4.769,.738,.684,.069,.036,.011,.004);
  part('Front footwell trim',mocha,1.303,.61,.741,.181,.36,.149,.032);
  grid(g,'Forward pillar',ivory,12,42,(u,v)=>A.hullAt(.746+1.101*v,k*(.913+.084*u),-.027-.016*sin(u*PI)));
  grid(g,'Header seal',rub,64,4,(t,u)=>{
    const x=mix(1.697,3.693,t);
    return side(x,topY(x)-.034*u,k,-.034-.049*u)
  });
  for(const [x0,x1] of [[1.697,2.49],[2.49,3.67]]){
    strand(g,'Door weatherstrip',trim,seq(x0,x1,23).map(x=>side(x,topY(x)-.018,k,-.043)),.012);
  }
}
export function cabinTrim(A,inside){
  const {black,trim,alloy,steel,rub}=A;
  const g=group(inside,'Floor and boot');
  b(g,'Floor support',graphite,2.686,.369,0,3.44,.111,1.516,.029);
  b(g,'Carpet',floor,2.644,.415,0,3.06,.03,1.544,.011);
  b(g,'Firewall',mocha,1.014,.75,0,.164,.64,1.622,.041);
  b(g,'Scuttle',graphite,.722,1.059,0,.19,.075,1.663,.026);
  for(const k of [1,-1]){
    b(g,'Foot mat',felt,1.65,.432,.437*k,.574,.006,.609,.003);
    strand(g,'Binding',mocha,fillet(1.369,1.929,-.298,.298,.041).map(([x,z])=>V(x,.436,.433*k+z)),.003,true);
    for(let j=0;j<6;j++)b(g,'Heel mat',graphite,1.589+.029*j,.437,.431*k,.009,.003,.265,.001);
    b(g,'Seat rail',darkMetal,2.003,.451,.44*k,.727,.039,.383,.011);
    b(g,'Luggage side lip',graphite,4.917,.586,.681*k,.641,.1,.081,.014);
  }
  b(g,'Cargo floor',felt,4.706,.493,0,1.11,.184,1.414,.031,2);
  b(g,'Boot mat',floor,4.864,.584,0,.722,.022,1.366,.008);
  strand(g,'Luggage mat binding',mocha,fillet(4.639,5.158,-.65,.65,.039).map(([x,z])=>V(x,.596,z)),.004,true);
  b(g,'Load sill',graphite,5.215,.562,0,.177,.077,1.558,.011);
  b(g,'Stainless trim',steel,5.226,.602,0,.092,.013,1.282,.004);
  for(let i=-21;i<=21;i++)b(g,'Sill channel',darkMetal,5.22,.609,i*.029,.063,.002,.005,0);
  b(g,'Latch keeper',black,5.239,.606,0,.071,.016,.091,.006);
  b(g,'Lock',alloy,5.235,.614,0,.031,.014,.047,.003);
  for(let k of [-1,1]){
    grid(g,'Rear opening',trim,38,8,(v,u)=>{
      const point=A.back(.583+v*.983,.977*k);
      return point.lerp(V(5.101,.592+v*.971,k*(.681-.023*v)),u)
    });
    strand(g,'Perimeter seal',rub,seq(.589,1.55,26).map(y=>A.back(y,k*.97).add(V(-.075,0,0))),.013);
    b(g,'Gas spring mount',graphite,5.121,1.173,.74*k,.061,.11,.062,.016,2);
  }
}
export function hatchTrim(A,g){
  const {black,steel,rub,trim,back,paint}=A;
  const inner=(t,y,d)=>back(y,t).add(V(-d,0,0));
  grid(g,'Inner liftgate',felt,seq(-.977,.977,70),seq(.582,1.218,30),(u,y)=>inner(u,y,.058+.028*(1-u*u)*sin(PI*(y-.582)/.636)),true);
  grid(g,'Liftgate cap',trim,seq(-.977,.977,59),seq(1.514,1.578,6),(u,y)=>inner(u,y,.031));
  for(let k of [1,-1]){
    grid(g,'Inner glass rail',trim,8,30,(u,v)=>inner(k*mix(.933-.068*v**5,.977,u),1.217+.297*v,.039));
    grid(g,'Boot return',paint,24,3,(v,u)=>inner(.977*k,.582+v*.998,.058*u));
    strand(g,'Window seal',rub,seq(0,1,24).map(v=>inner(k*(.933-.068*v**5),1.217+.296*v,.014)),.013);
    strand(g,'Liftgate weatherstrip',rub,seq(.583,1.565,40).map(y=>inner(.948*k,y,.048)),.009);
    b(g,'Hinge',steel,5.16,1.571,.547*k,.094,.041,.115,.012);
    b(g,'Boot pull',graphite,5.246,.66,.48*k,.027,.061,.224,.014,2);
    b(g,'Recess',black,5.228,.666,.48*k,.012,.029,.161,.005);
  }
  for(let y of [.582,1.217,1.514,1.578])grid(g,'Hatch inner sill',y===.582?paint:trim,seq(-.977,.977,79),4,(u,v)=>inner(u,y,(y<1.3?.06:.031)*v));
  b(g,'Gate switch',trim,5.232,.792,.001,.042,.078,.161,.016);
  for(let k of [-1,1])b(g,'Latch button',steel,5.209,.793,.031*k,.005,.037,.049,.002);
}
function media(g,A){
  const tv=group(g,'Rear OLED');
  tv.position.set(2.526,1.604,0);
  tv.rotation.z=-.084;
  const {black,rub,steel}=A;
  b(tv,'Hinge',graphite,-.003,.135,0,.031,.046,.312,.013,3);
  b(tv,'Silver edge',steel,0,0,0,.022,.285,.493,.011,3);
  b(tv,'Obsidian frame',black,.002,0,0,.024,.281,.489,.011,3);
  const art=(name,c,glow=.55)=>pbr('OLED • '+name,c,.04,.41,{emissive:c,emissiveIntensity:glow});
  const navy=art('Nightfall',0x142641,.27), dusk=art('Peach',0xf0a275), plane=art('Dusk',0x88526c);
  const stone=art('Glacier',0x435578), snow=art('Ice',0xbccadb), sun=art('Sunlight',0xffdf9e,1.4);
  const sky=new T.BufferGeometry();
  const pts=[],indices=[],colors=[];
  const palette=[0xffcba0,0xe39779,0xb67980,0x78678a,0x48557c,0x29395f];
  palette.forEach((col,i)=>{
    for(let j of [-1,1]){pts.push(.0147,-.068+i*.039,.232*j);colors.push(...new T.Color(col).toArray())}
    if(i){const a=i*2;indices.push(a-2,a,a+1,a-2,a+1,a-1)}
  });
  sky.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  sky.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  sky.setIndex(indices);sky.computeVertexNormals();
  mesh(tv,'Sunset',pbr('Evening gradient',0xffffff,.02,.58,{vertexColors:true}),sky);
  const sprite=(m,x,y,w,h,d)=>b(tv,'Media overlay',m,d,y,-x,.00032,h,w,0);
  const disk=(m,x,y,r,d)=>oval(tv,'UI glyph',m,V(d,y,-x),.0004,r*2,r*2);
  disk(sun,.112,.042,.032,.015);
  function ridge(m,d,base,pt){
    grid(tv,'Alpine silhouette',m,pt,1,([x,y],f)=>V(d,mix(base,y,f),-x));
  }
  ridge(plane,.0156,-.089,[[-.232,.039],[-.182,.025],[-.114,.046],[-.073,.005],[-.013,.031],[.027,.004],[.061,.011],[.106,-.016],[.186,.005],[.232,.03]]);
  ridge(stone,.016,-.09,[[-.232,.018],[-.191,.001],[-.169,.017],[-.109,-.013],[-.071,.006],[-.026,-.019],[.039,.002],[.105,-.024],[.161,-.003],[.197,-.013],[.232,.009]]);
  ridge(navy,.0164,-.128,[[-.232,-.015],[-.171,-.041],[-.129,-.028],[-.066,-.045],[-.02,-.036],[.055,-.06],[.118,-.042],[.161,-.056],[.195,-.037],[.232,-.022]]);
  const icon=makeLiBadge(.039,white);tv.add(icon);icon.position.set(.016,.084,.194);icon.rotation.y=PI/2;
  sprite(snow,0,-.085,.42,.0016,.017);sprite(dusk,-.127,-.085,.166,.0025,.0173);disk(dusk,-.044,-.085,.0034,.0178);
  disk(snow,0,-.105,.011,.0178);
  for(let j of [-1,1]){
    sprite(navy,j*.0026,-.105,.0032,.01,.0184);
    grid(tv,'Skip',snow,1,1,(u,v)=>V(.0177,-.105+(v-.5)*.01*(1-u*.98),-(.031+.008*u)*j));
    sprite(snow,j*.04,-.105,.0017,.011,.0183);
  }
}
export function ceiling(A,roof){
  const {hullAt,rub,black,alloy,trim}=A;
  const top=group(roof,'Headlining');
  const skin=(s,t,d=.048)=>hullAt(s,t,-d);
  for(const [l,r] of [[1.823,1.988],[2.249,2.786],[4.539,5.164]]){
    grid(top,'Ceiling bridge',ivory,seq(l,r,24),seq(-.954,.954,42),(s,t)=>skin(s,t));
  }
  for(let k of [-1,1]){
    grid(top,'Roof rail',ivory,seq(1.83,5.155,87),seq(.775,1,18),(s,t)=>skin(s,k*t),k<0);
    grid(top,'Door header',ivory,seq(1.834,5.152,92),4,(s,v)=>skin(s,k*(1-v*.013),.044+v*.024).add(V(0,-.051*v,0)),k>0);
    for(const [a,c] of [[1.98,2.267],[2.769,4.548]]){
      grid(top,'Skylight reveal',taupe,seq(a,c,36),4,(s,t)=>skin(s,k*.786,.048*t),k<0);
      strand(top,'Panoramic seal',rub,seq(a,c,31).map(s=>skin(s,k*.772,.049)),.0075);
      for(const s of [a,c])grid(top,'Glazed header',taupe,seq(-.784,.784,29),4,(t,u)=>skin(s,t,.05*u));
    }
    const visor=b(top,'Visor',ivory,1.827,1.619,k*.397,.184,.035,.429,.017,3);
    visor.rotation.z=.265;
    b(top,'Visor tab',taupe,1.839,1.601,k*.477,.046,.024,.082,.01);
    for(const x of [2.298,3.076,4.104]){
      const base=skin(x,k*.855,.067),vent=group(top,'Air outlet');
      vent.position.copy(base);vent.rotation.x=k*.16;vent.rotation.z=x<2.6?.081:-.074;
      b(vent,'Vent frame',taupe,0,0,0,.185,.031,.077,.015,3);
      b(vent,'Vent bezel',alloy,0,-.015,0,.164,.011,.059,.005);
      b(vent,'Vent core',black,0,-.021,0,.155,.007,.047,.003);
      for(let j of [-1,1])b(vent,'Louvre',graphite,0,-.025,j*.009,.144,.005,.004,.002);
      b(vent,'Adjustment',alloy,.012,-.028,0,.022,.006,.026,.002);
      oval(vent,'Map light',white,V(.13,-.011,0),.039,.009,.039);
      oval(vent,'Ceiling speaker',graphite,V(-.133,-.008,0),.047,.01,.047);
    }
    const handle=[V(3.151,1.644,k*.709),V(3.16,1.606,k*.688),V(3.196,1.591,k*.677),V(3.339,1.591,k*.677),V(3.358,1.61,k*.686),V(3.366,1.64,k*.707)];
    strand(top,'Grab handle',ivory,handle,.014,false,10);
    for(const j of [0,5])rod(top,'Handle base',taupe,handle[j],handle[j].clone().add(V(0,.078,0)),.024);
  }
  const mid=(s,z,h)=>V(s,hullAt(s,0).y-h,z);
  grid(top,'Home Light housing',grey,seq(2.735,4.587,50),seq(-.089,.089,10),(s,z)=>mid(s,z,.081-.02*(z/.09)**4));
  for(let k of [-1,1]){
    grid(top,'Cove light',white,seq(2.758,4.563,52),6,(s,t)=>mid(s,k*(.053+.026*t),.0817-.019*pow4((.053+.026*t)/.09)));
    grid(top,'Lamp bezel',taupe,seq(2.741,4.586,56),5,(s,t)=>mid(s,k*.088,.063-.064*t));
    strand(top,'Golden edge',gold,seq(2.738,4.582,57).map(s=>mid(s,k*.086,.065)),.004);
    for(let i=0;i<20;i++){
      const x=2.81+.086*i+.02*k;
      const p=mid(x,k*.019*(.82+.4*sin(i*44)),.082);
      const dot=mesh(top,'Starlight',white,new T.SphereGeometry(.0035+.0018*sin(i*13),8,4));dot.position.copy(p)
    }
    for(let i=0;i<6;i++){
      const s=2.868+i*.284;
      strand(top,'Roof shading rail',rub,seq(.096,.778,22).map(t=>skin(s,t*k,.012)),.0038)
    }
  }
  function pow4(x){return x*x*x*x}
  b(top,'Screen recess',taupe,2.523,1.774,0,.389,.074,.667,.031,3);
  b(top,'Display mounting rail',graphite,2.507,1.739,0,.104,.034,.519,.017,2);
  media(top,A);
}
