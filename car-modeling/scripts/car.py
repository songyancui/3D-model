#!/usr/bin/env python3
"""Provision a new, editable car project without changing an existing build."""
from pathlib import Path
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
import unicodedata

HOME=Path(__file__).resolve().parent.parent
ASSETS=HOME/'assets'
REFERENCE_HASH='b8fab1cea6f2b4fc51e8f016f32c7b13493fe886dc30cb80a7e72ad1cb9cfbb6'

def read(path):
    return json.loads(path.read_text(encoding='utf-8'))

def write(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')

def key(name):
    text=re.sub(r'[\s_·–—-]+','',unicodedata.normalize('NFKC',name).casefold())
    return re.sub(r'(20[0-9]{2})年?款',r'\1',text)

def catalog():
    return {p.stem:read(p) for p in sorted((ASSETS/'cars').glob('*.json'))}

def resolve(name,entries):
    hits=[(slug,spec) for slug,spec in entries.items()
          if key(name) in {key(s) for s in [slug,spec['name'],*spec.get('aliases',[])]}]
    if len(hits)>1:raise ValueError('车型别名重复，请用准确年款或 --spec')
    return hits[0] if hits else None

def check(v,message):
    if not v: raise ValueError(message)

def num(x):
    return type(x) in (float,int) and math.isfinite(x)

def vector(a,n):
    return isinstance(a,list) and len(a)==n and all(num(t) for t in a)

def ordered(a):
    return all(x<y for x,y in zip(a,a[1:]))

def validate(s):
    check(isinstance(s,dict),'资料必须是 JSON 对象')
    check(isinstance(s.get('name'),str) and s['name'].strip() and len(s['name'])<130,'请写出车型全名和年款')
    if s.get('generator')=='mega-home':
        check(s==catalog()['mega-home'],'精修 MEGA 工程只适用于原配置，其他车型请按参数建模')
        return
    check(s.get('generator')=='parametric' and s.get('stage')=='prototype','新车型从 parametric / prototype 开始')
    check(s.get('body') in ('sedan','suv','mpv','hatchback') and s.get('steering') in ('left','right'),'车体或舵位不支持，须扩展原型')
    check(vector(s.get('size'),4) and min(s['size'])>0,'size 应为长宽高轴距，单位毫米')
    L,W,H,wb=s['size']
    check(vector(s.get('tracks'),2) and all(0<x<W for x in s['tracks']),'核对前后轮距及车宽')
    check(vector(s.get('tyre'),3) and min(s['tyre'])>0,'tyre 应为胎宽、扁平比、轮辋英寸')
    tw,ratio,rim=s['tyre']
    R=tw*ratio/100+rim*12.7
    f=s.get('frontOverhang')
    check(num(f) and R<f<L-wb-R and wb>2*R and 2*R<H,'轴距、前后悬、胎径之间不相容')
    seats=s.get('seats')
    check(isinstance(seats,list) and 2<=len(seats)<=3 and seats[0]==2 and all(type(v)==int and 1<=v<=3 for v in seats),'通用框架适用 2 至 3 排，前排 2 座，每排最多 3 座')
    doors=s.get('doors')
    check(isinstance(doors,list) and len(doors)==5 and set(doors[:2])=={'DoorFL','DoorFR'} and set(doors[2:4]) in ({'DoorRL','DoorRR'},{'SlideL','SlideR'}) and doors[4] in ('Trunk','Liftgate'),'请按前门对、后门对、尾盖的顺序填 5 个节点，特殊门另写几何和运动')
    check(all(re.fullmatch('#[a-fA-F0-9]{6}',s.get(k,'')) for k in ['paint','interior']),'颜色采用 #RRGGBB')
    check(s.get('dash') in ('dual','central','panoramic'),'请核对仪表屏布局')
    check(not s.get('plate') or re.fullmatch('[A-Za-z0-9 .-]{1,20}',s['plate']),'展牌仅用英数字、点和连字符')
    q=s.get('shape',{})
    a,b,c,d=[q.get(k) for k in ('windStart','windEnd','backStart','backEnd')]
    check(all(num(v) for v in (a,b,c,d)) and ordered([0,a,b,c,d,1]) and (q.get('shoulder') or f/L<a<.52 and .765<d),'依次填写前挡起止、后挡起止位置，特殊腰线提供 shoulder 曲线')
    check(num(q.get('floor')) and num(q.get('belt')) and 0<q['floor']<q['belt']<1,'请核对 floor、belt 相对车高')
    cuts=q.get('doorCuts')
    check(vector(cuts,3) and ordered([0,*cuts,1]) and min(cuts[1]-cuts[0],cuts[2]-cuts[1])*L>460 and a<cuts[1]<d,'doorCuts 需含三条门边位置')
    rows=q.get('rows')
    check(vector(rows,len(seats)) and ordered([0,*rows,1]),'每排需要一个座位中心，相对车长由前至后排序')
    check(q.get('lamp') in ('bar','drop') and type(q.get('spokes'))==int and 3<=q['spokes']<=36,'灯型或轮辐数量不支持')
    check('seams' not in q or isinstance(q['seams'],list) and len(q['seams'])==3,'seams 必须对应前中后 3 条边界')
    for curve in [q.get('roof'),q.get('shoulder'),*q.get('seams',[])]:
        if curve is None:continue
        check(isinstance(curve,list) and len(curve)>=2 and all(vector(p,2) or vector(p,3) for p in curve)
              and ordered([p[0] for p in curve]),'曲线点须按首列递增，坐标取车长、车高的比例')
    for k in ('gap','archClearance','tumble'):
        check(k not in q or num(q[k]) and q[k]>0,'请核对 '+k)
    for name,m in s.get('motion',{}).items():
        check(name in doors and isinstance(m,dict) and all(num(v) and v>0 for v in m.values())
              and set(m)<=({'seconds','travel','out'} if name.startswith('Slide') else {'seconds','angle'}),'请核对运动参数 '+name)
    check(isinstance(s.get('sources'),list) and s['sources'] and all(isinstance(p,list) and len(p)==2 and all(isinstance(t,str) and t.strip() for t in p) for p in s['sources']),'sources 中保留资料用途与可追踪来源')
    check(isinstance(s.get('estimates'),list) and s['estimates'] and all(isinstance(t,str) and t.strip() for t in s['estimates']),'用 estimates 列出造型估算和未核对部分')

def python_env(explicit,studio):
    library="import numpy;from embreex.rtcore_scene import EmbreeScene"
    if studio:library+=";import bpy;assert bpy.app.version[:2]==(4,5)"
    candidates=([explicit] if explicit else [os.environ.get('CAR_MODEL_PYTHON'),
       HOME/'.venv/bin/python',HOME.parent/'.venv/bin/python',
       sys.executable,shutil.which('python3.11')])
    for p in candidates:
        if not p:continue
        path=shutil.which(str(Path(p).expanduser()))
        if path and subprocess.run([path,'-B','-c',library],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:
            return str(Path(path).absolute())
    raise ValueError('找不到渲染环境，按 references/engine.md 在私有虚拟环境安装依赖，再传 --python；仅检查几何可用 --quick')

def new_dir(dest,tag):
    if dest: out=dest.expanduser().absolute()
    else:
        out=Path.cwd()/'projects'/tag
        n=2
        while out.exists() or out.is_symlink():
            out=out.parent/f'{tag}-v{n}'
            n+=1
    check(not out.resolve().is_relative_to(HOME),'工程输出请放在技能包以外')
    out.mkdir(parents=True,exist_ok=False)
    return out

def report(out,s,quick,ao):
    audit=read(out/'audit.json')
    status='结构预览，未烘焙贴图' if quick else ('MEGA 精修工程复建' if s['stage']=='reference' else '参数化造型初稿')
    content=[f"# {s['name']}",'',f"**{status}**　[离线交互](index.html) · [模型](model.glb) · [技术检查](audit.json) · [车型档案](spec.json)",'']
    if (out/'model.blend').exists():content.extend(['[Blender 工程](model.blend) · [前侧预览](model.png)',''])
    content.extend(['## 模型核查','', '下表从关门状态的实际顶点和轮心节点读取。单位为毫米。','',
       '| 项目 | 输入 | 导出实测 | 差值 |','|---|---:|---:|---:|'])
    dims=audit['dimensions']
    for label,target,meas in zip(dims['order'],s['size'],dims['measuredMm']):
        content.append(f'| {label} | {target} | {meas} | {meas-target:+.1f} |')
    content+=['',f"座椅布局 {' + '.join(map(str,s['seats']))}。独立动画 {len(audit['motion'])} 段，内嵌贴图 {audit['materials']['images']} 张，遮蔽采样 {ao}。",*['- '+t for t in audit['warnings']],'']
    if s['stage']=='reference' and ao==48:
        content.append('与 MEGA 原工程 GLB 逐字节一致。' if audit['sha256']==REFERENCE_HASH else '文件校验值变化，请对照旧模型检查版本和环境差异。')
    if (out/'contacts.json').exists():
        c=read(out/'contacts.json')
        if c['sha256']==audit['sha256']:
            content+=['',f"抽检 {len(c['frames'])} 帧，记录 {len(c['contacts'])} 条门体与座舱网格相交。详见 [相交记录](contacts.json)。搭接、密封条和可见穿插须结合实图判断。"]
    content+=['','## 来源与估算','',*['- ['+t+']('+p+')' if p.startswith(('https://','http://')) else '- '+t+'　'+p for t,p in s['sources']],*['- '+t for t in s['estimates']],'',
              '## 待人工核验','','自动检查通过只说明导出结构和所测动作合格。外观相似度和动态干涉需单独留证。','',
              *['- [ ] '+t for t in audit['manualReview']],'','展示模型，不能用于制造、改装或碰撞分析。']
    (out/'验收.md').write_text('\n'.join(content)+'\n',encoding='utf-8')

def main():
    ap=argparse.ArgumentParser(description='根据车型名或车型档案新建独立汽车工程。')
    ap.add_argument('name',nargs='?')
    ap.add_argument('--list',action='store_true')
    ap.add_argument('--spec',type=Path,help='自定义车型 JSON')
    ap.add_argument('--out',type=Path,help='指定一个尚不存在的工程目录')
    ap.add_argument('--python',help='独立渲染环境的 Python 路径')
    ap.add_argument('--samples',type=int,help='环境遮蔽采样，默认 48')
    ap.add_argument('--studio',action='store_true',help='另生成可编辑 .blend 和 Cycles PNG')
    ap.add_argument('--quick',action='store_true',help='仅几何、动画和预览，跳过贴图')
    ap.add_argument('--prepare',action='store_true',help='只生成可编辑源码和车型资料')
    ap.add_argument('--check',action='store_true',help='只校验和显示输入，不生成')
    args=ap.parse_args()
    items=catalog()
    if args.list:
        for slug,s in items.items():print(slug,s['name'],'精修基准' if s['stage']=='reference' else '造型初稿')
        return 0
    if bool(args.spec)==bool(args.name):ap.error('输入车型名或 --spec 之一')
    if args.spec:
        s=read(args.spec);tag=re.sub(r'[^\w-]+','-',str(s.get('name',''))).strip('-') or 'vehicle'
    else:
        match=resolve(args.name,items)
        if not match:
            print(json.dumps({'status':'needs_research','query':args.name,'next':'按 SKILL.md 查同年款参数和图片，建立独立车型 JSON，使用 --spec 继续。未生成替代车型。'},ensure_ascii=False))
            return 3
        tag,s=match
    validate(s)
    print('选用',s['name'],'·',s['stage'],flush=True)
    if args.check:
        print(json.dumps({k:s.get(k) for k in ('market','body','steering','seats','doors','size','generator','estimates')},ensure_ascii=False,indent=2))
        return 0
    check(not (args.quick and args.studio),'--quick 跳过贴图，精修渲染请去掉该选项')
    ao=0 if args.quick else (args.samples if args.samples is not None else 48)
    check(0<=ao<=512,'采样数建议 0 至 512')
    if not args.prepare:
        check(shutil.which('node') and shutil.which('npm'),'需要 Node.js 与 npm')
        if not args.quick:py=python_env(args.python,args.studio)
    out=new_dir(args.out,tag)
    print('工程',out,flush=True)
    write(out/'spec.json',s)
    for name in ['package.json','package-lock.json','requirements.txt']:
        shutil.copy2(ASSETS/name,out/name)
    skip=['__pycache__','*.pyc','.DS_Store']
    if s['generator']!='mega-home':skip+=['mega']
    shutil.copytree(ASSETS/'engine',out/'engine',ignore=shutil.ignore_patterns(*skip))
    if args.prepare:return 0
    def run(*cmd,log=None):
        print('运行',*cmd,flush=True)
        if log:
            with (out/log).open('w',encoding='utf-8') as stream:
                subprocess.run(cmd,cwd=out,check=True,stdout=stream,stderr=subprocess.STDOUT)
        else:subprocess.run(cmd,cwd=out,check=True)
    run('npm','ci','--prefer-offline','--no-audit','--no-fund')
    run('node','engine/build.mjs')
    if args.quick:shutil.copy2(out/'raw.glb',out/'model.glb')
    else:run(py,'-B','engine/finish.py','raw.glb','model.glb','--samples',str(ao))
    run('node','engine/audit.mjs')
    run('node','engine/pack.mjs')
    if args.studio:
        run(py,'-B','engine/collision.py',log='contacts.log')
        print('门体与座舱相交记录',len(read(out/'contacts.json')['contacts']),'条，见 contacts.json')
        run(py,'-B','engine/studio.py','--render','--width','1280','--samples','16',log='studio.log')
    report(out,s,args.quick,ao)
    print('预览',out/'index.html')
    return 0

if __name__=='__main__':
    try:sys.exit(main())
    except (OSError,ValueError,TypeError,AttributeError,KeyError,subprocess.CalledProcessError) as exc:
        print('未完成，'+str(exc),file=sys.stderr)
        sys.exit(2)
