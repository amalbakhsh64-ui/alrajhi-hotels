/* Landmark detail built on top of the OpenStreetMap shapes:
   clock faces + crescent (Abraj Al-Bait), minarets + mataf (Masjid al-Haram), Elaf Al Sagryah hotel model. */
'use strict';
window.buildLandmarks = function (city, D, at) {
  const U = window.__U, g = new THREE.Group(); city.grp.add(g); city.lmGrp = g;
  const nightMats = []; // materials whose look depends on uNight
  const lmB = D.lmBase;

  // ---------- shared material: day colour ↔ night emissive colour, fades with uNight, rises with uGrow
  function mat(day, night, opt = {}) {
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({ cD: { value: new THREE.Color(day) }, cN: { value: new THREE.Color(night) }, rk: { value: opt.r || 4300 }, by: { value: opt.by || 0 } }, U),
      side: opt.side || THREE.FrontSide, transparent: !!opt.add, depthWrite: !opt.add, blending: opt.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `uniform float rk; uniform float by; varying vec3 vN; varying float vD; uniform float uGrow; uniform float uMaxR;
        float growK(float r){ float t = clamp((uGrow*(uMaxR+900.) - r)/420., 0., 1.); return t*t*(3.-2.*t); }
        void main(){ vN = normalize(normalMatrix*normal); vec4 w = modelMatrix*vec4(position,1.); float k = max(growK(rk),0.002);
          w.y = by + (w.y-by)*k; vec4 mv = viewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 cD,cN; uniform float uNight; uniform vec3 uFogN,uFogD; uniform float uFogDen; varying vec3 vN; varying float vD;
        void main(){ float l = 0.6 + 0.45*max(dot(vN, normalize(vec3(-0.3,0.8,0.4))),0.);
          vec3 c = mix(cD*l, cN, uNight); float f = 1.-exp(-pow(vD*uFogDen,1.6));
          gl_FragColor = vec4(mix(c, mix(uFogD,uFogN,uNight), clamp(f,0.,1.)), 1.); }`,
    });
    return m;
  }
  window.__lmMat = mat;

  // ================= Abraj Al-Bait — clock faces (Ø43 m, centre ≈ 447 m), crescent at 601 m
  {
    const B = lmB['2'], C = [-69.0, 485.7];
    const faces = [[-101.9, C[1], -Math.PI / 2], [-36.0, C[1], Math.PI / 2], [C[0], 461.4, Math.PI], [C[0], 510.0, 0]];
    const tex = clockTex(false), texN = clockTex(true), allah = panelTex('الله', 256, 200, 84), basm = panelTex('بسم الله الرحمن الرحيم', 1024, 96, 52);
    const fm = new THREE.ShaderMaterial({
      uniforms: Object.assign({ map: { value: tex }, mapN: { value: texN }, by: { value: B } }, U),
      vertexShader: `varying vec2 vUv; varying float vD; uniform float by; uniform float uGrow; uniform float uMaxR;
        float growK(float r){ float t = clamp((uGrow*(uMaxR+900.) - r)/420., 0., 1.); return t*t*(3.-2.*t); }
        void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); float k = max(growK(4250.),0.002); w.y = by+(w.y-by)*k; vec4 mv = viewMatrix*w; vD=-mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; uniform sampler2D mapN; uniform float uNight; varying vec2 vUv;
        void main(){ vec4 t = texture2D(map, vUv); vec4 n = texture2D(mapN, vUv); if (t.a < 0.05) discard;
          vec3 day = t.rgb*0.92; vec3 night = n.rgb*1.15;
          gl_FragColor = vec4(mix(day, night, uNight), 1.); }`,
      transparent: false,
    });
    const pm = (t, w, h) => { const m = fm.clone(); m.uniforms = Object.assign({}, fm.uniforms, { map: { value: t.d }, mapN: { value: t.n } }); return m; };
    const pA = pm(allah), pB = pm(basm);
    for (const [x, z, ry] of faces) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(21.5, 72), fm);
      m.position.set(x, B + 447.5, z); m.rotation.y = ry; g.add(m);
      const nx = Math.sin(ry) * 0.6, nz = Math.cos(ry) * 0.6;
      const a = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), pA); a.position.set(x + nx, B + 478, z + nz); a.rotation.y = ry; g.add(a);
      const w = (Math.abs(Math.sin(ry)) > 0.5) ? 48 : 66;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w + 8, 9), pB); b.position.set(x + nx * 10, B + 420, z + nz * 10); b.rotation.y = ry; g.add(b);
    }
    // gold spire + crescent
    const goldM = mat('#c9a24a', '#ffd879', { by: B, r: 4250 });
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.4, 22, 12), goldM); sp.position.set(C[0], B + 588, C[1]); g.add(sp);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 12), goldM); ball.position.set(C[0], B + 592, C[1]); g.add(ball);
    const cres = new THREE.Mesh(new THREE.TorusGeometry(8.5, 1.7, 10, 40, Math.PI * 1.45), goldM);
    cres.position.set(C[0], B + 603, C[1]); cres.rotation.set(0, Math.PI / 4, Math.PI * 0.775); g.add(cres);
    // green beacons on the crown at night
    const gl = mat('#2f6d4e', '#57ff9e', { by: B, add: true, r: 4250 });
    
    city.clock = { x: C[0], z: C[1], y: B };
  }

  // ================= Masjid al-Haram — minarets (OSM: 84.3 m and 137.5 m) + white mataf
  {
    const B = lmB['1'];
    const white = mat('#efebe2', '#cfc8b8', { by: B, r: 3900 });
    const band = mat('#c9b48a', '#ffe2a6', { by: B, r: 3900 });
    const greenTop = mat('#2f5a48', '#7dffb4', { by: B, r: 3900 });
    // the 13 minarets are already drawn from their real OSM parts (84.3 m and 137.5 m): add the green lit bands and gold crescent finials
    const HM = [[-360.3,-121.8,137.5],[-232.8,-304.2,137.5],[-188.6,-330.8,137.5],[26.9,-381.9,137.5],[-163.2,-52.8,84.3],[-161.2,-16.4,84.3],[43.5,-159.8,84.3],[12.3,-166.5,84.3],[-18.8,153.5,84.3],[111.2,97.1,84.3],[-53.7,149.8,84.3],[-230.8,118.5,84.3],[-213.3,153.7,84.3]];
    const gBand = mat('#2f8a5c', '#38f08c', { by: B, r: 3900 }), auM = mat('#d6b05f', '#ffd98a', { by: B, r: 3900 });
    for (const [x, z, H] of HM) {
      const y = B, k = H > 100 ? 1.2 : 1;
      for (const f of [0.6, 0.78]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(4.1 * k, 4.1 * k, 1.4, 16, 1, true), gBand); o.position.set(x, y + H * f, z); g.add(o); }
      const cr = new THREE.Mesh(new THREE.TorusGeometry(1.5 * k, 0.32 * k, 6, 18, Math.PI * 1.5), auM); cr.position.set(x, y + H + 1.8 * k, z); cr.rotation.z = Math.PI * 0.25; g.add(cr);
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.9 * k, 10, 8), auM); bl.position.set(x, y + H + 0.2, z); g.add(bl);
    }
    // domes over the hills of Safa and Marwa (OSM blocks: Safa 40 m, Marwa 44 m); dome size approximate
    const domeM = mat('#f3eee3', '#fff4d6', { by: B, r: 3900 });
    for (const [x, z, h, r] of [[135, 73, 40, 13], [90, -307, 44, 13]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeM); d.position.set(x, B + h, z); d.scale.y = 0.8; g.add(d); }
    // mataf floor around the Kaaba
    // the open courtyard is white marble at the Kaaba's floor level (the elevation model sits a little higher here)
    { const KB0 = lmB['3'] || B, tp = city.terrain.geometry.attributes.position;
      for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), r = Math.hypot(x + 2.5, z + 3.3); if (r < 140) tp.setY(i, Math.min(tp.getY(i), KB0 - 0.6 + Math.max(0, r - 110) * 0.15)); }
      tp.needsUpdate = true; city.terrain.geometry.computeVertexNormals(); }
    const mt = new THREE.Mesh(new THREE.CircleGeometry(108, 96), mat('#f6f3ec', '#c9c1ae', { by: lmB['3'] || B, r: 0 }));
    mt.rotation.x = -Math.PI / 2; mt.position.set(-2.5, (lmB['3'] || B) + 0.08, -3.3); g.add(mt);
    // Kaaba details on its real OSM outline: gold door on the north-east face and Maqam Ibrahim (Hijr Ismail is in the OSM data, 1.23 m)
    {
      const KB = lmB['3'] || B, A = [-10.0, -5.6], Bc = [-3.4, 4.5], Cc = [5.0, -1.3], Dc = [-1.4, -11.0], cx = -2.45, cz = -3.35;
      const goldK = mat('#c9a04a', '#ffcf6e', { by: KB, r: 3900 }), marb = mat('#f2efe8', '#e9e4d8', { by: KB, r: 3900 });
      // door: 2.2 m above the floor, about 3.1 m tall and 1.7 m wide, near the Black Stone (east) corner
      { const dx = Dc[0] - Cc[0], dz = Dc[1] - Cc[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; let nx = uz, nz = -ux; if (nx * ((Cc[0] + Dc[0]) / 2 - cx) + nz * ((Cc[1] + Dc[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
        const o = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.1, 0.3), goldK); o.position.set(Cc[0] + ux * 3.2 + nx * 0.25, KB + 2.2 + 1.55, Cc[1] + uz * 3.2 + nz * 0.25); o.rotation.y = Math.atan2(nx, nz); g.add(o); }
      // the gold band (hizam) of the kiswa, about 0.95 m tall at two-thirds of the height
      [[A, Bc], [Bc, Cc], [Cc, Dc], [Dc, A]].forEach(([p, q2]) => { const L = Math.hypot(q2[0] - p[0], q2[1] - p[1]), o = new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.95, 0.25), goldK);
        const nx = (p[0] + q2[0]) / 2 - cx, nz = (p[1] + q2[1]) / 2 - cz, nl = Math.hypot(nx, nz);
        o.position.set((p[0] + q2[0]) / 2 + nx / nl * 0.12, KB + 9.6, (p[1] + q2[1]) / 2 + nz / nl * 0.12); o.rotation.y = -Math.atan2(q2[1] - p[1], q2[0] - p[0]); g.add(o); });
      // Maqam Ibrahim: gilded cage at its OSM point in front of the door
      { const q = new THREE.Group(); q.position.set(10.3, KB, -10.2);
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.4, 12, 1, true), goldK); c1.position.y = 1.5; q.add(c1);
        const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), goldK); c2.position.y = 2.7; c2.scale.y = 1.4; q.add(c2);
        const c3 = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.4, 12), marb); c3.position.y = 0.2; q.add(c3); g.add(q); }
      // pilgrims circling the Kaaba (anticlockwise), shown once the city has risen
      { const N = 2400, tw = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) { const r = 11 + Math.sqrt(Math.random()) * 46; tw[i * 3] = Math.random() * 6.283; tw[i * 3 + 1] = r; tw[i * 3 + 2] = 2.6 / (r + 6); }
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(tw, 3));
        const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uNight: U.uNight, ctr: { value: new THREE.Vector3(cx, KB + 1.2, cz) } },
          vertexShader: 'uniform float uTime; uniform vec3 ctr; void main(){ vec3 tw = position; float a = tw.x + uTime*tw.z; vec4 mv = modelViewMatrix*vec4(ctr.x+cos(a)*tw.y, ctr.y, ctr.z-sin(a)*tw.y, 1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(1400./-mv.z, 1.5, 5.); }',
          fragmentShader: 'uniform float uNight; void main(){ float d = length(gl_PointCoord-.5); if (d > .5) discard; gl_FragColor = vec4(mix(vec3(.55,.53,.5), vec3(1.,.93,.78), uNight), 1.-d*1.6); }' });
        const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; g.add(pts); }
    }
    // lamp masts on the marble courtyards around the mosque
    {
      const pl = (D.areas || []).filter(a => a.k === 'plaza' && Math.hypot(a.p[0][0], a.p[0][1]) < 700), L = [];
      const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
      for (const a of pl) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; a.p.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
        for (let x = Math.ceil(x0 / 30) * 30; x < x1; x += 30) for (let z = Math.ceil(z0 / 30) * 30; z < z1; z += 30) if (inside(a.p, x, z) && Math.hypot(x, z) > 125) L.push([x, z]); }
      if (L.length) {
        const pg = new THREE.CylinderGeometry(0.35, 0.5, 14, 6).translate(0, 7, 0), hg = new THREE.SphereGeometry(1.1, 8, 6).translate(0, 14.4, 0);
        const pi = new THREE.InstancedMesh(pg, mat('#9a9488', '#3a3c55', { r: 3900 }), L.length), hi = new THREE.InstancedMesh(hg, mat('#efe6cf', '#fff1c8', { r: 3900 }), L.length);
        const M = new THREE.Matrix4(); L.forEach(([x, z], i) => { M.makeTranslation(x, at(x, z) + 0.8, z); pi.setMatrixAt(i, M); hi.setMatrixAt(i, M); });
        pi.material.vertexShader = pi.material.vertexShader.replace('vec4 w = modelMatrix*vec4(position,1.);', 'vec4 w = modelMatrix*instanceMatrix*vec4(position,1.);');
        hi.material.vertexShader = hi.material.vertexShader.replace('vec4 w = modelMatrix*vec4(position,1.);', 'vec4 w = modelMatrix*instanceMatrix*vec4(position,1.);');
        g.add(pi, hi); }
    }
  }

  // ================= Elaf Al Sagryah hotel — the real 3D model, unchanged
  {
    const p = D.elaf.p, y = D.elaf.g;
    const loader = new THREE.GLTFLoader();
    fetch((window.__EMBED ? '../' : '') + 'm/elaf.gltf.json').then(r => r.text()).then(tx => loader.parse(tx, '', gl => {
      const root = gl.scene, box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3());
      root.position.set(-c.x, -box.min.y, -c.z);
      const wrap = new THREE.Group(); wrap.add(root); wrap.position.set(p[0], y - 1, p[1]); wrap.rotation.y = Math.atan2(-5.5, -14);
      root.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.emissiveMap) { m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = U.uNight.value; (city.elafMats = city.elafMats || []).push(m); } m.fog = false; }); });
      g.add(wrap); city.elaf = wrap; city.elafH = box.max.y - box.min.y;
      // soft gold beacon so the hotel can be found from the air at night
      const bm = mat('#000000', '#4a3712', { add: true }); bm.uniforms.rk.value = 0;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 4, 260, 16, 1, true), bm); beam.position.set(p[0], y + city.elafH + 130, p[1]);
      beam.material.side = THREE.DoubleSide; beam.visible = false; g.add(beam); city.elafBeam = beam;
    }));
    // lights for the model's standard materials
    const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x3a3020, 0.9), sun = new THREE.DirectionalLight(0xfff0d8, 0.9);
    sun.position.set(-600, 900, 500); city.grp.add(hemi, sun); city.modelLights = [hemi, sun];
  }

  function panelTex(txt, w, h, fs) {
    const mk = night => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
      x.fillStyle = night ? '#1fd35a' : '#2c7a4c'; x.fillRect(0, 0, w, h);
      x.strokeStyle = night ? '#bfffd0' : '#c9a24a'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
      x.fillStyle = '#ffffff'; x.font = `700 ${fs}px "Amiri","Noto Naskh Arabic","Arial",serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
      x.fillText(txt, w / 2, h / 2 + 2); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t; };
    return { d: mk(false), n: mk(true) };
  }
  function clockTex(night) {
    const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
    const r = S / 2;
    x.fillStyle = night ? '#18c24f' : '#eef0ea'; x.beginPath(); x.arc(r, r, r - 2, 0, 7); x.fill();
    x.lineWidth = 22; x.strokeStyle = night ? '#0f8a37' : '#1f7a4f'; x.beginPath(); x.arc(r, r, r - 14, 0, 7); x.stroke();
    x.lineWidth = 6; x.strokeStyle = '#d6b05f'; x.beginPath(); x.arc(r, r, r - 30, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.save(); x.translate(r, r); x.rotate(a); x.fillStyle = night ? '#ffffff' : '#1b5e3d'; x.fillRect(-8, -r + 44, 16, i % 3 ? 36 : 56); x.restore(); }
    x.strokeStyle = night ? '#ffffff' : '#1d2b25'; x.lineCap = 'round';
    const hand = (a, l, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(r, r); x.lineTo(r + Math.sin(a) * l, r - Math.cos(a) * l); x.stroke(); };
    hand(Math.PI * 2 * (10.1 / 12), r * 0.5, 16); hand(Math.PI * 2 * (10 / 60), r * 0.74, 10);
    x.fillStyle = '#d6b05f'; x.beginPath(); x.arc(r, r, 14, 0, 7); x.fill();
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
};
