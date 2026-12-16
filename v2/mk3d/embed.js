// Inside the hotels site: the page drives the camera; this file draws what the hotel view needs on the new map:
// the hotel's beam and ring, and for each nearby service its route (drawn progressively), beam and ring.
'use strict';
(function () {
  if (!window.__EMBED) return;
  const M = () => window.__m;
  const objs = { pois: [], hotel: null };
  const beamMat = col => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { c: { value: new THREE.Color(col) }, a: { value: 0.55 }, uNight: M().U.uNight },
    vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 c; uniform float a; uniform float uNight; varying float vY; void main(){ gl_FragColor = vec4(c*(0.55+0.45*uNight), a*pow(1.-vY,1.6)); }' });
  const ringMat = col => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(col) }, uTime: M().U.uTime, k: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 c; uniform float uTime; uniform float k; varying vec2 vU; void main(){ float r = length(vU-.5)*2.; if (r > 1.) discard; float w = fract(uTime*.45); float ring = smoothstep(.06,0.,abs(r-w))*(1.-w) + smoothstep(.08,0.,abs(r-.32))*.8 + smoothstep(.3,0.,r)*.35; gl_FragColor = vec4(c, ring*min(1.,k)); }' });
  function beam(x, z, col, h, r) {
    const at = M().ground, y = at(x, z), g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(r * 0.35, r, h, 24, 1, true); geo.translate(0, h / 2, 0);
    const b = new THREE.Mesh(geo, beamMat(col)); b.position.set(x, y, z); b.renderOrder = 9; g.add(b);
    const rm = ringMat(col), ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), rm); ring.position.set(x, y + 3, z); ring.scale.setScalar(h > 500 ? 220 : 130); ring.renderOrder = 9; g.add(ring);
    g.ringMat = rm; return g;
  }
  function route(pts, col, w) {
    const at = M().ground, pos = [], dd = [];
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
      const nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2, n = Math.max(1, Math.ceil(L / 15));
      for (let s = 0; s < n; s++) {
        const t0 = s / n, t1 = (s + 1) / n, x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
        const y0 = at(x0, z0) + 3, y1 = at(x1, z1) + 3, d0 = acc + L * t0, d1 = acc + L * t1;
        pos.push(x0 - nx, y0, z0 - nz, x1 - nx, y1, z1 - nz, x1 + nx, y1, z1 + nz, x0 - nx, y0, z0 - nz, x1 + nx, y1, z1 + nz, x0 + nx, y0, z0 + nz);
        dd.push(d0, d1, d1, d0, d1, d0);
      }
      acc += L;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('d', new THREE.Float32BufferAttribute(dd, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      uniforms: { c: { value: new THREE.Color(col) }, uDraw: { value: 0 }, uTime: M().U.uTime, uNight: M().U.uNight, k: { value: 1 } },
      vertexShader: 'attribute float d; varying float vD; void main(){ vD = d; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 c; uniform float uDraw; uniform float uTime; uniform float uNight; uniform float k; varying float vD; void main(){ if (vD > uDraw) discard; float dash = .65 + .35*step(.5, fract((vD - uTime*26.)/22.)); gl_FragColor = vec4(c*(.8+.4*uNight)*dash, .95*min(1.,k)); }' });
    const o = new THREE.Mesh(geo, m); o.renderOrder = 8; o.frustumCulled = false; return o;
  }
  // the day / night and growth buttons work with the site: day / night switches the whole site's theme
  addEventListener('load', () => {
    const bn = document.getElementById('bNight'), bg = document.getElementById('bGrow');
    if (bn) bn.onclick = () => { try { parent.__d.setTheme(M().U.uNight.value > 0.5); } catch (e) {} };
    if (bg) bg.onclick = () => window.__hub.grow(3600);
    // keep the landmarks list in the free space above the site's hotel cards (they open and close)
    setInterval(() => { try { const l = document.getElementById('lst'); if (!l || innerWidth <= 700) return;
      const pd = parent.document, d = pd.getElementById('dock'), ex = pd.getElementById('explore');
      const r = d && d.getBoundingClientRect(), open = r && r.height > 40 && r.top < innerHeight - 40;
      const bottom = open ? r.top : (ex ? ex.getBoundingClientRect().top : innerHeight - 80);
      l.style.maxHeight = Math.max(120, bottom - l.getBoundingClientRect().top - 14) + 'px'; } catch (e) {} }, 400);
  });
  window.__hub = {
    // hotel: its gold beam and ring over the map (hidden while inside the hotel view, as on the old map)
    hotel(x, z) { if (objs.hotel) return; objs.hotel = beam(x, z, '#e9c06a', 900, 18); objs.hotel.children[0].material.uniforms.a.value = 0.55; M().city.grp.add(objs.hotel); },
    // the nearby services: [{pts, col, w, p:[x,z]}]
    setPois(list) {
      if (objs.pois.length) return;
      list.forEach(q => { const g = new THREE.Group(); if (q.pts && q.pts.length > 1) { g.route = route(q.pts, q.col, q.w); g.add(g.route); }
        g.mark = beam(q.p[0], q.p[1], q.col, 220, 10); g.add(g.mark); g.visible = false; M().city.grp.add(g); objs.pois.push(g); });
    },
    // every frame from the page: route progress, the highlighted service, which view is shown
    update(draw, hot, hotelOn, mapOn) {
      if (objs.hotel) objs.hotel.visible = !!mapOn;
      objs.pois.forEach((g, i) => { g.visible = !!hotelOn; if (g.route) g.route.material.uniforms.uDraw.value = draw[i] || 0;
        const k = hot === i ? 2.2 : 1; g.mark.ringMat.uniforms.k.value = k; g.mark.children[1].scale.setScalar(hot === i ? 190 : 130); });
      window.__lbOff = !!hotelOn;   // the page shows its own service labels in the hotel view
      document.documentElement.classList.toggle('hotel', !!hotelOn);
    },
    // the city rises (buildings from the centre outwards, landmarks last), keeping day or night as set by the page
    grow(ms) {
      const m = M(), U = m.U, t0 = performance.now(), night = U.uNight.value;
      U.uGrow.value = 0; if (m.city.lmGrp) m.city.lmGrp.visible = false;
      const step = () => { const s = Math.min(1, (performance.now() - t0) / ms) * 3; m.growAt(s); m.setNight(night); if (s < 3) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    },
  };
})();
