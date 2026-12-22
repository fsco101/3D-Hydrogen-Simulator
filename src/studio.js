// Shared look: studio lighting, clear acrylic, and textures drawn in code.
import * as THREE from 'three';

// Softboxes around a grey room. Glossy parts get their highlights from this.
export function studioEnvironment(renderer) {
  const room = new THREE.Scene();
  const panel = (w, h, power, pos, look = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); room.add(m);
  };
  room.add(new THREE.Mesh(new THREE.BoxGeometry(40, 24, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(0.42), side: THREE.BackSide })));
  panel(17, 9, 7, [-3, 11, 3]);
  panel(4, 15, 6, [-17, 3, 7]);
  panel(3, 13, 4.5, [17, 3, 2]);
  panel(18, 2.2, 3.4, [0, 7, -18]);
  panel(36, 36, 0.12, [0, -11, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(room, 0.012).texture;
  pm.dispose();
  return tex;
}

export const metal = (color, roughness = 0.3) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });
export const plastic = (color, roughness = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness, ...o });

/* Clear acrylic, water and silicone. Ordinary transparency fades the highlights along
   with the surface; here the highlights stay at full strength and edges look denser. */
export function glass({ tint = 0xa3a9aa, opacity = 0.07, edge = 0.5, shine = 0.4, roughness = 0.05, side = THREE.DoubleSide } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: tint, roughness, metalness: 0, transparent: true, opacity, depthWrite: false, side,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6);
      float veil = clamp(diffuseColor.a * (1.0 + rim * ${(edge / Math.max(opacity, 0.01)).toFixed(3)}), 0.0, 0.94);
      float fade = clamp(diffuseColor.a / ${opacity.toFixed(4)}, 0.0, 1.0);
      vec3 gleam = totalSpecular * ${shine.toFixed(3)} * fade;
      gleam /= 1.0 + gleam * 0.9; // stacked walls must not burn out to white
      gl_FragColor = vec4(min(totalDiffuse * 0.62, vec3(0.8)) * veil + gleam, clamp(veil + dot(gleam, vec3(0.28)), 0.0, 0.96));`);
  };
  m.customProgramCacheKey = () => `glass${opacity}/${edge}/${shine}`;
  return m;
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const decal = (w, h, map, o = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, ...o }));

export function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// Flat plate lying in the x-z plane with its top at y = 0.
export function slab(shape, t, bevel = 0.05) {
  return new THREE.ExtrudeGeometry(shape, { depth: t - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, -t + bevel, 0);
}

// Seven-segment digits for the instruments.
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', O: 'abcdef', L: 'fed', ' ': '' };
export function drawDigits(g, text, x, y, h, color) {
  const w = h * 0.52, t = h * 0.105, m = h / 2;
  const bar = { a: [t, 0, w - 2 * t, t], g: [t, m - t / 2, w - 2 * t, t], d: [t, h - t, w - 2 * t, t], f: [0, t, t, m - t * 1.5], b: [w - t, t, t, m - t * 1.5], e: [0, m + t / 2, t, m - t * 1.5], c: [w - t, m + t / 2, t, m - t * 1.5] };
  for (const ch of text) {
    if (ch === '.') { g.fillStyle = color; g.fillRect(x - h * 0.13, y + h - t, t, t); continue; }
    for (const k in bar) { g.fillStyle = SEG[ch]?.includes(k) ? color : 'rgba(255,255,255,.045)'; const [a, b, c, d] = bar[k]; g.fillRect(x + a, y + b, c, d); }
    x += w + h * 0.2;
  }
  return x;
}
