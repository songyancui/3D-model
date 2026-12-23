"""Render the A10 itself, as a small vehicle graphic for both static displays."""
from pathlib import Path
from studio import *
args=options()
scene=prepare_scene(args)
meshes=import_car(scene,args.input)
door_animation(scene,0)
cameras(scene,scene.collection,meshes,'hero')
cam=scene.camera
cam.location=(-6.11,-7.612,3.544)
cam.rotation_euler=(Vector((-.137,0,.81))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=65
lights(scene.collection)
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.exposure=-.83
scene.render.filepath=str(ROOT/'engine/surfaces/mini.png')
bpy.ops.render.render(write_still=True)
