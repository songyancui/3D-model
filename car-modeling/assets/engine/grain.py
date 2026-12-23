"""Generate repeatable tangent-space materials for the MEGA interior and trim.

Each tile is periodic, sampled at texel centres and evaluated at double resolution.
All distances, including the displacement before conversion to normals, are in mm.
Only the base color is sRGB. The ORM and OpenGL normals are unsigned linear RGB.
"""

from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent / 'surfaces'
TILES = {
    'nappa': (112, 512),
    'perforated': (112, 512),
    'felt': (120, 512),
    'ash': (480, 512),
    'satin': (130, 512),
    'rubber': (82, 256),
    'flake': (128, 512),
}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Field:
    def __init__(self, kind, seed):
        self.side, self.n = TILES[kind]
        self.rng = np.random.default_rng(seed)
        self.size = 2 * self.n
        self.dx = self.side / self.size
        a = (np.arange(self.size) + .5) * self.dx
        self.x = a[None, :]
        self.y = a[:, None]
        self.fx = 2 * np.pi * np.fft.rfftfreq(self.size, d=self.dx)[None, :]
        self.fy = 2 * np.pi * np.fft.fftfreq(self.size, d=self.dx)[:, None]

    def noise(self, u, v=None):
        """A periodic Gaussian random field with oriented correlation lengths."""
        if v is None:
            v = u
        white = self.rng.normal(size=(self.size, self.size))
        kernel = np.exp(-.5 * ((u * self.fx) ** 2 + (v * self.fy) ** 2))
        a = np.fft.irfft2(np.fft.rfft2(white) * kernel)
        return (a - a.mean()) / a.std()

    def warp_v(self, data, offset):
        """Periodic bilinear resampling along the across-grain axis."""
        y = np.arange(self.size)[:, None] + offset / self.dx
        base = np.floor(y).astype(np.int32)
        f = y - base
        x = np.arange(self.size)[None, :]
        return (1 - f) * data[base % self.size, x] + f * data[(base + 1) % self.size, x]

    def cells(self, nu, nv):
        """Rounded skin plateaus with fine, irregular creases between them."""
        x = (self.x + .26*self.noise(1.7) + .039*self.noise(.28)) * nu / self.side
        y = (self.y + .31*self.noise(2.2) + .048*self.noise(.39)) * nv / self.side
        ix, iy = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
        points = self.rng.uniform(.095, .905, size=(2, nv, nu))
        closest = np.full(x.shape, np.inf)
        second = closest.copy()
        for b in (-1, 0, 1):
            for a in (-1, 0, 1):
                p = (iy+b) % nv, (ix+a) % nu
                d = (x-ix-a-points[0][p])**2 + (y-iy-b-points[1][p])**2
                second = np.minimum(second, np.maximum(closest, d))
                closest = np.minimum(closest, d)
        gap = np.sqrt(second) - np.sqrt(closest)
        return np.exp(-((gap/.137)**1.36)), np.exp(-closest*2.1)

    def average(self, a):
        return a.reshape(self.n, 2, self.n, 2).mean(axis=(1, 3))

    def normals(self, height):
        # Increasing image row is decreasing tangent V for an OpenGL map.
        gx = (np.roll(height, 1, axis=1) - np.roll(height, -1, axis=1)) / (2*self.dx)
        gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) / (2*self.dx)
        x, y = self.average(gx), self.average(gy)
        z = 1 / np.sqrt(1 + x*x + y*y)
        return np.stack((x*z, y*z, z), axis=-1)


def hide(f):
    furrow, crown = f.cells(53, 69)
    fine = f.noise(.118)
    pores = smooth(1.1, 2.47, -f.noise(.094))
    slow = f.noise(4.1)
    grain = f.noise(.47)
    height = (.036*crown - .029*furrow + .0078*fine + .008*grain
              - .014*pores + .019*slow)
    color = 249 + 1.75*slow + 1.82*grain + 2.32*fine - 9.2*furrow - 10*pores
    rough = 228 - 3.5*slow - 3.6*grain + 5*fine + 12*furrow + 11*pores
    return color, height, rough


def perforate(f, hide_maps):
    # 32 staggered rows, 3.5 mm pitch. The leather is drawn down around
    # the die edge, with a steep return into the dark punched well.
    color, height, rough = hide_maps
    pitch = 3.5
    row = np.floor(f.y / pitch)
    u = (f.x / pitch + .5*(row % 2) + .25) % 1 - .5
    v = f.y / pitch - row - .5
    radius = pitch * np.sqrt(u*u + v*v)
    rim = np.exp(-((radius-.61)/.108)**2)
    opening = 1 - smooth(.368, .542, radius)
    draw = 1 - smooth(.39, .79, radius)
    well = 1 - smooth(.22, .506, radius)
    h = height*(1-opening) + .009*rim - .041*draw - .228*well
    c = color*(1-.132*draw)*(1-opening) + (54+30*smooth(.12, .42, radius))*opening
    r = rough*(1-opening) + 248*opening - 9*rim
    return c, h, r


def felt(f):
    # Short, cross-laid fibres over longer clumps of underfelt.
    nap = .52*f.noise(.69, .142) + .62*f.noise(.151, .57) + .38*f.noise(.152)
    large, small = f.noise(1.91), f.noise(.344)
    fuzz = smooth(1.1, 2.47, nap)
    c = 237 + 3.4*large + 5.5*small + 11*nap + 4*fuzz
    h = .024*large + .021*small + .037*nap + .014*fuzz
    r = 239 + 3*small + 6*nap - 5*fuzz
    return c, h, r


def ash(f):
    # Growth lines undulate along U. The open vessels sit in the latewood.
    bends = 6.7*f.noise(79, 29) + .88*f.noise(18, 9) + .21*f.noise(7, 2.2)
    phase = 2*np.pi*(f.y+bends)*39/f.side
    stripe = (.5 + .5*np.cos(phase))**4
    cloud = f.warp_v(f.noise(58, 4.6), bends)
    fibre = f.warp_v(f.noise(20, .61), bends)
    vessel = f.warp_v(f.noise(5.2, .47), bends)
    pits = smooth(.98, 2.53, -vessel + .44*stripe)
    level = 243 + 4.9*cloud + 5.3*fibre + 2.8*vessel - 31*pits - 8*stripe
    color = np.stack((level+4, level-.5, level-7), axis=-1)
    h = .024*fibre + .011*vessel - .086*pits - .018*stripe
    r = 229 + 4*cloud + 3.9*fibre + 14*pits + 4*stripe
    return color, h, r


def satin(f):
    streak = f.noise(22, .138)
    hair = f.noise(5.3, .104)
    fleck = f.noise(.15)
    c = 249 + 3.56*streak + 3.11*hair + 1.3*fleck
    h = .0082*streak + .0069*hair + .0016*fleck
    r = 225 - 7*streak + 8*hair + 2*fleck
    return c, h, r


def flake(f):
    """Low-amplitude orange peel over a finer, satin metallic base."""
    cloud = f.noise(1.36)
    peel = f.noise(.53)
    fine = f.noise(.11)
    glitter = smooth(.91, 2.34, fine)
    # Keep the chroma editable in the PBR material.
    c = 252 + 2.8*fine
    h = .004*cloud + .0038*peel + .0028*fine
    r = 238 + .52*cloud + .7*peel + 1.45*fine - 6*glitter
    return c, h, r


def rubber(f):
    cast = f.noise(.184)
    fine = f.noise(.083)
    pores = smooth(1.38, 2.88, -cast)
    c = 245 + 3.6*cast + 4.59*fine - 9*pores
    h = .0115*cast + .008*fine - .019*pores
    r = 231 + 5*cast + 7*fine + 10*pores
    return c, h, r


def save(name, f, maps):
    base, height, roughness = maps
    rgb = np.repeat(f.average(base)[:, :, None], 3, axis=2) if base.ndim == 2 else np.stack(
        [f.average(c) for c in np.moveaxis(base, -1, 0)], axis=-1)
    normal = f.normals(height)
    orm = np.full_like(normal, 255)
    orm[:, :, 1] = np.clip(f.average(roughness), 210, 250)
    for suffix, values in [('base.jpg', rgb), ('normal.png', 127.5*(normal+1)), ('orm.png', orm)]:
        if name=='flake' and suffix=='base.jpg':continue
        img = Image.fromarray(np.clip(np.rint(values), 0, 255).astype('uint8'))
        out = OUT / (name+'-'+suffix)
        if suffix == 'base.jpg':
            img.save(out, quality=97 if name == 'perforated' else 93, optimize=True, subsampling=0)
        else:
            img.save(out, compress_level=7)
    print(f'{name:12} sRGB {np.mean(rgb.clip(0,255), axis=(0,1)).round(2)} '
          f' rough {orm[:, :, 1].mean():.2f}, RMS slope {np.sqrt(np.mean(1-normal[:, :, 2]**2)):.4f}')


def main():
    OUT.mkdir(exist_ok=True)
    leather = Field('nappa', 123)
    data = hide(leather)
    save('nappa', leather, data)
    save('perforated', leather, perforate(leather, data))
    for seed, creator in enumerate((felt, ash, satin, rubber, flake), start=124):
        field = Field(creator.__name__, seed)
        save(creator.__name__, field, creator(field))


if __name__ == '__main__':
    main()
