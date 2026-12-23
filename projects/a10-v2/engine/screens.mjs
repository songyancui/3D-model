// Rebuild both in-car instrument display textures. The embedded A10 is the
// separately rendered transparent studio thumbnail, not a photograph.
// CAR_PLAYWRIGHT and CAR_CHROME can point to installed local dependencies.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const include=createRequire(import.meta.url);
const here=n=>new URL('surfaces/'+n+'.png',import.meta.url);
const {chromium}=include(process.env.CAR_PLAYWRIGHT || 'playwright-core');
const browser=await chromium.launch({headless:true,executablePath:process.env.CAR_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-first-run','--disable-background-networking']});
try{
 const page=await browser.newPage({offline:true});
 const result=await page.evaluate(async src=>{
 const car=new Image();car.src=src;await car.decode();
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const ink='#162944',smoke='#46617f',white='#ffffff',mint='#26bd90',full=2*Math.PI;
 function board(w,h){
   canvas.width=w;canvas.height=h;ctx.textBaseline='middle';ctx.imageSmoothingQuality='high';
   ctx.lineCap='round';ctx.lineJoin='round';
 }
 function font(s,x,y,size=25,color=ink,weight=500,align='left'){
   ctx.textAlign=align;ctx.fillStyle=color;
   ctx.font=weight+' '+size+'px "Helvetica Neue","PingFang SC","Heiti SC",sans-serif';
   ctx.fillText(s,x,y);
 }
 function paint(p,c,w){
   if(w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(p)}
   else {ctx.fillStyle=c;ctx.fill(p)}
 }
 function rect(x,y,w,h,r,c,l){const p=new Path2D();p.roundRect(x,y,w,h,r);paint(p,c,l)}
 function disc(x,y,r,c,l){const p=new Path2D();p.arc(x,y,r,0,full);paint(p,c,l)}
 function path(d,c=ink,w=0){paint(new Path2D(d),c,w)}
 function place(x,y,f,scale=1,a=0){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(scale,scale);f();ctx.restore()}
 function grad(y0,y1,list){const g=ctx.createLinearGradient(0,y0,0,y1);list.forEach(([i,c])=>g.addColorStop(i,c));return g}
 function halo(x,y,w,h,inner,outer){
   ctx.save();ctx.translate(x,y);ctx.scale(w,h);
   const g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,inner);g.addColorStop(1,outer);
   rect(-1,-1,2,2,0,g);ctx.restore();
 }
 function battery(x,y,k){
   place(x,y,()=>{rect(0,-9,34,18,3,ink,2.4);rect(36,-4,3,8,1.2,ink);rect(3,-6,20,12,1,ink)},k)
 }
 function vehicle(x,y,w,reflect=false){
   place(x,y,()=>{
    if(reflect){
      ctx.save();ctx.translate(42,1051);ctx.scale(1,-1);
      ctx.globalAlpha=.16;ctx.filter='blur(5px)';ctx.drawImage(car,0,0);ctx.restore()
    }
    halo(486,482,405,101,'rgba(21,48,88,.37)','rgba(34,63,104,0)');
    halo(368,542,135,27,'rgba(9,30,59,.61)','rgba(45,65,121,0)');
    halo(795,408,85,22,'rgba(12,31,58,.51)','rgba(37,70,120,0)');
    ctx.filter='saturate(.8) contrast(1.03)';ctx.drawImage(car,0,0);
   },w/1000)
 }
 function home(x,y,k=1){place(x,y,()=>path('M-19 -2L0 -18L19 -2V16H5V5H-5V16H-19Z'),k)}
 function nav(x,y,k=1){place(x,y,()=>path('M0 -20L18 16L0 9L-18 16Z'),k)}
 function fan(x,y,k=1){
   place(x,y,()=>{for(let i=0;i<4;i++)place(0,0,()=>path('M0 0 C-14 -3 -12 -21 -2 -21 Q7 -21 3 -11 L2 0Z'),1,i*full/4);
     disc(0,0,5,ink);disc(0,0,2,white)},k)
 }
 function tone(x,y,k=1,c=ink){place(x,y,()=>{path('M-6 9V-13L12 -17V4',c,4.5);disc(-11,10,6.3,c);disc(7,6,6.3,c)},k)}
 function carIcon(x,y,k=1){place(x,y,()=>{path('M-19 3L-14 -10Q-12 -15 -7 -15H7Q12 -15 14 -10L19 3V15H12V11H-12V15H-19Z');
   path('M-12 -3L-9 -10H9L12 -3Z',white);disc(-12,4,2.2,white);disc(12,4,2.2,white)},k)}
 function shot(){return canvas.toDataURL('image/png').split(',')[1]}
 board(1475,360);
 rect(0,0,1475,360,0,grad(0,360,[[0,'#c8e7fc'],[.68,'#d4edff'],[1,'#bce7fc']]));
 halo(692,62,770,350,'#f1f8ff','rgba(224,244,255,0)');
 vehicle(537,14,399);
 font('0',220,113,101,ink,400,'center');font('km/h',220,179,21,smoke,500,'center');
 rect(127,210,186,2,1,'#a7cbe2');
 font('0',129,242,29);font('kW',151,242,20,smoke);font('P',290,241,29);
 place(38,326,()=>{rect(-9,-8,20,16,3,ink,2);path('M-11 -13H-5M5 -13H11M-6 0H-3M3 0H7M5 -2V2',ink,2)});
 battery(70,326,.92);font('347',118,326,28);font('km',170,326,19,smoke);
 path('M1143 143Q1144 101 1180 82',ink,13);
 path('M1165 71L1203 66L1180 100Z');
 font('32',1224,91,44);font('米',1285,92,34);font('内部路',1225,141,26);
 font('20分钟 / 3.6公里',1233,214,25,ink,500,'center');
 path('M1176 240L1192 249L1176 258Z',smoke);font('10:37 到达',1201,249,23);
 font('舒适',1224,326,23);font('12°C',1300,326,24);font('10:17',1448,326,26,ink,500,'right');
 const cluster=shot();
 board(1808,1000);
 rect(0,0,1808,1000,0,grad(0,1000,[[0,'#bfd9f5'],[.44,'#dff1fe'],[.52,'#e4f4ff'],[.69,'#9bc6f1'],[.92,'#9dc3ed'],[1,'#acd3f4']]));
 halo(620,340,970,382,'#f7fcff','rgba(234,247,255,0)');
 halo(1600,360,820,840,'rgba(141,178,229,.46)','rgba(121,169,218,0)');
 halo(936,728,640,124,'rgba(94,142,205,.48)','rgba(110,150,213,0)');
 vehicle(425,43,958,true);
 font('10:17',84,182,65,ink,400);
 font('周五',87,258,46,ink,400);
 font('01/09',86,329,54,ink,400);
 disc(94,413,12,'#ffc257');disc(106,411,8,white);disc(115,416,7,white);rect(92,412,26,9,4,white);
 font('晴   12°C',134,413,26);
 rect(0,0,1808,68,0,'rgba(255,255,255,.22)');
 rect(39,17,66,34,17,'rgba(255,255,255,.52)');font('舒适',72,35,20,ink,500,'center');
 battery(142,35,.84);font('69%',187,36,22);
 path('M272 42V27L281 22V42H292V29M282 37H290',ink,2.5);
 place(336,34,()=>{rect(-12,-9,24,18,4,ink,2.6);path('M-2 -5L5 0L-2 5Z')});
 path('M1508 27L1525 42L1515 50V18L1525 26L1508 41',ink,2.7);
 font('4G',1560,36,20);for(let i=0;i<4;i++)rect(1594+i*6,41-5*i,4,5+5*i,1.3,ink);
 place(1666,35,()=>{path('M-14 12L0 -12L14 12Z','#ed6c5d',2.9);path('M0 -4V3','#ed6c5d',2);disc(0,7,1.3,'#ed6c5d')});
 place(1745,35,()=>{rect(-14,-10,24,20,4,ink,2);path('M11 -3L16 -7V7L11 3Z',ink,2)});
 for(const [x,w] of [[33,170],[239,364],[641,364],[1043,364],[1445,330]]){
   rect(x,691,w,170,24,'rgba(89,136,190,.20)');
   rect(x,686,w,169,23,grad(686,856,[[0,'rgba(245,252,255,.83)'],[1,'rgba(235,247,255,.67)']]));
   rect(x,686,w,169,23,'rgba(255,255,255,.48)',1.6);
 }
 place(118,770,()=>{
  disc(0,0,70,'#f4faff');
  for(let i=0;i<60;i++)place(0,0,()=>rect(-1.2,-65,2.4,i%5?4:9,1,i%5?'#98adbd':ink),1,i*full/60);
  for(const [i,h,w,c] of [[10.28,38,5,ink],[3.4,51,3,ink],[0,55,1.5,'#e38373']])place(0,0,()=>rect(-w/2,-h,w,h+8,1.7,c),1,i*full/12);
  disc(0,0,4,ink)
 });
 rect(260,702,320,57,15,'#bed7ee');disc(286,729,8,smoke,2.5);path('M292 736L300 744',smoke,2.5);font('去哪里',316,732,22,smoke);
 home(291,808,.81);place(414,808,()=>{rect(-15,-8,30,20,4,ink);rect(-6,-13,12,7,2,ink,3);rect(-15,0,30,2,0,white)});
 nav(542,807,.74);
 rect(663,704,56,56,12,'#f5d7da');tone(691,732,.84,'#ae4856');
 font('沿途的风',736,718,22);font('本地音乐',736,748,18,smoke);
 path('M955 724 C940 704 927 727 955 743 C983 725 968 704 955 724Z','#ef626c');
 place(823,806,()=>{rect(-9,-12,6,24,1,ink);rect(4,-12,6,24,1,ink)});
 for(const i of [-1,1])place(823+104*i,806,()=>path('M-10 -11L7 0L-10 11ZM8 -11H12V11H8Z'),1,i===1?0:Math.PI);
 font('行程',1070,719,22);font('2.4',1070,770,39);font('km',1131,776,21,smoke);font('平均能耗  12.6',1070,820,19,smoke);
 place(1320,771,()=>{
   disc(0,0,59,'#c2d9eb',7);
   ctx.beginPath();ctx.arc(0,0,59,-Math.PI/2,full*.69-Math.PI/2);ctx.strokeStyle=mint;ctx.lineWidth=8;ctx.stroke();
   font('69%',0,-9,26,ink,600,'center');font('347 km',0,18,17,smoke,500,'center')
 });
 font('车控快捷',1468,722,23);
 for(const x of [1530,1688])rect(x-69,756,138,76,14,'rgba(255,255,255,.68)');
 path('M1518 804Q1515 795 1524 792V784Q1524 771 1511 771Q1499 771 1499 784',ink,2.5);
 rect(1506,792,23,18,3,ink,2.4);font('解锁',1540,795,20);fan(1662,794,.64);font('通风',1681,795,20);
 rect(0,896,1808,104,0,grad(895,1000,[[0,'rgba(206,229,253,.5)'],[1,'rgba(232,247,255,.75)']]));
 carIcon(74,947);
 for(const x of [262,1540]){
   for(const k of [-1,1])place(x+k*95,948,()=>path('M-4 -10L6 0L-4 10',ink,3.6),1,k===1?0:Math.PI);
   font('22.0°',x,948,30,ink,500,'center');rect(x-39,975,78,3,1.5,'#729fcc')
 }
 fan(480,948);
 for(const [i,c] of ['#3eaff9','#7c90a6','#49c7a1','#f35974','#f6fbff'].entries()){
   const x=904+(i-2)*111;
   rect(x-29,919,58,58,14,c);
   if(i===0)font('360°',x,949,21,white,600,'center');
   if(i===1){disc(x,948,16,white,2.3);disc(x,948,7,white,2.5);for(let j=0;j<8;j++)place(x,948,()=>rect(-2,-21,4,5,1,white),1,j*full/8)}
   if(i===2)place(x,948,()=>path('M0 -19L16 15L0 8L-16 15Z',white));
   if(i===3)tone(x,948,1,white);
   if(i===4)for(const [j,v] of ['#39b5eb','#ef8099','#f3b568','#4cd6a2'].entries())rect(x-18+j%2*20,930+Math.floor(j/2)*20,16,16,4,v);
 }
 place(1324,949,()=>{path('M-25 -12Q0 -23 25 -12L17 12Q0 5 -17 12Z',ink,2.5);for(const x of [-8,0,8])place(x,0,()=>path('M0 5Q-3 1 0 -2T0 -9',ink,2))});
 place(1737,949,()=>{path('M-19 -7H-12L0 -16V16L-12 7H-19Z');path('M7 -10Q17 0 7 10M13 -16Q29 0 13 16',ink,3)});
 return {center:shot(),cluster};
 },'data:image/png;base64,'+fs.readFileSync(here('mini')).toString('base64'));
 for(const [k,v] of Object.entries(result))fs.writeFileSync(here(k),Buffer.from(v,'base64'));
}finally{await browser.close()}
