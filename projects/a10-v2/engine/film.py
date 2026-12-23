"""Render and encode the Blender door cycle (24 fps, 7 seconds).

Example: python engine/film.py --device METAL
The closing animation is a time reversal, so only unique poses are rendered.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic
import subprocess
import sys

import bpy
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--device', choices=('CPU', 'METAL'), default='CPU')
    parser.add_argument('--width', type=int, default=1152)
    parser.add_argument('--samples', type=int, default=7)
    parser.add_argument('--cache', type=Path, help='Keep PNG frames here for resume')
    parser.add_argument('--input', type=Path, default=ROOT / 'model.blend')
    parser.add_argument('--output', type=Path, default=ROOT / 'doors.mp4')
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
    args = parser.parse_args(argv)
    if args.width % 16:
        parser.error('Choose a multiple of 16 for a 16:10 H.264 video')

    bpy.ops.wm.open_mainfile(filepath=str(args.input.resolve()))
    s = bpy.context.scene
    if args.device == 'METAL':
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.refresh_devices()
        for dev in prefs.devices:
            dev.use = dev.type == 'METAL'
        s.cycles.device = 'GPU'
    else:
        s.cycles.device = 'CPU'
    s.render.use_persistent_data = True
    s.render.resolution_percentage = 100
    s.render.resolution_x = args.width
    s.render.resolution_y = round(args.width * 5 / 8)
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGB'
    s.render.image_settings.compression = 8
    s.cycles.samples = args.samples
    s.cycles.use_denoising = True
    s.cycles.use_animated_seed = False
    s.cycles.max_bounces = 4
    s.cycles.diffuse_bounces = 1
    s.cycles.glossy_bounces = 2
    s.camera = next(o for o in s.objects if o.type == 'CAMERA' and o.name.startswith('Rear'))
    with TemporaryDirectory(dir=args.output.resolve().parent) as folder:
        directory = (args.cache or Path(folder)).resolve()
        directory.mkdir(parents=True, exist_ok=True)
        def frame(t):
            return directory / f'pose-{t:03}.png'
        frames = [min(66, max(4, min(t, 168-t))) for t in range(168)]
        poses = sorted(set(frames))
        remaining = [t for t in poses if not frame(t).is_file()]
        recent = []
        for i, t in enumerate(remaining):
            start = monotonic()
            s.frame_set(t)
            s.render.filepath = str(frame(t))
            bpy.ops.render.render(write_still=True)
            recent.append(monotonic() - start)
            # Metal compilation dominates frame one. Time the latest steady frames.
            sample = recent[max(1, len(recent)-6):] or recent
            rate = sum(sample) / len(sample)
            print(f'Pose {t}/66, {rate:.2f} s/frame, {rate*(len(remaining)-i-1):.0f} s left', flush=True)
        movie = Path(folder) / 'animation.mp4'
        process = subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error',
                                    '-f', 'image2pipe', '-framerate', '24', '-c:v', 'png',
                                    '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-preset', 'medium',
                                    '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
                                    str(movie)], stdin=subprocess.PIPE)
        with process.stdin:
            for t in frames:
                process.stdin.write(frame(t).read_bytes())
        if process.wait():
            raise RuntimeError('H.264 encoding failed')
        count, seconds = imageio_ffmpeg.count_frames_and_secs(str(movie))
        if count != 168 or abs(seconds - 7) > .01:
            raise RuntimeError(f'Wrong video length: {count} frames, {seconds} s')
        movie.replace(args.output.resolve())
        print(f'{args.output}: {count} frames, {seconds} seconds')


if __name__ == '__main__':
    main()
