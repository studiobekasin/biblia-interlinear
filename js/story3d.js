// The 3D stage of the story in „Артефакти → Чертежи“. story.js tells it which step is being read;
// it moves the camera, lets the pieces of that step appear and open, and reports what is clicked.
// It draws only when something moves, and stops by itself when its canvas leaves the page.
import * as T from '../vendor/three/three.module.min.js';
import { buildWorlds, VIEWS } from './models3d.js';

const rad = d => d * Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

export function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch { return false; }
}

/**
 * stage: element that holds the canvas; steps: the steps of story.json; on: { pick(id), hover(id|null, x, y), frame(points) }
 * returns { set(p, open), focus(id|null), zoom(f), whole(), points, dispose() }
 */
export function createStage(stage, steps, on) {
  const canvas = stage.querySelector('canvas');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const motion = () => document.documentElement.dataset.motion !== 'off';
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .1, 900);

  // something for the gold to reflect: a bright sky, a warm ground, two windows of light
  const env = new T.Scene();
  const dome = new T.Mesh(new T.SphereGeometry(50, 24, 12), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float h=p.y;vec3 c=h>0.?mix(vec3(1.05,.93,.75),vec3(.35,.55,.95),smoothstep(0.,.8,h)):mix(vec3(.75,.55,.34),vec3(.24,.16,.09),smoothstep(0.,-.7,h));gl_FragColor=vec4(c,1.);}' }));
  env.add(dome);
  for (const [x, y, z, s] of [[24, 26, 20, 9], [-28, 20, 12, 6], [6, 30, -26, 7]]) { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ color: new T.Color(9, 8, 6.6), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }
  const pm = new T.PMREMGenerator(renderer), envMap = pm.fromScene(env, .02);
  scene.environment = envMap.texture; scene.environmentIntensity = .75;
  const sun = new T.DirectionalLight('#fff0d2', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
  scene.add(sun, sun.target, new T.HemisphereLight('#dfeaff', '#b08a55', .55));

  const { worlds, nodes, lights, textures } = buildWorlds();
  for (const l of lights) { l.userData.full = l.intensity; l.intensity = 0; }
  for (const w of Object.values(worlds)) { w.visible = false; scene.add(w); }

  // ---------- which step a node belongs to, and what it is made of
  const stepOf = new Map(); steps.forEach((s, i) => { stepOf.set(s.id, i); for (const p of s.parts || []) stepOf.set(p.id, i); });
  const ofStep = steps.map(() => []);
  const info = nodes.map(n => {
    let up = n.parent, inner = null; while (up) { if (up.userData.id) inner = up; up = up.parent; }   // the outermost piece it belongs to
    const own = n.children.filter(c => c.material && !c.userData.id);
    const fades = []; for (let o = n; o; o = o.parent) if (o.userData.fade) fades.push(o.userData.fade);
    const box = new T.Box3(); n.updateWorldMatrix(true, true);
    const solid = own.some(c => !c.isSprite);
    for (const c of own) if (!c.isSprite) box.union(new T.Box3().setFromObject(c)); else if (!solid) box.expandByPoint(c.getWorldPosition(new T.Vector3()));
    if (box.isEmpty()) box.setFromObject(n);
    const mid = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
    const x = { n, id: n.userData.id, step: stepOf.get(n.userData.id), inner, own, fades, mid: n.userData.dot ? new T.Vector3(...n.userData.dot) : n.worldToLocal(mid.clone()), size, p0: n.position.clone(), base: own.map(c => ({ op: c.material.opacity, tr: c.material.transparent, em: c.material.emissive ? c.material.emissive.clone() : null })), e: 0, x: 0, h: 0, op: -1, live: !!n.userData.live };
    if (x.step != null) ofStep[x.step].push(x); else console.error('3D: no step for', x.id);
    return x;
  });
  const infoOf = new Map(info.map(x => [x.n, x]));
  const worldAt = i => steps[clamp(i, 0, steps.length - 1)].era;
  const fadeNow = {}; for (const x of info) for (const f of x.fades) fadeNow[f] = 1;

  // ---------- state
  const S = { p: 0, open: 0, focus: null, hover: null, user: { a: 0, p: 0, z: 1 }, world: null };
  const pose = { t: new T.Vector3(), r: 60, a: 30, p: 20 }, vel = { x: 0, y: 0, z: 0, r: 0, a: 0, p: 0 }, fingers = new Map();
  // the pieces of one step arrive one after another, not all at once
  for (const list of ofStep) list.forEach((x, i) => { x.takes = .85 + Math.min(i, 8) * .09; });
  let shade = 0, shadeWait = 0, ready = false, raf = 0, last = 0, W = 1, H = 1, alive = true, seen = true, veil = 0, busy = 0;

  const viewOf = i => { const v = VIEWS[steps[i].id]; return v; };
  function goal() {
    const i = clamp(Math.floor(S.p), 0, steps.length - 1), k = smooth(S.p - i), A = viewOf(i), B = viewOf(Math.min(i + 1, steps.length - 1));
    const same = worldAt(i) === worldAt(i + 1);
    const q = same ? k : k < .5 ? 0 : 1;
    const g = { t: new T.Vector3(lerp(A.t[0], B.t[0], q), lerp(A.t[1], B.t[1], q), lerp(A.t[2], B.t[2], q)), r: Math.exp(lerp(Math.log(A.r), Math.log(B.r), q)), a: lerp(A.a, B.a, q), p: lerp(A.p, B.p, q) };
    if (S.focus) {
      const xs = info.filter(x => x.id === S.focus && shown(x) > .3);
      if (xs.length && xs[0].step !== undefined && steps[xs[0].step].id !== S.focus) { const x = xs[0], c = x.n.localToWorld(x.mid.clone()); g.t.copy(c); g.r = Math.min(g.r, clamp(x.size * 2.6, 2.2, 200)); }
    }
    g.r *= S.user.z * Math.max(1, 1.25 / (W / H));
    g.a += S.user.a; g.p = clamp(g.p + S.user.p, 3, 86);
    return g;
  }
  const shown = x => { let k = x.e; for (const f of x.fades) k *= fadeNow[f]; if (x.inner) k *= infoOf.get(x.inner).e; return k; };

  function frame(now) {
    raf = 0;
    if (!alive) return;
    if (!canvas.isConnected) { dispose(); return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const quick = !motion(), d = quick ? 1 : 1 - Math.exp(-dt * 4), cur = Math.round(S.p), era = worldAt(cur);
    let moving = false; const near = (a, b, e = .002) => { if (Math.abs(a - b) < e) return b; moving = true; return lerp(a, b, d); };
    // the camera: a spring without swing – it sets off gently and arrives gently; under the finger it follows at once
    const time = fingers.size ? .07 : .46;
    const damp = (k, a, b, e) => {
      if (quick) { vel[k] = 0; return b; }
      const w = 2 / time, q = w * dt, f = 1 / (1 + q + .48 * q * q + .235 * q * q * q), c = a - b, m = (vel[k] + w * c) * dt, out = b + (c + m) * f;
      vel[k] = (vel[k] - w * m) * f;
      if (Math.abs(out - b) < e && Math.abs(vel[k]) < e * 8) { vel[k] = 0; return b; }
      moving = true; return out;
    };

    // another place: a short fade between the two
    if (S.world !== era) {
      if (S.world && !quick && veil < 1) { veil = Math.min(1, veil + dt * 3.2); moving = true; }
      else { S.world = era; for (const [k, w] of Object.entries(worlds)) w.visible = k === era; placeSun(era); const g = goal(); pose.t.copy(g.t); pose.r = g.r * 1.3; pose.a = g.a - 16; pose.p = g.p + 4; for (const k of Object.keys(vel)) vel[k] = 0; moving = true; }
    } else if (veil > 0) { veil = Math.max(0, veil - dt * 1.7); moving = true; }
    canvas.style.opacity = String(1 - smooth(veil));

    const off = new Set(viewOf(clamp(cur, 0, steps.length - 1)).off || []);
    for (const f of Object.keys(fadeNow)) fadeNow[f] = near(fadeNow[f], off.has(f) ? 0 : 1, .01);

    for (const x of info) {
      if (steps[x.step].era !== S.world) { x.e = x.step <= cur ? 1 : 0; continue; }
      const want = x.step <= cur ? 1 : 0, was = x.e;
      if (x.inner) x.e = 1; else if (x.e !== want) { x.e = quick ? want : clamp(x.e + Math.sign(want - x.e) * dt / x.takes, 0, 1); moving = true; }
      x.x = near(x.x, x.step === cur ? S.open : 0);
      const hot = S.focus ? x.id === S.focus : x.id === S.hover;
      x.h = near(x.h, hot ? 1 : 0, .01);
      const u = x.n.userData, ease = smooth(1 - (1 - x.e) ** 2);
      x.n.position.copy(x.p0);
      if (!x.inner && u.drop) x.n.position.y += (1 - ease) * u.drop;
      if (u.slide) x.n.position.x += (1 - ease) * u.slide;
      if (u.ex) { x.n.position.x += u.ex[0] * x.x; x.n.position.y += u.ex[1] * x.x; x.n.position.z += u.ex[2] * x.x; }
      const op = shown(x);
      if (Math.abs(op - x.op) > .001 || was !== x.e) {
        x.op = op;
        x.own.forEach((c, i) => {
          const m = c.material, b = x.base[i]; c.visible = op > .02; m.opacity = b.op * op;
          const tr = b.tr || op < .995; if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr || (!b.tr && op > .5); m.needsUpdate = true; }
        });
        shade = 1;
      }
      if (x.x > 0 && x.x < 1) shade = 1;
      x.own.forEach((c, i) => { const m = c.material; if (m.emissive) { m.emissive.copy(x.base[i].em).lerp(GREEN, x.h); m.emissiveIntensity = x.h ? .42 * x.h : 1; } });
      if (x.live && motion() && op > .1 && x.step === cur) { for (const c of x.own) if (c.isSprite) { const k = c.userData.drift; c.material.rotation = Math.sin(now / 5200 + k) * .5; c.position.x += Math.sin(now / 2600 + k * 1.9) * .0016 * c.scale.x; } busy = 1; }
    }
    for (const l of lights) l.intensity = l.userData.full * (infoOf.get(nodes.find(n => n.userData.id === l.userData.with))?.e || 0);
    const g = goal();
    for (const ax of ['x', 'y', 'z']) pose.t[ax] = damp(ax, pose.t[ax], g.t[ax], g.r * .0006);
    pose.r = Math.exp(damp('r', Math.log(pose.r), Math.log(g.r), .0008)); pose.a = damp('a', pose.a, g.a, .03); pose.p = damp('p', pose.p, g.p, .03);
    const cp = Math.cos(rad(pose.p));
    camera.position.set(pose.t.x + pose.r * Math.sin(rad(pose.a)) * cp, pose.t.y + pose.r * Math.sin(rad(pose.p)), pose.t.z + pose.r * Math.cos(rad(pose.a)) * cp);
    camera.near = Math.max(.05, pose.r / 60); camera.far = pose.r * 12 + 300; camera.updateProjectionMatrix(); camera.lookAt(pose.t);
    // the shadows are costly: while things move they are drawn every third frame, and once more at the end
    if (shade && (++shadeWait > 2 || !moving || quick)) { renderer.shadowMap.needsUpdate = true; shade = 0; shadeWait = 0; }
    if (shade) moving = true;
    renderer.render(scene, camera);
    on.frame(points(cur));
    ready = true;
    if (moving && (seen || quick)) wake(); else if (busy && seen) { busy = 0; setTimeout(wake, 50); }
  }
  const GREEN = new T.Color('#19ff3a');
  const wake = () => { if (alive && !raf) raf = requestAnimationFrame(frame); };
  function placeSun(era) {
    const R = { noah: 42, tab: 66, tem: 110 }[era], c = { noah: [0, 0], tab: [0, 0], tem: [4, 0] }[era];
    sun.position.set(c[0] + R * .75, R * 1.35, c[1] + R * 1.05); sun.target.position.set(c[0], 0, c[1]);
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 4 }); sun.shadow.camera.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true;
  }
  /** where the things of a step stand on the screen: [{ id, x, y, in }] */
  function points(i) {
    const out = [], had = new Set(), v = new T.Vector3();
    for (const x of ofStep[clamp(i, 0, steps.length - 1)]) {
      if (had.has(x.id) || shown(x) < .35) continue; had.add(x.id);
      x.n.updateWorldMatrix(true, false); v.copy(x.mid); x.n.localToWorld(v).project(camera);
      out.push({ id: x.id, x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, in: v.z < 1 && Math.abs(v.x) < .98 && Math.abs(v.y) < .96 });
    }
    return out;
  }

  // ---------- picking: straight under the finger first, then a little around it
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  function at(x, y) {
    const list = [], tips = [];
    for (const q of info) if (steps[q.step].era === S.world && shown(q) > .35) for (const c of q.own) if (!c.isSprite && c.visible) list.push(c);
    worlds[S.world]?.traverse(o => { if (o.userData.tip) o.traverse(c => { if (c.isMesh) { c.userData.tipOf = o.userData.tip; tips.push(c); } }); });
    const tol = coarse ? 13 : 5;
    for (const [dx, dy] of [[0, 0], [tol, 0], [-tol, 0], [0, tol], [0, -tol]]) {
      mouse.set((x + dx) / W * 2 - 1, 1 - (y + dy) / H * 2); ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects([...list, ...tips], false)[0];
      if (hit) return hit.object.userData.tipOf ? { tip: hit.object.userData.tipOf } : { id: hit.object.parent.userData.id };
    }
    // a cloud is only clicked while it is being read, and only when nothing solid is there
    const cloud = ofStep[clamp(Math.round(S.p), 0, steps.length - 1)].find(q => q.own.length && q.own.every(c => c.isSprite) && !q.inner);
    mouse.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(mouse, camera);
    if (cloud && ray.intersectObjects(cloud.own, false).some(h => h.uv && Math.hypot(h.uv.x - .5, h.uv.y - .5) < .32)) return { id: cloud.id };
    return null;
  }
  const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let moved = 0, gap = 0;
  const down = e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); moved = fingers.size > 1 ? 99 : 0; if (fingers.size === 2) gap = spread(); canvas.setPointerCapture?.(e.pointerId); };
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const move = e => {
    const f = fingers.get(e.pointerId);
    if (!f) { if (e.pointerType === 'mouse') { const [x, y] = local(e), h = at(x, y); if ((h?.id || null) !== S.hover) { S.hover = h?.id || null; wake(); } canvas.style.cursor = h ? 'pointer' : 'grab'; on.hover(h, x, y); } return; }
    const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 2) { const g = spread(); if (gap) S.user.z = clamp(S.user.z * gap / g, .25, 3); gap = g; }
    else if (moved > 5) { S.user.a -= dx * .32; S.user.p += dy * .22; on.hover(null); canvas.style.cursor = 'grabbing'; }
    wake();
  };
  const up = e => { const had = fingers.delete(e.pointerId); if (had && e.type === 'pointerup' && moved <= 6) { const h = at(...local(e)); if (h) on.pick(h, ...local(e)); } if (!fingers.size) canvas.style.cursor = 'grab'; };
  const leave = () => { if (S.hover) { S.hover = null; wake(); } on.hover(null); };
  const lost = e => { e.preventDefault(); on.lost?.(); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', leave); canvas.addEventListener('webglcontextlost', lost);

  const size = () => { const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; renderer.setSize(W, H, false); camera.aspect = W / H; wake(); };
  const ro = new ResizeObserver(size); ro.observe(stage);
  const io = new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) wake(); }); io.observe(stage);
  size();
  // all materials are prepared now, so that nothing halts when a new object comes into view
  for (const w of Object.values(worlds)) w.visible = true;
  renderer.compile(scene, camera);
  for (const w of Object.values(worlds)) w.visible = false;

  function dispose() {
    if (!alive) return; alive = false;
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    scene.traverse(o => { o.geometry?.dispose(); if (o.material) o.material.dispose(); });
    textures.forEach(t => t.dispose()); envMap.dispose(); pm.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }
  return {
    set(p, open) { const was = Math.round(S.p); S.p = clamp(p, 0, steps.length - 1); S.open = smooth(open); if (Math.round(S.p) !== was) { S.user = { a: 0, p: 0, z: 1 }; } wake(); },
    focus(id) { if (S.focus === id) return; S.focus = id; S.user = { a: 0, p: 0, z: 1 }; wake(); },
    zoom(f) { S.user.z = clamp(S.user.z * f, .25, 3); wake(); },
    whole() { S.focus = null; S.user = { a: 0, p: 0, z: 1 }; wake(); },
    ids: () => [...new Set(info.map(x => x.id))], at, ready: () => ready, dispose,
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, moving: !!raf }),
  };
}
