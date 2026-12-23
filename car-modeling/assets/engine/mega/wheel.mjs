import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import bold from 'three/examples/fonts/helvetiker_bold.typeface.json' with {type: 'json'};

// Local coordinates: centered in XY, flat back at z = 0, polished side facing +Z.
// The three facets share a single mesh, so this part can also be used on the hatch.
export function makeLiBadge(width, material) {
  const hook = new THREE.Shape();
  hook.moveTo(-24, 9.5);
  hook.lineTo(-10.3, 9.5);
  hook.lineTo(-6.9, 3.2);
  hook.bezierCurveTo(-5.0, -0.4, -4.2, -0.7, -0.3, -0.7);
  hook.lineTo(2.6, -0.7);
  hook.lineTo(7.4, -9.5);
  hook.lineTo(-4.0, -9.5);
  hook.bezierCurveTo(-12.6, -9.5, -15.5, -6.1, -18.8, -0.1);
  hook.closePath();
  const facet = (x, y) => new THREE.Shape([
    new THREE.Vector2(x, y), new THREE.Vector2(x + 14.7, y),
    new THREE.Vector2(x + 19.5, y - 8.75), new THREE.Vector2(x + 4.8, y - 8.75)
  ]);
  const geo = new THREE.ExtrudeGeometry([hook, facet(-1.0, 9.5), facet(4.5, -0.75)], {
    depth: 0.66, bevelThickness: 0.16, bevelSize: 0.16, bevelSegments: 2, curveSegments: 7
  });
  geo.clearGroups();
  geo.deleteAttribute('uv');
  const size = width / 48.32;
  geo.translate(0, 0, 0.16).scale(size, size, size);
  const part = new THREE.Mesh(mergeVertices(geo, 1e-7), material);
  part.name = 'Li emblem';
  return part;
}

// All profile dimensions below are millimetres. Each strip proceeds outwards
// from the front face, back across the tread, then inwards on the rear face.
const tau = Math.PI * 2;
const polar = (angle, radius, z) => [radius * Math.cos(angle), radius * Math.sin(angle), z];

class Surface {
  positions = [];
  indices = [];

  vertex(x, y, z) {
    this.positions.push(x / 1000, y / 1000, z / 1000);
    return this.positions.length / 3 - 1;
  }

  grid(rows, columns, point, loop = false) {
    const first = this.positions.length / 3;
    const stride = loop ? columns : columns + 1;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < stride; j++) {
        this.vertex(...point(i / rows, j / columns, i, j));
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        const a = first + i * stride + j, b = first + i * stride + (j + 1) % stride;
        this.indices.push(a, a + stride, b, b, a + stride, b + stride);
      }
    }
    return this;
  }

  revolve(profile, divisions = 128) {
    const axis = profile[0][0] === 0 || profile.at(-1)[0] === 0;
    if (!axis) {
      return this.grid(profile.length - 1, divisions, (u, t, i) => polar(tau * t, ...profile[i]), true);
    }
    // A single pole for a closed face prevents zero-area triangles.
    const front = profile[0][0] === 0;
    const part = front ? profile.slice(1) : profile.slice(0, -1);
    const pole = this.vertex(0, 0, profile[front ? 0 : profile.length - 1][1]);
    const start = pole + 1 + (front ? 0 : (part.length - 1) * divisions);
    this.revolve(part, divisions);
    for (let i = 0; i < divisions; i++) {
      const a = start + i, b = start + (i + 1) % divisions;
      if (front) this.indices.push(pole, a, b);
      else this.indices.push(pole, b, a);
    }
    return this;
  }

  mesh(name, material, parent) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
}

const pbr = (name, color, metalness, roughness) =>
  new THREE.MeshStandardMaterial({ name, color, metalness, roughness });

function interpolate(points, t) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    if (t <= x1) return y0 + (y1 - y0) * (t - x0) / (x1 - x0);
  }
  return points.at(-1)[1];
}

const sideWall = [
  [230, 103], [245, 105], [248, 107.2], [249, 109], [250.5, 110],
  [252, 109], [253, 109.4], [260, 113], [269, 116.5], [279, 119.5],
  [290, 121.2], [302, 121.65], [314, 121.45], [328, 120], [338, 117.5],
  [346, 114.5], [354, 110], [361, 104.5], [366, 98], [369.5, 91],
  [372, 83], [373.5, 73], [374.1, 64]
];
const sideDepth = r => interpolate(sideWall, r);
const shoulder = sideWall.slice(-8).reverse().map(([r,z]) => [z,r]);

function makeTyre(wheel) {
  const gutter = (z, r) => [
    [r, z + 6.3], [r - 0.25, z + 5.3], [r - 1.1, z + 4.4], [r - 6.7, z + 3],
    [r - 7.4, z + 2], [r - 7.4, z - 2], [r - 6.7, z - 3], [r - 1.1, z - 4.4],
    [r - 0.25, z - 5.3], [r, z - 6.3]
  ];
  const outside = [...sideWall, ...gutter(55, 374.4), [374.95, 35], ...gutter(18, 375.35)];
  const inside = outside.slice(4).reverse().map(([r,z]) => [r, r === 302 ? -122.5 : -z]);
  new Surface().revolve([...outside, [375.6, 0], ...inside, [230,-103], [230,103]], 112)
    .mesh('Tyre • 245/60 R18', pbr('Wheel_Rubber', 0x1c1d20, 0, 0.76), wheel);

  // Radial sipes follow the curvature of each shoulder. The three tread ribs
  // use shorter staggered strokes, terminating at the four drainage channels.
  const cuts = new Surface();
  const pitches = 72;
  for (let i = 0; i < pitches; i++) {
    const phase = tau * i / pitches;
    for (const side of [-1, 1]) {
      cuts.grid(8, 1, (u, v) => {
        const t = side > 0 ? 1 - u : u, z = 63.5 + 46 * t;
        const a = phase + 0.038 * (1-t)**2 + (v - 0.5) * (0.009 - 0.006 * t);
        return polar(a, interpolate(shoulder, z) + 0.36, side * z);
      });
      cuts.grid(3, 1, (u, v) => {
        const t = side > 0 ? 1 - u : u, z = 25 + 22.8 * t;
        return polar(phase - 0.026 * t + (v - 0.5) * 0.005, 375.6 - 0.95 * t, side * z);
      });
    }
    cuts.grid(2, 1, (u, v) => polar(phase + 0.018 * (u - 0.5) + (v - 0.5) * 0.004,
      375.6 - 0.048 * Math.abs(2 * u - 1), 11.5 - 23 * u));
  }
  cuts.mesh('Sipes', pbr('Wheel_Sipes', 0x090a0c, 0, 0.96), wheel);

  const inlay = new Surface(), ribs = new Surface(), letters = new Surface();
  const font = new Font(bold);
  function legend(text, angle, width, height) {
    const geom = new THREE.ShapeGeometry(font.generateShapes(text, 1), 3);
    geom.computeBoundingBox();
    const bounds = geom.boundingBox, pos = geom.attributes.position;
    const offset = letters.positions.length / 3;
    for (let i = 0; i < pos.count; i++) {
      const y = (pos.getY(i) - bounds.min.y) / (bounds.max.y - bounds.min.y) - 0.5;
      const x = ((pos.getX(i) - bounds.min.x) / (bounds.max.x - bounds.min.x) - 0.5) * width;
      const r = 314 + y * height;
      letters.vertex(...polar(angle - (x + 0.16 * height * y) / 314, r, sideDepth(r) + 0.8833));
    }
    for (const i of geom.index.array) letters.indices.push(i + offset);
    geom.dispose();
  }
  for (let i = 0; i < 2; i++) {
    const half = i * Math.PI;
    inlay.grid(6, 76, (u, v) => {
      const r = 293 + u * 40;
      return polar(half + 0.605 + v * 1.603 - u * 0.056, r, sideDepth(r) + 0.4);
    });
    for (let j = 0; j < 14; j++) {
      const t = j / 14;
      inlay.grid(4, 1, (u, v) => {
        const r = 293 + u * 40;
        const a = half + 0.605 - u * 0.056 - j * 0.034 - 0.003 - (1-v) * (0.029 - t * 0.027);
        return polar(a, r, sideDepth(r) + 0.4);
      });
    }
    legend('MICHELIN', half + 1.666, 182, 20);
    legend(i ? '245/60 R18' : 'e.PRIMACY 2', half + 0.931, 172, 15);
    ribs.grid(4, 1, (u,v) => {
      const r = 293 + u * 40;
      return polar(half + 1.313 - u * 0.056 + v * 0.009, r, sideDepth(r) + 0.65);
    });
  }
  for (let j = 0; j < 432; j++) {
    ribs.grid(1, 1, (u, v) => {
      const r = 334 + u * 7;
      return polar(tau * (j + 0.37 * v) / 432, r, sideDepth(r) + 0.42);
    });
  }
  inlay.mesh('Sidewall band', pbr('Wheel_Inlay', 0x0d0e10, 0, 0.87), wheel);
  ribs.mesh('Moulded ribs', pbr('Wheel_Ribs', 0x242528, 0, 0.78), wheel);
  letters.mesh('Tyre lettering', pbr('Wheel_Letters', 0x2d2f31, 0, 0.78), wheel);
}

function makeDisc(wheel) {
  const lacquer = pbr('Wheel_Lacquer', 0x121418, 0.38, 0.23);
  const black = pbr('Wheel_Recess', 0x08090b, 0.1, 0.46);
  const metal = pbr('Wheel_Aluminium', 0xb8bcc0, 0.83, 0.24);
  const rim = new Surface();
  rim.revolve([
    [43, 83], [211, 83], [219, 91], [225, 102], [228, 103], [230, 105],
    [236, 106.5], [240, 106.5], [242, 105.5], [243, 103], [243, -101],
    [241, -104], [237, -105], [232, -105], [228, -101], [218, 41],
    [211, 47], [84, 47], [80, 45], [76, -49], [74, -52], [0, -52]
  ], 112);
  rim.mesh('Gloss black rim', lacquer, wheel);

  const discProfile = [
    [44, 104], [45.3, 110.5], [46, 111.5], [52.3, 115.5],
    [55, 116.4], [64, 117.2], [88, 118], [115, 117.8], [147, 116.7],
    [179, 114.9], [205, 112.7], [224, 110.6], [227, 109.9],
    [228, 108.5], [228.4, 105.5], [225, 99], [45, 100], [44, 104]
  ];
  new Surface().revolve(discProfile).mesh('18-inch aero cover',
    pbr('Wheel_Disc', 0x767a80, 0.58, 0.33), wheel);

  // Subtle valve-access seam conformed to the shallow crown of the disc.
  const trim = new Surface();
  const path = new THREE.CatmullRomCurve3([
    [-32, 224.2], [-28, 199], [-26, 187], [-23, 182], [-17, 180],
    [0, 180], [17, 180], [23, 182], [26, 187], [28, 199], [32, 224.2]
  ].map(([x,y]) => new THREE.Vector3(x, y, 0)));
  trim.grid(34, 1, (u, v) => {
    const p = path.getPointAt(u), tangent = path.getTangentAt(u);
    const x = p.x - tangent.y * (v - 0.5) * 1.15, y = p.y + tangent.x * (v - 0.5) * 1.15;
    const r = Math.hypot(x,y);
    return polar(Math.atan2(y,x) - 0.14, r, interpolate(discProfile, r) + 0.35);
  });
  for (let j = 0; j < 18; j++) {
    trim.grid(2, 6, (u,v) => polar(tau * (j + 0.8 * v) / 18, 236.1 + u * 3.7, 106.9 - (u - 0.5)**2));
  }
  trim.mesh('Valve cover and vents', black, wheel);

  new Surface().revolve([
    [0, 116.3], [18, 116.1], [21, 115.75], [22, 115], [22.6, 112],
    [23.5, 111.1], [25, 110.8], [42, 110], [44, 110.4], [45.4, 109], [46, 101]
  ], 72).mesh('Gloss centre cap', lacquer, wheel);
  new Surface().revolve([[44.3, 110.2], [44.8, 110.9], [45.5, 110.8], [46, 110.1]], 72)
    .mesh('Polished cap edge', metal, wheel);
  const badge = makeLiBadge(0.033, metal);
  badge.position.z = 0.11622;
  wheel.add(badge);
}

let prototype;
export function makeWheel() {
  if (!prototype) {
    prototype = new THREE.Group();
    prototype.name = '18-inch aero wheel';
    makeTyre(prototype);
    makeDisc(prototype);
  }
  return prototype.clone();
}
