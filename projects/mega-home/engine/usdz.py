"""Export the furnished model with all doors open for Quick Look.

Use Python 3.11 with bpy 4.5, or run Blender in background mode.
    python engine/usdz.py
    blender -b --factory-startup -P engine/usdz.py -- --angle 0
"""
import argparse
from math import radians
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
import io
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'engine'))
from studio import OPEN, door_animation, window_opacity, import_model


def options():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=ROOT / 'model.glb')
    parser.add_argument('--output', type=Path, default=ROOT / 'model.usdz')
    parser.add_argument('--angle', type=float, default=28,
                        help='Model yaw in degrees. Use 0 to match the GLB axes.')
    parser.add_argument('--closed',action='store_true',help='Show the shut lines with all doors closed')
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    return parser.parse_args(args)


def bake_surface_maps(doc, blob):
    """USD Preview Surface expects final colors and scalar maps, not glTF factors."""
    cache = {}

    def bake(ref, mode, factors):
        index = ref['index']
        key = (index, mode, *factors)
        if key in cache:
            ref['index'] = cache[key]
            return
        texture = doc['textures'][index]
        image = doc['images'][texture['source']]
        view = doc['bufferViews'][image['bufferView']]
        offset = view.get('byteOffset', 0)
        with Image.open(io.BytesIO(blob[offset:offset + view['byteLength']])) as source:
            src = source.convert('RGB')
        # A lookup table avoids quantizing in the wrong color space. Metallic
        # and roughness use the blue and green channels, both in linear space.
        lut = np.arange(256, dtype=float)[None, :] / 255
        if mode == 'color':
            lut = np.where(lut <= .04045, lut / 12.92, ((lut + .055) / 1.055) ** 2.4)
        lut = np.asarray(factors)[:, None] * lut
        if mode == 'color':
            lut = np.where(lut <= .0031308, lut * 12.92, 1.055 * lut ** (1/2.4) - .055)
        dst = src.point(np.clip(np.rint(255 * lut), 0, 255).astype('uint8').ravel().tolist())
        encoded = io.BytesIO()
        dst.save(encoded, format='PNG', compress_level=2)
        raw = encoded.getvalue()
        slot = len(doc['bufferViews'])
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw)})
        blob.extend(raw)
        blob.extend(bytes(-len(blob) % 4))
        source = len(doc['images'])
        doc['images'].append({'name': f'{mode}_{source:03}', 'mimeType': 'image/png',
                              'bufferView': slot})
        cache[key] = ref['index'] = len(doc['textures'])
        doc['textures'].append({**texture, 'source': source})

    for mat in doc['materials']:
        pbr = mat.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' in pbr:
            color = pbr.get('baseColorFactor', [1, 1, 1, 1])
            bake(pbr['baseColorTexture'], 'color', color[:3])
            pbr['baseColorFactor'] = [1, 1, 1, color[3]]
        if 'metallicRoughnessTexture' in pbr:
            bake(pbr['metallicRoughnessTexture'], 'surface',
                 (1, pbr.get('roughnessFactor', 1), pbr.get('metallicFactor', 1)))
            pbr['roughnessFactor'] = pbr['metallicFactor'] = 1


def quicklook_materials():
    # USD Preview Surface preserves the GLB alpha, metallic, clearcoat, roughness
    # and sidedness. Retain the author-provided split normals and face winding.
    for material in bpy.data.materials:
        shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        sockets = shader.inputs
        if (opacity := window_opacity(material.name)) is not None:
            sockets['Alpha'].default_value = opacity
            sockets['Transmission Weight'].default_value = 0
        if material.name.startswith('Paint • Silver'):
            # The default mobile light rig is much dimmer than a studio.
            sockets['Base Color'].default_value = (.61, .638, .68, 1.)
            sockets['Metallic'].default_value = .54
            sockets['Roughness'].default_value = .29
        # Keep the blue-white and red ratios without clipping to white on
        # devices that display emission directly in a limited dynamic range.
        if material.name.startswith('Light •'):
            emission = sockets['Emission Strength']
            emission.default_value = min(emission.default_value, .65)


def export(args):
    if not args.input.is_file():
        raise FileNotFoundError(args.input)
    if args.output.suffix.lower() != '.usdz':
        raise ValueError('Expected a .usdz output')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    import_model(args.input, bake_surface_maps)
    bpy.context.view_layer.update()
    meshes = [obj for obj in scene.objects if obj.type == 'MESH']
    if not meshes:
        raise ValueError('GLB contains no meshes')
    # Freeze the identical full-open pose used by the Blender presentation.
    # Detach all animation before export so mobile viewers need no playback.
    door_animation(scene, 0 if args.closed else OPEN)
    for obj in scene.objects:
        if obj.animation_data:
            transform = obj.matrix_basis.copy()
            obj.animation_data_clear()
            obj.matrix_basis = transform
    quicklook_materials()

    # Rotate the root only. The original coordinates, parts and scale stay
    # editable. Quick Look opens from +Z in USD's Y-up frame.
    for obj in scene.objects:
        if obj.parent is None:
            obj.rotation_mode = 'XYZ'
            obj.rotation_euler.z += radians(args.angle)
    bpy.context.view_layer.update()
    output = args.output.resolve()
    with TemporaryDirectory(dir=output.parent) as temp:
        package = Path(temp) / output.name
        result = bpy.ops.wm.usd_export(
            filepath=str(package), root_prim_path='/Vehicle',
            convert_orientation=True, export_global_up_selection='Y',
            export_global_forward_selection='NEGATIVE_Z', convert_scene_units='METERS',
            export_meshes=True, export_normals=True, export_materials=True,
            generate_preview_surface=True, export_animation=False,
            export_lights=False, export_cameras=False, convert_world_material=False,
            export_uvmaps=True, export_mesh_colors=True, export_custom_properties=False,
            export_textures=True, use_instancing=False)
        if 'FINISHED' not in result:
            raise RuntimeError('USDZ export failed')
        with ZipFile(package) as archive:
            if not archive.namelist()[0].endswith(('.usd', '.usdc', '.usda')) or archive.testzip() is not None:
                raise ValueError('Expected one self-contained USD stage')
        checker = shutil.which('usdchecker')
        if checker:
            subprocess.run([checker, '--arkit', '--strict', str(package)], check=True)
        package.replace(output)
    print(f'{output.name}    {len(meshes)} meshes    {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    export(options())
