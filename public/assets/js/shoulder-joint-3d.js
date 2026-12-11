/* Shoulder banner (shoulder-surgery-alternative.html): a live, glowing 3D shoulder joint, the shoulder version of knee-joint-3d.js.
   Models: assets/shoulder-hero/shoulder.bin, baked by scripts/bake-shoulder.mjs from BodyParts3D (CC BY-SA 2.1 JP):
   right scapula, clavicle, humerus and the four rotator cuff muscles (mm, +y up, +z front, the arm on the -x side).
   Built here: head cartilage, labrum (ring on the socket rim), subacromial bursa, joint capsule.
   Scroll steps (knee-hero.js writes --msc-p on the section, 0..1):
     1 (0 – .33)   the whole shoulder, glass bones glowing ice-blue, swaying slowly while the arm lifts and lowers
     2 (.33 – .66) "Looking beneath the surface": the arm eases out of the socket, the muscles fade back, a scan ring
                   sweeps over the joint and the worn ball-and-socket glows red
     3 (.66 – 1)   closer, held at a three-quarter view; the parts are named one by one with pointer lines
   Same API as knee-joint-3d.js: mount(root), canvas[data-glass-view="hero"], [data-glass-label] tags; adds .is-3d once drawn. */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/+esm";

const VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vL = position; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;
// glass bone: ice-blue body, bright rim, inner grain; a red "hot" area around uHotP (the worn joint); fades below uFadeY
// (premium: a soft band of light sweeps up the bones (uSweep, world y), and the rim shifts from cyan to a faint violet)
const BONE = `uniform float uOp; uniform float uHot; uniform vec3 uHotP; uniform float uHotR; uniform vec2 uFadeY; uniform float uPulse; uniform float uSweep;
  varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  void main(){ vec3 n=normalize(vN), v=normalize(vV); float f=pow(1.0-abs(dot(n,v)),2.0); vec3 p=vW*.05;
    float grain=.5+.5*sin(p.x*3.1+sin(p.y*2.3))*sin(p.y*4.7+sin(p.z*2.9));
    float fade=smoothstep(uFadeY.x,uFadeY.y,vL.y);
    vec3 rim=mix(vec3(.86,.97,1.0),vec3(.80,.78,1.0),smoothstep(.55,1.0,f)*.6);
    vec3 core=mix(vec3(.10,.32,.58),vec3(.36,.70,.98),grain); vec3 c=mix(core,rim,f);
    float sw=exp(-pow((vW.y-uSweep)/7.0,2.0)); c+=vec3(.45,.85,1.0)*sw*.55;
    float h=uHot*exp(-pow(length(vW-uHotP),2.0)/(uHotR*uHotR)); c=mix(c,vec3(1.0,.36,.32)+f*.3,h*.85);
    gl_FragColor=vec4(c*uPulse,(.10+.80*f+grain*.06+h*.25+sw*.22)*fade*uOp); }`;
const GLOW = `uniform float uOp; uniform vec2 uFadeY; uniform float uPulse; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.4); float fade=smoothstep(uFadeY.x,uFadeY.y,vL.y);
    vec3 c=vec3(.25,.62,1.0)*f*.6*fade*uOp*uPulse; float a=clamp(max(c.r,max(c.g,c.b)),0.0,1.0); gl_FragColor=vec4(c/max(a,.001),a); }`;
// muscle: translucent red with fibre stripes that shimmer slowly. uCalm (0..1) turns the healthy muscle into cool blue glass;
// uHotR > 0 keeps the red to a spot around uHotP (the torn tendon), otherwise uHot reddens the whole muscle
const MUSCLE = `uniform float uOp; uniform float uHot; uniform float uTime; uniform float uCalm; uniform vec3 uHotP; uniform float uHotR;
  varying vec3 vN; varying vec3 vV; varying vec3 vL; varying vec3 vW;
  void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.6); float s=.5+.5*sin(vL.x*1.1+vL.y*.6); float fib=smoothstep(.65,1.0,s);
    float sh=.5+.5*sin(vL.y*.08-uTime*1.2);
    float h=uHotR>0.0 ? uHot*exp(-pow(length(vW-uHotP)/uHotR,2.0)) : uHot;
    vec3 c=mix(vec3(.62,.16,.2),vec3(1.0,.56,.5),clamp(f*.9+fib*.35,0.0,1.0));
    c=mix(c,mix(vec3(.16,.42,.66),vec3(.62,.86,1.0),clamp(f*.9+fib*.35,0.0,1.0)),uCalm);
    c=mix(c,vec3(1.0,.33,.28)+fib*.12,clamp(h*1.1,0.0,1.0));
    gl_FragColor=vec4(c,clamp(.05+f*.4+fib*.1+sh*.04+h*.55,0.0,1.0)*uOp); }`;
// pearly soft tissue (cartilage, labrum, bursa, capsule); turns red with uHot
const PEARL = `uniform float uOp; uniform float uHot; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vL;
  void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.7); vec3 c=mix(uCol,vec3(1.0),f*.7+.1);
    float crack=step(.82,fract(sin(dot(floor(vL*.6),vec3(12.9,78.2,37.7)))*43758.5)); c=mix(c,vec3(1.0,.38,.34),uHot*(.75+.25*crack));
    gl_FragColor=vec4(c,clamp(.22+f*.45+uHot*.25,0.0,1.0)*uOp); }`;
// floating light particles
const DOT_VERT = `uniform float uTime; uniform float uSize; attribute float aSeed; varying float vA;
  void main(){ vec3 p = position; p.y += mod(uTime * (6.0 + aSeed * 10.0) + aSeed * 400.0, 460.0) - 230.0; p.x += sin(uTime * .3 + aSeed * 20.0) * 8.0;
    vec4 mv = modelViewMatrix * vec4(p, 1.0); vA = (.35 + .65 * fract(aSeed * 7.3)) * (1.0 - smoothstep(170.0, 230.0, abs(p.y)));
    gl_PointSize = uSize * (300.0 / -mv.z) * (.6 + fract(aSeed * 3.1)); gl_Position = projectionMatrix * mv; }`;
const DOT_FRAG = `varying float vA; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.55, .85, 1.0), smoothstep(.5, .0, r) * vA * .55); }`;

function glowTex(r, g, b) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), q = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, `rgba(${r},${g},${b},.95)`); q.addColorStop(.35, `rgba(${r},${g},${b},.35)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = q; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// shoulder.bin -> { name: BufferGeometry } (see scripts/bake-shoulder.mjs for the layout)
async function loadParts(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  if (new TextDecoder().decode(new Uint8Array(buf, 0, 4)) !== "SHB1") throw new Error("shoulder.bin: bad file");
  const hl = new DataView(buf).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), base = 8 + hl;
  const out = {};
  for (const p of H.parts) {
    const q = new Uint16Array(buf, base + p.pos, p.verts * 3), pos = new Float32Array(p.verts * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = H.min[i % 3] + q[i] * H.scale[i % 3];
    const idx = p.u32 ? new Uint32Array(buf, base + p.idx, p.count) : new Uint16Array(buf, base + p.idx, p.count);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx.slice(), 1));
    g.computeVertexNormals(); out[p.name] = g;
  }
  return out;
}

export async function mount(root) {
  const canvas = root.querySelector('canvas[data-glass-view="hero"]');
  if (!canvas) return;
  const base = new URL(root.getAttribute("data-assets") || "assets/shoulder-hero/", document.baseURI).href;
  const filesUrl = window.__MSC_FILES && window.__MSC_FILES["shoulder.bin"];   // single-file share copy
  const G = await loadParts(filesUrl || base + "shoulder.bin");
  const small = Math.min(innerWidth, innerHeight) < 700;

  /* ---------- landmarks (as in the render tool that made the stills) ---------- */
  const pts = (g, keep, step = 2) => { const a = g.getAttribute("position"), v = new THREE.Vector3(), o = []; for (let i = 0; i < a.count; i += step) { v.fromBufferAttribute(a, i); if (keep(v)) o.push(v.clone()); } return o; };
  const mean = (arr) => arr.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, arr.length));
  G.hum.computeBoundingBox(); const hTop = G.hum.boundingBox.max.y;
  const topPts = pts(G.hum, (v) => v.y > hTop - 48, 1), midX = topPts.reduce((s, p) => s + p.x, 0) / topPts.length;
  const headPts = topPts.filter((p) => p.x > midX), H0 = mean(headPts);
  const headR = Math.min(26, headPts.reduce((s, p) => s + p.distanceTo(H0), 0) / headPts.length * 1.05);
  for (const k in G) { G[k].translate(-H0.x, -H0.y, -H0.z); G[k].computeBoundingBox(); }   // the humeral head is the origin
  const sockPts = pts(G.scap, (v) => { const d = v.length(); return d > headR - 3 && d < headR + 6; }, 1);
  const sockDir = sockPts.length ? mean(sockPts.map((p) => p.clone().normalize())).normalize() : new THREE.Vector3(1, 0, 0);
  const SOCK = sockDir.clone().multiplyScalar(headR + 2), toHead = sockDir.clone().negate();
  const roof = pts(G.scap, (v) => v.y > headR * .6 && v.y < headR + 45 && Math.hypot(v.x, v.z) < 32, 1);
  const ROOF = roof.length ? mean(roof) : new THREE.Vector3(0, headR + 18, 0);
  const GT = mean(pts(G.hum, (v) => v.y > -20 && v.y < 12 && v.x < -18));
  const scapBody = mean(pts(G.scap, (v) => v.y < -55 && v.y > -95));
  const shaft = mean(pts(G.hum, (v) => v.y < -105 && v.y > -125));
  const supNear = mean(pts(G.sup, (v) => v.length() < headR + 40));
  const clavMid = G.clav.boundingBox.getCenter(new THREE.Vector3());
  // data-focus="cuff" (rotator cuff page): the four cuff muscles stay in view and glow red instead of the ball and socket
  const CUFF = root.getAttribute("data-focus") === "cuff";
  const belly = (g, r0, r1) => mean(pts(g, (v) => { const d = v.length(); return d > r0 && d < r1; }));

  /* ---------- scene ---------- */
  const scene = new THREE.Scene(), joint = new THREE.Group(), armG = new THREE.Group(); joint.add(armG); scene.add(joint);
  const T = { uTime: { value: 0 }, uPulse: { value: 1 }, uSweep: { value: -999 } };
  const U = (o) => Object.assign(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), T);
  const mats = {};
  const addBone = (key, g, grp, fadeY) => {
    const u = U({ uOp: 1, uHot: 0, uHotP: new THREE.Vector3(), uHotR: headR * 1.3, uFadeY: new THREE.Vector2(fadeY[0], fadeY[1]) });
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: BONE, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u })); m.renderOrder = 1; grp.add(m);
    const gl = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u })); gl.renderOrder = 5; grp.add(gl);
    mats[key] = u;
  };
  addBone("scap", G.scap, joint, [-999, -998]); addBone("clav", G.clav, joint, [-999, -998]); addBone("hum", G.hum, armG, [-250, -150]);
  for (const k of ["sup", "inf", "sub", "ter"]) {
    const u = U({ uOp: 1, uHot: 0, uCalm: CUFF ? .8 : 0, uHotP: new THREE.Vector3(), uHotR: CUFF ? headR * 1.25 : 0 });
    const m = new THREE.Mesh(G[k], new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MUSCLE, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u }));
    m.renderOrder = 3; joint.add(m); mats[k] = u;
  }
  const addSoft = (key, geo, grp, col) => {
    const u = U({ uOp: 1, uHot: 0, uCol: new THREE.Color(col) });
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: PEARL, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u }));
    m.renderOrder = 4; grp.add(m); mats[key] = u; return m;
  };
  const cart = addSoft("cart", new THREE.SphereGeometry(headR + .6, 48, 32, 0, Math.PI * 2, 0, Math.PI * .5), armG, 0xc6e8ff);
  cart.lookAt(SOCK.clone()); cart.rotateX(Math.PI / 2);
  const lab = addSoft("labrum", new THREE.TorusGeometry(15, 2.6, 16, 80), joint, 0xd9f1ff);
  lab.position.copy(SOCK.clone().add(toHead.clone().multiplyScalar(2))); lab.lookAt(lab.position.clone().add(toHead)); lab.scale.set(1, 1.3, 1);
  const bursa = addSoft("bursa", new THREE.SphereGeometry(17, 32, 20), joint, 0xcfeeff);
  bursa.position.copy(ROOF.clone().lerp(new THREE.Vector3(0, headR, 0), .55)); bursa.scale.set(1.15, .38, 1);
  const cap = addSoft("capsule", new THREE.SphereGeometry(headR + 7, 48, 32), joint, 0xbfe3ff);
  cap.position.copy(SOCK.clone().multiplyScalar(.45)); cap.scale.set(1, 1.12, 1);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(150, 215, 255), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .4 }));
  halo.scale.setScalar(230); halo.renderOrder = 0; scene.add(halo);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 70, 60), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.renderOrder = 9; scene.add(flash);
  // scan ring around the joint (step 2)
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(62, .9, 8, 120), ringMat); ring.rotation.x = Math.PI / 2 - .38; ring.renderOrder = 7; scene.add(ring);
  const ringDisc = new THREE.Mesh(new THREE.RingGeometry(18, 62, 96), new THREE.MeshBasicMaterial({ color: 0x3fa9ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  ringDisc.rotation.x = Math.PI / 2 - .38; ringDisc.renderOrder = 7; scene.add(ringDisc);
  // holographic HUD around the joint: a tick ring, three turning arcs and a faint dashed orbit. In step 1 it lies tilted
  // like an orbit around the shoulder; from step 2 it turns to face the camera and closes in on the joint like a scan reticle
  const hud = new THREE.Group(), hudMats = [];
  const hudMat = (op) => { const m = new THREE.LineBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: op, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }); m.userData.base = op; hudMats.push(m); return m; };
  const lineGeo = (P) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return g; };
  const ticks = (R, n) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, l = i % 10 === 0 ? 7 : 3; P.push(Math.cos(a) * R, Math.sin(a) * R, 0, Math.cos(a) * (R + l), Math.sin(a) * (R + l), 0); } return lineGeo(P); };
  const arc = (R, a0, a1) => { const P = []; for (let i = 0; i <= 64; i++) { const a = a0 + (a1 - a0) * i / 64; P.push(Math.cos(a) * R, Math.sin(a) * R, 0); } return lineGeo(P); };
  const tickRing = new THREE.LineSegments(ticks(56, 120), hudMat(.42));
  const arcs = new THREE.Group(); for (let k = 0; k < 3; k++) arcs.add(new THREE.Line(arc(68, k * 2.094, k * 2.094 + 1.25), hudMat(.75)));
  const dashMat = new THREE.LineDashedMaterial({ color: 0x8fe3ff, dashSize: 2.5, gapSize: 4, transparent: true, opacity: .32, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  dashMat.userData.base = .32; hudMats.push(dashMat);
  const orbit = new THREE.Line(arc(84, 0, Math.PI * 2), dashMat); orbit.computeLineDistances();
  hud.add(tickRing, arcs, orbit); hud.traverse((o) => { o.renderOrder = 8; }); scene.add(hud);
  // particles
  const NP = small ? 90 : 170, dp = new Float32Array(NP * 3), ds = new Float32Array(NP);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < NP; i++) { const a = rnd() * Math.PI * 2, r = 60 + rnd() * 200; dp[i * 3] = Math.cos(a) * r; dp[i * 3 + 1] = (rnd() - .5) * 460; dp[i * 3 + 2] = Math.sin(a) * r; ds[i] = rnd(); }
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute("position", new THREE.BufferAttribute(dp, 3)); dgeo.setAttribute("aSeed", new THREE.BufferAttribute(ds, 1));
  const dots = new THREE.Points(dgeo, new THREE.ShaderMaterial({ vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: T.uTime, uSize: { value: small ? 5 : 6 } } }));
  dots.renderOrder = 0; scene.add(dots);

  /* ---------- label anchors (keys = the data-glass-label tags in the banner) ---------- */
  const A = (grp, p) => { const o = new THREE.Object3D(); o.position.copy(p); grp.add(o); return o; };
  const anchors = {
    clavicle: A(joint, clavMid.clone().lerp(ROOF, .25)),
    acromion: A(joint, ROOF.clone().add(new THREE.Vector3(0, 4, 0))),
    bursa: A(joint, bursa.position.clone()),
    cuff: A(joint, supNear),
    head: A(armG, new THREE.Vector3(-headR * .35, headR * .2, headR * .7)),
    labrum: A(joint, lab.position.clone().add(new THREE.Vector3(0, 0, 14))),
    scapula: A(joint, scapBody),
    humerus: A(armG, shaft),
    // rotator cuff page: each cuff muscle (a point on its belly) and the tendon attachment on the arm bone
    tendon: A(armG, GT.clone().lerp(new THREE.Vector3(0, headR, 0), .35)),
    supraspinatus: A(joint, belly(G.sup, 45, 95)),
    infraspinatus: A(joint, belly(G.inf, 85, 140)),
    teresminor: A(joint, belly(G.ter, 45, 95)),
    subscapularis: A(joint, belly(G.sub, 30, 60)),
  };

  /* ---------- renderer / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: small ? "default" : "low-power" });
  renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.25)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const camera = new THREE.PerspectiveCamera(28, 1, 5, 6000);
  const v = { w: 0, h: 0, visible: true };
  v.size = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; if (w === v.w && h === v.h) return; v.w = w; v.h = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  v.size();
  if ("ResizeObserver" in window) new ResizeObserver(v.size).observe(canvas);

  /* ---------- labels (step 3): numbered glass callout cards, each joined to its 3D point by an elbow pointer line that
     draws itself in, with a glowing dot and a pulsing ring on the point ---------- */
  const NS = "http://www.w3.org/2000/svg", lineSvg = root.querySelector(".msc-knee__labels--glass .msc-knee__lines");
  const labels = [...root.querySelectorAll("[data-glass-label]")].map((tag, i) => {
    const L = { tag, key: tag.getAttribute("data-glass-label"), i, line: null, dot: null, ring: null };
    if (lineSvg) {
      L.line = document.createElementNS(NS, "polyline"); L.line.setAttribute("class", "msc-pro__line");
      L.ring = document.createElementNS(NS, "circle"); L.ring.setAttribute("r", "9"); L.ring.setAttribute("class", "msc-pro__ring");
      L.dot = document.createElementNS(NS, "circle"); L.dot.setAttribute("r", "3.6"); L.dot.setAttribute("class", "msc-pro__dot");
      L.ring.style.animationDelay = (-i * .37).toFixed(2) + "s";
      lineSvg.append(L.line, L.ring, L.dot);
    }
    return L;
  }).filter((L) => anchors[L.key]);
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const pv = new THREE.Vector3(), jw = new THREE.Vector3(), hw = new THREE.Vector3();
  const hdrH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 80;
  // which labels show on phones, and which go in the left column on desktop (data-phone-keys / data-left-keys override)
  const keyList = (attr, def) => (root.getAttribute(attr) || def).split(/[\s,]+/).filter(Boolean);
  const PHONE_KEYS = keyList("data-phone-keys", "clavicle cuff head labrum scapula");
  const LEFT_KEYS = keyList("data-left-keys", "acromion bursa head humerus");
  // the pointer: from the 3D point, a slanted run, then a short level run into the card's edge (dir = +1 card on the right)
  function draw(L, P, ex, ey, dir, o) {
    if (!L.line) return;
    const kx = ex - dir * Math.min(34, Math.abs(ex - P.x) * .4);
    L.line.setAttribute("points", P.x.toFixed(1) + "," + P.y.toFixed(1) + " " + kx.toFixed(1) + "," + ey.toFixed(1) + " " + ex.toFixed(1) + "," + ey.toFixed(1));
    const len = Math.hypot(kx - P.x, ey - P.y) + Math.abs(ex - kx);
    L.line.style.strokeDasharray = len.toFixed(1); L.line.style.strokeDashoffset = (len * (1 - o)).toFixed(1);
    for (const c of [L.dot, L.ring]) { c.setAttribute("cx", P.x.toFixed(1)); c.setAttribute("cy", P.y.toFixed(1)); }
  }
  function placeLabels() {
    const W = v.w, H = v.h, mobile = W <= 820;
    if (lineSvg) lineSvg.setAttribute("viewBox", "0 0 " + W + " " + H);
    jw.set(0, 0, 0).applyMatrix4(joint.matrixWorld).project(camera); const kx = (jw.x + 1) / 2 * W;
    const list = [];
    for (const L of labels) {
      let o = sm(.71 + L.i * .016, .77 + L.i * .016, ps);
      if (mobile && !PHONE_KEYS.includes(L.key)) o = 0;
      // the card slides in a little after its pointer has drawn
      const oc = sm(.35, 1, o);
      L.tag.style.opacity = oc.toFixed(3); L.tag.style.setProperty("--in", (1 - oc).toFixed(3));
      if (L.line) { L.dot.style.opacity = o.toFixed(3); L.ring.style.opacity = o.toFixed(3); L.line.style.opacity = o > 0 ? "1" : "0"; }
      L.o = o;
      if (o <= 0) continue;
      anchors[L.key].getWorldPosition(pv).project(camera);
      list.push({ L, x: (pv.x + 1) / 2 * W, y: (1 - pv.y) / 2 * H });
    }
    list.sort((a, b) => a.y - b.y);
    const hdr = hdrH();
    let textR = 0, textT = H;
    const cr = canvas.getBoundingClientRect();
    for (const el of root.querySelectorAll(".msc-knee__station--end > *")) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      if (mobile) textT = Math.min(textT, r.top - cr.top); else textR = Math.max(textR, r.right - cr.left);
    }
    const put = (L, tx, ty) => { L.tag.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0)"; };
    if (!mobile) {
      // desktop: two even columns, the arm-side parts left of the joint (between the text and the figure), the rest on the right
      const byNo = (p, q) => p.L.i - q.L.i;   // cards keep their number order (01 at the top)
      const cols = { l: list.filter((P) => LEFT_KEYS.includes(P.L.key)).sort(byNo), r: list.filter((P) => !LEFT_KEYS.includes(P.L.key)).sort(byNo) };
      for (const side of ["l", "r"]) {
        const S = cols[side]; if (!S.length) continue;
        const th = Math.max(...S.map((P) => P.L.tag.offsetHeight)) || 44, step = th + 22, mw = Math.max(...S.map((P) => P.L.tag.offsetWidth));
        const mid = S.reduce((s, P) => s + P.y, 0) / S.length, span = (S.length - 1) * step;
        const y0 = Math.max(hdr + 20, Math.min(H - 100 - span - th, mid - span / 2 - th / 2));
        S.forEach((P, k) => {
          const L = P.L, tw = L.tag.offsetWidth, ty = y0 + k * step;
          let tx;
          if (side === "l") { const end = Math.min(kx - 110, Math.min(...S.map((Q) => Q.x)) - 70); tx = Math.max(textR + 24, end - mw) + (mw - tw); }
          else tx = Math.min(W - mw - 24, Math.max(...S.map((Q) => Q.x)) + 80);
          put(L, tx, ty);
          draw(L, P, side === "l" ? tx + tw : tx, ty + L.tag.offsetHeight / 2, side === "l" ? -1 : 1, L.o);
        });
      }
      return;
    }
    // phones: the short set, cards stacked above the text on whichever side of the joint the point is
    const placed = { l: [], r: [] };
    for (const P of list) {
      const L = P.L, tw = L.tag.offsetWidth, th = L.tag.offsetHeight, left = P.x < kx - 10;
      let tx = left ? Math.max(8, P.x - 30 - tw) : Math.min(W - tw - 8, P.x + 30);
      const bottom = Math.max(hdr + 12 + th * 2, Math.min(H * .56, textT - 10) - th);
      let ty = Math.max(hdr + 12, Math.min(bottom, P.y - th / 2)); const col = placed[left ? "l" : "r"];
      for (const y of col) if (Math.abs(y - ty) < th + 8) ty = y + th + 8;
      if (ty > bottom) { ty = bottom; for (let k = col.length - 1; k >= 0 && Math.abs(col[k] - ty) < th + 8; k--) ty = col[k] - th - 8; }
      col.push(ty);
      put(L, tx, ty);
      draw(L, P, left ? tx + tw : tx, ty + th / 2, left ? -1 : 1, L.o);
    }
  }

  /* ---------- per-frame pose ---------- */
  const progress = () => parseFloat(root.style.getPropertyValue("--msc-p")) || 0;
  let ps = progress();
  const FACE = -.42;   // held angle in steps 2-3: three-quarter front view
  const hp = new THREE.Vector3(), D = THREE.MathUtils.degToRad;
  function pose(t) {
    const a = sm(.27, .4, ps), b = sm(.61, .72, ps), mobile = v.w <= 820;
    const open = a * (1 - b) + b * .35;             // the arm eases out of the socket in step 2, partly back in step 3
    const settle = sm(.2, .45, ps);
    // step 1: the shoulder sways and the arm lifts and lowers; it settles to the held view
    const sway = -.32 + Math.sin(t * .28) * .5;
    joint.rotation.y = sway + (FACE + Math.sin(t * .35) * .05 - sway) * settle;
    const lift = (14 + 12 * Math.sin(t * .7)) * (1 - settle) + 6 * settle;
    armG.rotation.set(0, 0, 0); armG.rotateZ(-D(lift)); armG.rotateX(-D(6 * Math.sin(t * .5) * (1 - settle)));
    armG.position.copy(toHead).multiplyScalar(9 * open).add(new THREE.Vector3(0, -5 * open, 0));
    // muscles fade back while we look inside; the joint glows red (worn ball and socket)
    const mu = CUFF ? 1 - .22 * a * (1 - b) : 1 - .78 * a * (1 - b) - .4 * b;
    for (const k of ["sup", "inf", "sub", "ter"]) mats[k].uOp.value = mu;
    const pulse = .5 + .5 * Math.sin(t * 2.2), hot = (CUFF ? 1 : .35 + .65 * Math.max(a, b)) * (.75 + .25 * pulse);

    const jh = CUFF ? .2 : 1;   // how red the ball and socket get
    mats.cart.uHot.value = hot * .9 * jh; mats.labrum.uHot.value = hot * .6 * jh; mats.cart.uOp.value = .6 + .4 * open; mats.labrum.uOp.value = .7 + .3 * open;
    mats.bursa.uOp.value = .5 + .5 * b; mats.capsule.uOp.value = .12 + .2 * a * (1 - b);
    scene.updateMatrixWorld(true);
    hp.set(0, 0, 0).applyMatrix4(joint.matrixWorld);
    if (CUFF) anchors.tendon.getWorldPosition(hw); else hw.copy(hp);   // the red spot: the tendon attachment, or the joint
    for (const k of ["hum", "scap"]) { mats[k].uHot.value = hot * (CUFF ? .5 : .75); mats[k].uHotP.value.copy(hw); }
    // rotator cuff: the same red spot on the torn tendon in every step (the cuff muscles stay blue glass elsewhere)
    if (CUFF) for (const k of ["sup", "inf", "sub", "ter"]) { mats[k].uHot.value = (.8 + .2 * pulse) * (k === "sup" ? 1 : .55); mats[k].uHotP.value.copy(hw); }
    T.uPulse.value = .93 + Math.sin(t * 1.5) * .07;
    flash.position.copy(hw); flash.material.opacity = (CUFF ? .6 : .35 + .4 * Math.max(a, b)) * (.7 + .3 * pulse); flash.scale.setScalar(70 + 14 * pulse);
    halo.position.copy(hp); halo.material.opacity = (.45 + .2 * Math.sin(t * 1.5));
    T.uSweep.value = hp.y - 200 + ((t / 7) % 1) * 300;   // a band of light rising up the bones every 7 s
    // scan ring sweeps over the joint in step 2
    const sc = a * (1 - b);
    const rc = CUFF ? hw : hp;   // rotator cuff: the scan passes over the torn tendon
    ring.position.set(rc.x, rc.y + Math.sin(t * 1.1) * (CUFF ? 35 : 55), rc.z); ringDisc.position.copy(ring.position);
    ringMat.opacity = .75 * sc; ringDisc.material.opacity = .12 * sc; ring.scale.setScalar(1 + .06 * Math.sin(t * 2.2)); ringDisc.scale.copy(ring.scale);
    // camera: the whole shoulder in step 1, closer on the joint in steps 2-3
    const hdr = Math.min(v.h * .3, hdrH()), free = Math.max(.4, (v.h - hdr) / v.h);
    const tanF = Math.tan(D(camera.fov / 2));
    const span = (mobile ? 330 : 300) * (1 - .12 * a * (1 - b)) * (1 + (mobile ? -.14 : .12) * b);   // desktop step 3 pulls back a little: room for the callout columns
    const dist = (span / free) / 2 / tanF / (mobile ? Math.min(1, camera.aspect * 1.6) : 1);
    const tgt = new THREE.Vector3(18, -40, 0).lerp(new THREE.Vector3(14, -18, 0), Math.max(a, b));
    const el = .12 + .06 * b;
    camera.position.set(tgt.x, tgt.y + Math.sin(el) * dist, tgt.z + Math.cos(el) * dist); camera.lookAt(tgt);
    const ax = mobile ? .5 : .68 + b * .03, ay = mobile ? (hdr / v.h) + free * .36 : (hdr / v.h) + free * .5;
    camera.setViewOffset(v.w, v.h, -(ax - .5) * v.w, -(ay - .5) * v.h, v.w, v.h);
    // HUD: a tilted orbit in step 1, a facing reticle locked on the joint from step 2
    const lock = Math.max(a, b);
    hud.position.copy(hp); hud.quaternion.copy(camera.quaternion); hud.rotateX(1.2 * (1 - lock)); hud.rotateZ(-.25 * (1 - lock));
    hud.scale.setScalar(1.55 - .5 * lock);
    tickRing.rotation.z = t * .12; arcs.rotation.z = -t * .4; orbit.rotation.z = t * .06;
    const hv = (.5 + .5 * lock) * (1 - .3 * b);
    for (const m of hudMats) m.opacity = m.userData.base * hv;
    scene.updateMatrixWorld(true);
  }

  /* ---------- loop (only while on screen) ---------- */
  const clock = new THREE.Clock();
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0, t = 0, shown = false;
  if (/[?&]msc-debug\b/.test(location.search)) window.__shoulderAnchors = () => {
    const out = {}; for (const k in anchors) { anchors[k].getWorldPosition(pv).project(camera); out[k] = [Math.round((pv.x + 1) / 2 * v.w), Math.round((1 - pv.y) / 2 * v.h)]; }
    return out;
  };
  function frame() {
    raf = 0;
    if (!v.visible || document.hidden) return;
    const dt = Math.min(.05, clock.getDelta()); if (!still) t += dt; T.uTime.value = t;
    ps += (progress() - ps) * Math.min(1, dt * 11);
    v.size(); pose(t); renderer.render(scene, camera);
    if (labels.length) placeLabels();
    if (!shown) { shown = true; root.classList.add("is-3d"); }
    raf = requestAnimationFrame(frame);
  }
  const start = () => { if (!raf) { clock.getDelta(); raf = requestAnimationFrame(frame); } };
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { v.visible = es[0].isIntersecting; if (v.visible) start(); }, { rootMargin: "80px" }).observe(canvas);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  start();
}
