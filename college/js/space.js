// The alien's planet: a first-person 3D scene. You look out through the alien's eyes,
// its hand follows your cursor, and every planet in the sky is a course full of my work.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createMusic } from './music.js';

const COURSES = window.COURSES || {};
const WORKS = window.WORKS || [];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 700 || /Mobi|Android/i.test(navigator.userAgent);
const $ = id => document.getElementById(id);

/* ------------------------------------------------------------------ renderer */
const canvas = $('space');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const FOG = new THREE.Color(0x2a1650);
const R = 18;            // planet radius: small enough that you can see the curve
const EYE = 1.7;         // alien eye height
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 2500);
camera.position.set(0, R + EYE, 0);
camera.rotation.order = 'YXZ';
scene.add(camera);

scene.add(new THREE.HemisphereLight(0x8a6bff, 0x0d4a4a, 1.1));
const sun = new THREE.DirectionalLight(0xff9fd0, 1.6);
sun.position.set(30, 70, -120);
scene.add(sun);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.65, 0.5, 0.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const uniforms = { uTime: { value: 0 }, uPointer: { value: new THREE.Vector3(0, -999, 0) }, uCam: { value: camera.position } };

const NOISE = /* glsl */`
  float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
`;

/* ------------------------------------------------------------------ sky */
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 64, 32),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 horizon = vec3(1.0, 0.42, 0.70), mid = vec3(0.36, 0.22, 0.80), top = vec3(0.03, 0.04, 0.16);
        vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.22, h));
        col = mix(col, top, smoothstep(0.18, 0.75, h));
        // painterly clouds, like brush strokes from my animation
        float t = uTime * 0.004;
        float n = fbm(vec3(d.x * 2.2 + t, d.y * 7.0, d.z * 2.2 - t));
        float n2 = fbm(vec3(d.x * 5.0 - t, d.y * 3.0 + 4.0, d.z * 5.0));
        float band = smoothstep(0.02, 0.18, h) * (1.0 - smoothstep(0.3, 0.6, h));
        col = mix(col, vec3(0.18, 0.78, 0.86), smoothstep(0.55, 0.8, n) * band * 0.55);
        col = mix(col, vec3(0.95, 0.35, 0.75), smoothstep(0.6, 0.85, n2) * band * 0.5);
        col += vec3(0.55, 0.3, 0.9) * smoothstep(0.62, 0.9, fbm(d * 3.0 + 7.0)) * smoothstep(0.2, 0.7, h) * 0.35;
        // warm glow where the sun set
        vec3 sunDir = normalize(vec3(-0.55, 0.0, -1.0));
        col += vec3(1.0, 0.55, 0.45) * pow(max(dot(d, sunDir), 0.0), 60.0) * 0.35;
        col = mix(col, vec3(0.05, 0.03, 0.12), smoothstep(0.0, -0.25, h));
        gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
      }`,
  })
);
sky.position.copy(camera.position);
scene.add(sky);

/* ------------------------------------------------------------------ stars */
{
  const N = small ? 1600 : 3000;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection();
    v.y = Math.abs(v.y) * 0.95 + 0.03;
    v.normalize().multiplyScalar(1200).add(camera.position);
    pos.set([v.x, v.y, v.z], i * 3);
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; attribute float aSeed; varying float vA; varying float vS;
      void main(){ vS = aSeed; vA = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 2.0) + aSeed * 40.0);
        gl_PointSize = (1.2 + aSeed * aSeed * 3.2) * ${renderer.getPixelRatio().toFixed(2)};
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vA; varying float vS;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA;
        vec3 c = mix(vec3(0.85, 0.9, 1.0), vec3(1.0, 0.8, 0.95), vS); gl_FragColor = vec4(c * 1.6, a); }`,
  })));
}

/* ------------------------------------------------------------------ my cats from the alien animation, as big shooting stars */
// The three cats are cut out of my animation (media/cats). Each one streaks across the sky with a glowing trail.
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#ffffffaa'); g.addColorStop(1, '#ffffff00');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const TRAIL = 60;
const CATS = [
  { src: 'media/cats/cat-ring.png',   trail: 0xffb24a, size: 130, delay: 1.5 },
  { src: 'media/cats/cat-fire.png',   trail: 0xff6fd0, size: 118, delay: 6 },
  { src: 'media/cats/cat-splash.png', trail: 0x6ff2ff, size: 95, delay: 10.5 },
];
const shooters = CATS.map(cat => {
  const tex = new THREE.TextureLoader().load(cat.src, t => { head.scale.set(cat.size * t.image.width / t.image.height, cat.size, 1); });
  tex.colorSpace = THREE.SRGBColorSpace;
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  head.scale.set(cat.size, cat.size, 1);
  head.renderOrder = 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
  const size = new Float32Array(TRAIL);
  for (let i = 0; i < TRAIL; i++) size[i] = 1 - i / TRAIL;
  g.setAttribute('aFade', new THREE.BufferAttribute(size, 1));
  const trail = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { map: { value: glowTex }, uColor: { value: new THREE.Color(cat.trail) }, uOpacity: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aFade; varying float vF; void main(){ vF = aFade; vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = (10.0 + 70.0 * aFade) * ${renderer.getPixelRatio().toFixed(2)} * (400.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uColor; uniform float uOpacity; varying float vF;
      void main(){ float a = texture2D(map, gl_PointCoord).a * vF * uOpacity; gl_FragColor = vec4(uColor * (1.0 + 1.2 * vF), a * smoothstep(1.0, 0.9, vF)); }`,
  }));
  trail.frustumCulled = false;
  head.visible = trail.visible = false;
  scene.add(trail, head);
  return { head, trail, t: 0, dur: 5, active: false, next: cat.delay, from: new THREE.Vector3(), to: new THREE.Vector3(), hist: [] };
});
// sky position from a direction (yaw/elevation in radians) at a given distance from the alien
const skyPoint = (yaw, el, d = 420) => new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el)).multiplyScalar(d).add(camera.position);
function launch(s) {
  // streak from high on one side down across the sky, like a shooting star
  const dir = Math.random() < 0.7 ? 1 : -1;              // mostly right → left, so the fire cat's flames trail behind it
  const y0 = (0.55 + Math.random() * 0.3) * dir, y1 = -(0.35 + Math.random() * 0.35) * dir;
  s.from.copy(skyPoint(y0, 0.36 + Math.random() * 0.12));
  s.to.copy(skyPoint(y1, 0.06 + Math.random() * 0.1));
  s.dur = 1.7 + Math.random() * 0.8;   // fast, like a real shooting star
  s.t = 0; s.active = true; s.hist = []; s.head.visible = s.trail.visible = true;
  s.head.material.rotation = dir > 0 ? 0 : 0;
}

/* ------------------------------------------------------------------ the planet surface */
const ground = new THREE.Mesh(
  new THREE.SphereGeometry(R, 256, 160),
  new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uFog: { value: FOG } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime; uniform vec3 uPointer; uniform vec3 uCam; uniform vec3 uFog; varying vec3 vW;
      void main(){
        vec3 p = vW * 0.32;
        float n = fbm(p + vec3(0.0, uTime * 0.02, 0.0));
        vec3 col = mix(vec3(0.015, 0.06, 0.08), vec3(0.03, 0.16, 0.17), n);
        // glowing contour rings, like bioluminescent moss
        float v = fbm(vW * 0.12) * 9.0;
        float line = 1.0 - smoothstep(0.0, 0.08, abs(fract(v) - 0.5));
        float pulse = 0.55 + 0.45 * sin(uTime * 0.6 + v * 1.7);
        col += vec3(0.25, 0.95, 0.9) * line * 0.22 * pulse;
        // soft ripple of light where the alien points
        float d = distance(vW, uPointer);
        col += vec3(0.5, 1.0, 0.9) * smoothstep(2.2, 0.0, d) * 0.35;
        col += vec3(1.0, 0.5, 0.9) * (1.0 - smoothstep(0.0, 0.12, abs(d - mod(uTime * 1.5, 3.0)))) * smoothstep(3.0, 0.5, d) * 0.4;
        float fog = 1.0 - exp(-pow(distance(vW, uCam) * 0.075, 2.0));
        gl_FragColor = vec4(pow(max(mix(col, uFog, fog), 0.0), vec3(2.2)), 1.0);
      }`,
  })
);
scene.add(ground);
uniforms.uFog = { value: FOG };

// a soft glowing atmosphere on the planet's edge, so you can see the curve of the little world you're standing on
scene.add(new THREE.Mesh(
  new THREE.SphereGeometry(R * 1.035, 128, 64),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 5.0); gl_FragColor = vec4(vec3(0.35, 1.0, 0.9) * f * 1.4, f); }`,
  })
));

// put an object on the planet surface at an arc distance + bearing from where the alien stands
const UP = new THREE.Vector3(0, 1, 0);
function surface(dist, bearing) {
  const a = dist / R;
  const n = new THREE.Vector3(Math.sin(a) * Math.sin(bearing), Math.cos(a), -Math.sin(a) * Math.cos(bearing));
  return { pos: n.clone().multiplyScalar(R), quat: new THREE.Quaternion().setFromUnitVectors(UP, n) };
}

/* ------------------------------------------------------------------ grass */
{
  const SEG = 4, W = 0.075;
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    const y = i / SEG, w = W * (1 - y * 0.92);
    verts.push(-w, y, 0, w, y, 0); uvs.push(0, y, 1, y);
    if (i < SEG) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  blade.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  blade.setIndex(idx);

  const N = small ? 16000 : 36000;
  const tint = new Float32Array(N);
  blade.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime; uniform vec3 uPointer; attribute float aTint; varying float vH; varying float vT; varying vec3 vW;
      void main(){
        vH = uv.y; vT = aTint;
        vec3 p = position;
        vec4 base = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 1.1 + base.x * 0.35 + base.z * 0.22) * 0.22 + sin(uTime * 2.3 + base.x * 1.7) * 0.05;
        p.x += sway * vH * vH;
        p.z += cos(uTime * 0.9 + base.z * 0.3) * 0.08 * vH * vH;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        // grass leans away from the alien's finger
        vec3 away = base.xyz - uPointer; float d = length(away);
        vec3 nrm = normalize(base.xyz);
        away = normalize(away - nrm * dot(away, nrm));
        w.xyz += away * smoothstep(2.0, 0.0, d) * 0.55 * vH * vH;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uCam; uniform vec3 uFog; uniform vec3 uPointer; varying float vH; varying float vT; varying vec3 vW;
      void main(){
        vec3 base = vec3(0.01, 0.07, 0.09);
        vec3 mid = mix(vec3(0.03, 0.36, 0.38), vec3(0.18, 0.12, 0.42), step(0.82, vT));
        vec3 tip = mix(vec3(0.35, 1.25, 1.0), vec3(1.3, 0.45, 1.1), step(0.86, vT));
        vec3 col = mix(base, mid, smoothstep(0.0, 0.55, vH));
        float glow = smoothstep(0.55, 1.0, vH) * (0.6 + 0.4 * sin(uTime * 0.8 + vT * 30.0));
        col = mix(col, tip, glow);
        col += vec3(0.4, 1.0, 0.9) * smoothstep(2.0, 0.0, distance(vW, uPointer)) * vH * 0.6;
        float fog = 1.0 - exp(-pow(distance(vW, uCam) * 0.075, 2.0));
        gl_FragColor = vec4(pow(max(mix(col, uFog, fog), 0.0), vec3(2.2)), 1.0);
      }`,
  });
  const grass = new THREE.InstancedMesh(blade, mat, N);
  const m = new THREE.Matrix4(), s = new THREE.Vector3(), q = new THREE.Quaternion(), spin = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const dist = 1.1 + Math.sqrt(Math.random()) * 10, bearing = Math.random() * Math.PI * 2;
    const { pos, quat } = surface(dist, bearing);
    spin.setFromAxisAngle(UP, Math.random() * Math.PI * 2);
    q.copy(quat).multiply(spin);
    const h = 0.22 + Math.random() * 0.38 + (Math.random() < 0.06 ? 0.3 : 0);
    s.set(1, h, 1);
    m.compose(pos, q, s);
    grass.setMatrixAt(i, m);
    tint[i] = Math.random();
  }
  grass.frustumCulled = false;
  scene.add(grass);
}

/* ------------------------------------------------------------------ fireflies */
const flies = (() => {
  const N = small ? 140 : 280, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const { pos: p } = surface(1.2 + Math.random() * 7.5, Math.random() * Math.PI * 2);
    p.addScaledVector(p.clone().normalize(), 0.3 + Math.random() * 2.8);
    pos.set([p.x, p.y, p.z], i * 3); seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime; attribute float aSeed; varying float vS; varying float vA;
      void main(){ vS = aSeed; vec3 p = position;
        p += vec3(sin(uTime * 0.4 + aSeed * 20.0), sin(uTime * 0.6 + aSeed * 11.0) * 0.6, cos(uTime * 0.35 + aSeed * 13.0)) * 0.6;
        vA = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 1.5 + aSeed * 50.0), 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = min((6.0 + aSeed * 6.0) / -mv.z * ${renderer.getPixelRatio().toFixed(2)} * 3.0, 9.0);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vS; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
        vec3 c = vS < 0.33 ? vec3(0.5, 1.0, 0.9) : (vS < 0.66 ? vec3(1.0, 0.55, 0.95) : vec3(1.0, 0.9, 0.55));
        gl_FragColor = vec4(pow(c, vec3(2.2)) * 2.0, a * vA); }`,
  }));
  pts.frustumCulled = false;
  scene.add(pts);
  return pts;
})();

/* ------------------------------------------------------------------ course planets */
const loaderTex = new THREE.TextureLoader();
const planetMeshes = [];
const courses = Object.entries(COURSES)
  .map(([slug, c]) => ({ slug, ...c, works: WORKS.filter(w => w.course === slug) }))
  .filter(c => c.works.length);
const SUN_DIR = new THREE.Vector3(-0.55, 0.2, -1).normalize();
courses.forEach((c, i) => {
  const n = courses.length;
  const yaw = THREE.MathUtils.lerp(-0.95, 0.95, n === 1 ? 0.5 : i / (n - 1));
  const el = THREE.MathUtils.degToRad(i % 2 ? 17 : 5) + (i % 3) * 0.035;
  const dist = 120 + (i % 3) * 30;
  const radius = 5 + Math.min(c.works.length, 6) * 1.3;
  const tex = loaderTex.load(c.works[0].thumb);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.MirroredRepeatWrapping;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uColor: { value: new THREE.Color(c.color) }, uHover: { value: 0 }, uTime: uniforms.uTime, uSun: { value: SUN_DIR } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 uColor; uniform float uHover; uniform float uTime; uniform vec3 uSun;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vec3 art = texture2D(map, vec2(vUv.x * 2.0, vUv.y)).rgb;
        vec3 col = mix(art, uColor, 0.28);
        float light = 0.45 + 0.75 * max(dot(vN, normalize((viewMatrix * vec4(uSun, 0.0)).xyz)), 0.0);
        col *= light;
        float rim = pow(1.0 - max(dot(vN, vV), 0.0), 2.5);
        col += uColor * rim * (1.4 + uHover * 2.2);
        col += uColor * uHover * 0.18;
        gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat);
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el));
  mesh.position.copy(camera.position).addScaledVector(d, dist);
  mesh.userData = { course: c, index: i, base: mesh.position.clone(), hover: 0, spin: 0.02 + Math.random() * 0.05 };
  if (i % 3 === 0) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 1.45, radius * 1.9, 96),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c.color).multiplyScalar(1.4), side: THREE.DoubleSide, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = Math.PI / 2.4; ring.rotation.y = 0.3;
    mesh.add(ring);
  }
  scene.add(mesh);
  planetMeshes.push(mesh);
});

// keyboard / screen reader access
const list = $('planetList');
courses.forEach(c => {
  const a = document.createElement('a');
  a.href = `works.html?course=${c.slug}`;
  a.textContent = `${c.name} (${c.works.length})`;
  list.appendChild(a);
});

/* ------------------------------------------------------------------ Blender models */
const gltf = new GLTFLoader();
const pulseMats = [];
const hand = new THREE.Group();
const handTip = new THREE.Vector3();
let handArm = 2.7, handReady = false;
camera.add(hand);

const loaded = Promise.all([
  gltf.loadAsync('models/flora.glb').then(({ scene: f }) => {
    const parts = {};
    // multi-material objects (mushrooms) come in as groups, so index the top-level objects by name
    f.children.forEach(o => { parts[o.name] = o; });
    f.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material;
      // Blender's emission strengths are very high for a real-time scene; tame them for the bloom pass
      if (m.emissiveIntensity > 0 && !pulseMats.includes(m)) { m.emissiveIntensity = Math.min(m.emissiveIntensity, 1.4) * 0.6; pulseMats.push(m); }
    });
    const place = (name, dist, bearing, scale = 1) => {
      const src = parts[name]; if (!src) return;
      const o = src.clone();
      const { pos, quat } = surface(dist, bearing);
      o.position.copy(pos); o.quaternion.copy(quat).multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * 6.28));
      o.scale.setScalar(scale);
      scene.add(o);
    };
    const rnd = (a, b) => a + Math.random() * (b - a);
    // the glowing tree on the horizon, like a lighthouse
    place('Tree', 7.2, -0.62, 1.0);
    place('Mushroom_Tier', 4.2, 0.5, 0.8); place('Mushroom_Tier', 6.3, 0.8, 1.2); place('Mushroom_Tier', 5.6, -1.0, 1.0);
    for (let i = 0; i < 46; i++) place(['Mushroom_Pink', 'Mushroom_Cyan', 'Mushroom_Violet'][i % 3], rnd(1.8, 7.8), rnd(-1.7, 1.7), rnd(0.25, 0.75));
    for (let i = 0; i < 18; i++) place(['Mushroom_Pink', 'Mushroom_Cyan', 'Mushroom_Violet'][i % 3], rnd(1.8, 7), rnd(1.7, 4.6), rnd(0.3, 0.7));
    for (let i = 0; i < 12; i++) place('Crystal', rnd(2.5, 8), rnd(-1.8, 1.8), rnd(0.4, 1.0));
    for (let i = 0; i < 9; i++) place('Rock', rnd(3, 8.5), rnd(-2, 2), rnd(0.5, 1.3));
  }),
  gltf.loadAsync('models/hand.glb').then(({ scene: h }) => {
    const skin = new THREE.MeshStandardMaterial({ color: 0x3ed43c, roughness: 0.42, emissive: 0x1c8a1a, emissiveIntensity: 0.12 });
    let tipNode = null;
    h.traverse(o => { if (o.isMesh) { o.material = skin; o.frustumCulled = false; } if (o.name === 'Fingertip') tipNode = o; });
    h.rotation.y = Math.PI; // the model points +Z after export; turn it to point forward (-Z)
    h.scale.x = -1;         // mirror so it reads as a right hand reaching in from the right
    // measure the model on its own, before it's attached to the camera
    const probe = new THREE.Group();
    probe.add(h);
    probe.updateMatrixWorld(true);
    if (tipNode) tipNode.getWorldPosition(handTip);
    const box = new THREE.Box3().setFromObject(h);
    handArm = box.max.z - handTip.z;
    hand.add(h);
    handReady = true;
    // light so the hand reads clearly against the dark grass
    const l = new THREE.PointLight(0xc8b6ff, 2.2, 6); l.position.set(-0.6, 0.8, 0.6); camera.add(l);
  }),
]).catch(err => { console.error(err); });

/* ------------------------------------------------------------------ interaction */
const pointer = new THREE.Vector2(0.15, -0.05);
const pointerPx = { x: innerWidth * 0.575, y: innerHeight * 0.525 };
const ray = new THREE.Raycaster();
const tip = $('tip'), reticle = $('reticle');
let hovered = null, poke = 0, leaving = false;

function setPointer(e) {
  pointerPx.x = e.clientX; pointerPx.y = e.clientY;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  reticle.style.transform = '';
  reticle.style.left = e.clientX + 'px'; reticle.style.top = e.clientY + 'px';
}
addEventListener('pointermove', setPointer);
canvas.addEventListener('pointerdown', e => {
  setPointer(e);
  if (!document.body.classList.contains('in-space')) return;
  poke = 1;
  pick();
  if (hovered) openCourse(hovered.userData.course, hovered.userData.index);
});

function pick() {
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(planetMeshes, false)[0];
  const next = hit ? hit.object : null;
  if (next !== hovered) {
    hovered = next;
    reticle.classList.toggle('hot', !!hovered);
    if (hovered) {
      const c = hovered.userData.course;
      $('tipName').textContent = c.name;
      $('tipCount').textContent = `${c.works.length} work${c.works.length > 1 ? 's' : ''} · click to open`;
      $('tipThumbs').innerHTML = c.works.slice(0, 3).map(w => `<img src="${w.thumb}" alt="">`).join('');
      tip.style.borderColor = c.color;
      tip.hidden = false;
      music && music.blip(hovered.userData.index);
    } else tip.hidden = true;
  }
  if (hovered) { tip.style.left = pointerPx.x + 'px'; tip.style.top = pointerPx.y + 'px'; }
  // where on the ground the alien is pointing
  const o = ray.ray.origin, d = ray.ray.direction;
  const b = o.dot(d), cc = o.lengthSq() - R * R, disc = b * b - cc;
  if (disc > 0 && -b - Math.sqrt(disc) > 0) uniforms.uPointer.value.copy(o).addScaledVector(d, -b - Math.sqrt(disc));
  else uniforms.uPointer.value.set(0, -999, 0);
}

function openCourse(c, i) {
  if (leaving) return;
  leaving = true;
  music && music.arp(i);
  setTimeout(() => openWorks(`works.html?course=${c.slug}`), 450);
}

/* ------------------------------------------------------------------ works open on top of the planet,
   so the music never stops when you move between pages */
const worksFrame = $('worksFrame'), worksIframe = $('worksIframe');
function openWorks(url) {
  worksIframe.src = url + (url.includes('?') ? '&' : '?') + 'embedded=1';
  worksFrame.hidden = false;
  requestAnimationFrame(() => worksFrame.classList.add('open'));
  if (!(history.state && history.state.works)) history.pushState({ works: true }, '', location.pathname + location.search);
  running = false;                 // pause the 3D while you browse (saves battery); the music keeps going
  tip.hidden = true; hovered = null; reticle.classList.remove('hot');
}
function hideWorks() {
  if (worksFrame.hidden) return;
  worksFrame.classList.remove('open');
  music && music.setDucked(false);
  setTimeout(() => { worksFrame.hidden = true; worksIframe.src = 'about:blank'; }, 400);
  leaving = false;
  if (body.classList.contains('in-space') && !running) { running = true; clock.getDelta(); frame(); }
}
function closeWorks() {
  if (history.state && history.state.works) history.back(); // the popstate below does the hiding
  else hideWorks();
}
addEventListener('popstate', hideWorks);
addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data) return;
  const d = e.data;
  if (d.type === 'close-works') closeWorks();
  if (d.type === 'video') music && music.setDucked(!!d.playing);   // hush while a video plays
  if (d.type === 'music-toggle') { startMusic(); toggleSound(); }
  if (d.type === 'music-toggle' || d.type === 'music-query') worksIframe.contentWindow.postMessage({ type: 'music-state', on: soundOn }, location.origin);
});
$('hudWorks').addEventListener('click', e => { e.preventDefault(); startMusic(); openWorks('works.html'); });
list.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); openWorks(a.getAttribute('href')); });

/* ------------------------------------------------------------------ hand follows the cursor */
const SHOULDER = new THREE.Vector3(1.35, -2.0, -0.4), shoulder = new THREE.Vector3();
const tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3();
function updateHand(dt, t) {
  if (!handReady) return;
  const D = 3.6, tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  tmpP.set(pointer.x * tanV * D * camera.aspect, pointer.y * tanV * D, -D);
  if (!reduceMotion) tmpP.y += Math.sin(t * 1.3) * 0.025;
  shoulder.set(SHOULDER.x + pointer.x * 0.55, SHOULDER.y + Math.max(pointer.y, 0) * 0.35, SHOULDER.z);
  const dir = tmpV.copy(tmpP).sub(shoulder).normalize();
  if (poke > 0) { tmpP.addScaledVector(dir, Math.sin((1 - poke) * Math.PI) * 0.32); poke = Math.max(0, poke - dt * 3.2); }
  tmpM.lookAt(shoulder, tmpP, UP);
  tmpQ.setFromRotationMatrix(tmpM);
  const s = THREE.MathUtils.clamp(shoulder.distanceTo(tmpP) / handArm, 0.85, 1.05);
  const k = 1 - Math.exp(-dt * 16);
  hand.quaternion.slerp(tmpQ, k);
  hand.scale.setScalar(THREE.MathUtils.lerp(hand.scale.x, s, k));
  const want = tmpP.clone().sub(handTip.clone().multiplyScalar(hand.scale.x).applyQuaternion(hand.quaternion));
  hand.position.lerp(want, k);
}

/* ------------------------------------------------------------------ loop */

const clock = new THREE.Clock();
let running = false, look = { yaw: 0, pitch: -0.04 };
function frame() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  uniforms.uTime.value = reduceMotion ? t * 0.3 : t;

  // gently look around with the cursor
  const k = 1 - Math.exp(-dt * 2.5);
  look.yaw += (-pointer.x * 0.1 - look.yaw) * k;
  look.pitch += (-0.04 + pointer.y * 0.04 - look.pitch) * k;
  camera.rotation.y = look.yaw; camera.rotation.x = look.pitch;
  camera.updateMatrixWorld();

  pick();
  updateHand(dt, t);

  for (const p of planetMeshes) {
    const u = p.userData;
    u.hover += ((p === hovered ? 1 : 0) - u.hover) * (1 - Math.exp(-dt * 8));
    p.material.uniforms.uHover.value = u.hover;
    p.scale.setScalar(1 + u.hover * 0.12);
    p.rotation.y += u.spin * dt;
    if (!reduceMotion) p.position.y = u.base.y + Math.sin(t * 0.3 + u.index) * 1.2;
  }
  for (const s of shooters) {
    if (!s.active) { s.next -= dt; if (s.next <= 0 && !reduceMotion) launch(s); continue; }
    s.t += dt / s.dur;
    const e = Math.min(s.t, 1), ease = e;
    s.head.position.lerpVectors(s.from, s.to, ease);
    const fade = Math.min(1, e * 10, (1 - e) * 6);
    s.head.material.opacity = fade;
    s.hist.unshift((s.t >= 1 ? s.hist[0] : s.head.position).clone()); if (s.hist.length > TRAIL) s.hist.pop();
    const arr = s.trail.geometry.attributes.position.array;
    for (let i = 0; i < TRAIL; i++) { const h = s.hist[Math.min(i, s.hist.length - 1)]; arr[i * 3] = h.x; arr[i * 3 + 1] = h.y; arr[i * 3 + 2] = h.z; }
    s.trail.geometry.attributes.position.needsUpdate = true;
    s.trail.material.uniforms.uOpacity.value = Math.min(1, e * 10) * 0.95;
    if (s.t >= 1) { s.head.visible = false; s.tail = (s.tail || 0) + dt; s.trail.material.uniforms.uOpacity.value = Math.max(0, 0.95 - s.tail * 2); }
    if (s.t >= 1 && s.tail > 0.5) { s.active = false; s.tail = 0; s.trail.visible = false; s.next = 3 + Math.random() * 5; }
  }
  for (const m of pulseMats) {
    m.userData.base ??= m.emissiveIntensity;
    m.emissiveIntensity = m.userData.base * (0.75 + 0.25 * Math.sin(t * 0.9 + m.userData.base));
  }
  composer.render();
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

/* ------------------------------------------------------------------ intro clip → space */
let music = null;
const body = document.body, cut = $('cutscene'), video = $('intro'), blur = $('introBlur'), fade = $('fade');
let soundOn = true;
try { soundOn = localStorage.getItem('college-music') !== 'off'; } catch (e) {}
const soundBtn = $('sound');
function paintSound() { soundBtn.textContent = soundOn ? '♪ Music on' : '♪ Music off'; soundBtn.setAttribute('aria-pressed', soundOn); }
paintSound();
function toggleSound() {
  soundOn = !soundOn; paintSound();
  try { localStorage.setItem('college-music', soundOn ? 'on' : 'off'); } catch (e) {}
  music && music.setOn(soundOn);
}
soundBtn.addEventListener('click', toggleSound);

let entered = false;
async function enterSpace() {
  if (entered) return; entered = true;
  cut.hidden = true;
  const ld = $('loading'); ld.hidden = false;
  await loaded;
  ld.hidden = true;
  body.classList.remove('gate'); body.classList.add('in-space');
  running = true; clock.start(); frame();
  requestAnimationFrame(() => fade.classList.remove('on'));
}

// Browsers only allow sound after the visitor clicks or presses a key, so the music starts on the first one.
function startMusic() {
  if (music) return;
  try { music = createMusic(); music.start(); if (!soundOn) music.setOn(false); } catch (e) { console.warn(e); }
}
['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, startMusic, { once: true, capture: true }));

// The homepage opens straight into the intro clip, every time.
function playIntro() {
  cut.hidden = false;
  const lines = [...cut.querySelectorAll('[data-at]')];
  video.addEventListener('timeupdate', () => {
    let current = null;
    lines.forEach(l => { if (video.currentTime >= +l.dataset.at) current = l; });
    lines.forEach(l => l.classList.toggle('on', l === current));
  });
  const ending = () => {
    if (entered || cut.classList.contains('zoom')) return;   // already skipped into the planet
    cut.classList.add('zoom');           // dive into the alien's galaxy eye…
    setTimeout(() => fade.classList.add('on'), 500);
    setTimeout(enterSpace, 1400);        // …and come out looking through it
  };
  // hold on the alien's galaxy eyes for a moment so the caption can be read, then dive in
  video.addEventListener('ended', () => setTimeout(ending, 1800));
  video.addEventListener('error', enterSpace);
  Promise.all([video.play(), blur.play()]).catch(() => {
    // autoplay was blocked (e.g. battery saver): show a play button on the clip instead
    const tap = $('tapPlay');
    tap.hidden = false;
    tap.addEventListener('click', () => { tap.hidden = true; video.play(); blur.play(); }, { once: true });
  });
}
playIntro();
$('skip').addEventListener('click', () => { if (entered) return; video.pause(); fade.classList.add('on'); setTimeout(enterSpace, 600); });
