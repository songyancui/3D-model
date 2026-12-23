#!/usr/bin/env python3
"""用正侧图两轮心建立标尺。距离均以毫米计算，像素原点位于图像左上角。"""
import argparse
import json
import math
import sys
from pathlib import Path


def require(ok, msg):
    if not ok:
        raise ValueError(msg)


def number(n):
    return type(n) in (int, float) and math.isfinite(n)


def vector(v, n, label):
    require(isinstance(v, list) and len(v) == n and all(map(number, v)),
            f'{label} 需要 {n} 个有限数值')
    return v


def curve(points, axis, label):
    # A branch must be single-valued in the chosen direction. Never sort a folded seam.
    xy = [(p[axis], p[1-axis]) for p in points]
    if xy[-1][0] < xy[0][0]:
        xy.reverse()
    require(all(x[0] < y[0] for x, y in zip(xy, xy[1:])),
            f'{label} 标点应沿{"高度" if axis else "车长"}单调排列，折返处需拆成多段')
    return xy


def interp(line, x):
    for (a, p), (b, q) in zip(line, line[1:]):
        if a <= x <= b:
            return p + (q-p) * (x-a) / (b-a)
    raise ValueError('采样点超出覆盖区间')


def stations(lines):
    left = max(row[0][0] for row in lines)
    right = min(row[-1][0] for row in lines)
    if right - left < 1e-5:
        return []
    return sorted({a for row in lines for a, _ in row if left <= a <= right})


def scale_view(spec, data, label, warnings):
    require(isinstance(data, dict), f'{label} 需要 JSON 对象')
    length, _, height, wb = spec['size']
    fx, fy = vector(data.get('front'), 2, label+'.front')
    rx, ry = vector(data.get('rear'), 2, label+'.rear')
    d = math.hypot(rx-fx, ry-fy)
    require(d >= 1 and rx != fx, f'{label} 轮心重合或方向垂直，无法确定车头')
    ux, uy = (rx-fx)/d, (ry-fy)/d
    side = 1 if ux > 0 else -1
    roll = math.degrees(math.atan2(uy*side, abs(ux)))
    scale = wb/d
    if abs(roll) > 5:
        warnings.append(f'{label} 轮心连线倾斜 {roll:.2f}°，请确认车辆在水平地面及相机方向')
    if scale > 3:
        warnings.append(f'{label} 每像素约 {scale:.2f} mm，不能从此图判断毫米级门缝宽度')

    def offsets(p):
        u, v = vector(p, 2, label+' 像素点')
        a, b = u-fx, v-fy
        return ((a*ux+b*uy)*scale, (a*uy-b*ux)*side*scale)

    radius = None
    if 'tyre' in spec:
        width, aspect, rim = vector(spec['tyre'], 3, 'tyre')
        require(min(width, aspect, rim) > 0, 'tyre 必须为正数')
        radius = rim*12.7 + width*aspect/100
    require(not ('ground' in data and 'axleHeightMm' in data),
            f'{label} ground 和 axleHeightMm 只能选一项')
    if 'ground' in data:
        axle, source = -offsets(data['ground'])[1], 'ground'
    elif 'axleHeightMm' in data:
        axle, source = data['axleHeightMm'], 'axleHeightMm'
    else:
        axle, source = radius, 'tyre'
        warnings.append(f'{label} 采用轮胎名义半径，未扣除载荷压缩')
    require(number(axle) and 0 < axle < height,
            f'{label} 请标出轮胎接地点 ground、指定 axleHeightMm 或提供 spec.tyre')
    if radius and abs(axle/radius-1) > .08:
        warnings.append(f'{label} 轮心高与轮胎名义半径相差超过 8%，检查地面或轮胎规格')
    if 'diametersPx' in data:
        a, b = vector(data['diametersPx'], 2, label+'.diametersPx')
        require(min(a, b) > 0, '轮胎像素直径应大于零')
        if abs(a-b)/max(a,b) > .03:
            warnings.append(f'{label} 前后轮投影直径相差超过 3%，检查透视、轮胎规格或裁切')

    def project(points, name):
        require(isinstance(points, list) and len(points) >= 2,
                f'{label}.{name} 至少标两点')
        result = []
        for point in points:
            x, y = offsets(point)
            result.append((round(spec['frontOverhang']+x, 5), round(axle+y, 5)))
        if any(x < -20 or x > length+20 or y < -20 or y > height+20 for x, y in result):
            warnings.append(f'{label}.{name} 存在超过标称长高范围 20 mm 的标点，检查比例和前悬')
        return result

    def coords(points):
        return {'metres': [[round(x/1000, 6), round(y/1000, 6)] for x, y in points],
                'normalized': [[round(x/length, 7), round(y/height, 7)] for x, y in points]}

    seams = data.get('seams', {})
    require(isinstance(seams, dict), f'{label}.seams 需要按名称组织的点列')
    require('outline' in data or seams, f'{label} 缺少轮廓或门缝标点')
    result = {'source':data.get('source'), 'nose':'left' if side>0 else 'right',
              'rollDeg':round(roll, 4), 'mmPerPixel':round(scale, 5),
              'axleHeightMm':round(axle, 3), 'heightSource':source, 'seams':{}}
    lines = {}
    if 'outline' in data:
        outline = project(data['outline'], 'outline')
        result['outline'] = coords(outline)
        try:
            lines['outline'] = curve(outline, 0, 'outline')
        except ValueError:
            warnings.append(f'{label} 完整轮廓包含前后折返，保留全部点，跳过同车长位置的高度比较')
    for key, points in seams.items():
        require(key.strip(), '门缝名称不可为空')
        pts = project(points, key)
        result['seams'][key] = coords(pts)
        lines['seams.'+key] = curve(pts, 1, key)
        if len(pts) < 3:
            warnings.append(f'{label}.{key} 仅有两点，只能估算直线')
    names = ['seams.front','seams.middle','seams.rear']
    if all(name in lines for name in names):
        group = [lines[name] for name in names]
        table = [[y] + [interp(line,y) for line in group] for y in stations(group)]
        if not table:
            warnings.append(f'{label} 三条门缝没有共同高度范围')
        if any(not a < b < c for _,a,b,c in table):
            warnings.append(f'{label} 前、中、后门缝顺序异常，检查轮心标签或标点')
        result['stationTableM'] = [[round(v/1000,6) for v in row] for row in table]
    return result, lines


def calibrate(spec, photo, model=None):
    require(isinstance(spec, dict), 'spec 应是 JSON 对象')
    length, width, height, wb = vector(spec.get('size'), 4, 'size')
    fo = spec.get('frontOverhang')
    require(min(length,width,height,wb)>0 and number(fo) and 0<=fo<=length-wb,
            '检查 size 和 frontOverhang，所有长度需使用毫米')
    warnings = []
    a, curves = scale_view(spec, photo, 'photo', warnings)
    out = {'name':spec.get('name'), 'photo':a, 'warnings':warnings,
           'limits':'正侧投影近似。两轮心只校正平移、旋转、镜像和比例，不能消除透视。前悬偏差会整体平移纵向坐标。'}
    if model is None:
        return out
    b, matched = scale_view(spec, model, 'model', warnings)
    out['model'] = b
    out['residuals'] = {}
    for key in sorted(curves.keys() | matched.keys()):
        if key not in curves or key not in matched:
            warnings.append(key+' 仅一侧有可比较的点列')
            continue
        x1, x2 = curves[key], matched[key]
        values = stations([x1,x2])
        if not values:
            warnings.append(key+' 没有共同区间，未计算残差')
            continue
        if values[0] > min(x1[0][0],x2[0][0])+.01 or values[-1] < max(x1[-1][0],x2[-1][0])-.01:
            warnings.append(key+' 仅比较双方共同区间，超出部分未外推')
        delta = [interp(x2,x)-interp(x1,x) for x in values]
        out['residuals'][key] = {
            'columns': ['xMm','modelMinusPhotoYmm'] if key=='outline' else ['yMm','modelMinusPhotoXmm'],
            'samples': [[round(x,3),round(d,3)] for x,d in zip(values,delta)],
            'maeMm':round(sum(map(abs,delta))/len(delta),3),
            'maxAbsMm':round(max(map(abs,delta)),3)}
    if not out['residuals']:
        warnings.append('无共同可比区域，不得作为吻合证据')
    return out


def self_test():
    # Synthetic coordinates in mm. Opposite nose directions, rolls and scales.
    spec={'size':[4400,1800,1500,2800],'frontOverhang':800,'tyre':[200,50,16]}
    def view(sign, angle, scale, shift):
        r=math.radians(angle)
        def pixel(x,y):
            a,b=sign*(x-800)/scale,(303.2-y)/scale
            return [2000+a*math.cos(r)-b*math.sin(r),500+a*math.sin(r)+b*math.cos(r)]
        return {'front':pixel(800,303.2), 'rear':pixel(3600,303.2),
                'outline':[pixel(0,500),pixel(2200,1500),pixel(4400,500)],
                'seams':{k:[pixel(x+shift+y/20,y) for y in ([300,600,900] if sign>0 else [250,750,950])]
                         for k,x in [('front',1000),('middle',2000),('rear',3200)]}}
    a=view(1,3,2,0)
    b=view(-1,-4,4,12)
    b['ground']=[2000+303.2/4*math.sin(math.radians(4)),500+303.2/4*math.cos(math.radians(4))]
    result=calibrate(spec,a,b)
    require(result['model']['nose']=='right' and result['model']['axleHeightMm']==303.2,'镜像或接地点错误')
    require(result['photo']['outline']['normalized'][1]==[.5,1.],'轮廓坐标错误')
    require(result['photo']['stationTableM'][1]==[.6,1.03,2.03,3.23],'站位表错误')
    require(result['residuals']['outline']['maxAbsMm']==0,'轮廓误差异常')
    for key in ('front','middle','rear'):
        s=result['residuals']['seams.'+key]
        require(s['maeMm']==12 and s['samples']==[[y,12] for y in [300,600,750,900]],'门缝残差错误')
    print('标定自测通过。镜像和倾斜校正后，轮廓误差为 0 mm，三条门缝均偏向车尾 12 mm。')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('spec',nargs='?',type=Path)
    parser.add_argument('photo',nargs='?',type=Path)
    parser.add_argument('--model',type=Path,help='模型正侧渲染图标点，格式与实车图相同')
    parser.add_argument('-o','--output',type=Path,help='另存 JSON，已有文件不覆盖')
    parser.add_argument('--self-test',action='store_true',help='用合成点测试镜像、旋转和插值')
    args=parser.parse_args()
    if args.self_test:
        self_test()
        return
    if not args.spec or not args.photo:
        parser.error('需要 spec.json 和 photo.json')
    def read(p):
        return json.loads(p.read_text(encoding='utf-8-sig'))
    result=calibrate(read(args.spec), read(args.photo), read(args.model) if args.model else None)
    content=json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False)
    if args.output:
        with args.output.open('x',encoding='utf-8') as f:
            f.write(content+'\n')
        print(f'标定结果已写入 {args.output}')
    else:
        print(content)
    for msg in result['warnings']:
        print('提示　'+msg,file=sys.stderr)


if __name__=='__main__':
    try:
        main()
    except (ValueError, OSError, OverflowError) as exc:
        sys.exit('标定失败　'+str(exc))
