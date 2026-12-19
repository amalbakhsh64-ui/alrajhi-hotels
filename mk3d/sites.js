// Hand-modelled detail in the style of the earlier hotels map, placed at the real positions and sizes:
// rocky mountains (Jabal Al-Nour with the path and the Cave of Hira, Jabal Thawr, Jabal Al-Rahmah with its stairway),
// boulders on every steep slope, the Muzdalifah plain with Al-Mash'ar Al-Haram mosque, and Al-Mu'alla cemetery.
'use strict';
window.buildSites = function (W, at, root) {
  const U = window.__U, mat = window.__lmMat, g = new THREE.Group(); root.add(g);
  const inst = m => { m.vertexShader = m.vertexShader.replace('vec4 w = modelMatrix*vec4(position,1.);', 'vec4 w = modelMatrix*instanceMatrix*vec4(position,1.);'); return m; };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
  const fbm = (x, z) => vnoise(x / 60, z / 60) * 0.5 + vnoise(x / 23, z / 23) * 0.3 + vnoise(x / 9, z / 9) * 0.2;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
  const put = (L, x, y, z, sx, sy, sz, a) => { Q.setFromAxisAngle(Y, a || 0); M.compose(V.set(x, y, z), Q, S.set(sx, sy, sz)); L.push(M.clone()); };
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const many = (L, m, geo) => { if (!L.length) return null; const mi = m.__i || (m.__i = inst(new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side }))); const im = new THREE.InstancedMesh(geo || box, mi, L.length); L.forEach((mm, i) => im.setMatrixAt(i, mm)); im.frustumCulled = false; g.add(im); return im; };
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
  const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

  // ---------- rock material: per-facet granite tones by day, navy with lit edges by night (fog and growth as the city)
  const rock = new THREE.ShaderMaterial({ uniforms: Object.assign({ rk: { value: 3700 } }, U),
    vertexShader: `attribute vec3 col; varying vec3 vC; varying vec3 vN; varying float vD; varying float vY; uniform float rk; uniform float uGrow; uniform float uMaxR;
      float growK(float r){ float t = clamp((uGrow*(uMaxR+900.) - r)/420., 0., 1.); return t*t*(3.-2.*t); }
      void main(){ vC = col; vec4 p = vec4(position,1.); vec3 nn = normal;
        #ifdef USE_INSTANCING
        p = instanceMatrix*p; nn = mat3(instanceMatrix)*nn;
        #endif
        vec4 w = modelMatrix*p; vN = normalize(mat3(modelMatrix)*nn); vY = w.y; w.y -= (1.-max(growK(rk),0.002))*60.;
        vec4 mv = viewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uNight; uniform vec3 uFogN,uFogD; uniform float uFogDen; varying vec3 vC; varying vec3 vN; varying float vD; varying float vY;
      void main(){ vec3 n = normalize(vN); float l = max(dot(n, normalize(vec3(-0.45,0.75,0.35))),0.), l2 = max(dot(n, normalize(vec3(0.5,0.3,-0.6))),0.);
        vec3 day = vC*(0.42 + 0.72*l + 0.12*l2);
        vec3 night = vec3(0.04,0.07,0.16)*(0.6+1.2*vC.r) + vec3(0.07,0.12,0.26)*l*(0.5+vC.r) + vec3(0.2,0.18,0.35)*l2*0.12;
        vec3 c = mix(day, night, uNight); float f = 1.-exp(-pow(vD*uFogDen,1.6));
        gl_FragColor = vec4(mix(c, mix(uFogD,uFogN,uNight), clamp(f,0.,1.)), 1.); }` });
  const TONES = [[0.5, 0.43, 0.36], [0.42, 0.36, 0.31], [0.57, 0.49, 0.4], [0.47, 0.4, 0.34]];

  // a mountain re-meshed at fine resolution from the real elevation, with granite crags added on top
  function hill(cx, cz, R, step, amp, tones) {
    const HY = (x, z) => { const r = Math.hypot(x - cx, z - cz) / R; if (r > 1) return at(x, z); const w = Math.min(1, (1 - r) * 5);
      return at(x, z) + 1.2 * w + amp * w * fbm(x + 1000, z + 1000); };
    const pos = [], col = [];
    for (let i = -R; i < R; i += step) for (let j = -R; j < R; j += step) {
      if (Math.hypot(i + step / 2, j + step / 2) > R) continue;
      const q = [[i, j], [i + step, j], [i + step, j + step], [i, j + step]].map(([a, b]) => [cx + a, HY(cx + a, cz + b), cz + b]);
      [[0, 2, 1], [0, 3, 2]].forEach(tr => { const t = tones[(rnd() * tones.length) | 0], k = 0.9 + rnd() * 0.2; tr.forEach(v => { pos.push(...q[v]); col.push(t[0] * k, t[1] * k, t[2] * k); }); });
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('col', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rock); g.add(m);
    return HY;
  }
  // boulders: instanced granite blocks
  const bgeo = new THREE.IcosahedronGeometry(1, 0); { const c = []; for (let k = 0; k < bgeo.attributes.position.count; k++) c.push(0.47, 0.4, 0.34); bgeo.setAttribute('col', new THREE.Float32BufferAttribute(c, 3)); }
  const BL = [];
  const boulder = (x, y, z, s) => { E.set(rnd() * 3, rnd() * 3, rnd() * 3); Q.setFromEuler(E); M.compose(V.set(x, y + s * 0.2, z), Q, S.set(s * (0.8 + rnd() * 0.6), s * (0.5 + rnd() * 0.4), s * (0.8 + rnd() * 0.6))); BL.push(M.clone()); };
  const slope = (x, z) => { const d = 8; return Math.hypot(at(x + d, z) - at(x - d, z), at(x, z + d) - at(x, z - d)) / (2 * d); };

  // a path of steps up a mountain face, lamps along it, pilgrims climbing
  const stepM = mat('#ebe4d4', '#c9bfa6', { r: 3700 }), lampM = mat('#d6b05f', '#ffd98a', { r: 3700 }), wallM = mat('#e3ddd0', '#8f8a9c', { r: 3700 });
  const PIL = [];
  function stairway(HY, path, w, walls) {
    const ST = [], WL = [], LP = [];
    for (let k = 0; k < path.length - 1; k++) {
      const [x, z] = path[k], [x2, z2] = path[k + 1], ln = Math.hypot(x2 - x, z2 - z), ang = -Math.atan2(z2 - z, x2 - x);
      const y1 = HY(x, z), y2 = HY(x2, z2), yb = Math.min(y1, y2) - 2, ht = Math.max(y1, y2) - yb + 0.4;
      put(ST, (x + x2) / 2, yb, (z + z2) / 2, ln + 0.6, ht, w, ang);
      if (walls) [-1, 1].forEach(s => { const ox = Math.sin(ang) * s * (w / 2 + 0.4), oz = Math.cos(ang) * s * (w / 2 + 0.4); put(WL, (x + x2) / 2 + ox, Math.max(y1, y2) - 0.2, (z + z2) / 2 + oz, ln + 0.6, 1.4, 0.9, ang); });
      if (k % 6 === 0) put(LP, x + Math.sin(ang) * (w / 2 + 1), y1, z + Math.cos(ang) * (w / 2 + 1), 0.6, 4.5, 0.6, 0);
      for (let n = 0; n < Math.ceil(ln / 3); n++) { const t = rnd(); PIL.push([x + (x2 - x) * t + (rnd() - 0.5) * w * 0.8, z + (z2 - z) * t + (rnd() - 0.5) * w * 0.8, HY]); }
    }
    many(ST, stepM); many(WL, wallM); many(LP, lampM);
  }
  const zig = (cx, cz, sx, sz, n, turns, amp) => { const P = []; for (let k = 0; k <= n; k++) { const t = k / n, r = 1 - t, a = amp * Math.sin(t * Math.PI * turns) * Math.sqrt(r);
      const dx = sx - cx, dz = sz - cz, px = -dz, pz = dx; P.push([cx + dx * r + px * a, cz + dz * r + pz * a]); } return P; };
  const st = W.sites || {};

  // ================= Jabal Al-Nour (642 m) and the Cave of Hira
  if (st.nour) {
    const [px, pz] = st.nour, HY = hill(px, pz, 650, 6, 9, TONES);
    // the path climbs the east face from the foot to the summit (route simplified), then over to the cave on the far side
    const path = zig(px, pz, px + 470, pz + 150, 90, 7, 0.22);
    if (st.hira) { const [hx, hz] = st.hira; for (let k = 1; k <= 12; k++) { const t = k / 12; path.push([px + (hx - px) * t + Math.sin(t * Math.PI) * 18, pz + (hz - pz) * t]); } }
    stairway(HY, path, 3.2, false);
    for (let k = 0; k < 1900; k++) { const x = px + (rnd() - 0.5) * 1250, z = pz + (rnd() - 0.5) * 1250, r = Math.hypot(x - px, z - pz); if (r > 620 || path.some(([a, b]) => Math.abs(a - x) + Math.abs(b - z) < 12)) continue; boulder(x, HY(x, z), z, 2.5 + rnd() * 7 * (1 - r / 900)); }
    // the cave: two great granite slabs leaning together over a narrow dark mouth that faces towards Al-Haram, a ledge and steps before it (shown at 1.5x so it reads)
    if (st.hira) {
      const [hx, hz] = st.hira, cv = new THREE.Group(), gr = mat('#9a8670', '#2c3350', { r: 3700 }), gr2 = mat('#857360', '#232a45', { r: 3700 }), dark = mat('#120c08', '#0a0806', { r: 3700 }), warm = mat('#ffd690', '#ffcf7a', { r: 3700 }), ledge = mat('#d9cfbd', '#8d8aa0', { r: 3700 });
      cv.position.set(hx, HY(hx, hz) - 1, hz); cv.rotation.y = Math.atan2(-hx, -hz); cv.scale.setScalar(1.5);
      const s1 = mesh(new THREE.BoxGeometry(5, 17, 12).translate(0, 8.5, 0), gr, -5.2, 0, -2); s1.rotation.z = -0.28; cv.add(s1);
      const s2 = mesh(new THREE.BoxGeometry(5, 17, 12).translate(0, 8.5, 0), gr2, 5.2, 0, -2); s2.rotation.z = 0.28; cv.add(s2);
      const cap = mesh(new THREE.DodecahedronGeometry(8.5, 0), gr, 0, 19, -4); cap.scale.set(1.5, 0.75, 1.1); cv.add(cap);
      const b1 = mesh(new THREE.DodecahedronGeometry(6, 0), gr2, -13, 5, -4); b1.scale.set(1, 0.8, 1.2); cv.add(b1); cv.add(mesh(new THREE.DodecahedronGeometry(5.5, 0), gr, 12.5, 4.5, -5));
      const mo = new THREE.Shape(); mo.moveTo(-3.6, 0); mo.lineTo(3.6, 0); mo.lineTo(0.4, 12.5); mo.lineTo(-0.6, 12.5); mo.closePath();
      const mg = new THREE.ExtrudeGeometry(mo, { depth: 9, bevelEnabled: false }); mg.translate(0, 0, -6.5); cv.add(mesh(mg, dark, 0, 0.2, 0));
      cv.add(mesh(new THREE.BoxGeometry(2, 6, 1).translate(0, 3, 0), warm, 0, 0.3, -5.8));
      cv.add(mesh(new THREE.BoxGeometry(14, 1.2, 9), ledge, 0, 0, 7));
      for (let k = 0; k < 6; k++) cv.add(mesh(new THREE.BoxGeometry(5, 1, 2.4), stepM, 0, -1 - k * 1.1, 12 + k * 2.4));
      g.add(cv);
      for (let k = 0; k < 160; k++) { const a = rnd() * 6.283, r = 8 + rnd() * 14; PIL.push([hx + Math.cos(a) * r, hz + Math.sin(a) * r, HY]); }
    }
  }
  // ================= Jabal Thawr (759 m): the path from the north foot to the summit (route simplified; the cave is not placed: its position in the open data is inconsistent)
  if (st.thawr) {
    const [px, pz] = st.thawr, HY = hill(px, pz, 820, 8, 11, TONES);
    const path = zig(px, pz, px - 120, pz - 640, 100, 8, 0.2); stairway(HY, path, 3, false);
    for (let k = 0; k < 2200; k++) { const x = px + (rnd() - 0.5) * 1640, z = pz + (rnd() - 0.5) * 1640, r = Math.hypot(x - px, z - pz); if (r > 800 || path.some(([a, b]) => Math.abs(a - x) + Math.abs(b - z) < 12)) continue; boulder(x, HY(x, z), z, 3 + rnd() * 8 * (1 - r / 1100)); }
  }
  // ================= Jabal Al-Rahmah (Arafat): granite hill, the white stairway, summit platform and pillar, pilgrims in white
  if (st.rahma) {
    const [px, pz] = st.rahma, RT = [[0.74, 0.6, 0.43], [0.66, 0.52, 0.37], [0.8, 0.68, 0.5]], HY = hill(px, pz, 230, 3, 4, RT);
    const path = []; for (let k = 0; k <= 40; k++) { const t = k / 40; path.push([px + 40 + 170 * (1 - t) * 0.55 - 40 * t, pz + 175 * (1 - t) * 0.82]); }
    stairway(HY, path, 9, true);
    const top = HY(px, pz);
    g.add(mesh(new THREE.CylinderGeometry(15, 16, 3, 24), stepM, px, top - 0.6, pz));
    g.add(mesh(new THREE.BoxGeometry(1.8, 8, 1.8).translate(0, 4, 0), mat('#f4f2ec', '#fff8e8', { r: 3700 }), px, top + 0.9, pz));   // the pillar (about 8 m)
    for (let k = 0; k < 700; k++) { const x = px + (rnd() - 0.5) * 440, z = pz + (rnd() - 0.5) * 440, r = Math.hypot(x - px, z - pz); if (r > 210 || r < 18 || path.some(([a, b]) => Math.abs(a - x) + Math.abs(b - z) < 9)) continue; boulder(x, HY(x, z), z, 1.5 + rnd() * 3.5); }
    for (let k = 0; k < 500; k++) { const a = rnd() * 6.283, r = rnd() * 13; PIL.push([px + Math.cos(a) * r, pz + Math.sin(a) * r, HY]); }
    for (let k = 0; k < 1500; k++) { const a = rnd() * 6.283, r = 215 + rnd() * 60; PIL.push([px + Math.cos(a) * r, pz + Math.sin(a) * r, at]); }
    for (let k = 0; k < 900; k++) { const a = rnd() * 6.283, r = rnd() * 200; PIL.push([px + Math.cos(a) * r, pz + Math.sin(a) * r, HY]); }
  }
  // ================= boulders on every other steep mountainside around Makkah
  {
    const dm = W.dem, x0 = dm.x0, z0 = dm.z0, x1 = x0 + (dm.nx - 1) * dm.step, z1 = z0 + (dm.nz - 1) * dm.step, skip = [st.nour, st.thawr, st.rahma].filter(Boolean);
    let n = 0;
    for (let k = 0; k < 400000 && n < 26000; k++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if (skip.some(([a, b]) => Math.hypot(a - x, b - z) < 850)) continue;
      const s = slope(x, z); if (s < 0.55) continue;
      boulder(x, at(x, z) - 0.5, z, 3 + rnd() * 7 * Math.min(1, s)); n++;
    }
  }
  { const im = new THREE.InstancedMesh(bgeo, rock, BL.length); BL.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; g.add(im); }

  // ================= Muzdalifah: the open gravel plain around Al-Mash'ar Al-Haram (extent approximate), light masts, pilgrims resting
  const sp = W.special || {};
  if (sp['8']) {
    const P = sp['8'].r; let cx = 0, cz = 0; P.forEach(([x, z]) => { cx += x; cz += z; }); cx /= P.length; cz /= P.length;
    const R = 1000, step = 20, LM = [];
    const camps = (W.camps || []).filter(c => Math.hypot(c[0][0] - cx, c[0][1] - cz) < R + 800);
    const free = (x, z) => slope(x, z) < 0.2 && !camps.some(c => inside(c, x, z));
    // the gravel: one smooth surface over the plain, fading out at its edge, on slopes and under the camps
    const n = 2 * R / step + 1, pos = [], al = [], idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = cx - R + i * step, z = cz - R + j * step, r = Math.hypot(x - cx, z - cz) / R;
      pos.push(x, at(x, z) + 0.3, z);
      al.push(Math.max(0, Math.min(1, (1 - r) * 4)) * (1 - Math.min(1, Math.max(0, (slope(x, z) - 0.1) / 0.12))) * (camps.some(c => inside(c, x, z)) ? 0 : 1));
      if (i % 5 === 0 && j % 5 === 0 && r < 0.95 && Math.hypot(x - cx, z - cz) > 80 && free(x, z)) LM.push([x, z]);
      if (i < n - 1 && j < n - 1) { const k = j * n + i; idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('al', new THREE.Float32BufferAttribute(al, 1)); geo.setIndex(idx);
    const gm = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: 'attribute float al; varying float vA; varying float vD; varying vec2 vX; void main(){ vA = al; vX = position.xz; vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }',
      fragmentShader: `uniform float uNight; uniform vec3 uFogN,uFogD; uniform float uFogDen; varying float vA; varying float vD; varying vec2 vX;
        void main(){ float h = fract(sin(dot(floor(vX/1.5), vec2(12.99,78.23)))*43758.5); vec3 c = mix(vec3(.83,.79,.71)*(.93+.12*h), vec3(.17,.2,.33)*(.9+.2*h), uNight);
          float f = 1.-exp(-pow(vD*uFogDen,1.6)); gl_FragColor = vec4(mix(c, mix(uFogD,uFogN,uNight), clamp(f,0.,1.)), vA*.9); }` });
    g.add(new THREE.Mesh(geo, gm));
    // light masts (30 m) on a grid over the plain
    const PO = [], HD = [];
    LM.forEach(([x, z]) => { const y = at(x, z); put(PO, x, y, z, 0.8, 30, 0.8, 0); put(HD, x - 1.6, y + 30, z - 1.6, 3.2, 1.2, 3.2, 0); });
    many(PO, mat('#bdb6a8', '#4a5070', { r: 3700 })); many(HD, mat('#e8e2d0', '#fff2c8', { r: 3700 }));
    // pilgrims resting on the open ground
    for (let k = 0; k < 9000; k++) { const a = rnd() * 6.283, r = 60 + Math.sqrt(rnd()) * (R - 80), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (free(x, z)) PIL.push([x, z, at]); }
    // the mosque: parapet, two domes over the prayer hall, portico before the east entrance (its two 32 m minarets are in wide.js)
    let ux = 1, uz = 0, best = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ux = (b[0] - a[0]) / L; uz = (b[1] - a[1]) / L; } }
    let h = 14; { const hd = b64(W.bh, Int32Array); for (let i = 0; i < hd.length; i += 6) if ((hd[i + 4] >> 4) === 8) h = hd[i + 1] / 10; }
    const y = sp['8'].g, ang = -Math.atan2(uz, ux), cream = mat('#efe8da', '#e6dcc4', { r: 3700 }), gold = mat('#d6b05f', '#ffd98a', { r: 3700 });
    const sh = new THREE.Shape(); P.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z));
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue; const e = mesh(new THREE.BoxGeometry(L, 1.2, 0.8), gold, (a[0] + b[0]) / 2, y + h + 0.6, (a[1] + b[1]) / 2); e.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); g.add(e); }
    [-1, 1].forEach(s => { const d = mesh(new THREE.SphereGeometry(8, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), cream, cx + ux * s * 18, y + h + 1, cz + uz * s * 18); g.add(d);
      g.add(mesh(new THREE.ConeGeometry(0.6, 4, 6), gold, cx + ux * s * 18, y + h + 10, cz + uz * s * 18)); });
    const east = ux > 0 ? 1 : -1, po = mesh(new THREE.BoxGeometry(8, 9, 40).translate(0, 4.5, 0), cream, cx + ux * east * 51, y, cz + uz * east * 51); po.rotation.y = ang; g.add(po);
  }

  // ================= Al-Mu'alla cemetery: walls with gates, paved walkways, rows of plain graves (an earth mound with a small stone at the head and the foot)
  {
    const cem = (city.D.areas || []).filter(a => a.k === 'cemetery');
    const WA = [], PI = [], LA = [], GA = [], WK = [], MD = [], SN = [];
    cem.forEach(a => {
      const pl = a.p.slice(0, a.p[0][0] === a.p[a.p.length - 1][0] && a.p[0][1] === a.p[a.p.length - 1][1] ? -1 : undefined);
      for (let i = 0; i < pl.length; i++) {
        const A = pl[i], B = pl[(i + 1) % pl.length], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ang = -Math.atan2(dz, dx); if (L < 1) continue;
        const n = Math.max(1, Math.round(L / 6));
        for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = A[0] + dx * t, z = A[1] + dz * t, y = at(x, z) - 0.5;
          if (i === 0 && k === (n >> 1)) { put(GA, x, y, z, L / n, 3.6, 0.5, ang); continue; }   // a green iron gate
          put(WA, x, y, z, L / n + 0.1, 3.2, 0.7, ang);
          const px = A[0] + dx * k / n, pz = A[1] + dz * k / n, py = at(px, pz) - 0.5; put(PI, px, py, pz, 1.1, 4, 1.1, ang); if (k % 2 === 0) put(LA, px, py + 4, pz, 0.7, 0.7, 0.7, ang); }
      }
      if (a.n && !/المعلاة/.test(a.n)) return;   // full grave detail for Al-Mu'alla; other cemeteries keep their wall and ground colour
      let mx = 0, mz = 0; pl.forEach(p => { mx += p[0]; mz += p[1]; }); mx /= pl.length; mz /= pl.length;
      let sxx = 0, szz = 0, sxz = 0; pl.forEach(p => { const u = p[0] - mx, v = p[1] - mz; sxx += u * u; szz += v * v; sxz += u * v; });
      const th = 0.5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(th), uz = Math.sin(th), vx = -uz, vz = ux, rot = -th;
      let r = 0; for (const p of pl) r = Math.max(r, Math.hypot(p[0] - mx, p[1] - mz));
      const inn = (x, z) => inside(pl, x, z) && [[3, 0], [-3, 0], [0, 3], [0, -3]].every(([a, b]) => inside(pl, x + a, z + b));
      { const pos = [], st2 = 4; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; pl.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
        for (let x = x0; x < x1; x += st2) for (let z = z0; z < z1; z += st2) { if (!inside(pl, x + st2 / 2, z + st2 / 2)) continue;
          const q = [[x, z], [x + st2, z], [x + st2, z + st2], [x, z + st2]].map(([a, b]) => [a, at(a, b) + 0.15, b]); [0, 2, 1, 0, 3, 2].forEach(v => pos.push(...q[v])); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
        const em = mat('#c9b490', '#2a2c4a', { r: 3700 }); em.polygonOffset = true; em.polygonOffsetFactor = -1; em.polygonOffsetUnits = -2; g.add(new THREE.Mesh(geo, em)); }
      // walkways every 26 m along and 20 m across
      for (let i = -r; i <= r; i += 26) for (let j = -r; j <= r; j += 4) { const x = mx + ux * i + vx * j, z = mz + uz * i + vz * j; if (inn(x, z)) put(WK, x, at(x, z) - 0.1, z, 2.6, 0.4, 4.2, rot); }
      for (let j = -r; j <= r; j += 20) for (let i = -r; i <= r; i += 4) { const x = mx + ux * i + vx * j, z = mz + uz * i + vz * j; if (inn(x, z)) put(WK, x, at(x, z) - 0.1, z, 4.2, 0.4, 2.6, rot); }
      // graves in rows between the walkways
      for (let i = -r; i <= r; i += 1.7) for (let j = -r; j <= r; j += 2.9) {
        const ii = ((i % 26) + 26) % 26, jj = ((j % 20) + 20) % 20; if (ii < 2.2 || ii > 24.6 || jj < 2.2 || jj > 18.2) continue;
        if (rnd() < 0.12) continue;
        const x = mx + ux * i + vx * j, z = mz + uz * i + vz * j; if (!inn(x, z)) continue;
        const y = at(x, z), a = rot + (rnd() - 0.5) * 0.08;
        put(MD, x, y - 0.1, z, 0.9, 0.55, 1.9, a);
        [-1, 1].forEach(s => put(SN, x + vx * s * 0.85, y, z + vz * s * 0.85, 0.32, 0.45 + rnd() * 0.3, 0.14, a));
      }
    });
    many(WA, mat('#d8cdb5', '#6f6c82', { r: 3700 })); many(PI, mat('#c9bc9f', '#7d7a92', { r: 3700 })); many(LA, mat('#e8dcb8', '#ffd98a', { r: 3700 }));
    many(GA, mat('#2f6b4c', '#38f08c', { r: 3700 })); many(WK, mat('#e9e4d8', '#8d8ca4', { r: 3700 }));
    many(MD, mat('#b39a74', '#3a3d5a', { r: 3700 })); many(SN, mat('#f2efe6', '#c9c8d8', { r: 3700 }));
  }

  // ================= pilgrims (white points) on the mountain paths, at Arafat and resting in Muzdalifah
  {
    const pp = new Float32Array(PIL.length * 3); PIL.forEach(([x, z, f], k) => { pp[k * 3] = x; pp[k * 3 + 1] = f(x, z) + 1.1; pp[k * 3 + 2] = z; });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNight: U.uNight, uGrow: U.uGrow },
      vertexShader: 'uniform float uGrow; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uGrow > .98 ? clamp(1300./-mv.z, 1., 4.) : 0.; }',
      fragmentShader: 'uniform float uNight; void main(){ float d = length(gl_PointCoord-.5); if (d > .5) discard; gl_FragColor = vec4(mix(vec3(.97,.96,.93), vec3(1.,.95,.84), uNight), 1.-d*1.7); }' });
    const pts = new THREE.Points(geo, pm); pts.frustumCulled = false; g.add(pts);
  }
  city.sitesReady = true;
};
