(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const ACC = '79,240,164';
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- example forward curve data (used by tape + curve) ---------- */
  const MONTHS = ['Dec-26','Jan-27','Feb-27','Mar-27','Apr-27','May-27','Jun-27','Jul-27','Aug-27','Sep-27','Oct-27','Nov-27','Dec-27','Jan-28','Feb-28','Mar-28','Apr-28','May-28','Jun-28','Jul-28','Aug-28','Sep-28','Oct-28','Nov-28'];
  const FWD = MONTHS.map((m, i) => +(2.14 - 0.0012 * i + 0.045 * Math.sin(i * 0.85 + 0.4) + 0.02 * Math.sin(i * 2.3)).toFixed(2));
  FWD[0] = 2.14;

  /* ---------- tape ---------- */
  const tape = $('#tape');
  let th = '';
  for (let k = 0; k < 2; k++) {
    th += '<span class="tx">EXAMPLE DATA</span>';
    FWD.slice(0, 12).forEach((v, i) => { if (i && i % 4 === 0) th += '<span class="tx">EXAMPLE DATA</span>'; const ch = i ? (v - FWD[i - 1]) : .03; const z = Math.abs(ch) < .005; th += `<span>GPU1 ${MONTHS[i].toUpperCase()} <b>${v.toFixed(2)}</b> <span class="${z ? '' : ch > 0 ? 'd' : 'dn'}">${z ? '◆' : ch > 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(2)}</span></span>`; });
  }
  tape.innerHTML = th;

  /* ---------- HERO ---------- */
  const cv = $('#field'), cx = cv.getContext('2d'), hero = $('#top'), ticket = $('#ticket'), chips = $$('#chips li'), clabel = $('#chartlabel');
  chips[3].classList.add('final');
  const N = 170, TI = Math.round(N * .64);
  const series = (() => {
    seed = 23; let v = 2.02, out = [];
    for (let i = 0; i < N; i++) { v += (2.08 - v) * .04 + (rnd() - .5) * .045; out.push(v); }
    const d = 2.14 - out[TI]; for (let i = 0; i < N; i++) out[i] += d * Math.min(1, i / TI) ** 1.4; // land exactly on 2.14 at the trade
    for (let i = TI + 1; i < N; i++) out[i] += (i - TI) * .0011; // drifts up after: the hedge works
    return out;
  })();
  let W, H, D, dots = [], G;
  const size = () => {
    D = Math.min(devicePixelRatio || 1, 2); W = hero.clientWidth; H = hero.clientHeight;
    cv.width = W * D; cv.height = H * D; cx.setTransform(D, 0, 0, D, 0, 0);
    const mob = W < 900;
    // the GPU field: a perspective floor of thousands of dots
    seed = 5; dots = [];
    const hz = H * (mob ? .52 : .46), rows = 34;
    for (let r = 1; r <= rows; r++) {
      const p = r / rows, y = hz + (H - hz) * p * p, sp = 7 + p * 34, a0 = .06 + p * .26;
      const half = W * (.5 + p * .9);
      for (let x = W / 2 - half; x < W / 2 + half; x += sp) {
        if (x < -4 || x > W + 4) continue;
        const hot = rnd() < .035;
        dots.push({ x, y, s: .7 + p * 1.6, a: hot ? a0 * 2.6 : a0, f: .6 + rnd() * 2.2, ph: rnd() * 6.28, hot });
      }
    }
    const x0 = W * (mob ? .04 : .06), x1 = W * (mob ? .96 : .94);
    const y0 = H * (mob ? .735 : .66), y1 = H * (mob ? .93 : .91);
    const mn = Math.min(...series) - .02, mx = Math.max(...series) + .02;
    G = { mob, x0, x1, y0, y1, mn, mx, X: i => x0 + (x1 - x0) * i / (N - 1), Y: v => y1 - (y1 - y0) * (v - mn) / (mx - mn) };
    clabel.style.left = x0 + 'px'; clabel.style.top = (y0 - 30) + 'px';
    placeTicket();
  };
  const placeTicket = () => {
    const px = G.X(TI), py = G.Y(series[TI]), tw = ticket.offsetWidth, tht = ticket.offsetHeight;
    let l, t;
    if (G.mob) { l = (W - tw) / 2; t = G.y0 - tht - 40; }
    else { l = Math.max(24, px - tw - 48); t = Math.min(py - tht - 44, G.y0 + 10); }
    ticket.style.left = l + 'px'; ticket.style.top = t + 'px';
    G.tk = { l, t, w: tw, h: tht };
  };
  const t0 = performance.now();
  const DRAW = 2600, STEP = 950;
  let stage = -1;
  const setStage = s => {
    if (s === stage) return; stage = s;
    if (s >= 0) ticket.classList.add('on');
    chips.forEach((c, k) => { c.classList.toggle('done', k <= s); });
    if (s >= 0) { ticket.classList.add('flash'); setTimeout(() => ticket.classList.remove('flash'), 500); }
  };
  const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const frame = now => {
    const el = reduce ? 1e9 : now - t0, tsec = now / 1000;
    cx.clearRect(0, 0, W, H);
    // horizon glow
    const hg = cx.createRadialGradient(W / 2, H * (G.mob ? .55 : .5), 0, W / 2, H * (G.mob ? .55 : .5), W * .6);
    hg.addColorStop(0, `rgba(${ACC},.10)`); hg.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = hg; cx.fillRect(0, 0, W, H);
    // gpu field
    for (const d of dots) {
      const a = reduce ? d.a : d.a * (.55 + .45 * Math.sin(tsec * d.f + d.ph));
      cx.fillStyle = d.hot ? `rgba(${ACC},${a})` : `rgba(200,230,255,${a * .7})`;
      cx.fillRect(d.x, d.y, d.s, d.s);
    }
    // fade field under the copy
    const fade = cx.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, 'rgba(5,7,10,1)'); fade.addColorStop(.42, 'rgba(5,7,10,.85)'); fade.addColorStop(.6, 'rgba(5,7,10,.35)'); fade.addColorStop(1, 'rgba(5,7,10,.55)');
    cx.fillStyle = fade; cx.fillRect(0, 0, W, H);
    // y grid + labels
    cx.font = '500 11px "JetBrains Mono", monospace'; cx.textAlign = 'right';
    for (let v = Math.ceil(G.mn * 20) / 20; v <= G.mx; v += .05) {
      const y = G.Y(v); cx.strokeStyle = 'rgba(255,255,255,.06)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(G.x0, y); cx.lineTo(G.x1, y); cx.stroke();
      if (!G.mob || Math.round(v * 100) % 10 === 0) { cx.fillStyle = 'rgba(160,170,185,.75)'; cx.fillText('$' + v.toFixed(2), G.x1, y - 5); }
    }
    // price line draws itself
    const k = Math.min(1, ease(Math.min(1, el / DRAW))), upto = Math.max(1, Math.floor(k * (N - 1)));
    const area = cx.createLinearGradient(0, G.y0, 0, G.y1);
    area.addColorStop(0, `rgba(${ACC},.20)`); area.addColorStop(1, `rgba(${ACC},0)`);
    cx.beginPath(); cx.moveTo(G.X(0), G.y1);
    for (let i = 0; i <= upto; i++) cx.lineTo(G.X(i), G.Y(series[i]));
    cx.lineTo(G.X(upto), G.y1); cx.closePath(); cx.fillStyle = area; cx.fill();
    cx.save(); cx.lineJoin = 'round'; cx.lineWidth = 2; cx.shadowColor = `rgba(${ACC},.9)`; cx.shadowBlur = 14;
    cx.beginPath(); for (let i = 0; i <= upto; i++) { const x = G.X(i), y = G.Y(series[i]); i ? cx.lineTo(x, y) : cx.moveTo(x, y); }
    cx.strokeStyle = '#E9FFF4'; cx.stroke(); cx.restore();
    // head
    if (k < 1) { cx.save(); cx.fillStyle = '#fff'; cx.shadowColor = `rgba(${ACC},1)`; cx.shadowBlur = 18; cx.beginPath(); cx.arc(G.X(upto), G.Y(series[upto]), 3, 0, 7); cx.fill(); cx.restore(); }
    // the trade
    const tradeAt = DRAW * .56; // when the head passes the trade index (eased)
    if (el > tradeAt || reduce) {
      const px = G.X(TI), py = G.Y(series[TI]), since = reduce ? 9e9 : el - tradeAt;
      // locked price
      cx.save(); cx.setLineDash([3, 5]); cx.strokeStyle = `rgba(${ACC},.55)`; cx.lineWidth = 1;
      cx.beginPath(); cx.moveTo(px, py); cx.lineTo(G.X(Math.min(N - 1, TI + (N - TI) * Math.min(1, since / 1200))), py); cx.stroke(); cx.restore();
      // flash rings
      if (!reduce && since < 1400) { const q = since / 1400; cx.strokeStyle = `rgba(${ACC},${1 - q})`; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(px, py, 6 + q * 46, 0, 7); cx.stroke(); }
      cx.save(); cx.fillStyle = '#fff'; cx.shadowColor = `rgba(${ACC},1)`; cx.shadowBlur = 20; cx.beginPath(); cx.arc(px, py, 4.5, 0, 7); cx.fill(); cx.restore();
      // connector to ticket
      const tk = G.tk, cxp = G.mob ? tk.l + tk.w / 2 : tk.l + tk.w, cyp = G.mob ? tk.t + tk.h : tk.t + tk.h - 14;
      cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(px, py); cx.lineTo(cxp, cyp); cx.stroke();
      setStage(Math.min(3, Math.floor(since / STEP)));
    }
    if (!reduce) requestAnimationFrame(frame);
  };
  size(); addEventListener('resize', () => { size(); if (reduce) frame(0); });
  requestAnimationFrame(frame);

  /* ---------- LIFECYCLE: scroll through the same trade ---------- */
  const ROWS = [
    ['Trade ID', 'EX-000214', 0], ['Side · Contract', 'BUY · GPU1 Dec-26', 0], ['Quantity', '1 contract · 730 GPU-hrs', 0], ['Price', '$2.14 / GPU-hr', 0], ['Notional', '$1,562.20', 0],
    ['Counterparty', 'Clearing house (CCP)', 1], ['Initial margin', '$156.22 posted', 1],
    ['Settle price, day 1', '$2.19', 2], ['Variation margin', '+$36.50 received', 2],
    ['Final price (monthly avg)', '$2.22', 3], ['Cash settlement', '+$58.40', 3]
  ];
  const STAT = ['EXECUTED', 'CLEARED', 'MARKED DAILY', 'SETTLED · CASH'];
  const blot = $('#blot'); blot.innerHTML = ROWS.map((r, n) => `<div class="${n === 1 || n === 3 ? 'keep' : ''}" data-s="${r[2]}"><dt>${r[0]}</dt><dd data-s="${r[2]}">${r[1]}</dd></div>`).join('');
  const dds = $$('#blot dd'), stg = $$('#stages li'), bdots = $$('#bdots i'), bstat = $('#bstat'), life = $('#lifecycle');
  let cur = -1;
  const setLife = i => {
    if (i === cur) return; cur = i;
    stg.forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
    dds.forEach(d => { const s = +d.dataset.s; d.classList.toggle('pend', s > i); d.classList.toggle('new', s === i && i > 0); if (s > i) d.dataset.v = d.dataset.v || d.textContent; d.textContent = s > i ? '—' : (d.dataset.v || d.textContent); });
    bdots.forEach((b, k) => b.classList.toggle('on', k <= i)); bstat.textContent = STAT[i];
    $$('#blot > div').forEach(r => { const s = +r.dataset.s; r.classList.toggle('row-pend', s > i); r.classList.toggle('row-old', s < i); });
  };
  const onScroll = () => {
    const r = life.getBoundingClientRect(), total = r.height - innerHeight;
    setLife(Math.floor(Math.max(0, Math.min(.999, -r.top / total)) * 4));
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- FORWARD CURVE ---------- */
  const svg = $('#curvesvg'), tip = $('#ctip'), VW = 1000, VH = 380, L = 64, R = 20, T = 26, B = 46;
  const cmn = 1.95, cmx = 2.30, cX = i => L + (VW - L - R) * i / (FWD.length - 1), cY = v => T + (VH - T - B) * (cmx - v) / (cmx - cmn);
  let s = '<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(79,240,164)" stop-opacity=".22"/><stop offset="1" stop-color="rgb(79,240,164)" stop-opacity="0"/></linearGradient></defs>';
  for (let v = cmn; v <= cmx + 1e-9; v += .05) s += `<line class="grid" x1="${L}" x2="${VW - R}" y1="${cY(v)}" y2="${cY(v)}"/>`;
  const pts = FWD.map((v, i) => `${cX(i)},${cY(v)}`).join(' ');
  s += `<polygon class="ar" points="${cX(0)},${VH - B} ${pts} ${cX(FWD.length - 1)},${VH - B}"/>`;
  s += `<polyline class="ln" id="cline" points="${pts}"/>`;
  FWD.forEach((v, i) => { s += `<circle class="pt" cx="${cX(i)}" cy="${cY(v)}" r="3.5"/><rect class="hit" data-i="${i}" x="${cX(i) - 18}" y="${T}" width="36" height="${VH - T - B}"/>`; });
  svg.innerHTML = s;
  // HTML axis labels (crisp, not stretched)
  const box = $('.curvebox');
  const cbox = () => { const r = svg.getBoundingClientRect(), cs = getComputedStyle(svg), pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight);
    return { left: r.left + pl, top: r.top, width: r.width - pl - pr, height: r.height }; };
  const axis = () => {
    $$('.curvebox__axis').forEach(e => e.remove());
    const sr = cbox(), br = box.getBoundingClientRect(), sx = sr.width / VW, sy = sr.height / VH;
    const mob = innerWidth < 900;
    for (let v = cmn; v <= cmx + 1e-9; v += .05) { const e = document.createElement('span'); e.className = 'curvebox__axis'; e.textContent = '$' + v.toFixed(2); e.style.left = (mob ? 8 : sr.left - br.left + 10) + 'px'; e.style.top = (sr.top - br.top + cY(v) * sy - (mob ? 8 : 16)) + 'px'; box.appendChild(e); }
    MONTHS.forEach((m, i) => { if (i % (mob ? 6 : 3)) return; const e = document.createElement('span'); e.className = 'curvebox__axis'; e.textContent = m; e.style.left = (sr.left - br.left + cX(i) * sx - 22) + 'px'; e.style.top = (sr.top - br.top + (VH - B + 14) * sy) + 'px'; box.appendChild(e); });
  };
  axis(); addEventListener('resize', axis);
  svg.addEventListener('pointermove', e => {
    const h = e.target.closest('.hit'); if (!h) { tip.style.opacity = 0; return; }
    const i = +h.dataset.i, sr = cbox(), br = box.getBoundingClientRect();
    tip.textContent = `${MONTHS[i]}  $${FWD[i].toFixed(2)} · example`; tip.style.left = (sr.left - br.left + cX(i) * sr.width / VW) + 'px'; tip.style.top = (sr.top - br.top + cY(FWD[i]) * sr.height / VH) + 'px'; tip.style.opacity = 1;
  });
  svg.addEventListener('pointerleave', () => tip.style.opacity = 0);
  if (!reduce && 'IntersectionObserver' in window) {
    const ln = $('#cline'), len = ln.getTotalLength() * 3; ln.style.strokeDasharray = len + ' ' + len; ln.style.strokeDashoffset = len;
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { ln.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(.3,.7,.2,1)'; ln.style.strokeDashoffset = 0; io.disconnect(); } }), { threshold: .3 });
    io.observe(svg);
  }

  /* ---------- 730 counter ---------- */
  const count = $('#count');
  if (count && !reduce && 'IntersectionObserver' in window) {
    count.textContent = '0';
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; io.disconnect(); const a = performance.now();
      const st = n => { const q = Math.min(1, (n - a) / 1600); count.textContent = Math.round(730 * (1 - Math.pow(1 - q, 4))); if (q < 1) requestAnimationFrame(st); };
      requestAnimationFrame(st);
    }), { threshold: .4 });
    io.observe(count);
  }

  /* ---------- reveals ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    const els = $$('.curve__head, .curvebox, .bigline, .specs, .hedge__head, .card, .worked, .writing__grid > div, .contact h2, .contact .sub, .contact .ctas');
    els.forEach(e => e.classList.add('rv'));
    const io2 = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io2.unobserve(e.target); } }), { threshold: .12 });
    els.forEach(e => io2.observe(e));
  }
})();
