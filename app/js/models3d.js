// 3D models for the story in „Артефакти → Чертежи“: Noah's ark, the tabernacle, Solomon's temple.
// One unit = one cubit. East = +x (both entrances face east), north = -z, south = +z.
// Measures come from the verses (tools/story-data.mjs names them); what the text does not give is an example.
//
// Every thing that can be clicked is a node with userData.id = its id in story.json. Other marks on a node:
//   ex   [x,y,z]  how far the piece moves away while its step is being read (the model „opens“)
//   fade 'name'   part of a wall or roof that is taken away when a step looks inside
//   drop number   from how high it comes down when it appears
//   dot  [x,y,z]  where its marker stands (otherwise in its middle)
import * as T from '../vendor/three/three.module.min.js';

const UB = new T.BoxGeometry(1, 1, 1);
const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------- textures, drawn on the spot
function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  if (repeat) t.repeat.set(...repeat);
  return t;
}
// the same numbers every time, so the model looks the same on every visit
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
function speckle(g, w, h, n, colors, seed, size = 2) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { g.fillStyle = colors[Math.floor(r() * colors.length)]; g.globalAlpha = .1 + r() * .25; g.fillRect(r() * w, r() * h, size * (.5 + r()), size * (.5 + r())); }
  g.globalAlpha = 1;
}
/** A winged figure as a flat pattern – woven or carved; the Bible does not describe its look. */
function wingedMark(g, x, y, s, color) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = color;
  g.beginPath(); g.arc(0, -30, 8, 0, 7); g.fill();
  g.beginPath(); g.moveTo(-9, -20); g.lineTo(9, -20); g.lineTo(14, 34); g.lineTo(-14, 34); g.fill();
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 7, -18); g.quadraticCurveTo(d * 30, -52, d * 46, -44); g.quadraticCurveTo(d * 40, -8, d * 16, 24); g.fill(); }
  g.restore();
}
function palm(g, x, y, s, color) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = color; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 40); g.lineTo(0, -10); g.stroke(); g.lineWidth = 4;
  for (const a of [-2.7, -2.2, -1.57, -.95, -.45]) { g.beginPath(); g.moveTo(0, -10); g.quadraticCurveTo(Math.cos(a) * 22, -10 + Math.sin(a) * 30, Math.cos(a) * 36, -8 + Math.sin(a) * 18); g.stroke(); }
  g.restore();
}
const TEX = {
  cloth: cher => canvasTex(512, 512, (g, w, h) => {
    // blue, purple and scarlet bands with narrow stripes of white linen between them
    const cols = ['#1b2f78', '#4a1c60', '#8a1620', '#1b2f78', '#4a1c60', '#8a1620'], b = w / 6;
    cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * b, 0, b + 1, h); g.fillStyle = '#d9cfb6'; g.fillRect(i * b, 0, 9, h); g.fillStyle = '#b98f3a'; g.fillRect(i * b + 13, 0, 2, h); g.fillRect(i * b + b - 6, 0, 2, h); });
    speckle(g, w, h, 6000, ['#000', '#8a7a9a'], 7, 2);
    if (cher) { for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) wingedMark(g, 48 + c * b, 66 + r * 128 + (c % 2) * 40 - 20, .78, '#c99d3f'); }
    else { g.fillStyle = '#b98f3a'; for (let r = 0; r < 4; r++) { g.fillRect(0, 30 + r * 128, w, 3); g.fillRect(0, 40 + r * 128, w, 2); for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(48 + c * b, 94 + r * 128, 11, 0, 7); g.fill(); } } }
  }),
  linen: () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f3eee0'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, ['#cbbf9f', '#fff'], 3, 2); g.strokeStyle = 'rgba(150,135,100,.22)'; for (let i = 0; i < w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } }),
  hair: (base, dark, light, seed) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed); for (let i = 0; i < 2600; i++) { g.strokeStyle = r() > .5 ? dark : light; g.globalAlpha = .25; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 6 - 3, y + 8 + r() * 10); g.stroke(); } g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }),
  wood: (base, dark, seed) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed); g.strokeStyle = dark; for (let i = 0; i < 70; i++) { g.globalAlpha = .12 + r() * .3; g.lineWidth = .6 + r() * 1.8; const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + r() * 10 - 5, w * 2 / 3, y + r() * 10 - 5, w, y); g.stroke(); } g.globalAlpha = 1; }),
  sand: () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d6b98a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 16000, ['#a5854f', '#f0dcb4', '#8d7043'], 11, 3); }, { repeat: [14, 14] }),
  blocks: (base, seed, rows = 4) => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, 7000, ['#8f836a', '#fffaf0', '#b5a888'], seed, 3);
    g.strokeStyle = 'rgba(80,66,40,.55)'; g.lineWidth = 3; const bh = h / rows;
    for (let r = 0; r < rows; r++) { g.beginPath(); g.moveTo(0, r * bh); g.lineTo(w, r * bh); g.stroke(); for (let x = (r % 2) * 64; x <= w; x += 128) { g.beginPath(); g.moveTo(x, r * bh); g.lineTo(x, (r + 1) * bh); g.stroke(); } }
  }),
  carved: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); const dark = 'rgba(120,70,0,.62)';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { ((r + c) % 2 ? palm : wingedMark)(g, 128 + c * 256, 128 + r * 256, 2, dark); }
    g.strokeStyle = dark; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    for (let i = 0; i < 8; i++) for (const y of [16, 496, 256]) { g.fillStyle = dark; g.beginPath(); g.arc(32 + i * 64, y, 8, 0, 7); g.fill(); }
  }),
  puff: () => canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.38)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }),
  disc: () => canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(128, 128, 60, 128, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, { srgb: false }),
};

export function buildWorlds() {
  const metal = (color, rough = .3) => new T.MeshStandardMaterial({ color, metalness: 1, roughness: rough });
  const plain = (color, rough = .85, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...more });
  const cloth = (map, rx, ry, more = {}) => { const t = map.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return plain('#ffffff', .95, { map: t, side: T.DoubleSide, ...more }); };
  const X = { cher: TEX.cloth(true), band: TEX.cloth(false), linen: TEX.linen(), goat: TEX.hair('#4d3a2b', '#241a12', '#7d6248', 5), ram: TEX.hair('#a3271f', '#5c120d', '#d0564a', 9), tahash: TEX.hair('#5b6470', '#2f363f', '#8d97a3', 13),
    acacia: TEX.wood('#a9713f', '#5a3416', 17), cedar: TEX.wood('#9c5530', '#54260f', 19), gopher: TEX.wood('#8d6439', '#4a2f15', 23), stone: TEX.blocks('#e6dcc4', 29), pave: TEX.blocks('#cfc3a6', 31, 2), carved: TEX.carved(), puff: TEX.puff(), sand: TEX.sand(), disc: TEX.disc() };
  const M = {
    gold: metal('#f7cd68', .26), goldSoft: metal('#efc566', .42), silver: metal('#dfe4ea', .28), bronze: metal('#ab7a45', .36), bronzeDark: metal('#7d5a35', .45), polished: metal('#c99a5e', .2),
    wood: plain('#ffffff', .8, { map: X.acacia }), cedar: plain('#ffffff', .75, { map: X.cedar }), gopher: plain('#ffffff', .85, { map: X.gopher }), gopherIn: plain('#d9b98c', .9, { map: X.gopher }),
    white: plain('#f4efe2', .95, { side: T.DoubleSide }), blue: plain('#2446b4', .9, { side: T.DoubleSide }), purple: plain('#6f2c8c', .9), red: plain('#b4232e', .9), skin: plain('#b98259', .8), hair: plain('#4a4038', .95),
    bread: plain('#c98f4b', .9), oil: plain('#d9b23a', .25), water: plain('#5aa7c7', .08, { metalness: .1 }), flame: new T.MeshBasicMaterial({ color: '#ffb52e', toneMapped: false }), ember: new T.MeshBasicMaterial({ color: '#f0591a', toneMapped: false }), onyx: plain('#1d1b22', .15), dark: plain('#1c1712', .95),
    stone: plain('#ffffff', .9, { map: X.stone }), pave: plain('#ffffff', .95, { map: X.pave }), stonePlain: plain('#ddd2b8', .9), tablet: plain('#b9b4a8', .8), rope: plain('#a58d63', .95), clay: plain('#a65f3a', .85), leaf: plain('#5f8a3a', .8), blossom: plain('#f6e3ea', .8),
  };
  const carvedGold = (rx, ry) => { const t = X.carved.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return new T.MeshStandardMaterial({ color: '#f0bb48', metalness: .85, roughness: .38, map: t, side: T.DoubleSide }); };

  // ---------- pieces; y is always the bottom of the piece
  const grp = (...kids) => { const g = new T.Group(); for (const k of kids) if (k) g.add(k); return g; };
  const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); if (ry) o.rotation.y = ry; return o; };
  const box = (m, w, h, d, x = 0, y = 0, z = 0) => { const o = new T.Mesh(UB, m); o.scale.set(w, h, d); o.position.set(x, y + h / 2, z); return o; };
  const cyl = (m, r1, r0, h, x = 0, y = 0, z = 0, seg = 20) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r0, h, seg), m); o.position.set(x, y + h / 2, z); return o; };
  const ball = (m, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 14) => { const o = new T.Mesh(new T.SphereGeometry(r, seg, Math.round(seg * .7)), m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); return o; };
  const lathe = (m, pts, x = 0, y = 0, z = 0, seg = 28) => { const o = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), m); o.position.set(x, y, z); return o; };
  const rod = (m, a, b, r, seg = 10) => { const A = V(...a), B = V(...b), o = new T.Mesh(new T.CylinderGeometry(r, r, A.distanceTo(B), seg), m); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); return o; };
  const ring = (m, R, r, x, y, z, rx = 0, ry = 0) => { const o = new T.Mesh(new T.TorusGeometry(R, r, 8, 18), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); return o; };
  const tube = (m, pts, r, seg = 24) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, 8), m);
  /** hanging cloth, w wide and h high, in the x-y plane, with folds */
  const drapery = (m, w, h, folds = Math.max(4, Math.round(w / 1.2)), depth = .16) => {
    const g = new T.PlaneGeometry(w, h, folds * 6, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + .5) * folds * Math.PI * 2) * depth);
    g.computeVertexNormals(); g.translate(0, h / 2, 0);
    return new T.Mesh(g, m);
  };
  /** flat cloth, lying (up) or standing; the pattern keeps its size: one repeat every `tile` cubits */
  const sheet = (m, w, h, x, y, z, { up = false, ry = 0, tile = 10 } = {}) => {
    const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / tile, u.getY(i) * h / tile);
    if (up) g.rotateX(-Math.PI / 2); else g.translate(0, h / 2, 0);
    return at(new T.Mesh(g, m), x, y, z, ry);
  };
  /** gives every copy its own slightly lighter or darker shade, so that single boards can be told apart */
  const shades = (o, seed, by = .16) => { const r = rng(seed), c = new T.Color(); for (let i = 0; i < o.count; i++) o.setColorAt(i, c.setScalar(1 - by * r())); return o; };
  /** many copies of one shape: list of [x,y,z, sx,sy,sz, ry] */
  const many = (m, geo, list) => {
    const o = new T.InstancedMesh(geo, m, list.length), d = new T.Object3D();
    list.forEach((q, i) => { d.position.set(q[0], q[1], q[2]); d.scale.set(q[3] ?? 1, q[4] ?? 1, q[5] ?? 1); d.rotation.set(0, q[6] || 0, 0); d.updateMatrix(); o.setMatrixAt(i, d.matrix); });
    o.computeBoundingSphere();
    return o;
  };

  // ---------- registry
  const nodes = [];
  /** joins the plain meshes under a node into one mesh per material */
  function bake(node) {
    node.updateMatrixWorld(true);
    const inv = node.matrixWorld.clone().invert(), by = new Map(), keep = [];
    (function walk(o) {
      for (const c of o.children) {
        if (c.userData.id || c.isInstancedMesh || c.isSprite || c.isLight) { keep.push(c); continue; }
        if (c.isMesh) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }
        walk(c);
      }
    })(node);
    for (const k of keep) if (k.parent !== node) node.attach(k);
    for (const c of [...node.children]) if (!keep.includes(c)) node.remove(c);
    for (const [m, list] of by) {
      const pos = [], nor = [], uv = [];
      for (const o of list) {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
        for (const [a, out] of [['position', pos], ['normal', nor], ['uv', uv]]) { const src = g.attributes[a].array; for (let i = 0; i < src.length; i++) out.push(src[i]); }
        g.dispose();
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      node.add(new T.Mesh(g, m));
    }
    return node;
  }
  /** makes a node clickable under this id; inner clickable pieces must be made first */
  function item(id, node, opt = {}) {
    if (!node.isGroup) node = grp(node);
    bake(node);
    node.userData = { ...node.userData, id, ...opt };
    // its own materials, so that it can light up and fade alone
    for (const c of node.children) if (c.material && !c.userData.id) { c.material = c.material.clone(); c.castShadow = c.receiveShadow = !c.isSprite && !c.material.isMeshBasicMaterial; }
    nodes.push(node);
    return node;
  }
  const person = (robe = '#8c6d4b') => { const m = plain(robe, .9); return grp(lathe(m, [[0, 0], [.72, 0], [.62, 1.4], [.42, 2.7], [.5, 3.1], [.18, 3.35]]), ball(M.skin, .32, 0, 3.62, 0, .9, 1.1, .95), ball(M.hair, .33, 0, 3.72, -.05, .95, 1, .95), rod(m, [-.42, 3, 0], [-.68, 1.75, .12], .14), rod(m, [.42, 3, 0], [.68, 1.75, .12], .14)); };
  const ground = (R, m = plain('#ffffff', 1, { map: X.sand, alphaMap: X.disc, transparent: true })) => { const o = new T.Mesh(new T.CircleGeometry(R, 64), m); o.rotation.x = -Math.PI / 2; o.position.y = -.02; o.receiveShadow = true; o.renderOrder = -1; return o; };

  // =====================================================================
  // Noah's ark: 300 x 50 x 30 cubits, drawn at 1/5
  const noah = grp(ground(95));
  {
    const a = new T.Group();
    const L = 300, W = 50, H = 30, t = 1.6;
    a.add(box(M.gopher, L, t, W, 0, 0, 0), box(M.gopher, L, H, t, 0, 0, -W / 2), box(M.gopher, t, H, W, -L / 2, 0, 0), box(M.gopher, t, H, W, L / 2, 0, 0));
    for (const y of [10, 20]) a.add(box(M.gopherIn, L - 2, .9, W - 2, 0, y, 0));
    a.add(box(M.gopher, L, t, 17, 0, H, -16.5), box(M.gopher, L, t, 17, 0, H, 16.5));
    a.add(box(M.gopher, 72, H, t, 0, 0, W / 2), box(M.gopher, 18, H, t, -141, 0, W / 2), box(M.gopher, 18, H, t, 141, 0, W / 2));
    for (const s of [-1, 1]) for (const y of [0, 10, 20]) a.add(box(M.gopher, 96, 1.5, t, s * 84, y, W / 2));
    for (let i = -11; i <= 11; i++) a.add(box(M.gopher, 1.4, H, 1.4, i * 13, 0, -W / 2 - 1));
    const rooms = new T.Group();
    for (const y of [1, 10.9, 20.9]) { for (let i = -11; i <= 11; i++) rooms.add(box(M.gopherIn, .8, 8.6, W - 6, i * 12.6, y, 0)); rooms.add(box(M.gopherIn, L - 4, 8.6, .8, 0, y, -4)); }
    a.add(item('ark-rooms', rooms));
    const win = grp(box(M.gopher, L, .8, 18, 0, H + 3.4, 0), box(M.dark, L - 6, 1.6, 14, 0, H + 1.2, 0));
    for (let i = -10; i <= 10; i++) win.add(box(M.gopher, 1, 2.2, 15, i * 14, H + 1.3, 0));
    a.add(item('ark-window', win, { ex: [0, 9, 0] }));
    const door = grp(box(M.dark, 15, 13, .6, 0, 1.6, W / 2 + .8), box(M.gopherIn, 1.6, 15, 2, -8.4, 1, W / 2 + .8), box(M.gopherIn, 1.6, 15, 2, 8.4, 1, W / 2 + .8), box(M.gopherIn, 18.4, 1.6, 2, 0, 15, W / 2 + .8));
    const ramp = box(M.gopherIn, 14, .8, 26, 0, 0, 0); ramp.position.set(0, .9, W / 2 + 13.6); ramp.rotation.x = .07; door.add(ramp);
    a.add(item('ark-door', door, { ex: [0, 0, 6] }));
    a.scale.setScalar(.2);
    noah.add(item('noah-ark', a, { drop: 0 }));
    const p = person(); p.scale.setScalar(.2); noah.add(at(p, 3.4, 0, 9.4));
    p.userData.tip = 'Човек – за сравнение';
  }

  // =====================================================================
  // things used in both places
  function arkOfCovenant(ids, poleLen = 6) {
    // the long side (2,5) stands north–south, so the poles point east–west, toward the veil (1 Kings 8:8)
    const g = new T.Group(), y0 = .35;
    for (const s of [-1, 1]) g.add(box(M.gold, .09, 1.5, 2.5, s * .7, y0, 0), box(M.gold, 1.5, 1.5, .09, 0, y0, s * 1.2));
    g.add(box(M.goldSoft, 1.4, .08, 2.4, 0, y0, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.add(box(M.gold, .2, .35, .2, sx * .62, 0, sz * 1.12), ring(M.gold, .14, .035, sx * .5, y0 + .28, sz * 1.36, 0, Math.PI / 2)); }
    for (const s of [-1, 1]) { g.add(box(M.gold, .16, .14, 2.66, s * .74, y0 + 1.4, 0), box(M.gold, 1.62, .14, .16, 0, y0 + 1.4, s * 1.26)); }
    const poles = grp(rod(M.gold, [-poleLen / 2, y0 + .28, 1.36], [poleLen / 2, y0 + .28, 1.36], .085), rod(M.gold, [-poleLen / 2, y0 + .28, -1.36], [poleLen / 2, y0 + .28, -1.36], .085));
    if (ids.poles) g.add(item(ids.poles, poles)); else g.add(poles);
    const tabs = new T.Group();
    for (const s of [-1, 1]) { const sh = new T.Shape(); sh.moveTo(-.36, 0); sh.lineTo(.36, 0); sh.lineTo(.36, .75); sh.absarc(0, .75, .36, 0, Math.PI); const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: false }), M.tablet); m.rotation.y = Math.PI / 2; m.position.set(-.05, y0 + .1, s * .48); tabs.add(m); for (let i = 0; i < 5; i++) tabs.add(box(M.dark, .012, .03, .44, .057, y0 + .3 + i * .15, s * .48)); }
    if (ids.tablets) g.add(item(ids.tablets, tabs, { ex: [0, .75, 0] })); else g.add(tabs);
    const cher = new T.Group();
    for (const s of [-1, 1]) {
      const c = grp(lathe(M.gold, [[0, 0], [.2, 0], [.17, .3], [.11, .62], [.13, .72], [0, .78]]), ball(M.gold, .105, 0, .86, 0));
      for (const w of [-1, 1]) c.add(at(wing(1.2, .55), w * .09, .6, -.02, -Math.PI / 2 + w * .3));   // forward and a little apart, over the lid
      c.position.set(0, y0 + 1.62, s * 1.02); c.rotation.y = s > 0 ? Math.PI : 0; cher.add(c);
    }
    const lid = grp(box(M.gold, 1.5, .1, 2.5, 0, y0 + 1.52, 0));
    if (ids.cherubim) lid.add(item(ids.cherubim, cher, { ex: [0, .5, 0] })); else lid.add(cher);
    if (ids.seat) g.add(item(ids.seat, lid, { ex: [0, 1.5, 0] })); else g.add(lid);
    return g;
  }
  /** a wing: long along +x, rising, flat in x-y */
  function wing(len, h, m = M.gold, rise = .42) {
    const g = new T.Group(), n = 7;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), l = len * (1 - k * .5), o = ball(m, .5, 0, 0, 0, l, h * .3, h * .1, 10);
      const holder = grp(o); o.position.set(l * .48, 0, 0); holder.rotation.z = rise - k * .95; holder.position.set(k * .05 * len, h * (.1 - k * .12), i * h * .012); g.add(holder);
    }
    return g;
  }
  function lampstandModel(ids = {}) {
    const g = new T.Group(), H = 3, y1 = 2.62;
    g.add(lathe(M.gold, [[0, 0], [.62, 0], [.62, .1], [.42, .18], [.3, .34], [.12, .46], [.085, .5], [.085, y1]]));
    const cup = (x, y) => g.add(lathe(M.gold, [[.05, -.09], [.13, -.01], [.09, .02], [.15, .1]], x, y, 0, 12), ball(M.gold, .085, x, y - .13, 0, 1, .8, 1, 10));
    for (let i = 0; i < 3; i++) {
      const R = .42 + i * .42, yc = y1 - .02;
      for (const s of [-1, 1]) {
        const pts = []; for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + k / 10 * Math.PI / 2; pts.push([s * Math.cos(a) * R, yc + Math.sin(a) * R, 0]); }
        g.add(tube(M.gold, pts, .055, 20));
        for (const k of [4, 6.5, 9]) { const a = -Math.PI / 2 + k / 10 * Math.PI / 2; cup(s * Math.cos(a) * R, yc + Math.sin(a) * R + .04); }
      }
      g.add(ball(M.gold, .13, 0, yc - R, 0, 1, .8, 1, 12));
    }
    for (const y of [.75, 1.15, 1.6, 2.05]) cup(0, y);
    const lamps = new T.Group();
    for (let i = -3; i <= 3; i++) lamps.add(lathe(M.gold, [[0, 0], [.1, 0], [.17, .1], [.13, .12], [0, .08]], i * .42, y1, 0, 14), ball(M.flame, .055, i * .42, y1 + .22, 0, 1, 2, 1, 8));
    if (ids.lamps) g.add(item(ids.lamps, lamps, { ex: [0, .28, 0] })); else g.add(lamps);
    g.userData.h = H;
    return g;
  }
  function tableModel(ids = {}, dishes = true) {
    const g = grp(box(M.gold, 2, .1, 1, 0, 1.4, 0), box(M.gold, 1.86, .17, .06, 0, 1.14, .43), box(M.gold, 1.86, .17, .06, 0, 1.14, -.43), box(M.gold, .06, .17, .86, .93, 1.14, 0), box(M.gold, .06, .17, .86, -.93, 1.14, 0));
    for (const s of [-1, 1]) { g.add(box(M.gold, 2.06, .07, .05, 0, 1.48, s * .5), box(M.gold, .05, .07, 1.02, s * 1.01, 1.48, 0), rod(M.gold, [-1.7, 1.02, s * .6], [1.7, 1.02, s * .6], .055)); for (const q of [-1, 1]) g.add(box(M.gold, .12, 1.4, .12, s * .9, 0, q * .42), ring(M.gold, .1, .025, s * .9, 1.02, q * .56, 0, Math.PI / 2)); }
    if (dishes) {
      const bread = new T.Group();
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) bread.add(cyl(M.bread, .34, .36, .085, s * .55, 1.54 + i * .095, 0, 22));
      g.add(ids.bread ? item(ids.bread, bread, { ex: [0, .25, 0] }) : bread);
    }
    return g;
  }
  const goldAltar = () => { const g = grp(box(M.gold, .92, 1.86, .92, 0, 0, 0), box(M.gold, 1, .12, 1, 0, 0, 0), box(M.gold, 1, .14, 1, 0, 1.72, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const h = cyl(M.gold, .015, .1, .26, sx * .42, 1.84, sz * .42, 8); g.add(h); } for (const s of [-1, 1]) g.add(rod(M.gold, [-1.4, 1.45, s * .56], [1.4, 1.45, s * .56], .055), ring(M.gold, .09, .022, 0, 1.45, s * .53, 0, Math.PI / 2)); return g; };
  const smoke = (n, h, r, color = '#ffffff', op = .3) => { const g = new T.Group(); for (let i = 0; i < n; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: X.puff, color, transparent: true, opacity: op * (1 - i / n * .6), depthWrite: false })); s.scale.setScalar(r * (.5 + i / n * 1.1)); s.position.set(Math.sin(i * 1.7) * r * .14, i / n * h, Math.cos(i * 1.3) * r * .14); s.userData.drift = i; g.add(s); } return g; };
  const bowl = (m, r, h) => lathe(m, [[0, 0], [r * .45, 0], [r * .8, h * .45], [r, h], [r * .9, h], [r * .7, h * .5], [r * .35, h * .16], [0, h * .16]], 0, 0, 0, 22);
  const shovel = (m, k = 1) => { const g = grp(rod(m, [0, .06, 0], [1.5, .06, 0], .045), box(m, .6, .05, .5, 1.75, .02, 0), box(m, .6, .16, .04, 1.75, .04, .24), box(m, .6, .16, .04, 1.75, .04, -.24), box(m, .04, .16, .5, 1.47, .04, 0)); g.scale.setScalar(k); return g; };
  const pan = (m, k = 1) => { const g = grp(bowl(m, .36, .2), rod(m, [.3, .14, 0], [1.05, .2, 0], .04)); g.scale.setScalar(k); return g; };
  const row = (n, f) => { const g = new T.Group(); for (let i = 0; i < n; i++) g.add(f(i)); return g; };

  // =====================================================================
  // The tabernacle. The entrance of the tent is at x = 0, the back wall at x = -30.
  const tab = grp(ground(170));
  {
    // sockets and boards
    const wall = { south: [], north: [], west: [] };
    for (let i = 0; i < 20; i++) { wall.south.push([-.75 - i * 1.5, 5.25, 0]); wall.north.push([-.75 - i * 1.5, -5.25, 0]); }
    for (let i = 0; i < 8; i++) wall.west.push([-30.25, -5.25 + i * 1.5, 1]);
    for (const [side, list] of Object.entries(wall)) {
      const fade = side === 'south' ? 'south' : undefined;
      tab.add(item('sockets', grp(many(M.silver, UB, list.flatMap(([x, z, w]) => [-.36, .36].map(d => [w ? x : x + d, .12, w ? z + d : z, w ? .95 : .64, .56, w ? .64 : .95])))), { drop: 3, fade }));
      tab.add(item('boards', grp(shades(many(M.gold, UB, list.map(([x, z, w]) => [x, 5.35, z, w ? .5 : 1.39, 10, w ? 1.39 : .5])), 51 + list.length, .3)), { drop: 9, fade }));
      const b = new T.Group(), rings = [];
      for (const [i, y] of [1.6, 3.5, 5.35, 7.2, 9.1].entries()) {
        if (side === 'west') { b.add(rod(M.goldSoft, [-30.68, y, i === 2 ? -6 : -5.2], [-30.68, y, i === 2 ? 6 : 5.2], .16)); for (const [, z] of list) rings.push([-30.66, y, z, 1, 1, 1, 0]); }
        else { const z = side === 'south' ? 5.68 : -5.68; b.add(rod(M.goldSoft, [i === 2 ? 0 : -1, y, z], [i === 2 ? -30.4 : -29, y, z], .16)); for (const [x] of list) rings.push([x, y, z, 1, 1, 1, Math.PI / 2]); }
      }
      b.add(many(M.gold, new T.TorusGeometry(.22, .05, 6, 14), rings));
      tab.add(item('bars', b, { drop: 4, fade }));
    }
    // the four layers of the roof: how far each reaches down the sides and the back
    const layer = (id, m, o, down, back, front, opt) => {
      const y = 10.42 + o, half = 5.85 + o, len = 30.9 + o + front, x0 = front, g = new T.Group();
      const cx = x0 - len / 2;
      g.add(sheet(m, len, half * 2, cx, y + .05, 0, { up: true }));
      for (const s of [-1, 1]) g.add(sheet(m, len, down, cx, y - down, s * half));
      if (back) g.add(sheet(m, half * 2, back, x0 - len, y - back, 0, { ry: Math.PI / 2 }));
      tab.add(item(id, g, { drop: 8, fade: 'cover', ...opt }));
    };
    layer('linen', cloth(X.cher, 1, 1), 0, 8.4, 9.6, 0, { ex: [0, 1.2, 0] });
    tab.add(item('clasps', grp(many(M.gold, UB, Array.from({ length: 50 }, (_, i) => [-20, 10.62, -5.7 + i * 11.4 / 49, .34, .1, .12]))), { drop: 8, fade: 'cover', ex: [0, 1.7, 0] }));
    layer('goat', cloth(X.goat, 1, 1), .22, 9.5, 10, .5, { ex: [0, 1.4, 0] });
    tab.add(item('goat', grp(box(cloth(X.goat, 2, 1), .5, 2, 12.4, .75, 8.7, 0)), { drop: 8, fade: 'cover', ex: [0, 1.4, 0] }));
    const skins = (id, m, o, ex) => { const y = 10.42 + o, half = 5.85 + o, g = new T.Group(); g.add(sheet(m, 31.8, half * 2, -15.3, y + .06, 0, { up: true, tile: 8 })); for (const s of [-1, 1]) g.add(sheet(m, 31.8, 9.7, -15.3, y - 9.7, s * half, { tile: 8 })); g.add(sheet(m, half * 2, 9.7, -31.2 - o * .2, y - 9.7, 0, { ry: Math.PI / 2, tile: 8 })); tab.add(item(id, g, { drop: 9, fade: 'cover', ex })); };
    skins('ram-skins', cloth(X.ram, 1, 1), .46, [0, 2.2, 0]);
    skins('tahash', cloth(X.tahash, 1, 1), .7, [0, 5.4, 0]);

    // the Most Holy Place
    const ark = item('covenant-ark', arkOfCovenant({ poles: 'ark-poles', tablets: 'tablets', seat: 'mercy-seat', cherubim: 'cherubim' }), { drop: 5 });
    tab.add(at(ark, -25, .02, 0));
    tab.add(at(item('manna', lathe(M.gold, [[0, 0], [.16, 0], [.3, .28], [.24, .55], [.12, .66], [.16, .8], [.12, .8], [0, .6]]), { drop: 4 }), -23.4, .02, 2.6));
    const rodA = grp(rod(M.wood, [0, 0, 0], [0, 3.4, 0], .06)); for (let i = 0; i < 9; i++) { const y = 1.7 + i * .19, a = i * 2.1; rodA.add(ball(M.leaf, .1, Math.cos(a) * .15, y, Math.sin(a) * .15, 1.3, .5, .8, 8), ball(i % 2 ? M.blossom : M.bread, .075, Math.cos(a + 1) * .12, y + .08, Math.sin(a + 1) * .12, 1, 1, 1, 8)); }
    rodA.rotation.x = .12; tab.add(at(item('rod', grp(rodA), { drop: 4 }), -23.4, 0, -2.9));

    // the veil under the clasps, 20 cubits from the entrance
    const veil = grp(at(drapery(cloth(X.cher, 1, 1), 10, 10), -19.55, .3, 0, Math.PI / 2), rod(M.gold, [-19.7, 10.3, -5], [-19.7, 10.3, 5], .07));
    for (const z of [-3.9, -1.3, 1.3, 3.9]) veil.add(cyl(M.gold, .28, .28, 9.9, -20.05, .4, z), box(M.silver, .9, .5, .9, -20.05, 0, z));
    tab.add(item('veil', veil, { drop: 9, fade: 'veil' }));

    // the Holy Place
    const table = grp(tableModel({ bread: 'bread' }));
    const small = (id, g, ex) => table.add(item(id, g, { ex }));
    small('dishes', grp(at(bowl(M.gold, .44, .07), -.55, 1.5, 0), at(bowl(M.gold, .44, .07), .55, 1.5, 0)), [0, 0, 1.05]);
    small('spoons', grp(at(pan(M.gold, .42), -.55, 2.12, 0), at(pan(M.gold, .42), .55, 2.12, 0)), [0, .75, 0]);
    const jar = (m, k) => { const j = grp(lathe(m, [[0, 0], [.1, 0], [.2, .2], [.17, .4], [.08, .5], [.11, .62], [.08, .62]]), ring(m, .11, .022, .2, .4, 0)); j.scale.setScalar(k); return j; };
    small('jars', grp(at(jar(M.gold, .8), 0, 1.5, -.28), at(jar(M.gold, .8), 0, 1.5, -.02)), [0, .55, -.1]);
    small('bowls', grp(at(bowl(M.gold, .14, .12), -.02, 1.5, .28), at(bowl(M.gold, .14, .12), -.02, 1.62, .28)), [0, .1, .75]);
    tab.add(at(item('showbread-table', table, { drop: 5 }), -12, .02, -3.6));

    const stand = grp(lampstandModel({ lamps: 'lamps' }));
    const tongs = grp(rod(M.gold, [0, 0, 0], [.55, 0, .1], .025), rod(M.gold, [0, 0, .2], [.55, 0, .1], .025), rod(M.gold, [.55, 0, .1], [.75, 0, .04], .025), rod(M.gold, [.55, 0, .1], [.75, 0, .16], .025));
    stand.add(at(item('snuffers', tongs, { ex: [0, .3, 0] }), -1.9, .32, .4), at(item('snuff-dishes', row(2, i => at(bowl(M.gold, .2, .1), i * .5, 0, 0)), { ex: [0, .15, 0] }), 1.2, .3, .55));
    stand.add(at(item('lamp-oil', grp(lathe(M.clay, [[0, 0], [.16, 0], [.34, .35], [.28, .7], [.12, .82], [.15, .98], [.1, .98]]), cyl(M.oil, .1, .1, .02, 0, .94, 0, 14)), {}), 1.95, .3, .2));
    stand.add(box(M.wood, 4.8, .28, 1.5, 0, 0, .15));
    tab.add(at(item('lampstand', stand, { drop: 5 }), -12, .02, 3.3));

    const ga = goldAltar();
    ga.add(item('incense', grp(at(bowl(M.gold, .3, .12), 0, 1.87, 0), ball(M.ember, .16, 0, 1.96, 0, 1, .4, 1), at(smoke(9, 3.6, .9), 0, 2.1, 0)), { live: true }));
    tab.add(at(item('incense-altar', ga, { drop: 5 }), -17.6, .02, 0));

    const screen = grp(at(drapery(cloth(X.band, 1, 1), 10.2, 10), .45, .3, 0, Math.PI / 2), rod(M.gold, [.3, 10.3, -5.1], [.3, 10.3, 5.1], .07));
    for (const z of [-4.7, -2.35, 0, 2.35, 4.7]) screen.add(cyl(M.gold, .26, .26, 9.9, 0, .4, z), box(M.bronze, .85, .5, .85, 0, 0, z));
    tab.add(item('door-screen', screen, { drop: 9, fade: 'screen' }));

    // the court
    const al = new T.Group();
    for (const s of [-1, 1]) al.add(box(M.bronze, .3, 3, 5, s * 2.35, 0, 0), box(M.bronze, 5, 3, .3, 0, 0, s * 2.35), box(M.bronze, .5, .16, 5.7, s * 2.6, 1.5, 0), box(M.bronze, 5.7, .16, .5, 0, 1.5, s * 2.6));
    al.add(box(M.dark, 4.5, .1, 4.5, 0, 2.1, 0));
    for (let i = 0; i < 4; i++) al.add(rod(M.wood, [-1.7, 2.32 + (i % 2) * .26, -1.2 + i * .8], [1.7, 2.32 + (i % 2) * .26, -1.2 + i * .8], .15), rod(M.wood, [-1.2 + i * .8, 2.58, -1.6], [-1.2 + i * .8, 2.58, 1.6], .13));
    al.add(ball(M.ember, .9, 0, 2.5, 0, 1.3, .35, 1.2), at(smoke(9, 8, 3, '#d8d2c8', .34), 0, 3.2, 0));
    for (const [x, z, h] of [[0, 0, 1.5], [.7, .4, 1], [-.7, -.3, 1.15], [.2, -.8, .9], [-.4, .8, .95]]) al.add(cyl(M.flame, .01, .3, h, x, 2.6, z, 8));
    const horns = new T.Group(); for (const sx of [-1, 1]) for (const sz of [-1, 1]) horns.add(cyl(M.bronze, .04, .38, .95, sx * 2.25, 2.98, sz * 2.25, 12));
    al.add(item('altar-horns', horns, { ex: [0, .7, 0] }));
    const net = new T.Group(); for (let i = -7; i <= 7; i++) { net.add(box(M.polished, 4.9, .06, .06, 0, 1.42, i * .33), box(M.polished, .06, .06, 4.9, i * .33, 1.42, 0)); } for (const s of [-1, 1]) for (const q of [-1, 1]) net.add(ring(M.polished, .24, .06, s * 2.1, 1.3, q * 2.72, 0, Math.PI / 2));
    for (const s of [-1, 1]) for (let i = -7; i <= 7; i++) net.add(box(M.polished, .05, 1.4, .05, i * .33, .05, s * 2.56));
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) net.add(box(M.polished, 4.8, .05, .05, 0, .12 + j * .36, s * 2.56));
    al.add(item('grate', net, { ex: [0, 0, 1.6] }));
    al.add(item('altar-poles', grp(rod(M.bronze, [-5, 1.3, 2.86], [5, 1.3, 2.86], .13), rod(M.bronze, [-5, 1.3, -2.86], [5, 1.3, -2.86], .13)), { ex: [0, 0, 0] }));
    const tool = (id, g, x, z, ry = 0) => al.add(at(item(id, g, { ex: [0, .25, 0] }), x, .02, z, ry));
    tool('pots', row(2, i => at(lathe(M.bronze, [[0, 0], [.4, 0], [.62, .35], [.56, .8], [.62, .92], [.5, .92], [.46, .75], [0, .15]]), i * 1.5, 0, 0)), -4.8, 5.4);
    tool('shovels', row(2, i => at(shovel(M.bronze), 0, 0, i * .8)), -1.9, 5.2);
    tool('basins', row(3, i => at(bowl(M.bronze, .42, .32), i * 1, 0, 0)), 1.5, 5.5);
    const fork = grp(rod(M.bronze, [0, .06, 0], [1.7, .06, 0], .045), rod(M.bronze, [1.7, .06, -.24], [1.7, .06, .24], .04)); for (const z of [-.24, 0, .24]) fork.add(rod(M.bronze, [1.7, .06, z], [2.2, .08, z], .032));
    tool('forks', row(2, i => at(fork.clone(), 0, 0, i * .7)), 4.4, 4.2);
    tool('firepans', row(2, i => at(pan(M.bronze, 1.1), 0, 0, i * .95)), 4.6, 1.4 - 3.4);
    tab.add(at(item('altar', al, { drop: 6, live: true }), 27, 0, 0));

    const lv = grp(at(lathe(M.polished, [[0, 1.1], [.35, 1.1], [.9, 1.45], [1.35, 2.2], [1.42, 2.5], [1.32, 2.5], [1.2, 2.15], [0, 1.6]]), 0, 0, 0), cyl(M.water, 1.27, 1.27, .03, 0, 2.3, 0, 32));
    lv.add(item('laver-base', lathe(M.bronze, [[0, 0], [1.2, 0], [1.2, .2], [.75, .35], [.32, .55], [.28, 1], [.45, 1.15], [0, 1.15]]), { ex: [0, 0, 0] }));
    tab.add(at(item('laver', lv, { drop: 5 }), 11, 0, 0));

    const posts = [], hooks = [], feet = [], cords = [], pegs = [], cd = new T.Group();
    const post = (x, z, ox, oz) => { posts.push([x, 2.6, z, 1, 1, 1]); hooks.push([x, 5.1, z, 1, 1, 1]); feet.push([x, .14, z, .85, .4, .85]); for (const s of [1]) { const a = [x, 5, z], b = [x + ox * 2.6 * s, .1, z + oz * 2.6 * s]; cords.push([a, b]); pegs.push(b); } };
    for (let i = 0; i < 20; i++) { post(-47.5 + i * 5, 25, 0, 1); post(-47.5 + i * 5, -25, 0, -1); }
    for (let i = 0; i < 10; i++) { post(-50, -22.5 + i * 5, -1, 0); post(50, -22.5 + i * 5, 1, 0); }
    const lin = (w, x, z, ry) => cd.add(at(drapery(cloth(X.linen, w / 6, 1), w, 4.8), x, .15, z, ry));
    lin(100, 0, 24.75, 0); lin(100, 0, -24.75, 0); lin(50, -49.75, 0, Math.PI / 2); lin(15, 49.75, -17.5, Math.PI / 2); lin(15, 49.75, 17.5, Math.PI / 2);
    tab.add(item('court', cd, { drop: 0, fade: 'court' }));
    tab.add(item('court-pillars', grp(many(M.bronze, new T.CylinderGeometry(.2, .2, 5, 12), posts), many(M.silver, new T.SphereGeometry(.27, 12, 8), hooks), many(M.bronzeDark, UB, feet)), { drop: 0, dot: [-17.5, 3.4, 25.2] }));
    const cr = new T.Group(); for (const [a, b] of cords) cr.add(rod(M.rope, a, b, .035, 5));
    tab.add(item('cords', cr, { drop: 0, dot: [7.5, 2.6, 26.4] }));
    tab.add(item('pegs', grp(many(M.bronze, new T.CylinderGeometry(.09, .05, .7, 8), pegs.map(p => [p[0], .2, p[2]]))), { drop: 0, dot: [27.5, .3, 27.6] }));
    tab.add(item('court-gate', grp(at(drapery(cloth(X.band, 2, 1), 20, 4.8), 50.3, .15, 0, Math.PI / 2)), { drop: 5, ex: [2.4, 0, 0] }));

    // oil, clothes, trumpets
    const oil = grp(box(M.stonePlain, 1.6, 1.5, 1.2, 0, 0, 0), at(lathe(M.white, [[0, 0], [.18, 0], [.34, .3], [.26, .62], [.1, .74], [.16, .86], [.1, .86]]), -.35, 1.5, 0));
    oil.add(tube(plain('#d8c39b', .5), [[.1, 1.62, .2], [.45, 1.6, .25], [.75, 1.72, .15], [.85, 2.02, 0]], .1, 16), ball(M.oil, .09, .87, 2.1, -.02));
    tab.add(at(item('anointing-oil', oil, { drop: 4 }), 5, 0, -7));

    const pr = new T.Group();
    pr.add(ball(M.skin, .3, 0, 3.72, 0, .88, 1.08, .92, 18), ball(M.hair, .24, 0, 3.52, .1, .95, 1.05, .75, 14), cyl(M.skin, .12, .13, .2, 0, 3.32, 0, 12));
    for (const s of [-1, 1]) pr.add(ball(M.skin, .1, s * .72, 1.86, .22, .8, 1.2, .8, 10), ball(M.skin, .15, s * .2, .04, .12, .8, .45, 1.5, 10));
    const tun = grp(lathe(M.white, [[.66, .1], [.58, .9], [.45, 2.1], [.42, 2.9], [.34, 3.2], [.12, 3.32]]));
    for (const s of [-1, 1]) tun.add(rod(M.white, [s * .4, 3.02, 0], [s * .7, 2, .18], .13));
    pr.add(item('tunic', tun, { ex: [0, 0, 0] }));
    const robe = grp(lathe(M.blue, [[.78, .62], [.68, 1.2], [.5, 2.2], [.47, 2.9], [.38, 3.22], [.16, 3.33]]));
    for (const s of [-1, 1]) robe.add(rod(M.blue, [s * .42, 3.03, 0], [s * .6, 2.42, .1], .165));
    const hem = (n, f) => { const g = new T.Group(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.add(f(Math.cos(a) * .79, Math.sin(a) * .79, i)); } return g; };
    robe.add(item('bells', hem(14, (x, z) => at(lathe(M.gold, [[.075, 0], [.06, .09], [.02, .13], [0, .13]], 0, 0, 0, 10), x, .48, z)), { ex: [0, -.22, 0] }));
    const pom = hem(14, (x, z, i) => ball([M.blue, M.purple, M.red][i % 3], .068, x, .55, z, 1, 1.1, 1, 10)); pom.rotation.y = Math.PI / 14;
    robe.add(item('pomegranates', grp(pom), { ex: [0, .06, 0] }));
    pr.add(item('robe', robe, {}));
    const ep = grp(lathe(cloth(X.band, 3, 1), [[.6, 1.62], [.56, 2.1], [.52, 2.35], [.5, 2.85]]));
    for (const s of [-1, 1]) ep.add(box(cloth(X.band, .4, 1), .17, .1, .74, s * .27, 3.2, 0), box(cloth(X.band, .4, 1), .17, .44, .06, s * .27, 2.8, .42), box(cloth(X.band, .4, 1), .17, .44, .06, s * .27, 2.8, -.42));
    ep.add(item('onyx', grp(...[-1, 1].flatMap(s => [ball(M.gold, .12, s * .27, 3.31, .05, 1.15, .4, 1.15), ball(M.onyx, .095, s * .27, 3.35, .05, 1.1, .5, 1.1)])), { ex: [0, .32, 0] }));
    pr.add(item('ephod', ep, { ex: [0, 0, 0] }));
    pr.add(item('sash', grp(lathe(cloth(X.band, 6, .3), [[.565, 2.12], [.575, 2.2], [.565, 2.3]]), box(cloth(X.band, .5, 1), .13, .95, .04, .1, 1.2, .62), box(cloth(X.band, .5, 1), .13, .8, .04, -.1, 1.34, .62)), { ex: [0, 0, .35] }));
    pr.add(item('turban', lathe(M.white, [[.27, 0], [.36, .08], [.35, .24], [.26, .38], [0, .45]], 0, 3.86, 0), { ex: [0, .55, 0] }));
    const tag = grp(box(M.gold, .34, .13, .03, 0, 3.86, .35), lathe(M.blue, [[.355, 3.9], [.365, 3.925], [.355, 3.95]]));
    pr.add(item('plate', tag, { ex: [0, .32, .3] }));
    // the breastpiece: a span square, twelve stones
    const bp = grp(box(cloth(X.band, .5, .5), .5, .5, .05, 0, 0, 0));
    for (const s of [-1, 1]) bp.add(box(M.gold, .52, .025, .06, 0, s > 0 ? .49 : -.01, 0), box(M.gold, .025, .52, .06, s * .25, -.01, 0), tube(M.gold, [[s * .24, .5, 0], [s * .26, .62, -.03], [s * .27, .74, -.12]], .012, 10), ring(M.gold, .025, .008, s * .24, .5, .01));
    const cols = ['#b3261e', '#d9a441', '#1f9d55', '#7a1f1f', '#1d4fb8', '#dfe9f2', '#e07b2a', '#8c6f9e', '#7b3fb5', '#c9b24a', '#23212b', '#4a8f6b'];
    const st = new T.Group();
    cols.forEach((c, i) => { const x = (i % 3 - 1) * .145, y = .405 - Math.floor(i / 3) * .112; st.add(box(M.gold, .115, .088, .02, x, y - .044, .03), ball(plain(c, .12), .043, x, y, .045, 1.1, .8, .55, 12)); });
    bp.add(item('stones', st, { ex: [0, 0, .16] }));
    bp.add(item('urim', grp(ball(plain('#f4f1e6', .2), .05, -.06, .2, 0, 1.2, .9, .3), ball(plain('#2a2630', .2), .05, .06, .2, 0, 1.2, .9, .3)), { ex: [.42, .06, .12] }));
    const bpNode = item('breastpiece', bp, { drop: 2 });
    tab.add(at(item('high-priest', pr, { drop: 5 }), 17, 0, 9));
    tab.add(at(bpNode, 17, 2.38, 9.56));

    const tr = grp(box(M.cedar, 2.6, 1.6, 1.1, 0, 0, 0), box(cloth(X.linen, 1, 1), 2.7, .05, 1.2, 0, 1.6, 0));
    for (const z of [-.24, .24]) { const q = lathe(M.silver, [[.035, 0], [.05, 0], [.045, .05], [.035, .1], [.05, 1.3], [.09, 1.5], [.24, 1.7], [.22, 1.7], [.05, 1.45]], 0, 0, 0, 18); q.rotation.z = -Math.PI / 2; q.position.set(-.85, 1.86, z); tr.add(q); }
    tab.add(at(item('trumpets', tr, { drop: 4 }), 21.5, 0, 9.5));

    const cl = new T.Group(), r = rng(41);
    for (let i = 0; i < 30; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: X.puff, color: i < 7 ? '#ffb45c' : '#ffffff', transparent: true, opacity: i < 7 ? .55 : .62, depthWrite: false })); s.scale.setScalar(9 + r() * 9); s.position.set(-15 + (r() - .5) * 30, 17 + r() * 8, (r() - .5) * 13); s.userData.drift = i; cl.add(s); }
    tab.add(item('cloud', cl, { drop: 0, live: true }));
    const p = person(); p.userData.tip = 'Човек – за сравнение'; tab.add(at(p, 37, 0, 6));
    // the ground plan, drawn on the sand before anything stands there
    const plan = new T.Group(), line = (w, d, x, z) => plan.add(box(M.stonePlain, w, .05, d, x, 0, z));
    for (const s of [-1, 1]) { line(100, .3, 0, s * 25); line(.3, 50, s * 50, 0); line(30, .3, -15, s * 5); } line(.3, 10, 0, 0); line(.3, 10, -30, 0); line(.3, 10, -20, 0);
    tab.add(item('tabernacle', plan, { drop: 0 }));
  }

  // =====================================================================
  // Solomon's temple: inside 60 x 20 x 30, the porch in front (x > 0)
  const tem = grp(ground(260));
  {
    const st = (w, h, d, x, y, z) => box(M.stone, w, h, d, x, y, z);
    // the stepped walls: 5, 4 and 3 cubits thick, so the rooms beside them grow 5, 6, 7 wide (1 Kings 6:6)
    const side = s => { const g = grp(st(66, 5, 5, -30, 0, s * 12.5), st(66, 5, 4, -30, 5, s * 12), st(66, 5, 3, -30, 10, s * 11.5), st(66, 9, 3, -30, 15, s * 11.5), st(66, 3, 3, -30, 27, s * 11.5)); for (let i = 0; i < 7; i++) g.add(st(6.6, 3, 3, -60 + i * 10 - .2, 24, s * 11.5)); return g; };
    const windows = s => { const g = new T.Group(); for (let i = 0; i < 6; i++) { const x = -55 + i * 10 - .2; g.add(box(M.dark, 3.4, 3, .5, x, 24, s * 11.5)); for (let k = -1; k <= 1; k++) g.add(box(M.cedar, .3, 3, .4, x + k * 1.1, 24, s * 12.7)); for (let k = 0; k < 2; k++) g.add(box(M.cedar, 3.4, .3, .4, x, 24.7 + k * 1.1, s * 12.7)); } return g; };
    const rooms = s => {
      const g = grp(st(66, 15.6, 1.5, -30, 0, s * 20.75), st(1.4, 15.6, 7, 2.3, 0, s * 17));
      for (const [y, d] of [[4.7, 5], [9.7, 6], [14.8, 7.4]]) g.add(box(M.cedar, 65, .5, d, -30, y, s * (20 - d / 2)));
      for (let i = 1; i < 11; i++) for (const [y, d] of [[0, 4.8], [5.2, 5.8], [10.2, 6.8]]) g.add(box(M.stonePlain, .5, 4.6, d, -63 + i * 6, y, s * (20 - d / 2)));
      for (let i = 0; i < 11; i++) for (const y of [2, 7, 12]) g.add(box(M.dark, .9, 1.6, .3, -60 + i * 6, y, s * 21.45));
      return g;
    };
    const house = grp(side(-1), st(5, 5, 30, -62.5, 0, 0), st(4, 5, 28, -62, 5, 0), st(3, 20, 26, -61.5, 10, 0), box(M.pave, 82, .5, 48, -26, -.45, 0));
    // the front wall with the doorway, and the porch
    house.add(st(3, 30, 8, 1.5, 0, -9), st(3, 30, 8, 1.5, 0, 9), st(3, 16, 10, 1.5, 14, 0));
    tem.add(item('temple', house, { drop: 0 }));
    tem.add(item('temple', side(1), { drop: 0, fade: 'temSouth' }));
    const roof = new T.Group(); roof.add(box(M.cedar, 68, .8, 26, -29.5, 30, 0)); for (let i = 0; i < 17; i++) roof.add(box(M.cedar, .9, 1, 27, -61 + i * 4, 29.6, 0)); roof.add(st(68, 1.6, .8, -29.5, 30.8, 12.8), st(68, 1.6, .8, -29.5, 30.8, -12.8), st(.8, 1.6, 26, 4, 30.8, 0), st(.8, 1.6, 26, -63, 30.8, 0));
    tem.add(item('temple', roof, { drop: 0, fade: 'temRoof' }));
    const porch = grp(st(10, 24, 2, 8, 0, -11), st(10, 24, 2, 8, 0, 11), box(M.cedar, 12, 1, 24, 8.5, 24, 0), st(12, 1.4, .8, 8.5, 25, 11.6), st(12, 1.4, .8, 8.5, 25, -11.6), st(.8, 1.4, 24, 14.1, 25, 0));
    for (let i = 0; i < 4; i++) porch.add(box(M.stonePlain, 2, .5, 22 - i, 14 + (3 - i) * 1.1, -.4 + i * .0 - (3 - i) * .0, 0));
    tem.add(item('porch', porch, { drop: 0 }));
    tem.add(item('windows', windows(1), { drop: 0, fade: 'temSouth', dot: [-15, 25.5, 13] }), item('windows', windows(-1), { drop: 0 }));
    tem.add(item('side-rooms', rooms(1), { drop: 0, fade: 'temSouth', ex: [0, 0, 13], dot: [-46, 9, 21.6] }));
    tem.add(item('side-rooms', grp(rooms(-1), st(1.5, 15.6, 43, -70.75, 0, 0), box(M.cedar, 7, .5, 42, -67, 14.8, 0)), { drop: 0 }));
    const sp = new T.Group(); for (let i = 0; i < 34; i++) { const s = box(M.stonePlain, 2.1, .32, .72, 0, i * .44, 0); const h = grp(s); s.position.x = 1.05; h.rotation.y = i * .42; sp.add(h); } sp.add(cyl(M.stonePlain, .28, .28, 15.4, 0, 0, 0, 12));
    tem.add(at(item('stairs', sp, { drop: 0, fade: 'temSouth', ex: [0, 0, 8] }), -22.5, 0, 17.6));

    // inside: cedar covered with gold
    const inGold = (w, h, x, y, z, ry, rx) => at(new T.Mesh(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), carvedGold(rx, h / 12)), x, y, z, ry);
    tem.add(item('gold-walls', grp(box(M.goldSoft, 40, .1, 20, -20, .06, 0)), { drop: 0 }), item('gold-walls', grp(box(M.cedar, 40, .3, 19.9, -20, 29, 0)), { drop: 0, fade: 'temRoof' }));
    tem.add(item('carvings', grp(inGold(40, 24, -20, .1, -9.94, 0, 4)), { drop: 0 }));
    tem.add(item('carvings', grp(inGold(40, 24, -20, .1, 9.94, Math.PI, 4)), { drop: 0, fade: 'temSouth' }));
    const dv = grp(box(M.gold, 20, .12, 20, -50, .06, 0), inGold(20, 20, -50, .1, -9.92, 0, 2), inGold(20, 20, -59.9, .1, 0, Math.PI / 2, 2));
    // the wall between the two rooms, with a doorway
    tem.add(item('dvir', dv, { drop: 7 }), item('dvir', grp(box(M.gold, 1, 20, 6.5, -40, 0, -6.75), box(M.gold, 1, 20, 6.5, -40, 0, 6.75), box(M.gold, 1, 8, 7, -40, 12, 0)), { drop: 7, fade: 'temWall' }));
    tem.add(item('dvir', grp(box(M.gold, 20, .3, 20, -50, 20, 0)), { drop: 7, fade: 'temRoof' }), item('dvir', grp(inGold(20, 20, -50, .1, 9.92, Math.PI, 2)), { drop: 7, fade: 'temSouth' }));
    const chain = new T.Group(); for (let k = 0; k < 3; k++) for (let i = 0; i < 34; i++) { const u = i / 33 * 2 - 1; const l = ring(M.gold, .2, .05, -39.2, 16.6 - k * 1.1 - (1 - u * u) * 1.5, u * 6.4, i % 2 ? Math.PI / 2 : 0, Math.PI / 2 * (i % 2 ? 0 : 1)); chain.add(l); }
    tem.add(item('gold-chains', chain, { drop: 4, ex: [1.4, 0, 0], fade: 'temWall' }));

    // two cherubim, 10 high, wings 5 + 5
    const big = new T.Group();
    for (const s of [-1, 1]) {
      const c = grp(lathe(M.gold, [[0, 0], [1.5, 0], [1.35, 1.2], [1, 4.4], [1.15, 6.4], [1.25, 7.2], [.5, 7.9], [.45, 8.3], [0, 8.4]]), ball(M.gold, .85, 0, 9.12, 0, .9, 1.02, .95, 18));
      for (const k of [-1, 1]) { const w = wing(5.1, 3.4, M.gold, .1), h = grp(w); w.position.x = -.1; h.rotation.y = k > 0 ? -Math.PI / 2 : Math.PI / 2; h.position.set(-.3, 7, 0); c.add(h); }
      big.add(at(c, -51, .15, s * 5));
    }
    tem.add(item('temple-cherubim', big, { drop: 9 }));

    const leaf = (m, w, h) => { const g = grp(box(m, w, h, .3, w / 2, 0, 0)); g.add(at(new T.Mesh(new T.PlaneGeometry(w * .86, h * .94).translate(0, h / 2, 0), carvedGold(w / 5, h / 9)), w / 2, .3, .17), at(new T.Mesh(new T.PlaneGeometry(w * .86, h * .94).translate(0, h / 2, 0), carvedGold(w / 5, h / 9)), w / 2, .3, -.17, Math.PI)); return g; };
    const doorsIn = grp(at(leaf(M.goldSoft, 3.5, 12), -39.6, .15, -3.5, .5), at(leaf(M.goldSoft, 3.5, 12), -39.6, .15, 3.5, -.5)), doors = new T.Group();
    for (const s of [-1, 1]) { doors.add(at(leaf(M.goldSoft, 2.5, 14), 0, .15, s * 5, s > 0 ? -2.5 : 2.5), at(leaf(M.goldSoft, 2.5, 14), -2, .15, s * 6.5, s > 0 ? -3.5 : 3.5)); }
    tem.add(item('temple-doors', doorsIn, { drop: 6, fade: 'temWall' }), item('temple-doors', doors, { drop: 6 }));
    tem.add(item('temple-veil', grp(at(drapery(cloth(X.cher, 1, 1), 7, 12), -41, .2, 0, Math.PI / 2), rod(M.gold, [-41, 12.2, -3.6], [-41, 12.2, 3.6], .1)), { drop: 6, fade: 'temWall' }));

    // the inner court: three rows of hewn stone and one of cedar
    const ic = grp(box(M.pave, 168, .3, 116, 6, -.27, 0));
    const run = (w, d, x, z) => { for (let i = 0; i < 3; i++) ic.add(st(w - i * .0, 1.3, d - i * .3, x, -.3 + i * 1.3, z)); ic.add(box(M.cedar, w, .8, d - .9, x, 3.6, z)); };
    run(168, 2.4, 6, -58); run(168, 2.4, 6, 58); run(2.4, 114, -78, 0); run(2.4, 46, 90, -35); run(2.4, 46, 90, 35);
    tem.add(item('inner-court', ic, { drop: 0 }));

    // Jachin (south) and Boaz (north)
    const pg = new T.Group();
    const R = 12 / Math.PI / 2;
    for (const [id, z] of [['jachin', 7], ['boaz', -7]]) pg.add(at(item(id, grp(cyl(M.bronze, R, R, 18, 0, .2, 0, 36), cyl(M.bronzeDark, R + .45, R + .55, .6, 0, 0, 0, 36), cyl(M.bronzeDark, R + .15, R + .15, .35, 0, 17.9, 0, 36)), {}), 18.5, 0, z));
    const caps = new T.Group(), poms = [];
    for (const z of [7, -7]) {
      caps.add(at(lathe(M.polished, [[R * .95, 0], [R * 1.28, .8], [R * 1.3, 1.6], [R * 1.05, 2.2], [R * 1.1, 2.6], [R * 1.75, 4.6], [R * 1.85, 5], [R * 1.6, 4.8], [0, 3]], 0, 0, 0, 32), 18.5, 18.2, z));
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, pt = ball(M.polished, .62, 18.5 + Math.cos(a) * R * 1.72, 22.6, z + Math.sin(a) * R * 1.72, .6, 1.5, .6, 10); caps.add(pt); }
      for (let k = 0; k < 20; k++) for (const d of [-1, 1]) { const a = k / 20 * Math.PI * 2, b = a + d * .5, q = (t, y) => [18.5 + Math.cos(t) * R * 1.33, y, z + Math.sin(t) * R * 1.33]; caps.add(rod(M.bronzeDark, q(a, 18.8), q(b, 20.1), .05, 5)); }
      for (const y of [18.7, 20.2]) for (let i = 0; i < 100; i++) { const a = i / 100 * Math.PI * 2; poms.push([18.5 + Math.cos(a) * R * 1.38, y, z + Math.sin(a) * R * 1.38]); }
    }
    pg.add(item('capitals', caps, { ex: [0, 1.6, 0], dot: [18.5, 21.5, 7] }), item('pillar-pomegranates', grp(many(M.gold, new T.SphereGeometry(.1, 7, 5), poms)), { ex: [0, 1.6, 0], dot: [18.5, 19.4, -7] }));
    tem.add(item('pillars', pg, { drop: 12 }));

    // the sea on twelve oxen
    const ox = () => { const m = M.bronze, g = grp(ball(m, 1, 0, 1.55, 0, 1.75, .85, .78, 16), ball(m, .55, 1.75, 2, 0, 1, .95, .85, 12), ball(m, .3, 2.3, 1.85, 0, 1, .85, .9, 10), ball(m, .55, 1, 2.1, 0, 1.1, .8, .8, 12)); for (const x of [-1.05, 1.05]) for (const z of [-.42, .42]) g.add(cyl(m, .2, .15, 1.3, x, 0, z, 10)); for (const s of [-1, 1]) g.add(tube(m, [[1.75, 2.42, s * .3], [1.85, 2.6, s * .75], [2.05, 3, s * .85]], .075, 10)); return g; };
    const herd = new T.Group(); for (const [dx, dz, ry] of [[1, 0, 0], [0, 1, -Math.PI / 2], [-1, 0, Math.PI], [0, -1, Math.PI / 2]]) for (const k of [-1, 0, 1]) herd.add(at(ox(), dx * 3.1 + dz * k * 2.05, 0, dz * 3.1 + dx * k * 2.05, ry));
    const seaN = grp(at(lathe(M.polished, [[0, 0], [3.4, 0], [4.35, .7], [4.75, 2], [4.7, 3.6], [4.85, 4.5], [5.15, 5], [4.9, 5], [4.55, 4.4], [4.4, 2], [0, .5]], 0, 0, 0, 56), 0, 2.45, 0), cyl(M.water, 4.55, 4.55, .05, 0, 6.8, 0, 48), many(M.bronzeDark, new T.SphereGeometry(.13, 8, 6), Array.from({ length: 200 }, (_, i) => { const a = i / 100 * Math.PI * 2; return [Math.cos(a) * 4.86, i < 100 ? 6.35 : 6.02, Math.sin(a) * 4.86]; })));
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; seaN.add(ball(M.polished, .5, Math.cos(a) * 5.12, 7.3, Math.sin(a) * 5.12, .75, .55, .75, 8)); }
    seaN.add(item('oxen', herd, {}));
    tem.add(at(item('sea', seaN, { drop: 8 }), 38, 0, 31));

    // ten stands with lavers
    const wheels = new T.Group(), lavs = new T.Group(), stands = new T.Group();
    const wheel = () => { const g = grp(ring(M.bronzeDark, .68, .09, 0, 0, 0)); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; g.add(rod(M.bronzeDark, [Math.cos(a) * .66, Math.sin(a) * .66, 0], [-Math.cos(a) * .66, -Math.sin(a) * .66, 0], .045, 6)); } g.add(ball(M.bronzeDark, .16, 0, 0, 0, 1, 1, 1, 8)); return g; };
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const x = -52 + i * 13, z = s * 36, g = new T.Group();
      for (const q of [-1, 1]) { g.add(box(M.bronze, 4, 2, .16, 0, 1, q * 1.92), box(M.bronze, .16, 2, 4, q * 1.92, 1, 0)); for (const k of [-1, 1]) g.add(box(M.bronzeDark, .34, 2.6, .34, q * 1.9, .75, k * 1.9)); }
      g.add(box(M.bronze, 4, .16, 4, 0, 2.9, 0), cyl(M.bronze, .9, 1.1, .5, 0, 3, 0, 20));
      for (const q of [-1, 1]) for (const k of [-1, 0, 1]) g.add(ball(M.polished, .36, k * 1.15, 1.95, q * 2.02, 1.2, 1, .3, 10));
      stands.add(at(g, x, 0, z));
      for (const q of [-1, 1]) for (const k of [-1, 1]) wheels.add(at(wheel(), x + k * 1.25, .76, z + q * 2.25));
      lavs.add(at(lathe(M.polished, [[0, 0], [.8, 0], [1.6, .7], [2, 1.7], [1.86, 1.7], [1.45, .8], [0, .4]]), x, 3.4, z), cyl(M.water, 1.78, 1.78, .04, x, 4.75, z, 28));
    }
    stands.add(item('wheels', wheels, { dot: [-24.7, .76, 38.3] }), item('lavers', lavs, { ex: [0, 1.4, 0], dot: [-26, 4.6, 37.5] }));
    tem.add(item('stands', stands, { drop: 6 }));

    // the bronze altar, 20 x 20 x 10
    const ba = grp(box(M.bronzeDark, 22, .8, 22, 0, -.2, 0), box(M.bronze, 20, 9, 20, 0, .5, 0), box(M.bronzeDark, 20.8, .7, 20.8, 0, 4.6, 0), box(M.dark, 17, .3, 17, 0, 9.4, 0));
    for (const s of [-1, 1]) ba.add(box(M.bronze, 1.4, .9, 20, s * 9.3, 9.2, 0), box(M.bronze, 20, .9, 1.4, 0, 9.2, s * 9.3));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ba.add(cyl(M.bronze, .15, .85, 2.1, sx * 9.1, 9.9, sz * 9.1, 14));
    for (let i = 0; i < 10; i++) ba.add(box(M.stonePlain, 1.15, (10 - i) * .93, 8, 10.9 + i * 1.1, -.2, 0));
    for (let i = 0; i < 6; i++) ba.add(rod(M.wood, [-5.4, 10 + (i % 2) * .7, -4.5 + i * 1.8], [5.4, 10 + (i % 2) * .7, -4.5 + i * 1.8], .42));
    ba.add(ball(M.ember, 3, 0, 10.6, 0, 1.4, .3, 1.3)); for (let i = 0; i < 9; i++) ba.add(cyl(M.flame, .02, .85, 2.4 + (i * 37 % 10) * .24, Math.cos(i * 2.4) * (1 + i * .33), 10.8, Math.sin(i * 2.4) * (1 + i * .33), 8)); ba.add(at(smoke(9, 24, 9, '#d8d2c8', .34), 0, 13, 0));
    tem.add(at(item('bronze-altar', ba, { drop: 9, live: true }), 52, 0, 0));
    const tl = (id, g, x, z, k) => { const h = grp(g); g.scale.setScalar(k); return at(item(id, h, { ex: [0, .5, 0] }), x, 0, z); };
    const pot = () => lathe(M.polished, [[0, 0], [.4, 0], [.68, .4], [.6, .92], [.68, 1.05], [.54, 1.05], [.48, .85], [0, .15]]);
    tem.add(item('bronze-tools', grp(tl('temple-pots', row(4, i => at(pot(), i * 1.5, 0, 0)), 41, 13.6, 1.5), tl('temple-shovels', row(4, i => at(shovel(M.polished), 0, 0, i * .75)), 52, 13, 1.5), tl('temple-basins', row(4, i => at(bowl(M.polished, .5, .36), i * 1.15, 0, 0)), 57.5, 14.4, 1.5)), { drop: 4 }));

    // the Holy Place
    const g2 = goldAltar(); g2.add(at(smoke(9, 5, 1.3), 0, 2.1, 0), ball(M.ember, .2, 0, 1.9, 0, 1, .4, 1)); g2.scale.setScalar(1.6);
    tem.add(at(item('gold-altar', grp(g2), { drop: 5, live: true }), -35.6, .15, 0));
    const tb = new T.Group(), ls = new T.Group();
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const t1 = tableModel({}, !(s > 0 && i === 4)); t1.scale.setScalar(1.5); tb.add(at(t1, -31 + i * 6.6, .15, s * 4.6));
      const l1 = lampstandModel(); l1.scale.setScalar(1.8); ls.add(at(l1, -31 + i * 6.6, .15, s * 8));
    }
    tem.add(item('temple-tables', tb, { drop: 6 }), item('temple-lampstands', ls, { drop: 6 }));
    const gt = new T.Group(), y = 2.42, tx = -4.6, tz = 4.6, put = (id, g, x, z, ex) => gt.add(at(item(id, g, { ex }), tx + x, y, tz + z));
    put('cups', row(3, i => at(lathe(M.gold, [[0, 0], [.1, 0], [.05, .06], [.05, .12], [.15, .22], [.16, .36], [.13, .36], [0, .16]]), 0, 0, i * .36)), -1.15, -.36, [-.5, .5, 0]);
    put('knives', row(3, i => grp(box(M.gold, .55, .03, .08, .3, 0, i * .2), box(M.wood, .2, .05, .07, -.06, 0, i * .2))), -.7, -.2, [-.1, .15, .9]);
    put('gold-basins', row(3, i => at(bowl(M.gold, .26, .16), 0, i * .1, 0)), .15, -.3, [0, .6, 0]);
    put('gold-spoons', row(2, i => at(pan(M.gold, .5), 0, 0, i * .4)), .1, .25, [.1, .15, .9]);
    put('gold-firepans', row(2, i => at(shovel(M.gold, .36), 0, 0, i * .36)), .62, -.3, [.55, .5, 0]);
    tem.add(item('gold-tools', gt, { drop: 4 }));

    const ka = arkOfCovenant({ poles: 'temple-poles' }, 15);
    tem.add(at(item('temple-ark', ka, { drop: 0, slide: 26 }), -49.5, .15, 0));
    const cl = new T.Group(), r = rng(77);
    for (let i = 0; i < 46; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: X.puff, color: i % 5 ? '#ffffff' : '#ffd79a', transparent: true, opacity: .8, depthWrite: false })); s.scale.setScalar(11 + r() * 10); s.position.set(-58 + r() * 74, 6 + r() * 27, (r() - .5) * 17); s.userData.drift = i; cl.add(s); }
    tem.add(item('temple-cloud', cl, { drop: 0, live: true }));
    const p = person(); p.userData.tip = 'Човек – за сравнение'; tem.add(at(p, 28, 0, 6));
  }
  // the light of the lamps comes on together with them
  const lampLight = new T.PointLight('#ffcf7a', 7, 14, 1.6); lampLight.position.set(-12, 3.3, 3.3); lampLight.userData.with = 'lampstand'; tab.add(lampLight);
  const temLight = new T.PointLight('#ffcf7a', 34, 50, 1.3); temLight.position.set(-18, 8, 0); temLight.userData.with = 'temple-lampstands'; tem.add(temLight);
  return { worlds: { noah, tab, tem }, nodes, lights: [lampLight, temLight], textures: Object.values(X) };
}

// ---------- where the camera stands for each step
// t: the point it looks at, r: distance, a: direction in degrees (0 = from the south, 90 = from the east), p: height in degrees,
// off: walls and roofs taken away
export const VIEWS = {
  'noah-ark': { t: [0, 2.6, 0], r: 78, a: 24, p: 17 },
  tabernacle: { t: [0, 0, 0], r: 128, a: 38, p: 36 },
  sockets: { t: [-15, 0, 0], r: 40, a: 42, p: 38 },
  boards: { t: [-15, 5, 0], r: 48, a: 48, p: 26 },
  bars: { t: [-15, 5, 2], r: 40, a: 22, p: 14 },
  linen: { t: [-15, 6.5, 0], r: 48, a: 46, p: 24 },
  goat: { t: [-15, 6.5, 0], r: 50, a: 36, p: 24 },
  skins: { t: [-15, 9, 0], r: 58, a: 52, p: 16 },
  'covenant-ark': { t: [-24.7, 1.9, 0], r: 12.5, a: 62, p: 17, off: ['cover', 'south'] },
  veil: { t: [-20, 4.8, 0], r: 25, a: 70, p: 13, off: ['cover', 'south'] },
  'showbread-table': { t: [-12, 1.7, -3.3], r: 7.6, a: 18, p: 24, off: ['cover', 'south'] },
  lampstand: { t: [-12, 1.75, 3.4], r: 10, a: 14, p: 14, off: ['cover', 'south'] },
  'incense-altar': { t: [-17.5, 2, 0], r: 10.5, a: 98, p: 13, off: ['cover', 'south'] },
  'door-screen': { t: [-3, 5, 0], r: 34, a: 62, p: 12 },
  altar: { t: [27, 1.7, .9], r: 20, a: 24, p: 30 },
  laver: { t: [11, 1.4, 0], r: 11, a: 42, p: 20 },
  court: { t: [2, 0, 0], r: 128, a: 52, p: 27 },
  'anointing-oil': { t: [5, 1.7, -7], r: 7, a: 28, p: 14 },
  'high-priest': { t: [17, 2.25, 9.3], r: 9.4, a: 14, p: 8 },
  breastpiece: { t: [17.08, 2.62, 9.6], r: 2.5, a: 10, p: 5 },
  trumpets: { t: [21.5, 1.8, 9.5], r: 6.4, a: 22, p: 24 },
  cloud: { t: [-8, 9, 0], r: 108, a: 58, p: 14 },
  temple: { t: [-22, 10, 0], r: 124, a: 42, p: 24 },
  'gold-walls': { t: [-22, 9, -2], r: 64, a: 24, p: 26, off: ['temSouth', 'temRoof'] },
  dvir: { t: [-48, 8.5, 0], r: 54, a: 42, p: 24, off: ['temSouth', 'temRoof'] },
  'temple-cherubim': { t: [-50.5, 6, 0], r: 31, a: 72, p: 15, off: ['temSouth', 'temRoof', 'temWall'] },
  'temple-doors': { t: [-38, 6.4, 0], r: 32, a: 58, p: 15, off: ['temSouth', 'temRoof'] },
  'inner-court': { t: [4, 0, 0], r: 190, a: 40, p: 34 },
  pillars: { t: [18, 12, 0], r: 52, a: 68, p: 5 },
  sea: { t: [38, 4, 31], r: 27, a: 28, p: 20 },
  stands: { t: [-26, 2.4, 36], r: 40, a: 18, p: 18 },
  'bronze-altar': { t: [53, 5.5, 0], r: 62, a: 42, p: 22 },
  'bronze-tools': { t: [52, 1, 14], r: 28, a: 8, p: 28 },
  'gold-altar': { t: [-35.6, 2.4, 0], r: 19, a: 50, p: 17, off: ['temSouth', 'temRoof'] },
  'temple-tables': { t: [-18, 2, 0], r: 38, a: 30, p: 34, off: ['temSouth', 'temRoof'] },
  'temple-lampstands': { t: [-18, 3, 0], r: 42, a: 24, p: 26, off: ['temSouth', 'temRoof'] },
  'gold-tools': { t: [-4.6, 2.75, 4.5], r: 6.6, a: 160, p: 30, off: ['temSouth', 'temRoof'] },
  'temple-ark': { t: [-48.5, 4, 0], r: 25, a: 64, p: 20, off: ['temSouth', 'temRoof', 'temWall'] },
  'temple-cloud': { t: [-20, 10, 0], r: 104, a: 52, p: 18, off: ['temRoof', 'temSouth'] },
};
