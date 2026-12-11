/* Shoulder surgery alternative page, "Wear in a shallow joint" card: a live 3D close-up of the right shoulder joint in the
   site's glowing glass style (same models as the banner: assets/shoulder-hero/shoulder.bin, BodyParts3D, CC BY-SA 2.1 JP).
   Loops ~10 s through the card's four steps:
     1  a shallow ball and socket: the arm lifts out to the side and the ball rolls on the small, cyan-lit socket  [data-phase="1"]
     2  tendons and labrum hold it steady: pulses run along the rotator cuff to the joint, the labrum ring glows   [data-phase="2"]
     3  wear and old injuries add up: the arm swings again and again, the cartilage speckles and dulls, the cuff fades [data-phase="3"]
     4  pain and weakness reaching: the arm tries to lift but stops short with a tremor; the joint glows red
        (.is-torn on the card shows the "Worn shoulder joint" flag)                                                  [data-phase="4"]
   Mounted by condition.js ([data-glass3d]); adds .is-3d once drawn (the still image shows until then, or if 3D can't run). */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/+esm";

const VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vL = position; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;
// glass bone; fades out with distance from the joint (uC, uR..uR+uW) so the close-up has soft edges; red "hot" area at uHotP
const BONE = `uniform float uOp, uHot, uHotR, uR, uW; uniform vec3 uHotP, uC;
  varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  void main(){ vec3 n=normalize(vN), v=normalize(vV); float f=pow(1.0-abs(dot(n,v)),2.0); vec3 p=vW*.05;
    float grain=.5+.5*sin(p.x*3.1+sin(p.y*2.3))*sin(p.y*4.7+sin(p.z*2.9));
    float fade=1.0-smoothstep(uR,uR+uW,length(vW-uC)); if(fade<.01) discard;
    vec3 core=mix(vec3(.10,.32,.58),vec3(.36,.70,.98),grain); vec3 c=mix(core,vec3(.86,.97,1.0),f);
    float h=uHot*exp(-pow(length(vW-uHotP),2.0)/(uHotR*uHotR)); c=mix(c,vec3(1.0,.36,.32)+f*.3,h*.85);
    gl_FragColor=vec4(c,(.10+.80*f+grain*.06+h*.3)*fade*uOp); }`;
const GLOW = `uniform float uOp, uR, uW; uniform vec3 uC; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.4); float fade=1.0-smoothstep(uR,uR+uW,length(vW-uC));
    vec3 c=vec3(.25,.62,1.0)*f*.6*fade*uOp; float a=clamp(max(c.r,max(c.g,c.b)),0.0,1.0); gl_FragColor=vec4(c/max(a,.001),a); }`;
// rotator cuff: translucent red; uFlow sends bright pulses along it towards the joint (the local origin); uWear dims and frays it
const MUSCLE = `uniform float uOp, uT, uFlow, uWear, uR, uW; uniform vec3 uC; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void main(){ float fade=1.0-smoothstep(uR,uR+uW,length(vW-uC)); if(fade<.01) discard;
    if (hash(floor(vL*.5)) < .28*uWear) discard;
    float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.6); float s=.5+.5*sin(vL.x*1.1+vL.y*.6); float fib=smoothstep(.65,1.0,s);
    float d=length(vL), pulse=pow(.5+.5*sin(d*.16+uT*6.0),8.0)*uFlow;
    vec3 c=mix(vec3(.62,.16,.2),vec3(1.0,.56,.5),clamp(f*.9+fib*.35,0.0,1.0)); c+=vec3(1.0,.75,.6)*pulse*.7;
    gl_FragColor=vec4(c,clamp(.07+f*.42+fib*.1+pulse*.45,0.0,1.0)*fade*uOp*(1.0-.45*uWear)); }`;
// cartilage / labrum: pearly; uLit turns it cyan-bright, uHot red with cracks
const PEARL = `uniform float uOp, uHot, uLit; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vL;
  void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.7); vec3 c=mix(uCol,vec3(1.0),f*.7+.1);
    c=mix(c,vec3(.45,.9,1.0),uLit*.6);
    float crack=step(.78,fract(sin(dot(floor(vL*.7),vec3(12.9,78.2,37.7)))*43758.5)); c=mix(c,vec3(1.0,.38,.34),uHot*(.65+.35*crack));
    gl_FragColor=vec4(c,clamp(.24+f*.45+uLit*.3+uHot*.25,0.0,1.0)*uOp); }`;

function glowTex(r, g, b) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), q = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, `rgba(${r},${g},${b},.95)`); q.addColorStop(.35, `rgba(${r},${g},${b},.35)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = q; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// shoulder.bin -> { name: BufferGeometry } (layout: scripts/bake-shoulder.mjs)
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
  const canvas = root.querySelector(".cd-tear__canvas");
  if (!canvas) return;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const G = await loadParts(new URL(root.getAttribute("data-assets") || "assets/shoulder-hero/", document.baseURI).href + "shoulder.bin");

  /* ---------- landmarks: the humeral head is the origin ---------- */
  const pts = (g, keep) => { const a = g.getAttribute("position"), v = new THREE.Vector3(), o = []; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (keep(v)) o.push(v.clone()); } return o; };
  const mean = (arr) => arr.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, arr.length));
  G.hum.computeBoundingBox(); const hTop = G.hum.boundingBox.max.y;
  const topPts = pts(G.hum, (v) => v.y > hTop - 48), midX = topPts.reduce((s, p) => s + p.x, 0) / topPts.length;
  const headPts = topPts.filter((p) => p.x > midX), H0 = mean(headPts);
  const headR = Math.min(26, headPts.reduce((s, p) => s + p.distanceTo(H0), 0) / headPts.length * 1.05);
  for (const k in G) G[k].translate(-H0.x, -H0.y, -H0.z);
  const sockPts = pts(G.scap, (v) => { const d = v.length(); return d > headR - 3 && d < headR + 6; });
  const sockDir = sockPts.length ? mean(sockPts.map((p) => p.clone().normalize())).normalize() : new THREE.Vector3(1, 0, 0);
  const SOCK = sockDir.clone().multiplyScalar(headR + 2), toHead = sockDir.clone().negate();

  /* ---------- scene ---------- */
  const scene = new THREE.Scene(), joint = new THREE.Group(), armG = new THREE.Group(); joint.add(armG); scene.add(joint);
  const C = { uC: { value: new THREE.Vector3() }, uR: { value: 84 }, uW: { value: 44 }, uT: { value: 0 } };
  const U = (o) => Object.assign(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), C);
  const hotP = new THREE.Vector3(), mats = {};
  const addBone = (key, g, grp) => {
    const u = U({ uOp: 1, uHot: 0, uHotR: headR * 1.4 }); u.uHotP = { value: hotP };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: BONE, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u })); m.renderOrder = 1; grp.add(m);
    const gl = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u })); gl.renderOrder = 5; grp.add(gl);
    mats[key] = u;
  };
  addBone("scap", G.scap, joint); addBone("clav", G.clav, joint); addBone("hum", G.hum, armG);
  const cuffU = U({ uOp: 1, uFlow: 0, uWear: 0 });
  for (const k of ["sup", "inf", "sub", "ter"]) {
    const m = new THREE.Mesh(G[k], new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MUSCLE, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: cuffU }));
    m.renderOrder = 3; joint.add(m);
  }
  const soft = (geo, grp, col) => { const u = { uOp: { value: 1 }, uHot: { value: 0 }, uLit: { value: 0 }, uCol: { value: new THREE.Color(col) } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: PEARL, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u })); m.renderOrder = 4; grp.add(m); return { m, u }; };
  const cart = soft(new THREE.SphereGeometry(headR + .6, 48, 32, 0, Math.PI * 2, 0, Math.PI * .5), armG, 0xc6e8ff);
  cart.m.lookAt(SOCK.clone()); cart.m.rotateX(Math.PI / 2);
  const lab = soft(new THREE.TorusGeometry(15, 2.6, 16, 80), joint, 0xd9f1ff);
  lab.m.position.copy(SOCK.clone().add(toHead.clone().multiplyScalar(2))); lab.m.lookAt(lab.m.position.clone().add(toHead)); lab.m.scale.set(1, 1.3, 1);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(150, 215, 255), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .35 }));
  halo.scale.setScalar(150); halo.renderOrder = 0; scene.add(halo);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 70, 60), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.renderOrder = 9; scene.add(flash);
  // a thin arc tracing how far the arm lifts (cyan while it moves freely, red where it stops)
  const arcMat = new THREE.LineBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const arcGeo = new THREE.BufferGeometry(), ARC_N = 64; arcGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((ARC_N + 1) * 3), 3));
  const arc = new THREE.Line(arcGeo, arcMat); arc.renderOrder = 8; joint.add(arc);
  const setArc = (deg) => { const a = arcGeo.getAttribute("position"); for (let i = 0; i <= ARC_N; i++) { const t = THREE.MathUtils.degToRad(deg * i / ARC_N), r = 100; a.setXYZ(i, -Math.sin(t) * r, -Math.cos(t) * r, 0); } a.needsUpdate = true; arcGeo.setDrawRange(0, ARC_N + 1); };

  /* ---------- renderer / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const camera = new THREE.PerspectiveCamera(30, 1, 5, 4000);
  let W = 0, H = 0;
  const size = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; if (w === W && h === H) return; W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  size(); if ("ResizeObserver" in window) new ResizeObserver(size).observe(canvas);

  /* ---------- animation ---------- */
  const steps = [...root.querySelectorAll("[data-phase]")];
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const LOOP = 10.5, D = THREE.MathUtils.degToRad;
  let lastPhase = -1;
  function pose(t) {
    const u = t % LOOP, back = 1 - sm(9.2, 10.3, u);
    const p1 = sm(.3, 1.0, u), p2 = sm(2.4, 3.0, u), p3 = sm(4.6, 5.1, u), p4 = sm(7.0, 7.4, u);
    // arm: 1 lifts smoothly to 75°, 2 holds steady, 3 swings repeatedly (years of use), 4 tries again but stops short at ~42° with a tremor
    let abd;
    if (u < 2.4) abd = 75 * sm(.4, 2.1, u);
    else if (u < 4.6) abd = 75 - 4 * Math.sin((u - 2.4) * 2.2) * sm(2.4, 2.8, u);
    else if (u < 7.0) {
      const swing = 18 + 34 * Math.abs(Math.sin((u - 4.6) * 7.5));
      abd = THREE.MathUtils.lerp(THREE.MathUtils.lerp(75, swing, sm(4.6, 5.0, u)), 10, sm(6.6, 7.0, u));
    }
    else abd = 10 + 32 * sm(7.0, 8.0, u) + (u > 7.9 ? Math.sin(u * 46) * 1.6 : 0);
    abd *= back;
    armG.rotation.set(0, 0, -D(abd));
    // the ball sits a touch out of the worn socket when it stops short
    armG.position.copy(toHead).multiplyScalar(2.2 * p4 * back);
    const steady = p2 * (1 - p3), wear = p3 * back, pain = p4 * back, beat = .5 + .5 * Math.sin(t * 5.5);
    cuffU.uFlow.value = steady + .35 * (1 - p2) * p1 * (1 - p3); cuffU.uWear.value = wear * .8; cuffU.uT.value = t;
    lab.u.uLit.value = Math.max(p1 * (1 - p2) * .8, steady) * (1 - wear); cart.u.uLit.value = p1 * (1 - p3) * .5;
    cart.u.uHot.value = wear * .55 + pain * (.35 + .25 * beat); lab.u.uHot.value = wear * .35 + pain * .4;
    scene.updateMatrixWorld(true);
    hotP.set(0, 0, 0).applyMatrix4(joint.matrixWorld); C.uC.value.copy(hotP);
    for (const k of ["hum", "scap"]) mats[k].uHot.value = wear * .3 + pain * (.55 + .35 * beat);
    flash.position.copy(hotP); flash.material.opacity = pain * (.45 + .45 * beat) + wear * .15; flash.scale.setScalar(55 + 16 * beat * pain);
    halo.position.copy(hotP); halo.material.opacity = .3 + .1 * Math.sin(t * 1.4);
    // lift arc: cyan in step 1, red when the arm stops short in step 4
    setArc(Math.max(2, abd)); arcMat.opacity = (p1 * (1 - p2) * .8 + pain * .9) * back;
    arcMat.color.setHex(pain > .5 ? 0xff6b5e : 0x8fe3ff);
    // camera: three-quarter front view of the joint, drifting slightly
    joint.rotation.y = -.42 + Math.sin(t * .35) * .1;
    const tanF = Math.tan(D(camera.fov / 2)), span = 230, dist = Math.max(span / 2 / tanF, span / 2 / tanF / Math.max(.6, W / Math.max(1, H)));
    const tgt = new THREE.Vector3(W < H * 1.1 ? 8 : -28, -14, 0);
    camera.position.set(tgt.x, tgt.y + dist * .12, tgt.z + dist); camera.lookAt(tgt);
    // steps
    const phase = u < .3 || u > 9.2 ? 0 : u < 2.4 ? 1 : u < 4.6 ? 2 : u < 7.0 ? 3 : 4;
    if (phase !== lastPhase) { steps.forEach((s) => s.classList.toggle("is-on", +s.getAttribute("data-phase") <= phase && phase > 0)); root.classList.toggle("is-torn", phase === 4); lastPhase = phase; }
  }

  /* ---------- loop, only while on screen ---------- */
  const clock = new THREE.Clock(); let raf = 0, t = 0, visible = true, shown = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function frame() {
    raf = 0; if (!visible || document.hidden) return;
    t += Math.min(.1, clock.getDelta());
    size(); pose(reduced ? 8.4 : t); renderer.render(scene, camera);
    if (!shown) { shown = true; root.classList.add("is-3d"); }
    if (!reduced) raf = requestAnimationFrame(frame);
  }
  if (/[?&]msc-debug\b/.test(location.search)) window.__shoulderCauseAt = (u) => { t = u; size(); pose(u); renderer.render(scene, camera); };
  const start = () => { if (!raf) { clock.getDelta(); raf = requestAnimationFrame(frame); } };
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: "60px" }).observe(canvas);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  start();
}
