// The holy sites east of Makkah at their real places and sizes:
// Mina (tents, Jamarat bridge, Al-Khayf mosque), Muzdalifah (Al-Mash'ar Al-Haram mosque),
// Arafat (boundary, Namirah mosque, Jabal Al-Rahmah) and the mountains Jabal Al-Nour (Hira) and Jabal Thawr.
window.loadWide = function (D) {
  fetch('data/wide.json').then(r => r.json()).then(W => {
    const U = window.__U, mat = window.__lmMat, g = new THREE.Group(); city.grp.add(g); city.wideGrp = g;
    // ---------- elevation: central 10 m model inside its rectangle, 30 m model outside
    const dm = W.dem, q = b64(dm.d, Uint16Array), E = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) E[i] = q[i] * dm.q + dm.min;
    const atW = (x, z) => {
      let fi = (x - dm.x0) / dm.step, fj = (z - dm.z0) / dm.step;
      fi = Math.max(0, Math.min(dm.nx - 1.001, fi)); fj = Math.max(0, Math.min(dm.nz - 1.001, fj));
      const i = fi | 0, j = fj | 0, u = fi - i, v = fj - j, k = j * dm.nx + i;
      return E[k] * (1 - u) * (1 - v) + E[k + 1] * u * (1 - v) + E[k + dm.nx] * (1 - u) * v + E[k + dm.nx + 1] * u * v;
    };
    const cd = D.dem, CR = [cd.x0 + 15, cd.z0 + 15, cd.x0 + (cd.nx - 1) * cd.step - 15, cd.z0 + (cd.nz - 1) * cd.step - 15];
    const atC = city.at, inC = (x, z) => x > CR[0] && x < CR[2] && z > CR[1] && z < CR[3];
    const at = (x, z) => inC(x, z) ? atC(x, z) : atW(x, z);
    city.at = at;
    {
      const geo = new THREE.PlaneGeometry(1, 1, dm.nx - 1, dm.nz - 1), p = geo.attributes.position;
      for (let j = 0; j < dm.nz; j++) for (let i = 0; i < dm.nx; i++) {
        const x = dm.x0 + i * dm.step, z = dm.z0 + j * dm.step;
        const din = Math.min(x - CR[0], CR[2] - x, z - CR[1], CR[3] - z);   // inside the central model: keep the 30 m surface well below it
        p.setXYZ(j * dm.nx + i, x, E[j * dm.nx + i] - (din > 0 ? 4 + Math.min(1, din / 120) * 150 : 0), z);
      }
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, city.terrain.material));
    }
    // ---------- roads, parks and cemeteries, buildings (heights estimated where untagged)
    buildAreas(W.areas, at);
    buildRoads(W.roads, at);
    buildBuildings({ bh: W.bh, br: W.br, nb: W.nb, lmBase: D.lmBase }, at, { sc: 1, bo: 0, wide: true });

    const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const axis = P => { let best = 0, ux = 1, uz = 0; for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dz); if (L > best) { best = L; ux = dx / L; uz = dz / L; } } return [ux, uz]; };
    const inst = m => { m.vertexShader = m.vertexShader.replace('vec4 w = modelMatrix*vec4(position,1.);', 'vec4 w = modelMatrix*instanceMatrix*vec4(position,1.);'); return m; };

    // ---------- tents of Mina, Muzdalifah and Arafat: fire-proof white tents (8 x 8 m, ~4 m high) filling the real camp outlines
    {
      const T = [];
      for (const P of W.camps) {
        const [ux, uz] = axis(P), vx = -uz, vz = ux;
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
        for (const [x, z] of P) { const a = x * ux + z * uz, b = x * vx + z * vz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
        for (let a = a0 + 5; a < a1 - 4; a += 9) for (let b = b0 + 5; b < b1 - 4; b += 9) {
          const x = a * ux + b * vx, z = a * uz + b * vz;
          if (inside(P, x, z)) T.push([x, z, Math.atan2(ux, uz)]);
        }
      }
      city.tentCount = T.length;
      const body = new THREE.BoxGeometry(7.6, 2.6, 7.6).translate(0, 1.3, 0), roof = new THREE.ConeGeometry(5.5, 2.6, 4, 1).rotateY(Math.PI / 4).translate(0, 3.9, 0);
      const mb = inst(mat('#f3f3f0', '#b9c0d8', { r: 3700 })), mr = inst(mat('#ffffff', '#eef1fa', { r: 3700 }));
      const ib = new THREE.InstancedMesh(body, mb, T.length), ir = new THREE.InstancedMesh(roof, mr, T.length);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
      T.forEach(([x, z, r], i) => { Q.setFromAxisAngle(Y, r); V.set(x, at(x, z), z); M.compose(V, Q, S); ib.setMatrixAt(i, M); ir.setMatrixAt(i, M); });
      g.add(ib, ir);
      // the low fence round each camp, with its lane lamps
      const F = [], LP = [];
      for (const P of W.camps) for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue;
        const n = Math.max(1, Math.round(L / 12)), ang = -Math.atan2(bz - az, bx - ax);
        for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; Q.setFromAxisAngle(Y, ang); V.set(x, at(x, z) - 0.3, z); M.compose(V, Q, S.set(L / n + 0.1, 2.4, 0.4)); F.push(M.clone());
          if (k % 3 === 0) { M.compose(V.set(ax + (bx - ax) * k / n, at(x, z) + 6, az + (bz - az) * k / n), Q, S.set(1.2, 1.2, 1.2)); LP.push(M.clone()); } } }
      const fb = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), fi = new THREE.InstancedMesh(fb, inst(mat('#e8e6df', '#8e94b0', { r: 3700 })), F.length), li = new THREE.InstancedMesh(fb, inst(mat('#f4f1e6', '#fff4d6', { r: 3700 })), LP.length);
      F.forEach((m, i) => fi.setMatrixAt(i, m)); LP.forEach((m, i) => li.setMatrixAt(i, m)); S.set(1, 1, 1); g.add(fi, li);
    }
    // ---------- Arafat: the boundary of the site as a gold line on the ground
    if (W.arafat) {
      const pos = [];
      for (const P of W.arafat) for (let i = 0; i < P.length - 1; i++) {
        const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 20)), nx = -(bz - az) / L * 2.5, nz = (bx - ax) / L * 2.5;
        for (let s = 0; s < n; s += 2) {
          const t0 = s / n, t1 = Math.min(1, (s + 1) / n), x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
          const y0 = at(x0, z0) + 2, y1 = at(x1, z1) + 2;
          pos.push(x0 - nx, y0, z0 - nz, x1 - nx, y1, z1 - nz, x1 + nx, y1, z1 + nz, x0 - nx, y0, z0 - nz, x1 + nx, y1, z1 + nz, x0 + nx, y0, z0 + nz);
        }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const m = mat('#c9a04a', '#ffcf6e', { r: 3700 }); m.side = THREE.DoubleSide; g.add(new THREE.Mesh(geo, m));
    }
    // ---------- minaret with green lit bands and a gold crescent (real heights below)
    const white = mat('#efebe2', '#d8d0bf', { r: 4000 }), green = mat('#2f8a5c', '#38f08c', { r: 4000 }), au = mat('#d6b05f', '#ffd98a', { r: 4000 });
    function minaret(x, z, H, y) {
      const m = new THREE.Group(); m.position.set(x, y, z); const s = H / 60;
      const add = (geo, mm, yy) => { const o = new THREE.Mesh(geo, mm); o.position.y = yy; m.add(o); };
      add(new THREE.BoxGeometry(5.5 * s, H * 0.3, 5.5 * s), white, H * 0.15);
      add(new THREE.CylinderGeometry(2.1 * s, 2.5 * s, H * 0.45, 8), white, H * 0.3 + H * 0.225);
      add(new THREE.CylinderGeometry(3.2 * s, 3.2 * s, 1.2 * s, 16), green, H * 0.55);
      add(new THREE.CylinderGeometry(1.6 * s, 2.0 * s, H * 0.18, 8), white, H * 0.84);
      add(new THREE.CylinderGeometry(2.6 * s, 2.6 * s, 1.0 * s, 16), green, H * 0.76);
      add(new THREE.ConeGeometry(1.9 * s, H * 0.07, 8), au, H * 0.965);
      const c = new THREE.Mesh(new THREE.TorusGeometry(1.1 * s, 0.25 * s, 6, 16, Math.PI * 1.5), au); c.position.y = H + 1.4 * s; c.rotation.z = Math.PI * 0.25; m.add(c);
      g.add(m);
    }
    const frame = P => { const [ux, uz] = axis(P), vx = -uz, vz = ux; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (const [x, z] of P) { const a = x * ux + z * uz, b = x * vx + z * vz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
      const pt = (a, b) => [a * ux + b * vx, a * uz + b * vz]; return { ux, uz, vx, vz, a0, a1, b0, b1, pt }; };
    const S = W.special || {};
    // Namirah mosque (Arafat): six minarets of 60 m and three domes; footprint from OSM, minaret and dome positions approximate
    if (S['7']) {
      const P = S['7'].r, f = frame(P), y = S['7'].g, h = 14;
      const C = [f.pt(f.a0 + 8, f.b0 + 8), f.pt(f.a1 - 8, f.b0 + 8), f.pt(f.a0 + 8, f.b1 - 8), f.pt(f.a1 - 8, f.b1 - 8)];
      // the side facing the Kaaba (west) carries the mihrab: two more minarets and the domes there
      const west = (C[0][0] + C[2][0]) / 2 < (C[1][0] + C[3][0]) / 2 ? 'a0' : 'a1', aw = f[west] + (west === 'a0' ? 8 : -8), am = f[west] + (west === 'a0' ? 40 : -40), bm = (f.b0 + f.b1) / 2;
      C.push(f.pt(aw, bm - 45), f.pt(aw, bm + 45));
      C.forEach(([x, z]) => minaret(x, z, 60, at(x, z) - 1));
      [-30, 0, 30].forEach((o, i) => { const [x, z] = f.pt(am, bm + o), r = i === 1 ? 14 : 9; const d = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f2eee5', '#fff3d6', { r: 4000 })); d.position.set(x, y + h, z); d.scale.y = 0.9; g.add(d); });
    }
    // Al-Mash'ar Al-Haram mosque (Muzdalifah): two 32 m minarets at the east entrance
    if (S['8']) {
      const P = S['8'].r, f = frame(P);
      const east = (f.pt(f.a0, 0)[0] > f.pt(f.a1, 0)[0]) ? f.a0 + 5 : f.a1 - 5;
      [f.b0 + 6, f.b1 - 6].forEach(b => { const [x, z] = f.pt(east, b); minaret(x, z, 32, at(x, z) - 1); });
    }
    // Jamarat bridge (Mina): the OSM footprint, ground floor and four decks 12 m apart, the three pillars through every level
    if (S['6']) {
      const P = S['6'].r, f = frame(P), y = S['6'].g;
      const sh = new THREE.Shape(); P.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z));
      const deckM = mat('#d9d4ca', '#59607d', { r: 4000 }), edgeM = mat('#bdb5a6', '#ffd38a', { r: 4000 }), roofM = mat('#f4f1ea', '#cfd3e6', { r: 4000 });
      for (let k = 1; k <= 4; k++) {
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
        const o = new THREE.Mesh(geo, k === 4 ? roofM : deckM); o.position.y = y + k * 12; g.add(o);
        for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1) continue;
          const e = new THREE.Mesh(new THREE.BoxGeometry(L, 1.1, 0.6), edgeM); e.position.set((ax + bx) / 2, y + k * 12 + 0.8, (az + bz) / 2); e.rotation.y = -Math.atan2(bz - az, bx - ax); g.add(e); }
      }
      // columns
      const cg = new THREE.BoxGeometry(1.6, 48, 1.6).translate(0, 24, 0), L = [];
      for (let a = f.a0 + 10; a < f.a1 - 8; a += 24) for (let b = f.b0 + 8; b < f.b1 - 6; b += 20) { const [x, z] = f.pt(a, b); if (inside(P, x, z)) L.push([x, z]); }
      const ci = new THREE.InstancedMesh(cg, inst(mat('#cfc8ba', '#3d4462', { r: 4000 })), L.length), M = new THREE.Matrix4();
      L.forEach(([x, z], i) => { M.makeTranslation(x, y, z); ci.setMatrixAt(i, M); }); g.add(ci);
      // the three pillars (Al-Sughra, Al-Wusta, Al-Aqabah): spacing approximate
      const am = (f.a0 + f.a1) / 2, bm = (f.b0 + f.b1) / 2;
      [-150, 0, 150].forEach(o => { const [x, z] = f.pt(am + o, bm); const w = new THREE.Mesh(new THREE.BoxGeometry(26, 52, 3), mat('#8f877a', '#c8b791', { r: 4000 })); w.position.set(x, y + 26, z); w.rotation.y = -Math.atan2(f.uz, f.ux); g.add(w); });
    }
    // mountains, Muzdalifah, Al-Mu'alla, pilgrims: sites.js
    if (window.buildSites) window.buildSites(W, at, g);
    city.wide = W;
    window.__m.wideReady = true;
    if (window.__labelsWide) window.__labelsWide(W);
  });
};
