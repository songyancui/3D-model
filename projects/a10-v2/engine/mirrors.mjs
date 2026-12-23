// A10 mirror, indexed from the door bracket. +X points towards the tail.
import {V,group,pbr,grid,seq,step,mix,abs,sin,cos,PI,oval,fillet} from './geometry.mjs';
const piano=pbr('Mirror • Gloss black',0x121315,.19,.137,{clearcoat:.92,clearcoatRoughness:.08}),
      textured=pbr('Mirror • Graphite',0x252628,.036,.44),
      reveal=pbr('Mirror • Edge shadow',0x090a0c,.04,.64),
      glass=pbr('Mirror • Blue silver',0xb6cad2,.94,.057,{clearcoat:.81,clearcoatRoughness:.041}),
      signal=pbr('Mirror • Indicator lens',0xc6b9a6,.61,.22,{clearcoat:.64}),
      pipe=pbr('Mirror • Indicator bar',0xe7dfd6,.37,.15),
      optic=pbr('Mirror • Camera',0x203441,.47,.09,{clearcoat:.9});
const sp=(v,p)=>Math.sign(v)*Math.pow(abs(v),p);

export function mirror(parent,k,side){
 const g=group(parent,'Mirror '+(k===1?'L':'R'));
 const P=(x,y,z)=>V(-.616+x,1.18+y,k*(1.003+z));
 // Vary the taper of the outer brow and lower edge independently.
 function profile(t,x,r){
   const v=sp(sin(t),.693),u=sp(cos(t),.656);
   const z=r*(.105*u-.004*v),y=r*(v*(v>0?.073:.065)-.011*u*(.33+.67*v));
   const shift=(1-r)*step(-.025,-.07,x);
   return P(x+z*mix(.125,.253,step(-.042,.042,x))+.002*v*r,y-.033*shift,z);
 }
 const outer=[[-.075,.0001],[-.07494,.045],[-.0743,.15],[-.0728,.265],[-.069,.418],[-.062,.58],[-.052,.719],[-.04,.822],[-.025,.91],[-.011,.957],[.004,.986],[.018,.998],[.029,1],[.037,.997],[.042,.993]];
 const angles=seq(-.43,PI+.43,38),bottom=seq(PI+.43,2*PI-.43,17);
 const shell=(name,m,ts,rows)=>grid(g,name,m,ts,rows,(t,[x,r])=>profile(t,x,r),k>0);
 shell('Gloss cap',piano,angles,outer);
 shell('Undertray',textured,bottom,outer);
 const perimeter=angles.concat(bottom.slice(1));
 shell('Case split',reveal,perimeter,[[.042,.993],[.0424,.986],[.0432,.985],[.0435,.992]]);
 shell('Mirror lip',textured,perimeter,[[.0435,.992],[.052,.983],[.057,.974],[.059,.963],[.0595,.948],[.059,.928],[.0578,.912],[.055,.904]]);
 shell('Mirror recess',reveal,perimeter,[[.055,.904],[.048,.892],[.045,.883],[.044,.84],[.044,.001]]);
 shell('Glass edging',piano,perimeter,[[.044,.849],[.05,.856],[.051,.848]]);
 shell('Convex mirror glass',glass,perimeter,seq(.848,.0001,8).map(r=>[.051+.0063*(1-(r/.848)**2),r]));
 // Narrow clear indicator wrapping from the outer brow to the front face.
 const strip=(name,m,height,off)=>{
    const rows=outer.slice(5);
    grid(g,name,m,[-1,-.73,.02,.74,1],rows,(u,[x,r])=>{
       const v=step(-.064,-.046,x)*step(.044,.039,x);
       const t=-.429+(.084+u*height*v)/r;
       return profile(t,x,r+off-.0025*u*u);
    },k>0);
 };
 strip('Indicator recess',reveal,.104,.004);
 strip('Turn signal lens',signal,.084,.008);
 strip('Prismatic light guide',pipe,.035,.011);
 // Cast support, including its small expansion joint below the folding shell.
 const base=side(-.658,1.084,k);
 function bracket(name,m,rows){
    const loops=rows.map(([z,y,x,w,h])=>{
       const section=fillet(-w,w,-h,h,h*.69,5);
       return section.map(([dx,dy])=>V(x+dx-step(.864,.922,z)*step(-.039,.041,dx)*(.008+.009*step(1.018,.925,z)),y+dy,k*z));
    });
    grid(g,name,m,seq(0,24,24),loops,(u,loop)=>loop[u%24],k<0);
 }
 const z0=abs(base.z);
 bracket('Gasket',reveal,[[z0-.036,1.077,-.661,.053,.031],[z0-.002,1.081,-.659,.051,.029],[z0+.004,1.084,-.658,.046,.026]]);
 bracket('Swept mirror arm',textured,[
    [z0-.018,1.079,-.658,.047,.029],[z0+.004,1.084,-.658,.046,.026],
    [.876,1.094,-.649,.044,.024],[.9,1.119,-.635,.041,.021],
    [.915,1.13,-.626,.042,.019],[.93,1.134,-.622,.044,.018],
    [.956,1.135,-.619,.048,.0175],[.981,1.135,-.617,.052,.0175],
    [1.007,1.135,-.615,.052,.0175],[1.009,1.135,-.615,.05,.016]]);
 bracket('Pivot seal',reveal,[[1.009,1.135,-.615,.05,.016],[1.011,1.135,-.615,.05,.016]]);
 bracket('Pivot lower fairing',textured,[[1.011,1.135,-.615,.05,.016],[1.015,1.135,-.615,.051,.017],[1.04,1.135,-.612,.046,.014],[1.058,1.136,-.607,.036,.009],[1.069,1.14,-.596,.023,.006]]);
 oval(g,'Camera pod',textured,P(.004,-.056,.066),.041,.032,.037);
 oval(g,'Lens collar',reveal,P(.004,-.069,.071),.024,.009,.022);
 oval(g,'Side camera',optic,P(.004,-.071,.072),.016,.008,.015);
}
