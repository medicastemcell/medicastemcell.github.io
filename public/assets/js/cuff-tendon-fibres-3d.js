/* Rotator cuff tear page, "Lifting under strain" card (Load + wear): a macro 3D close-up of the rotator cuff tendon itself,
   not the whole shoulder (that view is used on shoulder-surgery-alternative.html). Some 170 glowing fibres run from the red
   muscle on the left into the glass head of the upper arm bone on the right. Procedural, no model files.
   Loops ~11 s through the card's four steps:
     1  arm lifted away from the body: the bone turns (the arm lifts), the tendon wraps over the head; a cyan arc shows the lift [data-phase="1"]
     2  the cuff tendons take the load: the crimped fibres pull straight and bright pulses run along them; the footprint glows amber [data-phase="2"]
     3  fraying from wear or a sudden pull: the arm jerks; fibres snap one after another near the bone, curl back red, sparks fly  [data-phase="3"]
     4  tendon torn at the bone: the whole tendon lets go and springs back, leaving a red, empty footprint on the bone; the arm sinks
        (.is-torn on the card shows the "Rotator cuff tear" flag)                                                                [data-phase="4"]
   Mounted by condition.js ([data-glass3d]); adds .is-3d once drawn (the still image shows until then, or if 3D can't run). */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/+esm";

const N = 240, SEG = 56, RAD = 5;            // fibres, segments along each, sides around each
const C2 = [118, -58], HEAD_R = 90;          // centre (x, y) and radius of the bone's head; the fibres end on its surface
const X0 = -240, X1 = 118 - Math.sqrt(HEAD_R * HEAD_R - 58 * 58);   // muscle end, footprint on the head

// fibre: a unit tube along x (x = 0..1 along the fibre), bent into place on the GPU
const FIB_VERT = `attribute vec2 aOff; attribute float aId; attribute float aId2;
  uniform float uT, uAng, uLoad, uFray, uTear, uX0, uX1; uniform vec2 uC;
  varying float vU; varying float vRed; varying float vId; varying vec3 vN; varying vec3 vV;
  vec2 rot(vec2 p, vec2 c, float a){ p-=c; float s=sin(a), k=cos(a); return vec2(k*p.x-s*p.y, s*p.x+k*p.y)+c; }
  void main(){
    float u=position.x; vU=u; vId=aId;
    float taper=mix(1.0,.5,smoothstep(.45,1.0,u)), spread=mix(1.0,2.1,smoothstep(.72,1.0,u));
    vec3 p=vec3(mix(uX0,uX1,u), aOff.x*taper+position.y, aOff.y*spread+position.z);
    // crimp: slack fibres wave; under load they pull straight
    float slack=1.0-.9*uLoad;
    p.y+=sin(u*24.0+aId*6.283)*1.3*slack*(1.0-.6*u); p.z+=cos(u*19.0+aId2*6.283)*.8*slack;
    // snapping: weaker fibres (low aId) break first as uFray rises; on a tear every fibre lets go next to the bone
    float kf=clamp((uFray-aId*1.7)*5.0,0.0,1.0);
    float ub=kf>0.0 ? .76+.18*aId2 : .975;
    float k=max(kf,uTear), dd=max(0.0,u-ub);
    p.x-=dd*(uX1-uX0)*k*(.85+.25*aId2);                                     // the loose end springs back
    p.y+=dd*90.0*k*(aId2-.5)+sin(dd*48.0+aId*9.0)*7.0*k*step(ub,u);         // and frays open
    p.z+=dd*60.0*k*(aId-.5);
    p.x-=36.0*uTear*smoothstep(0.0,1.0,u);                                  // the torn tendon retracts towards the muscle
    // the end on the bone turns with the head as the arm lifts (not once it has let go)
    float w=smoothstep(.3,1.0,u)*(1.0-k*step(ub-.02,u));
    p.xy=rot(p.xy,uC,uAng*w);
    vRed=max(kf*smoothstep(ub-.16,ub,u), uTear*smoothstep(.7,.97,u));
    vec4 wp=modelMatrix*vec4(p,1.0); vN=normalize(mat3(modelMatrix)*vec3(0.0,normal.y,normal.z)); vV=normalize(cameraPosition-wp.xyz);
    gl_Position=projectionMatrix*viewMatrix*wp; }`;
const FIB_FRAG = `uniform float uT, uLoad;
  varying float vU; varying float vRed; varying float vId; varying vec3 vN; varying vec3 vV;
  void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.4);
    vec3 muscle=vec3(.86,.2,.24), tendon=vec3(.74,.9,1.0);
    vec3 c=mix(muscle,tendon,smoothstep(.28,.52,vU)); c=mix(c*.55,c*1.25,f);
    float pulse=pow(.5+.5*sin(vU*34.0-uT*8.0+vId*3.0),12.0)*uLoad*smoothstep(.15,.4,vU);
    c+=vec3(1.0,.92,.75)*pulse*1.1;
    c=mix(c,vec3(1.0,.72,.3),uLoad*smoothstep(.78,1.0,vU)*.55);
    c=mix(c,vec3(1.0,.27,.22),clamp(vRed,0.0,1.0));
    float a=(.16+.5*f+pulse*.5+vRed*.35)*smoothstep(0.0,.3,vU);
    gl_FragColor=vec4(c*a,a); }`;
// glass bone with a faint porous grain; a red patch where the tendon was (uHot at uHotP)
const BONE_VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vL=position; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const BONE_FRAG = `uniform float uHot, uAmb; uniform vec3 uHotP; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
  void main(){ vec3 n=normalize(vN), v=normalize(vV); float f=pow(1.0-abs(dot(n,v)),2.0); vec3 p=vL*.06;
    float g=.5+.5*sin(p.x*3.1+sin(p.y*2.3))*sin(p.y*4.7+sin(p.z*2.9));
    vec3 c=mix(mix(vec3(.10,.32,.58),vec3(.36,.70,.98),g),vec3(.86,.97,1.0),f);
    float d=length(vW-uHotP), h=exp(-d*d/(30.0*30.0));
    c=mix(c,vec3(1.0,.74,.34),uAmb*h*.8); c=mix(c,vec3(1.0,.32,.28)+f*.25,uHot*h*.9);
    float a=(.035+.6*f+g*.04+h*(uHot*.5+uAmb*.35));
    gl_FragColor=vec4(c,a); }`;

function glowTex(r, g, b) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), q = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, `rgba(${r},${g},${b},.95)`); q.addColorStop(.35, `rgba(${r},${g},${b},.35)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = q; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a seeded random, so the bundle looks the same on every load
function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

function fibreGeometry() {
  const R = rng(7), base = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)), SEG, 1, RAD, false);
  const bp = base.getAttribute("position"), bn = base.getAttribute("normal"), bi = base.getIndex(), nv = bp.count;
  const pos = new Float32Array(N * nv * 3), nor = new Float32Array(N * nv * 3), off = new Float32Array(N * nv * 2), id = new Float32Array(N * nv), id2 = new Float32Array(N * nv);
  const idx = new Uint32Array(N * bi.count);
  for (let s = 0; s < N; s++) {
    // spread the fibres through an oval bundle (thicker towards the middle)
    const a = R() * Math.PI * 2, r = Math.sqrt(R()), oy = Math.sin(a) * r * 21, oz = Math.cos(a) * r * 36, rad = .9 + R() * 1.3, i1 = R(), i2 = R();
    for (let v = 0; v < nv; v++) {
      const o = s * nv + v;
      pos[o * 3] = bp.getX(v); pos[o * 3 + 1] = bp.getY(v) * rad; pos[o * 3 + 2] = bp.getZ(v) * rad;
      nor[o * 3] = bn.getX(v); nor[o * 3 + 1] = bn.getY(v); nor[o * 3 + 2] = bn.getZ(v);
      off[o * 2] = oy; off[o * 2 + 1] = oz; id[o] = i1; id2[o] = i2;
    }
    for (let k = 0; k < bi.count; k++) idx[s * bi.count + k] = bi.getX(k) + s * nv;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("aOff", new THREE.BufferAttribute(off, 2)); g.setAttribute("aId", new THREE.BufferAttribute(id, 1)); g.setAttribute("aId2", new THREE.BufferAttribute(id2, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -40, 0), 400);   // the shader moves the vertices; skip culling
  return g;
}

export async function mount(root) {
  const canvas = root.querySelector(".cd-tear__canvas");
  if (!canvas) return;
  const small = Math.min(innerWidth, innerHeight) < 700;

  /* ---------- scene ---------- */
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world);
  const FU = { uT: { value: 0 }, uAng: { value: 0 }, uLoad: { value: 0 }, uFray: { value: 0 }, uTear: { value: 0 }, uX0: { value: X0 }, uX1: { value: X1 }, uC: { value: new THREE.Vector2(C2[0], C2[1]) } };
  const fibres = new THREE.Mesh(fibreGeometry(), new THREE.ShaderMaterial({ vertexShader: FIB_VERT, fragmentShader: FIB_FRAG, uniforms: FU, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  fibres.renderOrder = 3; world.add(fibres);

  // the head and upper shaft of the arm bone, turning about the head's centre
  const boneG = new THREE.Group(); boneG.position.set(C2[0], C2[1], 0); world.add(boneG);
  const BU = { uHot: { value: 0 }, uAmb: { value: 0 }, uHotP: { value: new THREE.Vector3() } };
  const boneMat = new THREE.ShaderMaterial({ vertexShader: BONE_VERT, fragmentShader: BONE_FRAG, uniforms: BU, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const head = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 72, 48), boneMat); head.scale.set(1, .94, .78); head.renderOrder = 1; boneG.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(74, 46, 320, 56, 1, true), boneMat); neck.position.set(18, -150, 0); neck.scale.z = .8; neck.rotation.z = .12; neck.renderOrder = 1; boneG.add(neck);
  // the tendon's footprint on the head (moves with the bone)
  const foot = new THREE.Object3D(); foot.position.set(X1 - C2[0], -C2[1], 0); boneG.add(foot);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(150, 215, 255), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .3 }));
  halo.scale.setScalar(260); halo.renderOrder = 0; scene.add(halo);
  const amber = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 190, 90), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  amber.renderOrder = 9; scene.add(amber);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 70, 60), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.renderOrder = 9; scene.add(flash);

  // sparks where fibres snap
  const SP = 46, spGeo = new THREE.BufferGeometry(), spPos = new Float32Array(SP * 3), spA = new Float32Array(SP), R = rng(11);
  const spDir = Array.from({ length: SP }, () => new THREE.Vector3(-.4 - R() * .9, R() * 1.6 - .5, R() * 1.4 - .7).normalize().multiplyScalar(30 + R() * 60));
  const spT0 = Array.from({ length: SP }, () => R());
  spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3)); spGeo.setAttribute("aA", new THREE.BufferAttribute(spA, 1));
  const sparks = new THREE.Points(spGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aA; varying float vA; void main(){ vA=aA; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=(small?4.0:6.0)*(300.0/-mv.z); gl_Position=projectionMatrix*mv; }`.replace("small", small ? "true" : "false"),
    fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.0,.55,.4)*vA,vA)*smoothstep(.5,.0,r); }` }));
  sparks.renderOrder = 10; sparks.frustumCulled = false; world.add(sparks);

  // floating dust
  const DN = small ? 60 : 110, dPos = new Float32Array(DN * 3), dSeed = new Float32Array(DN);
  for (let i = 0; i < DN; i++) { dPos[i * 3] = R() * 520 - 240; dPos[i * 3 + 1] = R() * 360 - 220; dPos[i * 3 + 2] = R() * 200 - 100; dSeed[i] = R() * 10; }
  const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3)); dGeo.setAttribute("aS", new THREE.BufferAttribute(dSeed, 1));
  const DU = { uT: { value: 0 } };
  const dust = new THREE.Points(dGeo, new THREE.ShaderMaterial({ uniforms: DU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; uniform float uT; varying float vA; void main(){ vec3 p=position; p.y+=mod(uT*6.0+aS*40.0,360.0)-180.0; p.x+=sin(uT*.4+aS)*8.0;
      vA=.25+.25*sin(uT*1.3+aS*3.0); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_PointSize=3.0*(300.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.55,.85,1.0)*vA*.6,vA*.6)*smoothstep(.5,.0,r); }` }));
  dust.renderOrder = 0; dust.frustumCulled = false; world.add(dust);

  // lift arc around the head: cyan while the arm lifts, red when it can't
  const ARC_N = 64, arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((ARC_N + 1) * 3), 3));
  const arcMat = new THREE.LineBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const arc = new THREE.Line(arcGeo, arcMat); arc.renderOrder = 8; world.add(arc);
  const setArc = (rad) => { const a = arcGeo.getAttribute("position"); for (let i = 0; i <= ARC_N; i++) { const t = -Math.PI / 2 + .14 + rad * i / ARC_N, r = HEAD_R + 46; a.setXYZ(i, C2[0] + Math.cos(t) * r, C2[1] + Math.sin(t) * r, 0); } a.needsUpdate = true; };

  /* ---------- renderer / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const camera = new THREE.PerspectiveCamera(30, 1, 5, 5000);
  let W = 0, H = 0;
  const size = () => { const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; if (w === W && h === H) return; W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  size(); if ("ResizeObserver" in window) new ResizeObserver(size).observe(canvas);

  /* ---------- animation ---------- */
  const steps = [...root.querySelectorAll("[data-phase]")];
  const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const LOOP = 11, D = THREE.MathUtils.degToRad, footW = new THREE.Vector3(), tmp = new THREE.Vector3();
  let lastPhase = -1;
  function pose(t) {
    const u = t % LOOP, back = 1 - sm(9.9, 10.8, u);
    const p1 = sm(.3, 1.0, u), p2 = sm(2.6, 3.1, u), p3 = sm(5.0, 5.4, u), p4 = sm(7.6, 8.0, u);
    // the arm: lifts to 70°, holds under load, jerks twice (a sudden pull), sinks once the tendon gives and only lifts a little, shakily
    let lift;
    if (u < 2.6) lift = 70 * sm(.4, 2.3, u);
    else if (u < 5.0) lift = 70 - 2.5 * Math.sin((u - 2.6) * 3.1) * sm(2.6, 3.0, u);
    else if (u < 7.6) { const k1 = Math.exp(-Math.pow((u - 5.7) / .12, 2)), k2 = Math.exp(-Math.pow((u - 6.7) / .12, 2)); lift = 70 - 24 * k1 - 18 * k2 - 4 * sm(5.0, 7.4, u); }
    else lift = THREE.MathUtils.lerp(66, 8, sm(7.6, 8.4, u)) + 14 * sm(8.7, 9.3, u) * (1 - sm(9.5, 9.9, u)) + (u > 9.0 && u < 9.6 ? Math.sin(u * 48) * 1.5 : 0);
    lift *= back;
    const ang = D(lift) * .55;                 // the head turns less than the arm, as the tendon wraps over it
    boneG.rotation.z = ang; FU.uAng.value = ang;
    const load = p2 * (1 - p4) * back, fray = p3 * back * sm(5.0, 7.5, u), tear = p4 * back, beat = .5 + .5 * Math.sin(t * 5.5);
    FU.uT.value = t; DU.uT.value = t; FU.uLoad.value = Math.max(load, p1 * (1 - p2) * .35 * back); FU.uFray.value = fray; FU.uTear.value = tear;
    scene.updateMatrixWorld(true); foot.getWorldPosition(footW);
    BU.uHotP.value.copy(footW); BU.uAmb.value = load * (1 - p3) * (.7 + .3 * beat); BU.uHot.value = fray * .45 + tear * (.75 + .25 * beat);
    amber.position.copy(footW); amber.material.opacity = load * (1 - p3) * (.4 + .3 * beat); amber.scale.setScalar(70 + 14 * beat);
    flash.position.copy(footW); flash.material.opacity = tear * (.55 + .4 * beat) + fray * (.2 + .3 * Math.abs(Math.sin(t * 13))); flash.scale.setScalar(60 + 26 * beat * tear);
    halo.position.set(C2[0] - 60, C2[1] + 10, 0).applyMatrix4(world.matrixWorld); halo.material.opacity = .26 + .08 * Math.sin(t * 1.4);
    // sparks: short bursts while fibres snap, and one big burst as the tendon lets go
    const sp = spGeo.getAttribute("position"), sa = spGeo.getAttribute("aA");
    const ca = Math.cos(ang), sa0 = Math.sin(ang), rx = X1 - 6 - C2[0], ry = -C2[1];
    const fx = C2[0] + ca * rx - sa0 * ry, fy = C2[1] + sa0 * rx + ca * ry;   // the footprint, turned with the head
    for (let i = 0; i < SP; i++) {
      const cyc = u >= 7.6 ? Math.min(1, (u - 7.6) / 1.1 + spT0[i] * .15) : ((u * 1.7 + spT0[i]) % 1);
      const on = u >= 7.6 ? tear * (1 - sm(8.2, 9.2, u)) : fray * (1 - p4);
      tmp.copy(spDir[i]).multiplyScalar(cyc); sp.setXYZ(i, fx + tmp.x, fy + tmp.y - 30 * cyc * cyc, tmp.z);
      sa.setX(i, on * (1 - cyc) * (u >= 7.6 ? 1 : .8));
    }
    sp.needsUpdate = true; sa.needsUpdate = true;
    setArc(D(Math.max(1, lift)) * .9); arcMat.opacity = (p1 * (1 - p2) * .8 + sm(8.7, 9.0, u) * tear * .9) * back; arcMat.color.setHex(tear > .5 ? 0xff6b5e : 0x8fe3ff);
    // camera: three-quarter view of the bundle and the head, drifting slowly
    world.rotation.y = -.32 + Math.sin(t * .3) * .12; world.rotation.x = .1;
    const narrow = W < H * 1.1, tanF = Math.tan(D(camera.fov / 2)), span = narrow ? 340 : 380;
    const dist = Math.max(span / 2 / tanF, span / 2 / tanF / Math.max(.6, W / Math.max(1, H)));
    const tgt = new THREE.Vector3(narrow ? 20 : -2, -46, 0);
    camera.position.set(tgt.x, tgt.y + dist * .14, tgt.z + dist); camera.lookAt(tgt);
    const phase = u < .3 || u > 9.9 ? 0 : u < 2.6 ? 1 : u < 5.0 ? 2 : u < 7.6 ? 3 : 4;
    if (phase !== lastPhase) { steps.forEach((s) => s.classList.toggle("is-on", +s.getAttribute("data-phase") <= phase && phase > 0)); root.classList.toggle("is-torn", phase === 4); lastPhase = phase; }
  }

  /* ---------- loop, only while on screen ---------- */
  const clock = new THREE.Clock(); let raf = 0, t = 0, visible = true, shown = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function frame() {
    raf = 0; if (!visible || document.hidden) return;
    t += Math.min(.1, clock.getDelta());
    size(); pose(reduced ? 8.6 : t); renderer.render(scene, camera);
    if (!shown) { shown = true; root.classList.add("is-3d"); }
    if (!reduced) raf = requestAnimationFrame(frame);
  }
  if (/[?&]msc-debug\b/.test(location.search)) window.__cuffFibresAt = (u) => { t = u; size(); pose(u); renderer.render(scene, camera); };
  const start = () => { if (!raf) { clock.getDelta(); raf = requestAnimationFrame(frame); } };
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: "60px" }).observe(canvas);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  start();
}
