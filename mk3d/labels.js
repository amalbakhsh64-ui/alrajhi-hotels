// Landmark labels pinned in 3D + a list to fly to each one
{
  const L = [
    { e: "Al-Masjid Al-Haram & the Kaaba", eh: "The Mataf", n: 'المسجد الحرام والكعبة', h: 'المطاف', x: 0, z: 0, y: 60, v: [420, 520, 620] },
    { e: "Abraj Al-Bait (Clock Tower)", eh: "601 m", n: 'أبراج البيت (برج الساعة)', h: '601 م', x: -76, z: 419, y: 610, v: [380, 520, 1150] },
    { e: "Al-Safwah Towers", eh: "160 m", n: 'أبراج الصفوة', h: '160 م', x: 27, z: 335, y: 168, v: [450, 330, 800] },
    { e: "Jabal Omar", eh: "Towers up to 145 m", n: 'جبل عمر', h: 'أبراج حتى 145 م', x: -730, z: 5, y: 155, v: [-330, 400, 380] },
    { e: "Al-Kiswah Towers", eh: "140 m", n: 'أبراج الكسوة', h: '140 م', x: -1321, z: -667, y: 148, v: [-900, 380, -250] },
    { e: "Elaf Hotel", eh: "Real model", n: 'فندق إيلاف', h: 'نموذج حقيقي', x: 2124, z: -1650, y: 0, v: [2160, 260, -2050], elaf: true },
    { e: "Al-Mu'alla Cemetery", eh: "Historic cemetery", n: 'مقبرة المعلاة', h: 'مقبرة تاريخية', x: 254, z: -1467, y: 25, v: [560, 300, -1150] },
    { e: "Jabal Al-Nour \u00b7 Cave of Hira", eh: "642 m above sea level", n: 'جبل النور · غار حراء', h: '642 م فوق سطح البحر', x: 3484, z: -3937, y: 35, v: [2500, 380, -2700] },
    { e: "Jabal Thawr", eh: "759 m above sea level", n: 'جبل ثور', h: '759 م فوق سطح البحر', x: 2440, z: 5040, y: 35, v: [1400, 420, 3700] },
    { e: "Jamarat Bridge \u00b7 Mina", eh: "4 floors above ground", n: 'جسر الجمرات · منى', h: '4 طوابق فوق الأرضي', x: 4823, z: 180, y: 62, v: [4150, 260, 900] },
    { e: "Al-Khayf Mosque \u00b7 Mina", eh: "Mina holy site", n: 'مسجد الخيف · منى', h: 'مشعر منى', x: 5366, z: 814, y: 30, v: [4900, 260, 1400] },
    { e: "Mina camps", eh: "Tents 8×8 m", n: 'مخيمات منى', h: 'خيام 8×8 م', x: 6300, z: 1100, y: 14, v: [5300, 420, 2200] },
    { e: "Muzdalifah \u00b7 Al-Mash'ar Al-Haram", eh: "Muzdalifah plain · two 32 m minarets", n: 'مزدلفة · المشعر الحرام', h: 'سهل مزدلفة · مئذنتان 32 م', x: 8942, z: 4038, y: 42, v: [8350, 230, 4600] },
    { e: "Arafah", eh: "Pilgrims' camps at Arafat", n: 'عرفة', h: 'مخيمات الحجاج في عرفات', x: 16229, z: 6251, y: 60, v: [15200, 900, 7900] },
    { e: "Namirah Mosque \u00b7 Arafat", eh: "6 minarets · 60 m", n: 'مسجد نمرة - عرفات', h: '6 مآذن 60 م', x: 14521, z: 7734, y: 70, v: [13550, 420, 8500] },
    { e: "Jabal Al-Rahmah \u00b7 Arafat", eh: "About 66 m above the plain", n: 'جبل الرحمة · عرفات', h: 'نحو 66 م فوق السهل', x: 16384, z: 7561, y: 14, v: [15950, 160, 7950] },
  ];
  const css = document.createElement('style');
  css.textContent = `
  .lb{position:fixed;left:0;top:0;will-change:transform;pointer-events:auto;cursor:pointer;z-index:2;text-align:center;white-space:nowrap}
  .lb b{display:block;font:600 13px/1.25 'Tajawal',system-ui,sans-serif;color:#fff;background:rgba(8,26,58,.82);border:1px solid rgba(214,176,95,.75);border-radius:14px;padding:5px 10px}
  .lb i{display:block;font:500 11px/1.3 'Tajawal',system-ui,sans-serif;color:#d6b05f;font-style:normal;margin-top:2px}
  .lb::after{content:'';display:block;width:1px;height:22px;margin:0 auto;background:linear-gradient(#d6b05f,transparent)}
  #lst{position:fixed;right:14px;top:14px;z-index:3;display:flex;flex-direction:column;gap:6px;max-height:calc(100% - 28px);overflow:auto}
  #lst button{font:500 13px 'Tajawal',system-ui,sans-serif;text-align:right;background:rgba(8,26,58,.93);color:#f4f1ea;border:1px solid rgba(214,176,95,.45);border-radius:12px;padding:9px 12px;min-height:40px;cursor:pointer}
  #lst button:hover,#lst button:focus-visible{border-color:#d6b05f;outline:none;background:rgba(16,76,138,.9)}
  #lst span{color:#d6b05f;margin-inline-start:6px;font-size:12px}
  #lst #ui{position:static;display:flex;gap:6px;flex-wrap:wrap}#lst #ui button{flex:1;min-height:40px;font:600 13px 'Tajawal',system-ui,sans-serif;white-space:nowrap}
  #lst .t{font:700 15px 'Tajawal',system-ui,sans-serif;color:#d6b05f;padding:4px 2px}
  @media(max-width:700px){#lst{top:auto;bottom:10px;right:10px;left:10px;flex-direction:row;overflow-x:auto;max-height:none}#lst button{flex:none}#lst #ui{flex-wrap:nowrap}#lst .t{display:none}.lb i{display:none}}`;
  document.head.appendChild(css);
  const lst = document.createElement('div'); lst.id = 'lst';
  lst.innerHTML = '<div class="t">أهم المعالم</div>' + L.map((l, i) => `<button data-i="${i}">${l.n}<span>${l.h}</span></button>`).join('');
  document.body.appendChild(lst);
  const ui = document.getElementById('ui'); if (ui) lst.insertBefore(ui, lst.firstChild);   // the day/night and growth buttons sit at the top of the panel
  const els = L.map((l, i) => { const d = document.createElement('div'); d.className = 'lb'; d.dataset.i = i; d.innerHTML = `<b>${l.n}</b><i>${l.h}</i>`; d.style.visibility = 'hidden'; document.body.appendChild(d); return d; });
  const SZ = els.map(() => null), shown = L.map(() => false);
  let fly = null;
  function go(i) {
    const M = window.__m, l = L[i]; if (!M || !M.ready) return;
    const g = M.ground(l.x, l.z), top = l.elaf ? (M.city.elafH || 100) : l.y;
    const p1 = new THREE.Vector3(l.v[0], l.v[1] + g, l.v[2]), t1 = new THREE.Vector3(l.x, g + top * 0.55, l.z);
    const p0 = M.camera.position.clone(), t0 = M.ctl.target.clone(), s = performance.now();
    fly = () => { let k = Math.min(1, (performance.now() - s) / 2200); k = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      const lift = Math.sin(k * Math.PI) * Math.min(900, p0.distanceTo(p1) * 0.35);
      M.camera.position.lerpVectors(p0, p1, k).y += lift; M.ctl.target.lerpVectors(t0, t1, k); if (k >= 1) fly = null; };
  }
  // inside the hotels site the names follow the site's language (Arabic / English)
  let EN = false;
  function setLang(en) { EN = en; document.documentElement.classList.toggle('en', en);
    const tt = lst.querySelector('.t'); if (tt && tt.firstChild && tt.firstChild.nodeType === 3) tt.firstChild.nodeValue = en ? 'Top landmarks' : 'أهم المعالم';
    lst.querySelectorAll('button[data-i]').forEach(b => { const l = L[+b.dataset.i]; b.innerHTML = `${en ? l.e : l.n}<span>${en ? l.eh : l.h}</span>`; });
    els.forEach((d, i) => { const l = L[i]; d.innerHTML = `<b>${en ? l.e : l.n}</b><i>${en ? l.eh : l.h}</i>`; SZ[i] = null; });
    const bn = document.getElementById('bNight'), bg = document.getElementById('bGrow');
    if (bn) bn.textContent = en ? 'Night / Day' : 'ليل / نهار'; if (bg) bg.textContent = en ? 'City rise' : 'طلوع المدينة';
    const x = lst.querySelector('.x'); if (x) x.setAttribute('aria-label', en ? 'Close' : 'إغلاق'); }
  if (window.__EMBED) setInterval(() => { let en = false; try { en = parent.document.documentElement.lang === 'en'; } catch (e) {} if (en !== EN) setLang(en); }, 300);
  lst.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) go(+b.dataset.i); });
  els.forEach(d => d.addEventListener('click', () => go(+d.dataset.i)));
  addEventListener('keydown', e => { if (e.key === 'Escape') fly = null; });
  const v = new THREE.Vector3();
  (function tick() {
    requestAnimationFrame(tick);
    const M = window.__m; if (!M || !M.ready) return;
    if (fly) fly();
    const W = innerWidth, H = innerHeight, show = M.U.uGrow.value > 0.98;
    const pts = L.map((l, i) => {
      const g = M.ground(l.x, l.z), top = l.elaf ? (M.city.elafH || 100) + 8 : l.y;
      v.set(l.x, g + top, l.z); const dist = v.distanceTo(M.camera.position); v.project(M.camera);
      const ok = !(window.__EMBED && (l.elaf || window.__lbOff)) && show && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && dist < 9000;
      return { i, dist, ok, x: (v.x + 1) / 2 * W, y: Math.max(W < 700 ? 120 : 80, (1 - v.y) / 2 * H) };
    }).sort((p, q) => p.dist - q.dist);
    const pr = lst.getBoundingClientRect(), placed = [[pr.left, pr.top, pr.right, pr.bottom]];   // never under the panel
    // labels already on screen get first claim on their spot, so two labels never swap back and forth
    pts.sort((p, q) => (shown[q.i] - shown[p.i]) || (p.dist - q.dist));
    pts.forEach(p => {
      const d = els[p.i];
      if (p.ok) { if (!SZ[p.i] || !SZ[p.i][0]) SZ[p.i] = [d.offsetWidth, d.offsetHeight];
        const [w, h] = SZ[p.i], pad = shown[p.i] ? 0 : 6;
        const box = [p.x - w / 2, p.y - h, p.x + w / 2, p.y];
        if (placed.some(o => box[0] < o[2] + 4 + pad && box[2] > o[0] - 4 - pad && box[1] < o[3] + 2 + pad && box[3] > o[1] - 2 - pad)) p.ok = false; else placed.push(box); }
      if (p.ok !== shown[p.i]) { d.style.visibility = p.ok ? 'visible' : 'hidden'; shown[p.i] = p.ok; }
      if (p.ok) { d.style.transform = `translate3d(${Math.round(p.x)}px,${Math.round(p.y)}px,0) translate(-50%,-100%)`; d.style.opacity = p.dist > 4500 ? .8 : 1; }
    });
  })();
}
