(() => {
  const TEXT = "High noon is coming...";
  const typeEl = document.getElementById("type");
  const line = document.getElementById("line");
  const cursor = document.querySelector(".cursor");
  const mark = document.getElementById("mark");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ------------------------------------------------------------ the cut
  const stage = document.getElementById("stage");
  const westEl = document.getElementById("west");
  const orbitEl = document.getElementById("orbit");
  const seam = document.getElementById("seam");
  const copyW = document.getElementById("copy-west");
  const copyO = document.getElementById("copy-orbit");
  const shutA = document.querySelector(".shutter.a");
  const shutB = document.querySelector(".shutter.b");
  const cvW = document.getElementById("cv-west");
  const cvO = document.getElementById("cv-orbit");
  const cw = cvW.getContext("2d");
  const co = cvO.getContext("2d");

  // split: where the cut sits (0..1). focus: -1 west, 0 neither, 1 orbit.
  const view = { W: 0, H: 0, split: 0.5, target: 0.5, focus: 0, portrait: false, mx: 0, my: 0, px: 0, py: 0, cx: -999, cy: -999, side: "", warp: 0, warpTo: 0 };
  const SKEW = 0.055;
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

  function polys(s) {
    const { W, H, portrait } = view;
    if (portrait) {
      const k = SKEW * 0.8;
      const a = (s + k) * H, b = (s - k) * H;
      return [
        `polygon(0 0, ${W}px 0, ${W}px ${b}px, 0 ${a}px)`,
        `polygon(0 ${a}px, ${W}px ${b}px, ${W}px ${H}px, 0 ${H}px)`,
      ];
    }
    const a = (s + SKEW) * W, b = (s - SKEW) * W;
    return [
      `polygon(0 0, ${a}px 0, ${b}px ${H}px, 0 ${H}px)`,
      `polygon(${a}px 0, ${W}px 0, ${W}px ${H}px, ${b}px ${H}px)`,
    ];
  }

  // which world a point on the screen belongs to
  function sideAt(x, y) {
    const { W, H, portrait, split } = view;
    if (portrait) {
      const k = SKEW * 0.8;
      const edge = lerp((split + k) * H, (split - k) * H, x / W);
      return y < edge ? "west" : "orbit";
    }
    const edge = lerp((split + SKEW) * W, (split - SKEW) * W, y / H);
    return x < edge ? "west" : "orbit";
  }

  function layout() {
    const { W, H, portrait, split } = view;
    const [pw, po] = polys(split);
    westEl.style.clipPath = pw;
    orbitEl.style.clipPath = po;
    if (portrait) {
      const k = SKEW * 0.8;
      const len = Math.hypot(W, 2 * k * H);
      const ang = Math.atan2(-2 * k * H, W) - Math.PI / 2;
      seam.style.height = len + "px";
      seam.style.transform = `translate(${W / 2}px, ${split * H - len / 2}px) rotate(${ang}rad)`;
      copyW.style.transform = `translate(${W / 2}px, ${split * H * 0.4}px) translate(-50%, -50%)`;
      copyO.style.transform = `translate(${W / 2}px, ${split * H + (1 - split) * H * 0.4}px) translate(-50%, -50%)`;
    } else {
      const len = Math.hypot(H, 2 * SKEW * W);
      const ang = Math.atan2(2 * SKEW * W, H);
      seam.style.height = len + "px";
      seam.style.transform = `translate(${split * W}px, ${H / 2 - len / 2}px) rotate(${ang}rad)`;
      copyW.style.transform = `translate(${(split * W) / 2}px, ${H * 0.36}px) translate(-50%, -50%)`;
      copyO.style.transform = `translate(${((1 + split) * W) / 2}px, ${H * 0.36}px) translate(-50%, -50%)`;
    }
  }

  function resize() {
    const W = (view.W = window.innerWidth);
    const H = (view.H = window.innerHeight);
    view.portrait = H > W * 1.05;
    for (const c of [cvW, cvO]) {
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
    }
    cw.setTransform(DPR, 0, 0, DPR, 0, 0);
    co.setTransform(DPR, 0, 0, DPR, 0, 0);
    const [pa, pb] = polys(0.5);
    shutA.style.clipPath = pa;
    shutB.style.clipPath = pb;
    const st = document.body.style;
    if (view.portrait) {
      st.setProperty("--ax", "0"); st.setProperty("--ay", "-104%");
      st.setProperty("--bx", "0"); st.setProperty("--by", "104%");
    } else {
      st.setProperty("--ax", "-104%"); st.setProperty("--ay", "0");
      st.setProperty("--bx", "104%"); st.setProperty("--by", "0");
    }
    buildWest();
    buildOrbit();
    layout();
    if (reduced) drawAll(0);
  }

  function setFocus(side) {
    if (view.side === side) return;
    view.side = side;
    view.focus = side === "west" ? -1 : side === "orbit" ? 1 : 0;
    view.target = side === "west" ? 0.63 : side === "orbit" ? 0.37 : 0.5;
    if (side) document.body.dataset.focus = side;
    else delete document.body.dataset.focus;
    applyMix();
  }

  stage.addEventListener("pointermove", (e) => {
    view.cx = e.clientX;
    view.cy = e.clientY;
    view.mx = (e.clientX / view.W) * 2 - 1;
    view.my = (e.clientY / view.H) * 2 - 1;
    if (e.pointerType !== "touch") setFocus(sideAt(e.clientX, e.clientY));
  });
  stage.addEventListener("pointerleave", () => {
    view.cx = view.cy = -999;
    setFocus("");
  });
  stage.addEventListener("pointerdown", (e) => {
    const side = sideAt(e.clientX, e.clientY);
    if (e.pointerType === "touch") setFocus(side);
    if (e.target.closest && e.target.closest(".title")) return;
    if (side === "west") {
      puff(e.clientX, e.clientY);
      sfx.strike();
    } else {
      pings.push({ x: e.clientX, y: e.clientY, t: 0 });
      sfx.ping();
    }
  });
  const tO = document.getElementById("t-orbit");
  const tW = document.getElementById("t-west");
  ["pointerenter", "focus"].forEach((ev) => tO.addEventListener(ev, () => (view.warpTo = 1)));
  ["pointerleave", "blur"].forEach((ev) => tO.addEventListener(ev, () => (view.warpTo = 0)));
  ["pointerenter", "focus"].forEach((ev) => tW.addEventListener(ev, () => (gustBoost = Math.max(gustBoost, 1.4))));
  tW.addEventListener("focus", () => setFocus("west"));
  tO.addEventListener("focus", () => setFocus("orbit"));

  // ------------------------------------------------------------ small seeded random
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ============================================================ WEST: dusk on the board
  let mesaFar = [], mesaNear = [], motes = [], puffs = [];
  const PIECES = [
    // column, depth, kind
    { c: -2.6, z: 5.2, k: "rook" }, { c: 1.9, z: 4.3, k: "pawn" }, { c: -0.6, z: 3.1, k: "knight" },
    { c: 2.8, z: 2.45, k: "king" }, { c: -3.1, z: 2.0, k: "pawn" }, { c: 0.9, z: 7.5, k: "pawn" }, { c: -1.4, z: 9, k: "rook" },
  ];

  function ridge(r, steps, lo, hi) {
    const pts = [];
    let x = -0.15, y = lerp(lo, hi, r());
    while (x < 1.15) {
      const flat = 0.03 + r() * 0.09;
      pts.push([x, y], [x + flat, y]);
      x += flat + 0.008 + r() * 0.02;
      y = clamp(y + (r() - 0.5) * (hi - lo) * 1.3, lo, hi);
      if (r() < 0.22) y = lo * 0.4;
    }
    return pts;
  }

  function buildWest() {
    const r = rng(1881);
    mesaFar = ridge(r, 0, 0.02, 0.085);
    mesaNear = ridge(r, 0, 0.03, 0.15);
    const n = Math.round((view.W * view.H) / 9000);
    motes = Array.from({ length: n }, () => spawnMote(true));
  }
  function spawnMote(anywhere) {
    return {
      x: anywhere ? Math.random() * view.W : -10,
      y: Math.random() * view.H,
      r: Math.random() * 1.5 + 0.3,
      vx: Math.random() * 0.6 + 0.15,
      vy: (Math.random() - 0.5) * 0.15,
      a: Math.random() * 0.4 + 0.06,
      phase: Math.random() * Math.PI * 2,
    };
  }
  function puff(x, y) {
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const s = 0.6 + Math.random() * 2.6;
      puffs.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + Math.random() * 10, life: 1 });
    }
  }

  let gustBoost = 0;
  const gustAt = (now) => 1 + Math.max(0, Math.sin(now / 5000)) * 1.8 + gustBoost;

  // chess pieces as backlit silhouettes. Unit space: base centered on 0, 1 wide, y up is negative.
  function piecePath(c, k) {
    c.beginPath();
    const base = () => {
      c.moveTo(-0.5, 0); c.lineTo(0.5, 0); c.lineTo(0.46, -0.1); c.lineTo(0.34, -0.14);
      c.lineTo(0.3, -0.24); c.lineTo(-0.3, -0.24); c.lineTo(-0.34, -0.14); c.lineTo(-0.46, -0.1); c.closePath();
    };
    if (k === "pawn") {
      base();
      c.moveTo(-0.26, -0.24); c.quadraticCurveTo(-0.1, -0.5, -0.13, -0.86); c.lineTo(0.13, -0.86);
      c.quadraticCurveTo(0.1, -0.5, 0.26, -0.24); c.closePath();
      c.rect(-0.24, -0.95, 0.48, 0.1);
      c.moveTo(0.27, -1.2); c.arc(0, -1.2, 0.27, 0, Math.PI * 2);
    } else if (k === "rook") {
      base();
      c.moveTo(-0.27, -0.24); c.lineTo(-0.22, -1.15); c.lineTo(0.22, -1.15); c.lineTo(0.27, -0.24); c.closePath();
      c.rect(-0.33, -1.3, 0.66, 0.16);
      for (const x of [-0.33, -0.1, 0.13]) c.rect(x, -1.5, 0.2, 0.22);
    } else if (k === "king") {
      // the king wears his hat
      base();
      c.moveTo(-0.28, -0.24); c.quadraticCurveTo(-0.1, -0.7, -0.15, -1.32); c.lineTo(0.15, -1.32);
      c.quadraticCurveTo(0.1, -0.7, 0.28, -0.24); c.closePath();
      c.rect(-0.27, -1.42, 0.54, 0.1);
      c.moveTo(0.24, -1.62); c.arc(0, -1.62, 0.24, 0, Math.PI * 2);
      c.moveTo(-0.62, -1.8); c.quadraticCurveTo(-0.5, -1.72, 0, -1.74); c.quadraticCurveTo(0.5, -1.72, 0.62, -1.8);
      c.quadraticCurveTo(0.5, -1.86, 0.27, -1.85); c.lineTo(0.22, -2.14); c.quadraticCurveTo(0.1, -2.2, 0, -2.12);
      c.quadraticCurveTo(-0.1, -2.2, -0.22, -2.14); c.lineTo(-0.27, -1.85); c.quadraticCurveTo(-0.5, -1.86, -0.62, -1.8); c.closePath();
    } else {
      // knight: a horse's head in profile
      base();
      c.moveTo(-0.3, -0.24); c.quadraticCurveTo(-0.34, -0.7, -0.12, -0.98); c.quadraticCurveTo(-0.3, -1.25, -0.2, -1.52);
      c.lineTo(-0.1, -1.78); c.lineTo(0.0, -1.56); c.quadraticCurveTo(0.22, -1.5, 0.34, -1.28); c.lineTo(0.52, -1.0);
      c.lineTo(0.47, -0.86); c.lineTo(0.3, -0.84); c.lineTo(0.12, -1.0); c.quadraticCurveTo(0.14, -0.76, 0.26, -0.56);
      c.quadraticCurveTo(0.32, -0.4, 0.28, -0.24); c.closePath();
    }
  }

  function drawWest(c, now) {
    const { W, H, px, py, split, portrait } = view;
    // the scene is framed for the part of the screen this world can ever hold
    const fx = portrait ? 0 : 0, fw = portrait ? W : W * 0.7;
    const fy = 0, fh = portrait ? H * 0.7 : H;
    const cx0 = fx + fw * (portrait ? 0.3 : 0.36);
    const y0 = fy + fh * (portrait ? 0.7 : 0.7); // horizon
    const sunX = cx0 + fw * 0.05 - px * 14;
    const sunY = y0 - fh * 0.035 - py * 4;
    const sunR = Math.min(fw, fh) * 0.13;

    // sky
    let g = c.createLinearGradient(0, 0, 0, y0);
    g.addColorStop(0, "#0d0911"); g.addColorStop(0.45, "#2a1320"); g.addColorStop(0.78, "#7a2c1c");
    g.addColorStop(0.94, "#c85a22"); g.addColorStop(1, "#f0a04a");
    c.fillStyle = g; c.fillRect(0, 0, W, y0 + 1);

    // a few early stars high up
    c.fillStyle = "rgba(255,236,210,0.55)";
    const rs = rng(77);
    for (let i = 0; i < 46; i++) {
      const x = rs() * W, y = rs() * y0 * 0.5, tw = 0.5 + 0.5 * Math.sin(now / 900 + i * 2.3);
      c.globalAlpha = (0.15 + rs() * 0.5) * tw * (1 - y / (y0 * 0.5));
      c.fillRect(x - px * 3, y, 1.3, 1.3);
    }
    c.globalAlpha = 1;

    // sun and its glow
    g = c.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 5.2);
    g.addColorStop(0, "rgba(255,196,120,0.75)"); g.addColorStop(0.25, "rgba(240,130,60,0.34)"); g.addColorStop(1, "rgba(200,80,30,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, y0 + 1);
    g = c.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    g.addColorStop(0, "#fff1cf"); g.addColorStop(1, "#ffb45e");
    c.fillStyle = g; c.beginPath(); c.arc(sunX, sunY, sunR, 0, Math.PI * 2); c.fill();

    // mesas, two depths
    const mesa = (pts, shift, hgt, col) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(-50, y0 + 2);
      for (const [x, y] of pts) c.lineTo(fx + x * Math.max(W, fw * 1.5) + shift, y0 - y * fh * hgt);
      c.lineTo(W + 50, y0 + 2); c.closePath(); c.fill();
    };
    mesa(mesaFar, -px * 8, 1, "#5a2418");
    mesa(mesaNear, -px * 18 - 40, 1.15, "#20100f");

    // ground
    g = c.createLinearGradient(0, y0, 0, H);
    g.addColorStop(0, "#3a170b"); g.addColorStop(0.25, "#1c0c07"); g.addColorStop(1, "#050303");
    c.fillStyle = g; c.fillRect(0, y0, W, H - y0);

    // the board: a chequered plain running to the horizon
    const vx = sunX, G = (H - y0) * 0.72, colW = Math.max(fw, 520) * 0.2;
    const yAt = (z) => y0 + G / z;
    for (let r = 0; r < 22; r++) {
      const zA = 0.62 + r * 0.9, zB = zA + 0.9;
      const yA = yAt(zA), yB = yAt(zB);
      if (yB > H) continue;
      const fade = clamp(1.25 - r / 15, 0, 1);
      for (let col = -9; col < 9; col++) {
        if ((col + r) & 1) continue;
        const near = Math.abs(col + 0.5);
        const lit = Math.max(0, 1 - near / 2.6);
        c.fillStyle = `rgba(${Math.round(226 - near * 6)},${Math.round(120 + lit * 60)},${Math.round(52 + lit * 40)},${(0.07 + lit * 0.26) * fade})`;
        c.beginPath();
        c.moveTo(vx + (col * colW) / zA, yA); c.lineTo(vx + ((col + 1) * colW) / zA, yA);
        c.lineTo(vx + ((col + 1) * colW) / zB, yB); c.lineTo(vx + (col * colW) / zB, yB);
        c.closePath(); c.fill();
      }
    }
    // the sun lying on the ground
    g = c.createLinearGradient(0, y0, 0, y0 + (H - y0) * 0.6);
    g.addColorStop(0, "rgba(255,170,90,0.42)"); g.addColorStop(1, "rgba(255,170,90,0)");
    c.fillStyle = g; c.beginPath();
    c.moveTo(vx - sunR * 0.8, y0); c.lineTo(vx + sunR * 0.8, y0); c.lineTo(vx + sunR * 3.4, H); c.lineTo(vx - sunR * 3.4, H); c.closePath(); c.fill();

    // pieces, far to near, each with a long shadow thrown toward you
    const sorted = PIECES.slice().sort((a, b) => b.z - a.z);
    for (const p of sorted) {
      const s = (colW * 0.62) / p.z;
      const x = vx + ((p.c + 0.5) * colW) / p.z;
      const y = yAt(p.z + 0.45);
      const dx = (x - sunX) * 0.9;
      const sh = c.createLinearGradient(0, y, 0, y + s * 3.4);
      sh.addColorStop(0, "rgba(0,0,0,0.62)"); sh.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sh; c.beginPath();
      c.moveTo(x - s * 0.5, y); c.lineTo(x + s * 0.5, y);
      c.lineTo(x + dx + s * 1.15, y + s * 3.4); c.lineTo(x + dx - s * 1.15, y + s * 3.4); c.closePath(); c.fill();
      const toSun = Math.sign(sunX - x) || 1;
      c.save(); c.translate(x, y); c.scale(s, s);
      c.save(); c.translate(toSun * 0.045, -0.02); piecePath(c, p.k); c.fillStyle = "rgba(255,168,92,0.9)"; c.fill(); c.restore();
      piecePath(c, p.k); c.fillStyle = "#0a0504"; c.fill();
      c.restore();
    }

    // haze along the horizon
    g = c.createLinearGradient(0, y0 - fh * 0.05, 0, y0 + fh * 0.07);
    g.addColorStop(0, "rgba(240,150,80,0)"); g.addColorStop(0.5, "rgba(240,150,80,0.22)"); g.addColorStop(1, "rgba(240,150,80,0)");
    c.fillStyle = g; c.fillRect(0, y0 - fh * 0.05, W, fh * 0.12);

    // dust on the wind
    const gust = gustAt(now);
    gustBoost *= 0.996;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += m.vx * gust; m.y += m.vy + Math.sin(now / 1200 + m.phase) * 0.12;
      if (m.x > W + 10 || m.y < -10 || m.y > H + 10) motes[i] = spawnMote(false);
      c.beginPath(); c.fillStyle = `rgba(240,200,150,${m.a})`; c.arc(m.x, m.y, m.r, 0, Math.PI * 2); c.fill();
    }
    // dust kicked up where you click
    for (const p of puffs) {
      p.x += p.vx + gust * 0.25; p.y += p.vy; p.vy += 0.02; p.vx *= 0.97; p.r += 0.35; p.life -= 0.016;
      c.beginPath(); c.fillStyle = `rgba(214,160,104,${Math.max(0, p.life) * 0.22})`; c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
    }
    puffs = puffs.filter((p) => p.life > 0);

    // your lantern
    if (view.side === "west" && view.cx > -100) {
      c.globalCompositeOperation = "lighter";
      g = c.createRadialGradient(view.cx, view.cy, 0, view.cx, view.cy, Math.min(W, H) * 0.3);
      g.addColorStop(0, "rgba(255,176,96,0.2)"); g.addColorStop(1, "rgba(255,176,96,0)");
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = "source-over";
    }
    // dusk closes in at the edges
    g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(0,0,0,0.35)"); g.addColorStop(0.3, "rgba(0,0,0,0)"); g.addColorStop(0.8, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.55)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  // ============================================================ ORBIT: above the rust world
  let stars = [], blotches = [], pings = [], trail = [];
  const ship = { u: 0.15 };
  function buildOrbit() {
    const r = rng(2049);
    const n = Math.round((view.W * view.H) / 2600);
    stars = Array.from({ length: n }, () => ({ x: r(), y: r(), l: 1 + Math.floor(r() * 3), a: 0.25 + r() * 0.75, p: r() * 6.28, h: r() }));
    blotches = Array.from({ length: 70 }, () => ({ a: r() * 6.28, d: r(), w: 0.04 + r() * r() * 0.3, h: 0.008 + r() * r() * 0.07, k: r() }));
    trail = [];
  }

  function drawOrbit(c, now, dt) {
    const { W, H, px, py, split, portrait } = view;
    // center of the part of the screen this world holds
    const ox = portrait ? W / 2 : ((1 + split) * W) / 2;
    const oy = portrait ? ((1 + split) * H) / 2 : H / 2;
    const fw = portrait ? W : W * 0.7, fh = portrait ? H * 0.7 : H;
    view.warp = lerp(view.warp, view.warpTo, 0.06);
    const warp = view.warp;

    let g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#02040a"); g.addColorStop(0.55, "#06101f"); g.addColorStop(1, "#0a1a2e");
    c.fillStyle = g; c.fillRect(0, 0, W, H);

    // nebulae
    const neb = (x, y, r, col) => {
      const q = c.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, col); q.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    neb(ox - fw * 0.2 - px * 10, oy - fh * 0.32 - py * 8, fw * 0.5, "rgba(36,96,150,0.30)");
    neb(ox + fw * 0.3 - px * 14, oy - fh * 0.1 - py * 10, fw * 0.42, "rgba(86,44,140,0.24)");
    neb(ox - fw * 0.05 - px * 6, oy + fh * 0.1, fw * 0.3, "rgba(20,120,130,0.14)");

    // stars: three depths; they stretch into streaks when you reach for the title
    c.lineCap = "round";
    for (const s of stars) {
      const x = s.x * W - px * s.l * 9, y = s.y * H - py * s.l * 6;
      const tw = 0.6 + 0.4 * Math.sin(now / (700 + s.h * 900) + s.p);
      const a = s.a * tw * (0.45 + s.l * 0.2);
      const col = s.h > 0.86 ? "255,214,170" : s.h < 0.2 ? "160,210,255" : "235,244,255";
      if (warp > 0.02) {
        const dx = x - ox, dy = y - oy, d = Math.hypot(dx, dy) || 1;
        const len = warp * (10 + s.l * 26) * (d / (fw * 0.5) + 0.2);
        c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = 0.6 + s.l * 0.35;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (dx / d) * len, y + (dy / d) * len); c.stroke();
      } else {
        c.fillStyle = `rgba(${col},${a})`;
        const r = 0.5 + s.l * 0.42;
        c.fillRect(x - r / 2, y - r / 2, r, r);
        if (s.l === 3 && s.h > 0.9) { c.fillRect(x - 3, y - 0.3, 6, 0.6); c.fillRect(x - 0.3, y - 3, 0.6, 6); }
      }
    }

    // the planet: a rust world filling the lower corner
    const R = Math.max(fw, fh) * (portrait ? 0.62 : 0.56);
    const pxp = ox + fw * (portrait ? 0.18 : 0.2) - px * 26;
    const pyp = oy + fh * 0.5 + R * (portrait ? 0.24 : 0.38) - py * 16;
    // air glowing round the limb
    g = c.createRadialGradient(pxp, pyp, R * 0.97, pxp, pyp, R * 1.13);
    g.addColorStop(0, "rgba(120,210,255,0.5)"); g.addColorStop(0.35, "rgba(70,150,255,0.16)"); g.addColorStop(1, "rgba(70,150,255,0)");
    c.fillStyle = g; c.beginPath(); c.arc(pxp, pyp, R * 1.13, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.arc(pxp, pyp, R, 0, Math.PI * 2); c.clip();
    g = c.createRadialGradient(pxp - R * 0.45, pyp - R * 0.62, R * 0.05, pxp - R * 0.2, pyp - R * 0.3, R * 1.25);
    g.addColorStop(0, "#f2a86a"); g.addColorStop(0.28, "#c56a36"); g.addColorStop(0.62, "#6f2d18"); g.addColorStop(1, "#150706");
    c.fillStyle = g; c.fillRect(pxp - R, pyp - R, R * 2, R * 2);
    // surface: slow-turning dark seas and pale dust bands
    const spin = now / 90000;
    for (const b of blotches) {
      const a = b.a + spin, lat = (b.d - 0.5) * 1.5;
      const bx = pxp + Math.sin(a) * R * Math.cos(lat) * 0.98, by = pyp - R * 0.6 + lat * R * 0.62;
      if (Math.cos(a) < -0.1) continue;
      c.fillStyle = b.k > 0.5 ? `rgba(60,22,12,${0.16 + b.k * 0.14})` : `rgba(255,206,150,${0.05 + b.k * 0.12})`;
      c.beginPath(); c.ellipse(bx, by, R * b.w * Math.max(0.15, Math.cos(a)), R * b.h, -0.12, 0, Math.PI * 2); c.fill();
    }
    // night side
    g = c.createRadialGradient(pxp - R * 0.5, pyp - R * 0.75, R * 0.5, pxp - R * 0.3, pyp - R * 0.5, R * 1.5);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.55, "rgba(2,3,8,0.25)"); g.addColorStop(1, "rgba(2,3,8,0.96)");
    c.fillStyle = g; c.fillRect(pxp - R, pyp - R, R * 2, R * 2);
    c.restore();
    // bright edge where the sun catches the air
    c.strokeStyle = "rgba(190,236,255,0.75)"; c.lineWidth = 1.4;
    c.beginPath(); c.arc(pxp, pyp, R, Math.PI * 1.08, Math.PI * 1.62); c.stroke();

    // a small moon
    const mr = Math.min(fw, fh) * 0.035, mxm = ox + fw * 0.3 - px * 34, mym = oy - fh * 0.3 - py * 20;
    g = c.createRadialGradient(mxm - mr * 0.4, mym - mr * 0.4, mr * 0.1, mxm, mym, mr);
    g.addColorStop(0, "#e6e9ee"); g.addColorStop(0.7, "#8d939e"); g.addColorStop(1, "#242830");
    c.fillStyle = g; c.beginPath(); c.arc(mxm, mym, mr, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(40,44,54,0.45)";
    for (const [dx, dy, rr] of [[-0.25, 0.1, 0.2], [0.3, -0.2, 0.13], [0.1, 0.42, 0.11]]) { c.beginPath(); c.arc(mxm + dx * mr, mym + dy * mr, rr * mr, 0, Math.PI * 2); c.fill(); }

    // the orbit you ride, and the way out marked on it
    const ex = pxp - R * 0.1, ey = pyp - R * 0.86, ea = R * 1.02, eb = R * 0.2, tilt = -0.2;
    c.save(); c.translate(ex, ey); c.rotate(tilt);
    c.strokeStyle = "rgba(130,220,255,0.26)"; c.lineWidth = 1; c.setLineDash([2, 7]);
    c.beginPath(); c.ellipse(0, 0, ea, eb, 0, Math.PI, Math.PI * 2); c.stroke(); c.setLineDash([]);
    const ma = Math.PI * 1.5 + Math.sin(now / 7000) * 0.5;
    const bxm = Math.cos(ma) * ea, bym = Math.sin(ma) * eb, pulse = (now / 1400) % 1;
    c.strokeStyle = `rgba(143,227,255,${0.8 * (1 - pulse)})`; c.beginPath(); c.arc(bxm, bym, 4 + pulse * 16, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#bff0ff"; c.beginPath(); c.arc(bxm, bym, 2.6, 0, Math.PI * 2); c.fill();
    c.restore();

    // the dropship, burning along its arc
    ship.u += dt * (0.045 + warp * 0.16);
    if (ship.u > 1.25) { ship.u = -0.25; trail = []; }
    const u = ship.u;
    const sx = ox - fw * 0.62 + u * fw * 1.25, sy = oy + fh * 0.3 - Math.sin(clamp(u, 0, 1) * Math.PI * 0.85) * fh * 0.36 - u * fh * 0.08;
    const u2 = u + 0.01;
    const sx2 = ox - fw * 0.62 + u2 * fw * 1.25, sy2 = oy + fh * 0.3 - Math.sin(clamp(u2, 0, 1) * Math.PI * 0.85) * fh * 0.36 - u2 * fh * 0.08;
    const ang = Math.atan2(sy2 - sy, sx2 - sx), S = Math.min(fw, fh) * 0.03;
    trail.push({ x: sx - Math.cos(ang) * S * 1.1, y: sy - Math.sin(ang) * S * 1.1, life: 1 });
    c.globalCompositeOperation = "lighter";
    for (const t of trail) {
      t.life -= dt * 0.55;
      if (t.life <= 0) continue;
      c.fillStyle = `rgba(${Math.round(120 + t.life * 135)},${Math.round(190 + t.life * 50)},255,${t.life * 0.5})`;
      c.beginPath(); c.arc(t.x, t.y, S * 0.34 * t.life + 0.5, 0, Math.PI * 2); c.fill();
    }
    trail = trail.filter((t) => t.life > 0);
    g = c.createRadialGradient(sx - Math.cos(ang) * S, sy - Math.sin(ang) * S, 0, sx - Math.cos(ang) * S, sy - Math.sin(ang) * S, S * (2.4 + warp * 2));
    g.addColorStop(0, "rgba(190,240,255,0.95)"); g.addColorStop(0.3, "rgba(90,190,255,0.4)"); g.addColorStop(1, "rgba(90,190,255,0)");
    c.fillStyle = g; c.beginPath(); c.arc(sx - Math.cos(ang) * S, sy - Math.sin(ang) * S, S * 4.5, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = "source-over";
    c.save(); c.translate(sx, sy); c.rotate(ang); c.scale(S, S);
    c.fillStyle = "#0b1118"; c.beginPath();
    c.moveTo(1.5, 0); c.lineTo(0.5, -0.3); c.lineTo(-0.2, -0.36); c.lineTo(-0.7, -0.95); c.lineTo(-1.05, -0.95); c.lineTo(-0.85, -0.32);
    c.lineTo(-1.1, -0.26); c.lineTo(-1.1, 0.26); c.lineTo(-0.85, 0.32); c.lineTo(-1.05, 0.95); c.lineTo(-0.7, 0.95); c.lineTo(-0.2, 0.36); c.lineTo(0.5, 0.3); c.closePath(); c.fill();
    c.strokeStyle = "rgba(170,226,255,0.85)"; c.lineWidth = 0.07; c.stroke();
    c.fillStyle = "rgba(150,230,255,0.9)"; c.beginPath(); c.moveTo(1.0, 0); c.lineTo(0.5, -0.14); c.lineTo(0.5, 0.14); c.closePath(); c.fill();
    c.restore();

    // sonar rings where you click
    for (const p of pings) {
      p.t += dt;
      for (let k = 0; k < 3; k++) {
        const q = p.t - k * 0.18;
        if (q <= 0 || q > 1.3) continue;
        c.strokeStyle = `rgba(143,227,255,${(1 - q / 1.3) * 0.7})`; c.lineWidth = 1.2;
        c.beginPath(); c.arc(p.x, p.y, q * Math.min(W, H) * 0.22, 0, Math.PI * 2); c.stroke();
      }
    }
    pings = pings.filter((p) => p.t < 1.9);

    // visor: corner marks and a reticle that trails your hand
    if (view.side === "orbit" && view.cx > -100) {
      ret.x = lerp(ret.x, view.cx, 0.2); ret.y = lerp(ret.y, view.cy, 0.2);
      const rx = view.cx, ry = view.cy;
      c.strokeStyle = "rgba(143,227,255,0.9)"; c.lineWidth = 1.2;
      c.beginPath(); c.arc(rx, ry, 3, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(143,227,255,0.55)";
      c.save(); c.translate(ret.x, ret.y); c.rotate(now / 2600);
      for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(0, 0, 17, k * Math.PI / 2 + 0.25, k * Math.PI / 2 + Math.PI / 2 - 0.25); c.stroke(); }
      c.restore();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.moveTo(ret.x + dx * 23, ret.y + dy * 23); c.lineTo(ret.x + dx * 30, ret.y + dy * 30); c.stroke(); }
    } else { ret.x = view.cx; ret.y = view.cy; }

    // a slow scan passing over
    const sc = ((now / 9000) % 1) * (H + 200) - 100;
    g = c.createLinearGradient(0, sc - 60, 0, sc + 2);
    g.addColorStop(0, "rgba(143,227,255,0)"); g.addColorStop(1, "rgba(143,227,255,0.07)");
    c.fillStyle = g; c.fillRect(0, sc - 60, W, 62);
    g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(0,0,0,0.3)"); g.addColorStop(0.3, "rgba(0,0,0,0)"); g.addColorStop(0.75, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.5)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  const ret = { x: -999, y: -999 };

  // ------------------------------------------------------------ the loop
  let last = 0;
  function drawAll(now, dt) {
    drawWest(cw, now);
    drawOrbit(co, now, dt || 0);
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    view.px = lerp(view.px, view.mx, 0.06);
    view.py = lerp(view.py, view.my, 0.06);
    if (Math.abs(view.split - view.target) > 0.0004) {
      view.split = lerp(view.split, view.target, 0.075);
      layout();
    }
    drawAll(now, dt);
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ headline
  async function type() {
    await sleep(reduced ? 0 : 350);
    seam.classList.add("on");
    await sleep(reduced ? 0 : 650);
    document.body.classList.add("opened");
    document.body.classList.remove("boot");
    await sleep(reduced ? 0 : 1100);
    mark.classList.add("show");
    soundBtn.classList.add("show");

    for (let i = 0; i < TEXT.length; i++) {
      const c = TEXT[i];
      const span = document.createElement("span");
      span.className = c === "." ? "ch dot" : "ch";
      span.textContent = c;
      typeEl.appendChild(span);
      if (reduced) continue;
      let delay = 45 + Math.random() * 45;
      if (c === " ") delay += 90;
      if (c === ".") delay = 300;
      if (TEXT.slice(i + 1).startsWith("...")) delay += 200;
      await sleep(delay);
    }

    await sleep(reduced ? 0 : 400);
    cursor.classList.add("gone");
    document.querySelectorAll(".dot").forEach((d) => d.classList.add("pulse"));
    if (!reduced) scheduleFlicker();
    window.FF.ready = true;
    document.dispatchEvent(new Event("ff:ready"));
  }

  function setLine(text, ellipsis) {
    typeEl.textContent = "";
    line.setAttribute("aria-label", text);
    [...text].forEach((c, i) => {
      const s = document.createElement("span");
      s.className = ellipsis && c === "." ? "ch dot" : "ch";
      s.textContent = c;
      s.style.animationDelay = i * 60 + "ms";
      typeEl.appendChild(s);
    });
    if (ellipsis) {
      setTimeout(() => {
        typeEl.querySelectorAll(".dot").forEach((d) => {
          d.style.animationDelay = "";
          d.classList.add("pulse");
        });
      }, text.length * 60 + 1200);
    }
  }

  function scheduleFlicker() {
    setTimeout(() => {
      line.classList.add("flicker");
      setTimeout(() => line.classList.remove("flicker"), 400);
      scheduleFlicker();
    }, 6000 + Math.random() * 9000);
  }

  const turb = document.getElementById("turb");
  let tt = 0;
  function shimmer() {
    tt += 0.004;
    const fy = 0.06 + Math.sin(tt) * 0.015;
    turb.setAttribute("baseFrequency", `0.012 ${fy.toFixed(4)}`);
    requestAnimationFrame(shimmer);
  }

  const soundBtn = document.getElementById("sound");
  let audio = null;
  let bellHold = false;
  const soundOn = () => !!audio && soundBtn.getAttribute("aria-pressed") === "true";

  function noiseBuffer(ac, seconds) {
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    return buf;
  }

  function reverbImpulse(ac, seconds, decay) {
    const len = ac.sampleRate * seconds;
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function startAudio() {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);

    const verb = ac.createConvolver();
    verb.buffer = reverbImpulse(ac, 5, 2.5);
    const verbOut = ac.createGain();
    verbOut.gain.value = 0.9;
    verb.connect(verbOut).connect(master);

    const west = ac.createGain();
    west.gain.value = 0.7;
    west.connect(master);

    const noise = ac.createBufferSource();
    noise.buffer = noiseBuffer(ac, 6);
    noise.loop = true;

    const rush = ac.createBiquadFilter();
    rush.type = "bandpass";
    rush.frequency.value = 450;
    rush.Q.value = 0.7;
    const rushGain = ac.createGain();
    rushGain.gain.value = 0.25;

    const whistle = ac.createBiquadFilter();
    whistle.type = "bandpass";
    whistle.frequency.value = 1100;
    whistle.Q.value = 12;
    const whistleGain = ac.createGain();
    whistleGain.gain.value = 0.0;

    noise.connect(rush).connect(rushGain).connect(west);
    noise.connect(whistle).connect(whistleGain).connect(west);
    noise.start();

    const drone = ac.createGain();
    drone.gain.value = 0.035;
    const droneLP = ac.createBiquadFilter();
    droneLP.type = "lowpass";
    droneLP.frequency.value = 220;
    drone.connect(droneLP).connect(west);
    [55, 82.4, 55.4].forEach((f) => {
      const o = ac.createOscillator();
      o.frequency.value = f;
      o.connect(drone);
      o.start();
    });

    // the other world: a deep hum, a slow shimmer and a far-off sonar
    const space = ac.createGain();
    space.gain.value = 0.5;
    space.connect(master);
    const hum = ac.createGain();
    hum.gain.value = 0.05;
    const humLP = ac.createBiquadFilter();
    humLP.type = "lowpass";
    humLP.frequency.value = 160;
    hum.connect(humLP).connect(space);
    [41.2, 61.9, 82.6].forEach((f, i) => {
      const o = ac.createOscillator();
      o.type = i === 2 ? "triangle" : "sine";
      o.frequency.value = f;
      const lfo = ac.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.03;
      const lg = ac.createGain();
      lg.gain.value = 0.6;
      lfo.connect(lg).connect(o.detune);
      lfo.start();
      o.connect(hum);
      o.start();
    });
    const air = ac.createBiquadFilter();
    air.type = "bandpass";
    air.frequency.value = 2400;
    air.Q.value = 3;
    const airGain = ac.createGain();
    airGain.gain.value = 0.02;
    noise.connect(air).connect(airGain).connect(space);

    audio = { ac, master, verb, rush, rushGain, whistle, whistleGain, west, space };
    applyMix();

    audio.windTimer = setInterval(() => {
      const t = ac.currentTime;
      const g = gustAt(performance.now()) - 1;
      rushGain.gain.setTargetAtTime(0.18 + g * 0.22, t, 0.6);
      whistleGain.gain.setTargetAtTime(g > 1 ? (g - 1) * 0.05 : 0, t, 0.8);
      rush.frequency.setTargetAtTime(350 + Math.random() * 350 + g * 120, t, 1.5);
      whistle.frequency.setTargetAtTime(900 + Math.random() * 600, t, 2);
    }, 400);

    audio.bellTimer = setTimeout(tollBells, 3500);
  }

  // which world you lean toward is which one you hear
  function applyMix() {
    if (!audio) return;
    const t = audio.ac.currentTime;
    const f = view.focus; // -1 west .. 1 orbit
    audio.west.gain.setTargetAtTime(0.7 - Math.max(0, f) * 0.55 + Math.max(0, -f) * 0.3, t, 0.5);
    audio.space.gain.setTargetAtTime(0.5 + Math.max(0, f) * 0.5 - Math.max(0, -f) * 0.38, t, 0.5);
  }

  function bell(when, pitch) {
    const { ac, master, verb } = audio;
    const partials = [
      [0.5, 0.5, 1.0], [1, 1, 0.8], [1.19, 0.45, 0.6], [1.5, 0.3, 0.5],
      [2, 0.35, 0.45], [2.52, 0.2, 0.3], [2.67, 0.15, 0.25], [3.02, 0.1, 0.2], [4.08, 0.06, 0.15],
    ];
    const out = ac.createGain();
    out.gain.value = 0.07;
    const far = ac.createBiquadFilter();
    far.type = "lowpass";
    far.frequency.value = 1800;
    out.connect(far);
    const dry = ac.createGain();
    dry.gain.value = 0.35;
    far.connect(dry).connect(master);
    far.connect(verb);

    partials.forEach(([ratio, amp, len]) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = pitch * ratio;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(amp, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.6 + 7 * len);
      o.connect(g).connect(out);
      o.start(when);
      o.stop(when + 8);
    });
  }

  function tollBells() {
    if (!audio || audio.ac.state !== "running") return;
    if (bellHold) {
      audio.bellTimer = setTimeout(tollBells, 10000);
      return;
    }
    const now = audio.ac.currentTime + 0.05;
    const tolls = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < tolls; i++) bell(now + i * 3.2, 196);
    audio.bellTimer = setTimeout(tollBells, 30000 + Math.random() * 30000);
  }

  function setSound(on) {
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.setAttribute("aria-label", on ? "Turn ambient sound off" : "Turn ambient sound on");
    soundBtn.textContent = on ? "Sound · on" : "Sound · off";
  }

  soundBtn.addEventListener("click", async () => {
    if (!audio) {
      startAudio();
      audio.master.gain.setTargetAtTime(0.9, audio.ac.currentTime, 1.2);
      setSound(true);
      return;
    }
    const { ac, master } = audio;
    clearTimeout(audio.suspendTimer);
    if (soundBtn.getAttribute("aria-pressed") === "true") {
      master.gain.setTargetAtTime(0, ac.currentTime, 0.3);
      clearTimeout(audio.bellTimer);
      setSound(false);
      audio.suspendTimer = setTimeout(() => ac.suspend(), 1200);
    } else {
      await ac.resume();
      clearTimeout(audio.bellTimer);
      master.gain.setTargetAtTime(0.9, ac.currentTime, 1.2);
      audio.bellTimer = setTimeout(tollBells, 3500);
      setSound(true);
    }
  });

  let shotBuf = null;
  function whiteNoise(ac, seconds) {
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  const sfx = {
    bell(pitch = 196) {
      if (soundOn()) bell(audio.ac.currentTime + 0.05, pitch);
    },
    shot() {
      if (!soundOn()) return;
      const { ac, master, verb } = audio;
      const t = ac.currentTime + 0.01;
      shotBuf = shotBuf || whiteNoise(ac, 0.6);
      const src = ac.createBufferSource();
      src.buffer = shotBuf;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(5000, t);
      lp.frequency.exponentialRampToValueAtTime(300, t + 0.4);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.9, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      src.connect(lp).connect(g);
      g.connect(master);
      g.connect(verb);
      src.start(t);
      src.stop(t + 0.6);
      const o = ac.createOscillator();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.2);
      const og = ac.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.7, t + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(og).connect(master);
      o.start(t);
      o.stop(t + 0.35);
    },
    ping() {
      if (!soundOn()) return;
      const { ac, master, verb } = audio;
      const t = ac.currentTime + 0.01;
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(1320, t);
      o.frequency.exponentialRampToValueAtTime(990, t + 0.5);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      o.connect(g);
      g.connect(master);
      g.connect(verb);
      o.start(t);
      o.stop(t + 1.2);
    },
    strike() {
      if (!soundOn()) return;
      const { ac, master } = audio;
      const t = ac.currentTime + 0.01;
      shotBuf = shotBuf || whiteNoise(ac, 0.6);
      const src = ac.createBufferSource();
      src.buffer = shotBuf;
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 2500;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      src.connect(hp).connect(g).connect(master);
      src.start(t, Math.random() * 0.4);
      src.stop(t + 0.2);
    },
  };

  window.FF = {
    ready: false,
    line,
    soundBtn,
    setLine,
    soundOn,
    sfx,
    gust(amount) { gustBoost = Math.max(gustBoost, amount); },
    holdBells(on) { bellHold = on; },
  };

  window.addEventListener("resize", resize);
  resize();

  if (!reduced) {
    requestAnimationFrame(frame);
    requestAnimationFrame(shimmer);
  }
  type();
})();
