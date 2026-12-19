/* Makkah in 3D — built from OpenStreetMap / Overture data. three.js r128 */
'use strict';
const D2R = Math.PI / 180;
const PAL = {
  // night: the navy map + Al Rajhi gold + a purple horizon
  nSkyTop: '#030817', nSkyMid: '#0b1a44', nSkyHor: '#5b2f8f', nGlow: '#a24fb0',
  nFog: '#0e0d2c', nGround: '#081630', nLine: '#2d5fa3', nWall: '#0d2246', nWallTop: '#1a4278',
  nRoad: '#0d1a33', nWin: '#ffc46b', nWin2: '#f3e2b8', nLamp: '#ffb24a', gold: '#d6b05f',
  // day
  dSkyTop: '#5d93cf', dSkyHor: '#efe3cf', dFog: '#d9d2c4', dGround: '#b59c7a', dWall: '#e7dfcf', dRoad: '#565b63',
};
const col = c => new THREE.Color(c);
const U = {
  uNight: { value: 1 }, uGrow: { value: 1 }, uTime: { value: 0 }, uMaxR: { value: 3800 },
  uSun: { value: new THREE.Vector3(-0.45, 0.8, 0.35).normalize() },
  uFogN: { value: col(PAL.nFog) }, uFogD: { value: col(PAL.dFog) }, uFogDen: { value: 0.000045 },
};

window.__U = U;
function b64(s, T) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }

const FOG = `
uniform vec3 uFogN; uniform vec3 uFogD; uniform float uFogDen; uniform float uNight;
vec3 fogit(vec3 c, float d){ float f = 1.0 - exp(-pow(d*uFogDen,1.6)); return mix(c, mix(uFogD,uFogN,uNight), clamp(f,0.,1.)); }`;
const GROW = `
uniform float uGrow; uniform float uMaxR;
float growK(float r){ float t = clamp((uGrow*(uMaxR+900.) - r)/420., 0., 1.); return t*t*(3.-2.*t); }`;

// ---------------------------------------------------------------- scene
const W = () => innerWidth, H = () => innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(W(), H());
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, W() / H(), 2, 60000);
camera.position.set(2600, 2400, 3600);
const ctl = new THREE.OrbitControls(camera, renderer.domElement);
ctl.target.set(0, 80, 0); ctl.enableDamping = true; ctl.maxPolarAngle = 1.52; ctl.minDistance = 60; ctl.maxDistance = 32000;

let composer = null, bloom = null;

// sky dome
{
  const g = new THREE.SphereGeometry(30000, 48, 24);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: Object.assign({
      nTop: { value: col(PAL.nSkyTop) }, nMid: { value: col(PAL.nSkyMid) }, nHor: { value: col(PAL.nSkyHor) }, nGlow: { value: col(PAL.nGlow) },
      dTop: { value: col(PAL.dSkyTop) }, dHor: { value: col(PAL.dSkyHor) },
    }, U),
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 nTop,nMid,nHor,nGlow,dTop,dHor; uniform float uNight; varying vec3 vD;
      void main(){ float y = vD.y;
        vec3 n = mix(nHor, nMid, smoothstep(0.0, 0.16, y)); n = mix(n, nTop, smoothstep(0.16, 0.6, y));
        n += nGlow * 0.35 * exp(-pow(max(y,0.)*22.,1.4)) * (0.7+0.3*vD.x);
        n = mix(n, nHor*0.35, smoothstep(0.0,-0.08,y));
        vec3 d = mix(dHor, dTop, smoothstep(-0.02, 0.5, y));
        gl_FragColor = vec4(mix(d, n, uNight), 1.); }`,
  });
  scene.add(new THREE.Mesh(g, m));
}

const city = { grp: new THREE.Group() };
scene.add(city.grp);

// ---------------------------------------------------------------- data
fetch('data/makkah.json').then(r => r.json()).then(build);

function build(D) {
  city.D = D;
  const dem = D.dem, q = b64(dem.d, Uint16Array);
  const E = new Float32Array(q.length); for (let i = 0; i < q.length; i++) E[i] = q[i] * dem.q;
  const at = (x, z) => {
    let fi = (x - dem.x0) / dem.step, fj = (z - dem.z0) / dem.step;
    fi = Math.max(0, Math.min(dem.nx - 1.001, fi)); fj = Math.max(0, Math.min(dem.nz - 1.001, fj));
    const i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, k = j * dem.nx + i;
    return E[k] * (1 - u) * (1 - v) + E[k + 1] * u * (1 - v) + E[k + dem.nx] * (1 - u) * v + E[k + dem.nx + 1] * u * v;
  };
  city.at = at; city.demMin = dem.min;
  buildTerrain(dem, E);
  buildAreas(D.areas, at);
  buildRoads(D.roads, at);
  buildBuildings(D, at);
  buildTrees(D.trees, at);
  if (window.buildLandmarks) window.buildLandmarks(city, D, at);
  document.getElementById('load').remove();
  setupBloom();
  window.__m.ready = true;
  if (window.loadWide) window.loadWide(D);
}

// ---------------------------------------------------------------- terrain
function buildTerrain(dem, E) {
  const S = 1, nx = Math.floor((dem.nx - 1) / S) + 1, nz = Math.floor((dem.nz - 1) / S) + 1;
  const g = new THREE.PlaneGeometry(1, 1, nx - 1, nz - 1);
  const p = g.attributes.position;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    p.setXYZ(k, dem.x0 + i * S * dem.step, E[(j * S) * dem.nx + i * S], dem.z0 + j * S * dem.step);
  }
  g.computeVertexNormals();
  const B = city.D.box;
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({ nG: { value: col(PAL.nGround) }, nL: { value: col(PAL.nLine) }, dG: { value: col(PAL.dGround) },
      box: { value: new THREE.Vector4(B[0], B[1], B[2], B[3]) } }, U),
    vertexShader: `varying vec3 vP; varying vec3 vN; varying float vD;
      void main(){ vP = position; vN = normal; vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 nG,nL,dG; uniform vec4 box; uniform vec3 uSun; varying vec3 vP; varying vec3 vN; varying float vD; ${FOG}
      void main(){
        vec3 n0 = normalize(vN), fn = normalize(cross(dFdx(vP), dFdy(vP))); if (fn.y < 0.) fn = -fn;
        float rk = smoothstep(0.08, 0.3, 1. - n0.y);                       // mountainsides: faceted granite
        vec3 n = normalize(mix(n0, fn, rk)); float sl = 1. - n.y;
        float sh = clamp(dot(n, uSun), 0., 1.);
        float hs = fract(sin(dot(floor(fn*26.) + floor(vP.xz/18.).xyx*0.37, vec3(12.9898,78.233,37.719)))*43758.5453);
        vec3 rock = mix(vec3(0.42,0.36,0.31), vec3(0.57,0.49,0.40), hs); vec3 day = mix(dG, rock, smoothstep(0.06, 0.32, sl)) * (0.5 + 0.6*sh);
        float ct = abs(fract(vP.y/12.) - 0.5); float line = 1. - smoothstep(0.0, 0.05 + sl*0.08, ct*2.);
        vec3 night = nG * (0.75 + 0.5*sh) * (1. + rk*(hs-0.5)*0.35) + nL * line * 0.22 * smoothstep(0.08, 0.4, sl);
        float inb = step(box.x, vP.x)*step(vP.x, box.z)*step(box.y, vP.z)*step(vP.z, box.w);
        float edge = min(min(vP.x-box.x, box.z-vP.x), min(vP.z-box.y, box.w-vP.z));
        float fade = 1.;
        vec3 c = mix(day, night, uNight) * fade;
        gl_FragColor = vec4(fogit(c, vD), 1.); }`,
  });
  m.extensions = { derivatives: true };
  const mesh = new THREE.Mesh(g, m);
  city.grp.add(mesh); city.terrain = mesh;
}

// ---------------------------------------------------------------- areas (parks, cemeteries, plazas)
function buildAreas(areas, at) {
  const pos = [], cl = [];
  const C = { park: ['#4d7a3f', '#0f3b3d'], grass: ['#5c8a45', '#11423f'], cemetery: ['#cdb894', '#2a2c4a'], plaza: ['#f1ece2', '#b7b2c2'] };
  for (const a of areas) {
    if (a.k === 'cemetery' && /المعلاة/.test(a.n || '')) continue;   // Al-Mu'alla gets its own ground, walkways and graves (sites.js)
    if (a.k === 'plaza' && a.p.every(p => Math.hypot(p[0] + 2.5, p[1] + 3.3) < 135)) continue;   // the mataf is drawn as its own marble floor
    const pts = a.p.map(p => new THREE.Vector2(p[0], p[1]));
    if (pts.length < 4) continue;
    pts.pop();
    let tri; try { tri = THREE.ShapeUtils.triangulateShape(pts, []); } catch (e) { continue; }
    const [d, n] = C[a.k] || C.park; const cd = col(d), cn = col(n);
    for (const t of tri) for (const i of t) { const v = pts[i]; pos.push(v.x, at(v.x, v.y) + 0.8, v.y); cl.push(cd.r, cd.g, cd.b, cn.r, cn.g, cn.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const c6 = new Float32Array(cl); g.setAttribute('cD', new THREE.BufferAttribute(c6.filter((_, i) => i % 6 < 3), 3)); g.setAttribute('cN', new THREE.BufferAttribute(c6.filter((_, i) => i % 6 >= 3), 3));
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: `attribute vec3 cD; attribute vec3 cN; varying vec3 vC; varying float vD; uniform float uNight;
      void main(){ vC = mix(cD, cN, uNight); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC; varying float vD; ${FOG} void main(){ gl_FragColor = vec4(fogit(vC, vD), 1.); }`,
  });
  city.grp.add(new THREE.Mesh(g, m));
}

// ---------------------------------------------------------------- roads + street lights
const MAJOR = { motorway: 1, trunk: 1, primary: 1, secondary: 1, tertiary: 1 };
function buildRoads(roads, at) {
  const pos = [], uv = [], wd = [], lamps = [], lampR = [];
  for (const r of roads) {
    const P = r.p; if (P.length < 2) continue;
    if (P.every(p => Math.hypot(p[0] + 2.5, p[1] + 3.3) < 120)) continue;   // walkways drawn across the mataf
    // resample every 12 m so the ribbon follows the ground
    const pts = [];
    for (let k = 0; k < P.length - 1; k++) {
      const [ax, az] = P[k], [bx, bz] = P[k + 1]; const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 12));
      for (let s = 0; s < n; s++) pts.push([ax + (bx - ax) * s / n, az + (bz - az) * s / n]);
    }
    pts.push(P[P.length - 1]);
    const h0 = at(pts[0][0], pts[0][1]), h1 = at(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    let acc = 0; const total = pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);
    const y = (i, d) => r.b ? h0 + (h1 - h0) * (d / Math.max(total, 1)) + 1.2 : at(pts[i][0], pts[i][1]) + 1.2;
    const w = r.w / 2, maj = MAJOR[r.c] ? 1 : 0;
    let lastLamp = -1e9; const sp = maj ? 22 : (r.c === 'residential' || r.c === 'unclassified' || r.c === 'living_street' ? 46 : 0);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.01) continue;
      const nxv = -(bz - az) / L * w, nzv = (bx - ax) / L * w;
      const ya = y(i, acc), yb = y(i + 1, acc + L);
      pos.push(ax + nxv, ya, az + nzv, ax - nxv, ya, az - nzv, bx + nxv, yb, bz + nzv, ax - nxv, ya, az - nzv, bx - nxv, yb, bz - nzv, bx + nxv, yb, bz + nzv);
      uv.push(acc, 0, acc, 1, acc + L, 0, acc, 1, acc + L, 1, acc + L, 0);
      for (let k = 0; k < 6; k++) wd.push(r.w, maj);
      if (sp) for (let d = Math.ceil((acc - lastLamp) / sp) * 0; lastLamp + sp <= acc + L; ) {
        lastLamp += sp; if (lastLamp < acc) lastLamp = acc;
        const t = (lastLamp - acc) / L, lx = ax + (bx - ax) * t, lz = az + (bz - az) * t, ly = ya + (yb - ya) * t;
        const side = (Math.round(lastLamp / sp) % 2) ? 1 : -1;
        lamps.push(lx + side * nxv * 1.15, ly + 7, lz + side * nzv * 1.15); lampR.push(Math.min(3700, Math.hypot(lx, lz)), maj);
      }
      acc += L;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(wd, 2));
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({ dR: { value: col(PAL.dRoad) }, nR: { value: col(PAL.nRoad) }, nL: { value: col(PAL.nLamp) } }, U),
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: `attribute vec2 aW; varying vec2 vUv; varying vec2 vW; varying float vD;
      void main(){ vUv = uv; vW = aW; vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 dR,nR,nL; varying vec2 vUv; varying vec2 vW; varying float vD; ${FOG}
      void main(){
        float e = abs(vUv.y-0.5)*2.;
        float dash = step(0.5, fract(vUv.x/9.)) * (1.-smoothstep(0.0, 0.06, abs(vUv.y-0.5))) * step(9., vW.x);
        vec3 day = dR*(1.-0.15*e) + vec3(0.85)*dash*0.6;
        vec3 night = nR + nL*(0.05 + 0.10*vW.y)*(1.-e*0.6) + nL*0.10*vW.y*smoothstep(0.75,1.,e);
        gl_FragColor = vec4(fogit(mix(day, night, uNight), vD), 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; city.grp.add(mesh); city.roads = mesh;

  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
  lg.setAttribute('aR', new THREE.Float32BufferAttribute(lampR, 2));
  const lm = new THREE.ShaderMaterial({
    uniforms: Object.assign({ c: { value: col(PAL.nLamp) } }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec2 aR; varying float vA; varying float vD; uniform float uNight; ${GROW}
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z;
        vA = uNight * growK(aR.x) * (0.55 + 0.45*aR.y);
        gl_PointSize = clamp(7800. / vD, 2.0, 30.) * (0.7 + 0.45*aR.y); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 c; varying float vA; varying float vD; uniform float uFogDen;
      void main(){ float r = length(gl_PointCoord-0.5)*2.; float a = exp(-r*r*4.5) + 0.6*exp(-r*r*40.);
        float f = exp(-pow(vD*uFogDen,1.6)); gl_FragColor = vec4(c*a*vA*f*0.9, 1.); }`,
  });
  const pts = new THREE.Points(lg, lm); pts.renderOrder = 5; city.grp.add(pts); city.lamps = pts;
}

// ---------------------------------------------------------------- buildings
function buildBuildings(D, at, o = {}) {
  const SC = o.sc || 4, BO = o.bo != null ? o.bo : city.demMin;
  const hd = b64(D.bh, Int32Array), rg = b64(D.br, Int16Array);
  const pos = [], nrm = [], buv = [], aB = [], aR = [], aS = [], aF = [];
  let q = 0;
  const lmRank = { 1: 0.1, 2: 0.9, 3: 0.0, 4: 0.0, 5: 0.5 };
  for (let b = 0; b < D.nb; b++) {
    const n = hd[b * 6], h = hd[b * 6 + 1] / 10, mh = hd[b * 6 + 2] / 10, base = hd[b * 6 + 3] / 10 - BO, fl = hd[b * 6 + 4], seed = hd[b * 6 + 5] / 65535;
    const lm = fl >> 4, part = fl & 2;
    const ring = []; for (let k = 0; k < n; k++) ring.push(new THREE.Vector2(rg[q + 2 * k] / SC, rg[q + 2 * k + 1] / SC)); q += 2 * n;
    // OSM building parts are measured from the ground of the whole complex
    const y0 = base + mh - (part ? 0 : 3), y1 = base + h;
    if (y1 - y0 < 0.5) continue;
    const gy = part ? base : y0;   // building parts rise from the ground of the whole complex, so a tower grows as one piece
    let cx = 0, cz = 0; ring.forEach(v => { cx += v.x; cz += v.y; }); cx /= n; cz /= n;
    if ((fl & 1) && !o.wide && Math.hypot(cx + 2.5, cz + 3.3) < 70) continue;   // no estimated footprints inside the mataf
    let r = Math.hypot(cx, cz);
    if (o.wide) r = Math.min(3750, 2900 + r * 0.05);
    if (lm) r = 3800 + (lmRank[lm] || 0.5) * 500;          // landmarks rise last
    const flag = lm + (fl & 1 ? 0.5 : 0);                  // .5 = estimated height
    const cw = THREE.ShapeUtils.isClockWise(ring);
    // walls
    let u = 0;
    for (let k = 0; k < n; k++) {
      const a = ring[k], c = ring[(k + 1) % n]; const L = a.distanceTo(c); if (L < 0.05) continue;
      let nx = (c.y - a.y) / L, nz = -(c.x - a.x) / L; if (cw) { nx = -nx; nz = -nz; }
      const V = [[a.x, y0, a.y, u, 0], [c.x, y0, c.y, u + L, 0], [c.x, y1, c.y, u + L, y1 - y0], [a.x, y0, a.y, u, 0], [c.x, y1, c.y, u + L, y1 - y0], [a.x, y1, a.y, u, y1 - y0]];
      const ord = cw ? [0, 2, 1, 3, 5, 4] : [0, 1, 2, 3, 4, 5];
      for (const o of ord) { const v = V[o]; pos.push(v[0], v[1], v[2]); nrm.push(nx, 0, nz); buv.push(v[3], v[4]); aB.push(gy, y1 - y0); aR.push(r); aS.push(seed); aF.push(flag); }
      u += L;
    }
    // roof
    let tri; try { tri = THREE.ShapeUtils.triangulateShape(ring, []); } catch (e) { tri = []; }
    for (const t of tri) {
      const o = cw ? [t[0], t[1], t[2]] : [t[0], t[2], t[1]];
      for (const i of o) { const v = ring[i]; pos.push(v.x, y1, v.y); nrm.push(0, 1, 0); buv.push(v.x, -1); aB.push(gy, y1 - y0); aR.push(r); aS.push(seed); aF.push(flag); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buv, 2));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(aB, 2));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(aR, 1));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 1));
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({
      dW: { value: col(PAL.dWall) }, nW: { value: col(PAL.nWall) }, nT: { value: col(PAL.nWallTop) }, nWin: { value: col(PAL.nWin) }, nWin2: { value: col(PAL.nWin2) }, gold: { value: col(PAL.gold) },
      uDensity: { value: 0.055 }, uCB: { value: (D.lmBase||{})['2'] || 55 } }, U),
    vertexShader: BLD_VS, fragmentShader: BLD_FS, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); city.grp.add(mesh); if (o.wide) city.bldW = mesh; else city.bld = mesh;
}

const BLD_VS = `attribute vec2 aB; attribute float aR; attribute float aS; attribute float aF;
varying vec3 vN; varying vec2 vUv; varying float vS; varying float vF; varying float vD; varying float vH; varying float vY; varying vec3 vW; ${GROW}
void main(){
  float k = max(growK(aR), 0.002);
  vec3 p = position; p.y = aB.x + (p.y - aB.x) * k;
  vN = normal; vUv = vec2(uv.x, uv.y * k); vS = aS; vF = aF; vH = aB.y; vY = p.y; vW = p;
  vec4 mv = modelViewMatrix*vec4(p,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`;

const BLD_FS = `uniform vec3 dW,nW,nT,nWin,nWin2,gold; uniform float uDensity; uniform float uCB; uniform vec3 uSun; uniform float uTime;
varying vec3 vN; varying vec2 vUv; varying float vS; varying float vF; varying float vD; varying float vH; varying float vY; varying vec3 vW; ${FOG}
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  float lm = floor(vF + 0.01);
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); if (vUv.y < -0.5) n = vec3(0.,1.,0.); bool roof = vUv.y < -0.5;
  float sh = clamp(dot(n, uSun), 0., 1.);
  float fh = 3.5, fw = 3.3;
  float fl = floor(vUv.y / fh), cl = floor(vUv.x / fw);
  vec2 f = vec2(fract(vUv.x/fw), fract(vUv.y/fh));
  float win = roof ? 0. : step(0.22,f.x)*step(f.x,0.78)*step(0.3,f.y)*step(f.y,0.82) * step(3.0, vUv.y) * step(vUv.y, vH-1.5);
  float tone = 0.86 + 0.14*vS;
  // ---- day: cream Makkah stone
  vec3 dwall = dW * tone;
  float cy = vY - uCB;
  if (lm == 2.) { dwall = mix(vec3(0.80,0.76,0.68), vec3(0.16,0.17,0.17), smoothstep(412., 418., cy));
                  dwall = mix(dwall, gold, smoothstep(528., 534., cy)); }
  if (lm == 3.) dwall = vec3(0.03);
  vec3 day = dwall * (roof ? 1.02 : (0.62 + 0.5*sh)) * (1. - 0.25*win);
  if (lm == 3. && abs(vUv.y - 9.2) < 0.55 && !roof) day = gold;
  // ---- night: navy blocks, a few warm windows
  float hf = clamp(vUv.y / max(vH, 1.), 0., 1.);
  vec3 nwall = mix(nW, nT, hf*0.6) * (roof ? 0.9 : (0.75 + 0.35*abs(n.x)));
  float rnd = h21(vec2(fl + vS*97., cl + vS*311.));
  float lit = win * step(rnd, uDensity);
  vec3 wc = mix(nWin, nWin2, step(0.75, h21(vec2(cl, fl*3.1+vS)))) * (0.75 + 0.5*h21(vec2(fl, cl+vS*7.)));
  vec3 night = nwall * (1. - 0.3*win) + wc * lit * 1.05;
  { float far = smoothstep(700., 2600., vD); night = mix(night, nwall*0.9 + nWin*(roof?0.02:0.11), far); }
  // landmarks at night
  if (lm == 1.) { night = (roof ? vec3(0.95,0.92,0.84)*0.85 : mix(vec3(0.62,0.52,0.40), vec3(1.0,0.82,0.52), win)*0.95); }                      // the Haram glows white
  if (lm == 2.) { vec3 st = vec3(0.62,0.55,0.46) * (0.22 + 0.28*smoothstep(0., 400., cy)); float lit2 = win * step(h21(vec2(fl*1.3 + vS*91., cl + vS*17.)), 0.38); st = st*(1.-0.25*win) + nWin*lit2*0.9;                  // floodlit stone
                  float stripe = step(0.88, fract(vUv.x/9.)) + step(0.9, fract(cy/12.));
                  vec3 tp = mix(vec3(0.16,0.11,0.07), vec3(0.95,0.74,0.40), clamp(stripe,0.,1.));
                  night = mix(st, tp, smoothstep(468., 474., cy) * (1.-smoothstep(528., 534., cy)));
                  night = mix(night, vec3(0.20,0.15,0.10), smoothstep(412.,418.,cy)*(1.-smoothstep(468.,474.,cy)));
                  night = mix(night, gold*1.4, smoothstep(528., 534., cy)); }
  if (lm == 3.) { night = vec3(0.02); if (abs(vUv.y - 9.2) < 0.55 && !roof) night = gold*1.3; }
  if (lm == 4.) { night = vec3(0.85); day = vec3(0.95); }
  if (lm >= 7. && lm <= 9.) { night = (roof ? vec3(0.92,0.9,0.84)*0.7 : mix(vec3(0.62,0.52,0.40), vec3(1.0,0.84,0.55), win)*0.9); day = vec3(0.93,0.91,0.86)*(roof?1.:0.75+0.25*sh); }   // mosques of the holy sites: white marble, warm arcades
  if (lm == 5.) { night += gold * 0.35 * smoothstep(vH-14., vH, vUv.y) * (roof?0.:1.); }               // tall towers: lit crowns
  vec3 c = mix(day, night, uNight);
  gl_FragColor = vec4(fogit(c, vD), 1.); }`;

// ---------------------------------------------------------------- trees
function buildTrees(T, at) {
  const geo = new THREE.ConeGeometry(2.6, 7, 6); geo.translate(0, 5.5, 0);
  const m = new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `varying float vD; varying float vL; uniform float uNight; void main(){ vec4 w = instanceMatrix*vec4(position,1.); vL = normal.y; vec4 mv = modelViewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vD; varying float vL; ${FOG} void main(){ vec3 c = mix(vec3(0.25,0.42,0.2)*(0.8+0.3*vL), vec3(0.05,0.2,0.2), uNight); gl_FragColor = vec4(fogit(c, vD),1.); }` });
  const im = new THREE.InstancedMesh(geo, m, T.length); const M = new THREE.Matrix4();
  T.forEach((t, i) => { M.makeTranslation(t[0], at(t[0], t[1]), t[1]); im.setMatrixAt(i, M); });
  city.grp.add(im);
}

// ---------------------------------------------------------------- bloom (lights read as light)
function setupBloom() {
  if (!THREE.EffectComposer || !THREE.UnrealBloomPass) return;
  composer = new THREE.EffectComposer(renderer);
  composer.addPass(new THREE.RenderPass(scene, camera));
  bloom = new THREE.UnrealBloomPass(new THREE.Vector2(W(), H()), 0.55, 0.5, 0.8);
  composer.addPass(bloom);
}

// ---------------------------------------------------------------- loop / ui
let anim = null;
function setNight(v) { U.uNight.value = v; if (bloom) bloom.strength = 0.55 * v; if (city.modelLights) { city.modelLights[0].intensity = 0.9 - 0.6 * v; city.modelLights[1].intensity = 0.9 - 0.75 * v; } if (city.elafBeam) city.elafBeam.visible = false; (city.elafMats || []).forEach(m => m.emissiveIntensity = v); }
function frame(t) {
  if (window.__pause) { requestAnimationFrame(frame); return; }   // the 360° tour is open over the map
  U.uTime.value = t / 1000;
  if (anim) anim(t);
  ctl.update();
  if (composer && window.__bloom) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('resize', () => { camera.aspect = W() / H(); camera.updateProjectionMatrix(); renderer.setSize(W(), H()); if (composer) composer.setSize(W(), H()); });

// grow: buildings rise from the centre outwards, landmarks last, then day turns to night (≈4 s)
function growAt(s) { // s: seconds 0..4
  const g = Math.min(1, s / 3.0); U.uGrow.value = 1 - Math.pow(1 - g, 1.6);
  const k = Math.min(1, Math.max(0, (U.uGrow.value * (U.uMaxR.value + 900) - 4300) / 420));
  if (city.lmGrp) city.lmGrp.visible = k > 0.02;
  if (city.elaf) city.elaf.scale.y = Math.max(k, 0.001);
  setNight(Math.max(0, Math.min(1, (s - 2.9) / 1.1)));
}
document.getElementById('bNight').onclick = () => { const to = U.uNight.value > 0.5 ? 0 : 1, from = U.uNight.value, t0 = performance.now();
  anim = t => { const k = Math.min(1, (t - t0) / 1200); setNight(from + (to - from) * k); if (k >= 1) anim = null; }; };
document.getElementById('bGrow').onclick = () => { const t0 = performance.now(); setNight(0); U.uGrow.value = 0;
  anim = t => { const s = (t - t0) / 1000; growAt(s); if (s > 4) anim = null; }; };

window.__m = {
  ready: false, U, camera, ctl, city, growAt, setNight,
  setCam(p, t, fov) { if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.position.set(...p); ctl.target.set(...t); camera.lookAt(...t); },
  ground: (x, z) => city.at ? city.at(x, z) : 0,
};
