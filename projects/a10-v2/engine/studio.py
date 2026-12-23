"""Build the cabin model, interior views and 7-second door cycle.

Run with Blender 4.5 or Python 3.11 + bpy 4.5:
    python engine/studio.py --render
    blender --background --factory-startup --python engine/studio.py -- --render
"""
import argparse
from math import sin, cos, radians, pi
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import struct
import sys

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SPEC=json.loads((ROOT/'spec.json').read_text())
LAYOUT=json.loads((ROOT/'layout.json').read_text()) if (ROOT/'layout.json').exists() else {}
EXTERIOR = {'front': (46, 63, 1.66), 'side': (0, 106, 1.26), 'rear': (-42, 72, 1.56)}
# Interior camera coordinates use GLB design stations (front to rear), positive
# to the driver's side and positive upward. The datum at the nose is -2.6775 m.
INTERIOR = {
    'cockpit': ((2.30, 0, 1.325), (1.26, 0, 1.139), 17),
    'lounge': ((2.89, 1.19, 1.24), (3.31, -.07, 1.122), 15),
    'cinema': ((3.45, 0, 1.342), (2.51, 0, 1.308), 18),
}
if SPEC['generator'] != 'mega-home':
    INTERIOR = {}
    for name, view in LAYOUT.get('cameras',{}).items():
        if name in ('cockpit','row2','row3'):
            eye,target,fov=view
            from math import tan
            INTERIOR[name]=(eye,target,18/(1.6*tan(radians(fov/2))))
VIEWS = (*EXTERIOR, *INTERIOR, 'top', 'ortho', 'handle','cards','boot','optic','rim','tail','frontface','hero','driver','switch','seat','console','seatback','carddetail','threequarter','aft','rearface')
# Each one-way track is played forward, then in reverse. The hold includes frame 84.
DOORS = {
    'DoorFL': (4, 41), 'DoorFR': (4, 41),
    'SlideL': (12, 58), 'SlideR': (12, 58), 'Liftgate': (16, 66),
}
DOORS={key:DOORS.get(key,(16,66) if key=='Trunk' else (10,49)) for key in SPEC['doors']}
END = 168
OPEN = 84


def options():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--input', type=Path, default=ROOT / 'model.glb')
    cli.add_argument('--blend', type=Path, default=ROOT / 'model.blend')
    cli.add_argument('--image', type=Path, default=ROOT / 'model.png')
    cli.add_argument('--render', action='store_true', help='Also render a PNG')
    cli.add_argument('--no-save', action='store_true', help='Skip saving the .blend')
    cli.add_argument('--view', choices=VIEWS, default='front')
    cli.add_argument('--frame', type=int, default=0, help='Pose in 0..168 (84 = open)')
    cli.add_argument('--width', type=int, default=1600)
    cli.add_argument('--samples', type=int, default=64)
    cli.add_argument('--metal', action='store_true', help='Use Apple Metal for this render')
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
    return cli.parse_args(argv)


def link(collection, data):
    obj = bpy.data.objects.new(data.name, data)
    collection.objects.link(obj)
    return obj


def prepare_scene(args):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = SPEC['name']+'  ·  Atelier'
    scene.render.fps = 24
    scene.render.fps_base = 1
    scene.frame_start, scene.frame_end = 0, END
    scene.unit_settings.system = 'METRIC'
    scene.render.engine = 'CYCLES'
    scene.render.resolution_x = args.width
    scene.render.resolution_y = round(args.width * 5/8)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    scene.render.filepath = '//' + args.image.name
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.014
    scene.cycles.max_bounces = 6
    scene.cycles.transparent_max_bounces = 10
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.cycles.sample_clamp_indirect = 5
    scene.cycles.blur_glossy = 0.5
    scene.world = bpy.data.worlds.new('Ambient')
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.109, .121, .152, 1)
    bg.inputs['Strength'].default_value = .8
    # Feather the horizon in reflected rays. The car picks up a broad gradient
    # without adding a visible backdrop seam or an external environment texture.
    tree = scene.world.node_tree
    def at(kind, x, y):
        node = tree.nodes.new(kind)
        node.location = (x, y)
        return node
    coords = at('ShaderNodeTexCoord', -1020, 320)
    axis = at('ShaderNodeSeparateXYZ', -820, 320)
    tree.links.new(coords.outputs['Normal'], axis.inputs[0])
    remap = at('ShaderNodeMapRange', -620, 320)
    tree.links.new(axis.outputs['Z'], remap.inputs[0])
    remap.inputs['From Min'].default_value = -.65
    remap.inputs['From Max'].default_value = .8
    bands = at('ShaderNodeValToRGB', -390, 320)
    tree.links.new(remap.outputs[0], bands.inputs[0])
    ramp = bands.color_ramp
    ramp.interpolation = 'B_SPLINE'
    ramp.elements.remove(ramp.elements[-1])
    ramp.elements[0].color = (.11, .15, .21, 1)
    # A cooler canopy above the brown car and warm floor below the horizon.
    for stop, rgb in [(.105, (.26, .30, .36)), (.184, (.54, .62, .76)),
                      (.249, (.88, .96, 1.07)), (.281, (.34, .36, .42)),
                      (.335, (.079, .087, .11)), (.369, (.21, .22, .26)),
                      (.388, (1.54, 1.63, 1.8)), (.422, (.82, .85, .90)),
                      (.45, (.16, .151, .147)), (.496, (.052, .047, .045)),
                      (.53, (.068, .059, .052)), (.566, (.252, .219, .193)),
                      (.616, (.59, .523, .451)), (.695, (.535, .463, .358)),
                      (.89, (.39, .35, .29))]:
        ramp.elements.new(stop).color = (*rgb, 1)
    path = at('ShaderNodeLightPath', -390, -90)
    mix = at('ShaderNodeMixRGB', -55, 100)
    mix.inputs[1].default_value = bg.inputs['Color'].default_value
    tree.links.new(path.outputs['Is Glossy Ray'], mix.inputs[0])
    tree.links.new(bands.outputs[0], mix.inputs[2])
    bg.location = (180, 100)
    tree.nodes.get('World Output').location = (430, 100)
    tree.links.new(mix.outputs[0], bg.inputs[0])
    return scene


def door_animation(scene, pose=OPEN):
    """Retime the GLB actions without recomputing their hinge or track paths."""
    if not 0 <= pose <= END:
        raise ValueError('Pose must be between 0 and 168')
    scene.render.fps = 24
    scene.render.fps_base = 1
    scene.frame_start, scene.frame_end = 0, END
    helpers={n:DOORS["Liftgate"] for n in ("StrutL","StrutR","RodL","RodR") if scene.objects.get(n)}
    for name, (start, stop) in (DOORS|helpers).items():
        door = scene.objects.get(name)
        if door is None or not door.animation_data:
            raise ValueError(f'Missing animated GLB node {name}')
        data = door.animation_data
        clipname='Liftgate' if name in helpers else name
        track = data.nla_tracks.get('Open_' + clipname)
        if not track or len(track.strips) != 1:
            raise ValueError(f'Expected one Open_{name} clip')
        strip = track.strips[0]
        action, slot = strip.action, strip.action_slot
        data.action = action
        data.action_slot = slot
        # Only retime the object's own action slot. The hatch and both struts
        # are separate slots in a single GLB clip.
        bag=next(b for b in action.layers[0].strips[0].channelbags if b.slot_handle==slot.handle)
        times=[k.co.x for c in bag.fcurves for k in c.keyframe_points]
        first,last=min(times),max(times)
        if last<=first:raise ValueError('Empty track '+name)
        for curve in bag.fcurves:
            points = curve.keyframe_points
            keys = [(start + (key.co.x - first) / (last - first) * (stop - start),
                     key.co.y) for key in points]
            loop = [(0, keys[0][1]), *keys,
                    *((END - t, v) for t, v in reversed(keys)),
                    (END, keys[0][1])]
            points.clear()
            points.add(len(loop))
            for key, (t, value) in zip(points, loop):
                key.co = (t, value)
                key.interpolation = 'LINEAR'
            curve.update()
        data.nla_tracks.remove(track)
        action.name = clipname + '  ·  Open and close'
        door.empty_display_size = .08
    for t, label in [(0, 'Closed'), (4, 'Open'), (66, 'All open'),
                     (102, 'Close'), (164, 'All closed')]:
        scene.timeline_markers.new(label, frame=t)
    if hasattr(scene, 'gltf2_animation_tracks'):
        scene.gltf2_animation_tracks.clear()
    scene.frame_set(pose)
    bpy.context.view_layer.update()


def window_opacity(name):
    # Window seals and lamp lenses are opaque. Only the panes use tinted alpha.
    if not name.startswith('Window') or 'seal' in name.lower():
        return None
    if any(word in name.lower() for word in ('roof', 'sky', 'pano', 'canopy')):
        return .84
    if any(word in name.lower() for word in ('privacy', 'rear', 'back', 'third')):
        return .548
    if any(word in name.lower() for word in ('smoke', 'slide', 'second')):
        return .59
    return .425


def tinted_pane(material, pbr, opacity):
    """A thin tinted laminate, with angle-dependent reflection at each surface."""
    nodes, links = material.node_tree.nodes, material.node_tree.links
    output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
    # The original node remains the reflection layer, preserving its maps.
    # The tint absorbs light without bending the rays through the single pane.
    pbr.location = (0, -70)
    pbr.label = 'Surface reflection'
    transparent = nodes.new('ShaderNodeBsdfTransparent')
    transparent.location = (0, 110)
    transmission = (1 - opacity) ** 1.27
    transparent.inputs[0].default_value = (
        transmission * .935, transmission, transmission * .987, 1)
    fresnel = nodes.new('ShaderNodeFresnel')
    fresnel.location = (-320, 345)
    # A single pane has air on both sides. Compensate for the built-in
    # normal flip on the interior so glazing remains clear from the cabin.
    facing = nodes.new('ShaderNodeNewGeometry')
    facing.location = (-820, 365)
    ior = nodes.new('ShaderNodeMapRange')
    ior.location = (-580, 365)
    ior.inputs['To Min'].default_value = 1.52
    ior.inputs['To Max'].default_value = 1 / 1.52
    links.new(facing.outputs['Backfacing'], ior.inputs[0])
    links.new(ior.outputs[0], fresnel.inputs['IOR'])
    pair = nodes.new('ShaderNodeMath')
    pair.location = (-65, 362)
    pair.operation = 'MULTIPLY'
    pair.inputs[1].default_value = 1.72
    pair.use_clamp = True
    mix = nodes.new('ShaderNodeMixShader')
    mix.location = (350, 145)
    output.location = (630, 145)
    links.new(fresnel.outputs[0], pair.inputs[0])
    links.new(pair.outputs[0], mix.inputs[0])
    links.new(transparent.outputs[0], mix.inputs[1])
    links.new(pbr.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], output.inputs[0])


def metallic_finish(material, pbr):
    """Satin metal flakes below the clear top coat. Leave the paint swatch editable."""
    if pbr.inputs['Normal'].is_linked:
        return
    tree = material.node_tree
    grain = tree.nodes.new('ShaderNodeTexNoise')
    grain.location = (-590, -355)
    grain.label = 'Metal flakes'
    grain.inputs['Scale'].default_value = 2350
    grain.inputs['Detail'].default_value = 1.6
    grain.inputs['Roughness'].default_value = .55
    uvw = tree.nodes.new('ShaderNodeTexCoord')
    uvw.location = (-825, -355)
    bump = tree.nodes.new('ShaderNodeBump')
    bump.location = (-350, -355)
    bump.inputs['Strength'].default_value = .075
    bump.inputs['Distance'].default_value = .000032
    tree.links.new(uvw.outputs['Object'], grain.inputs['Vector'])
    tree.links.new(grain.outputs['Fac'], bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'], pbr.inputs['Normal'])


def import_model(source, prepare_images=None):
    """Keep the original GLB untouched, including baked realtime-only occlusion."""
    data = source.read_bytes()
    if data[:4] != b'glTF':
        raise ValueError('Expected a binary GLB')
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+size])
    blob = bytearray(data[28+size:])
    # Physical light transport provides the occlusion in the studio.
    # Preserve the RGB gradient used by the overhead screen.
    for mesh in doc['meshes']:
        for primitive in mesh['primitives']:
            material = doc['materials'][primitive['material']]
            if 'Evening gradient' not in material.get('name', ''):
                primitive['attributes'].pop('COLOR_0', None)
    for material in doc['materials']:
        material.pop('occlusionTexture', None)
    if prepare_images is not None:
        prepare_images(doc, blob)
    doc['buffers'][0]['byteLength'] = len(blob)
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    with TemporaryDirectory() as directory:
        temp = Path(directory) / 'model.glb'
        with temp.open('wb') as stream:
            stream.write(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(blob),
                                     len(header), b'JSON'))
            stream.write(header)
            stream.write(struct.pack('<I4s', len(blob), b'BIN\0'))
            stream.write(blob)
        bpy.ops.import_scene.gltf(filepath=str(temp), merge_vertices=False, import_pack_images=True)


def import_car(scene, source):
    collection = bpy.data.collections.new('01  ·  '+SPEC['name'])
    scene.collection.children.link(collection)
    bpy.context.view_layer.active_layer_collection = (
        bpy.context.view_layer.layer_collection.children[collection.name])
    import_model(source)
    # Blender's glTF importer rotates +Y to +Z, so the wheels already sit on z=0.
    meshes = [obj for obj in scene.objects if obj.type == 'MESH']
    if not meshes:
        raise ValueError('No meshes in input')
    for material in bpy.data.materials:
        if not material.use_nodes:
            continue
        pbr = next((n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if pbr is None:
            continue
        opacity = window_opacity(material.name)
        if material.name.startswith('Paint • Silver'):
            values = {'Base Color': (.464, .490, .515, 1), 'Metallic': .73,
                      'Roughness': .27, 'Coat Weight': .86, 'Coat Roughness': .114,
                      'Coat IOR': 1.54}
            metallic_finish(material, pbr)
        elif material.name.startswith('Paint • Body'):
            values={'Metallic': .66,'Roughness': .296,'Coat Weight': 1.,'Coat Roughness': .078,'Coat IOR': 1.51}
            metallic_finish(material, pbr)
        elif opacity is not None:
            values = {'Base Color': (.88, .944, 1., 1.), 'Metallic': 1.,
                      'Roughness': .045, 'Coat Weight': 0., 'Alpha': 1.}
            tinted_pane(material, pbr, opacity)
        elif any(tag in material.name.lower() for tag in ('nappa', 'leather', 'cashmere', 'quilted')):
            values = {'Sheen Weight': .054, 'Sheen Roughness': .73,
                      'Coat Weight': .060, 'Coat Roughness': .45, 'IOR': 1.435}
        elif any(tag in material.name.lower() for tag in ('suede', 'woven', 'felt', 'lining')):
            values = {'Sheen Weight': .058 if 'Trunk' in material.name else .165, 'Sheen Roughness': .82, 'IOR': 1.38}
        elif any(tag in material.name.lower() for tag in ('walnut', 'grain ash')):
            values = {'Coat Weight': .34, 'Coat Roughness': .31}
        else:
            continue
        for name, value in values.items():
            if not pbr.inputs[name].is_linked:
                pbr.inputs[name].default_value = value
        if opacity is not None:
            material.diffuse_color = (.017, .021, .028, opacity)
        elif not pbr.inputs['Base Color'].is_linked:
            material.diffuse_color = pbr.inputs['Base Color'].default_value
    bpy.context.view_layer.update()
    return meshes


def cameras(scene, collection, meshes, view):
    """Frame the full swept volume, even if the saved pose has closed doors."""
    def create(name, position, target, lens):
        camera = link(collection, bpy.data.cameras.new(name.title() + '  ·  ' + str(lens) + ' mm'))
        camera.data.lens = lens
        camera.data.clip_start = .134 if name=='cockpit' else .242 if name=='console' else .012
        camera.data.passepartout_alpha = 1
        camera.location = position
        camera.rotation_euler = (Vector(target) - Vector(position)).to_track_quat('-Z', 'Y').to_euler()
        if view == name:
            scene.camera = camera
        return camera

    def place(v):
        return Vector((v[0] - 2.6775, -v[1], v[2])) if SPEC['generator']=='mega-home' else Vector((v[0],-v[2],v[1]))

    pose = scene.frame_current
    points = []
    moving = {o for name in DOORS for o in scene.objects[name].children_recursive}
    for t in (OPEN, 0, 24, 32, 41, 51, 58):
        scene.frame_set(t)
        points.extend(o.matrix_world @ Vector(corner) for o in meshes
                      if t == OPEN or o in moving for corner in o.bound_box)
    scene.frame_set(pose)
    xyz = np.array(points, dtype=float)
    for name, (angle, lens, height) in EXTERIOR.items():
        a = radians(angle)
        forward = Vector((sin(a), cos(a), 0.0))
        target = Vector((.215, 0., 1.135)) if SPEC['generator']=='mega-home' else Vector((.075,0,SPEC['size'][2]*.00055))
        distance = 6.8 * lens / 30
        camera = create(name, target - distance * forward, target, lens)
        for _ in range(5):
            camera.location = target - distance * forward
            camera.location.z = height
            camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
            local = (xyz - np.array(camera.location)) @ np.array(camera.rotation_euler.to_matrix())
            xy = local[:, :2] * (-lens / 36) / local[:, 2:3]
            x0, y0 = xy.min(axis=0)
            x1, y1 = xy.max(axis=0)
            camera.data.shift_x = (x0 + x1) / 2
            camera.data.shift_y = (y0 + y1) / 2 - .004
            distance *= float(max((x1 - x0) / .862, (y1 - y0) / .501))
    # Fixed orthographic and detail cameras for reproducible side comparisons.
    h=SPEC['size'][2]*.0005
    ortho=create('ortho',(0.,-10.,h),(0.,0.,h),75)
    ortho.data.type='ORTHO'
    ortho.data.ortho_scale=SPEC['size'][0]*.00110
    seam=LAYOUT.get('cameras',{}).get('seam',[-.214,.966,.965])
    target=Vector((seam[0],-seam[2],seam[1]))
    create('handle',target+Vector((-.15,-2.24 if seam[2]>0 else 2.24,.09)),target,82)
    for name, (eye, target, lens) in INTERIOR.items():
        create(name, place(eye), place(target), lens)
    top = create('top', (0, 0, 9.), (0, 0, 0), 65)
    top.data.type = 'ORTHO'
    top.data.ortho_scale = 6.83 if pose else 5.04
    top.location.x = .20
    create('hero',(-7.56,-5.92,1.415),(-.177,0.,.813),66)
    create('frontface',(-8.74,0.,1.285),(-.4,0.,.817),68)
    create('driver',(-.021,-2.17,1.089),(-.265,-.136,.929),38)
    create('seat',(-.668,-.115,1.245),(-.052,.416,1.005),39)
    create('seatback',(.832,-2.004,1.121),(.479,.018,.927),36)
    create('switch',(-.336,-.483,1.155),(-.474,-.762,.858),47)
    create('carddetail',(-.182,.039,1.126),(-.478,-.752,.872),52)
    create('console',(.118,-.176,1.224),(-.69,-.235,.972),30)
    create('threequarter',(-7.76,-5.69,1.225),(-.209,0.,.807),67)
    create('aft',(7.69,-5.113,1.184),(.137,0.,.815),66)
    create('rearface',(8.49,0.,1.144),(.13,0,.815),78)
    create('boot',(5.577,0.,1.383),(1.72,0,1.168),40)
    create('optic',(-3.331,-1.716,1.208),(-1.969,-.633,.915),69)
    create('rim',(-1.865,-2.832,.657),(-1.365,-.897,.415),51)
    create('tail',(3.613,-1.70,1.201),(1.944,-.625,.979),78)
    cards = create('cards',(.08,5,1.04),(.08,-.78,.871),73)
    cards.data.type='ORTHO'
    cards.data.ortho_scale=2.54
    if view in ('driver','seatback'):
        # A solo door opens for access while opposite doors remain closed.
        keep='DoorFL' if view=='driver' else 'DoorRL'
        for name in [*DOORS, 'RodL','RodR','StrutL','StrutR']:
            if name==keep:continue
            o=scene.objects[name]
            scene.frame_set(0)
            rest=o.matrix_basis.copy()
            o.animation_data_clear()
            o.matrix_basis=rest
            scene.frame_set(pose)
    if view=='cards':
        keep=set(scene.objects['DoorFL'].children_recursive) | set(scene.objects['DoorRL'].children_recursive)
        for obj in meshes:
            if obj not in keep:obj.hide_render=True
        scene.objects['DoorFL'].location.x-=.067
        scene.objects['DoorRL'].location.x+=.067
    if view == 'top':
        roof = scene.objects.get('CanopyRoof')
        if roof is None:
            raise ValueError('Top cutaway needs the CanopyRoof group')
        for obj in [roof, *roof.children_recursive]:
            obj.hide_render = True
            obj.hide_set(True)
        for obj in meshes:
            if obj.name.startswith(('Backlight', 'Windscreen', 'Wiper', 'Glass gasket', 'Glass welt',
                                    'Canopy surround', 'Windscreen wiper')):
                obj.hide_render = True
                obj.hide_set(True)
    bpy.context.view_layer.update()


def cyclorama(collection, amber=False):
    # A curved wall through 360 degrees also fills the environment seen through
    # the side windows, the rear door and the driver's windscreen.
    profile = [(2.5, 0.)]
    for step in range(33):
        a = step * pi / 64
        profile.append((24 + 6 * sin(a), 6 - 6 * cos(a)))
    profile.append((30., 18.))
    divisions = 128
    vertices = [(r * cos(a), r * sin(a), z + .001)
                for r, z in profile for a in np.arange(divisions) * (2 * pi / divisions)]
    faces = [tuple(range(divisions))]
    for ring in range(len(profile) - 1):
        for step in range(divisions):
            i = divisions * ring + step
            j = divisions * ring + (step + 1) % divisions
            faces.append((i, i + divisions, j + divisions, j))
    mesh = bpy.data.meshes.new('Cyclorama')
    mesh.from_pydata(vertices, [], faces)
    for f in mesh.polygons:
        f.use_smooth = True
    obj = link(collection, mesh)
    material = bpy.data.materials.new('Warm porcelain')
    material.use_nodes = True
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (.438, .399, .335, 1)
    shader.inputs['Roughness'].default_value = .38
    shader.inputs['Specular IOR Level'].default_value = .41
    # A soft graduated background keeps the rear of the studio neutral even
    # when the camera faces away from the sweep lights.
    tree = material.node_tree
    pos = tree.nodes.new('ShaderNodeTexCoord')
    pos.location = (-830, -350)
    distance = tree.nodes.new('ShaderNodeVectorMath')
    distance.operation = 'DISTANCE'
    distance.inputs[1].default_value = (.5, .5, 0.)
    distance.location = (-620, -350)
    falloff = tree.nodes.new('ShaderNodeMapRange')
    falloff.location = (-410, -350)
    falloff.interpolation_type = 'SMOOTHERSTEP'
    falloff.inputs['From Min'].default_value = .061
    falloff.inputs['From Max'].default_value = .295
    falloff.inputs['To Max'].default_value = .375
    shader.inputs['Emission Color'].default_value = (.911, .84, .72, 1)
    tree.links.new(pos.outputs['Generated'], distance.inputs[0])
    tree.links.new(distance.outputs['Value'], falloff.inputs[0])
    tree.links.new(falloff.outputs[0], shader.inputs['Emission Strength'])
    if amber:
        # A warm sweep and two reflected floor softboxes for the reference angles.
        # Car surfaces and all paint values are unchanged between lighting setups.
        shader.inputs['Base Color'].default_value=(.87,.636,.217,1.)
        shader.inputs['Roughness'].default_value=.54
        scale=tree.nodes.new('ShaderNodeValToRGB')
        scale.location=(-310,-700)
        col=scale.color_ramp
        col.interpolation='EASE'
        col.elements[0].position=.083
        col.elements[0].color=(1.,.78,.32,1.)
        col.elements[1].position=.22
        col.elements[1].color=(.545,.267,.075,1.)
        tree.links.new(distance.outputs['Value'],scale.inputs[0])
        tree.links.new(scale.outputs[0],shader.inputs['Base Color'])
        tree.links.new(scale.outputs[0],shader.inputs['Emission Color'])
        falloff.inputs['From Min'].default_value=.055
        falloff.inputs['To Max'].default_value=.60
        falloff.inputs['To Min'].default_value=.10
        tree.links.new(falloff.outputs[0],shader.inputs['Emission Strength'])
        scene=bpy.context.scene
        scene.view_settings.exposure=-.38
        worldRamp=next(n.color_ramp for n in scene.world.node_tree.nodes if n.type=='VALTORGB')
        for e in worldRamp.elements:
            if e.position>.514:
                a,b,c,_=e.color
                e.color=(a*1.09,b*.866,c*.47,1.)
    material.use_backface_culling = True
    material.cycles.emission_sampling = 'NONE'
    obj.data.materials.append(material)
    obj.hide_set(True)
    obj.hide_select = True
    obj.visible_diffuse = False
    obj.visible_glossy = False


def lights(collection):
    def softbox(name, location, target, width, height, watts, color):
        data = bpy.data.lights.new(name, 'AREA')
        data.shape = 'RECTANGLE'
        data.size = width
        data.size_y = height
        data.color = color
        data.energy = watts
        obj = link(collection, data)
        obj.location = location
        obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
        return obj
    warm = (1., .964, .922)
    cool = (.84, .922, 1.)
    # Asymmetric key and long cold strip reflected along the shoulder.
    softbox('Key  ·  canopy', (-.435, -1.84, 6.62), (-.75, 0, .9), 8.2, 3.9, 874, cool)
    softbox('Fill  ·  nose', (-6.3, -.6, 3.17), (-2, .1, .95), 4.13, 2.31, 443, cool)
    softbox('Rim  ·  roof', (1.45, 4.55, 4.57), (.67, .1, 1.), 8.9, 1.55, 125, cool)
    softbox('Strip  ·  shoulder', (1., -4.55, 2.59), (1., -.8, .91), 10.6, 1.1, 70, cool)
    softbox('Strip  ·  tail', (4.92, 1.48, 3.71), (2.53, .32, 1.0), 3.2, 1.07, 290, warm)
    softbox('Bounce  ·  driver', (-1.05, -2.85, 1.57), (0., .01, 1.05),
            2.4, 1.56, 41, warm).visible_glossy = False
    cargo = softbox('Tailgate  ·  bounce', (3.4, -.35, 1.18), (2.06, .01, .98),
                    1., .75, 6.5, warm)
    cargo.visible_glossy = False
    softbox('Backdrop', (3, 2, 6), (5, 6, 2.8), 9.5, 5, 685, warm).visible_glossy = False
    # Shape the rocker and tyre shoulder with a long floor reflection.
    softbox('Low kicker', (1.45,-3.70,.33), (.1,0,.63), 6.19,.36,9.2,(1.,.88,.72))
    softbox('Wheel rim', (-2.28,-3.32,1.15), (-.92,-.55,.47), 1.28,.24,18,cool)
    softbox('Canopy reflection', (2.3,-2.42,4.5), (-2.,-.7,1.27), 6.38,1.47,71,cool)
    if bpy.context.scene.camera.name.split()[0] in ('Threequarter','Aft'):
        softbox('Gold card',(.118,-3.23,.215),(.02,0,.91),7.21,.452,28,(1.,.758,.231))
        softbox('Gold front',(-4.892,-.041,.179),(-2.1,0,.625),3.,.372,15,(1.,.784,.289))
        softbox('Gold rear',(4.597,-.141,.302),(2.1,0,.619),3.8,.43,16,(1.,.76,.286))
        softbox('Platform',(0.,-.18,4.587),(0.,0,0),6.4,5.7,354,(1.,.95,.81)).visible_glossy=False
    # Diffuse bounce for each seating row. Keep the emitters out of glossy trim.
    if SPEC['generator']!='mega-home':
        belt=LAYOUT['belt']
        z=min(LAYOUT['H']-.155,belt+.351)
        for i,x in enumerate(LAYOUT['rows']):
            lamp=softbox(f'Row {i+1}  ·  bounce',(x-.449,0,z),(x+.107,0,belt-.093),
                         .51,.88,4.95 if i else 5.25,(1.,.961,.917))
            lamp.visible_glossy=False
        if bpy.context.scene.camera.name.split()[0] in ('Cockpit','Console','Driver'):
            softbox('Wheel foil',(.13,-.465,1.288),(-.536,-.413,.979),.384,.077,1.8,(1.,.967,.912))
            softbox('Column bounce',(-.325,-.286,.756),(-.66,0,.947),.61,.085,1.12,(.93,.966,1.)).visible_glossy=False
        if bpy.context.scene.camera.name.split()[0] in ('Switch','Carddetail'):
            softbox('Armrest grazing',(-.42,-.484,1.217),(-.48,-.777,.79),.36,.075,3.9,(1.,.976,.938))
        if bpy.context.scene.camera.name.split()[0] in ('Cockpit','Row2','Driver','Switch','Seat','Console','Seatback','Carddetail'):
            softbox('Shade lift',(-.38,-.07,1.44),(-.601,-.27,.714),.515,.462,1.72,cool).visible_glossy=False
            softbox('Cabin window left',(-.41,-1.48,1.36),(-.16,.32,.91),1.51,.43,29,cool).visible_glossy=False
            softbox('Cabin window right',(.37,1.53,1.456),(.32,-.38,.78),1.97,.62,12,warm).visible_glossy=False
        return
    for name, x, z, width, watts in [('Driver', -.83, 1.65, .75, 6.8),
                                      ('Lounge', .51, 1.66, .95, 5.7),
                                      ('Third row', 1.52, 1.54, .7, 5.1)]:
        lamp = softbox(name + '  ·  bounce', (x, -.126, z), (x-.25, 0, .89),
                       width, 1.07, watts, (1., .885, .755))
        lamp.visible_glossy = False


def finish(scene, meshes):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = next(iter(meshes))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.overlay.show_overlays = False
                space.shading.color_type = 'MATERIAL'
                space.shading.show_cavity = True
                space.shading.cavity_type = 'WORLD'
                space.region_3d.view_location = (0., 0., .9)
                space.region_3d.view_distance = 6.
                space.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
                space.region_3d.view_perspective = 'CAMERA'


def main(args):
    if not args.input.is_file():
        raise FileNotFoundError(args.input)
    scene = prepare_scene(args)
    meshes = import_car(scene, args.input)
    door_animation(scene, args.frame)
    studio = bpy.data.collections.new('02  ·  Studio')
    scene.collection.children.link(studio)
    views = bpy.data.collections.new('03  ·  Cameras')
    scene.collection.children.link(views)
    cameras(scene, views, meshes, args.view)
    cyclorama(studio,args.view in ('threequarter','aft'))
    if args.view in ('cards','ortho'):
        # An orthographic elevation needs a vertical background below wheel contact.
        from mathutils import Matrix
        bg = bpy.data.meshes.new('Elevation background')
        d = 3 if args.view=='ortho' else -3
        bg.from_pydata([(-6,d,-4),(6,d,-4),(6,d,6),(-6,d,6)],[],[(0,1,2,3)])
        backdrop=link(studio,bg)
        mat=bpy.data.materials.new('Elevation')
        mat.use_nodes=True
        emission=mat.node_tree.nodes.new('ShaderNodeEmission')
        emission.inputs[0].default_value=(.71,.695,.682,1)
        mat.node_tree.links.new(emission.outputs[0],mat.node_tree.nodes.get('Material Output').inputs['Surface'])
        bg.materials.append(mat)
        for ray in ('diffuse','glossy','shadow','transmission'):
            setattr(backdrop,'visible_'+ray,False)
        if args.view=='cards':scene.view_settings.exposure=.025
    lights(studio)
    if args.view in ('cockpit','row2','boot','driver','seatback','seat','switch','console','carddetail'):
        scene.view_settings.exposure=.104
    if args.view == 'top':
        # Preserve stitching detail under the open roof.
        scene.view_settings.exposure = -.55
    finish(scene, meshes)
    if not args.no_save:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()), compress=True)
    if args.render:
        if args.metal:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            prefs.compute_device_type = 'METAL'
            prefs.refresh_devices()
            for device in prefs.devices:
                device.use = device.type == 'METAL'
            scene.cycles.device = 'GPU'
        scene.render.filepath = str(args.image.resolve())
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    main(options())
