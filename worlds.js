window.WORLDS = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function linear(c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    for (const [at, col] of stops) g.addColorStop(at, col);
    return g;
  }

  function radial(c, x, y, r0, r1, stops) {
    const g = c.createRadialGradient(x, y, r0, x, y, r1);
    for (const [at, col] of stops) g.addColorStop(at, col);
    return g;
  }

  function disc(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
  }

  function poly(c, pts) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
  }

  function lattice(seed) {
    const r = rng(seed);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    const v = Array.from({ length: 256 }, () => r());
    const at = (x, y, z) => v[p[(p[(p[x & 255] + y) & 255] + z) & 255]];
    return (x, y, z) => {
      const X = Math.floor(x);
      const Y = Math.floor(y);
      const Z = Math.floor(z);
      const u = ease(x - X);
      const w = ease(y - Y);
      const t = ease(z - Z);
      return lerp(
        lerp(lerp(at(X, Y, Z), at(X + 1, Y, Z), u), lerp(at(X, Y + 1, Z), at(X + 1, Y + 1, Z), u), w),
        lerp(lerp(at(X, Y, Z + 1), at(X + 1, Y, Z + 1), u), lerp(at(X, Y + 1, Z + 1), at(X + 1, Y + 1, Z + 1), u), w),
        t
      );
    };
  }

  const west = {
    boost: 0,
    pieces: [
      { c: -0.5, z: 5.7, k: "king" },
      { c: -2.75, z: 6.3, k: "rook" },
      { c: 1.7, z: 6.1, k: "knight", flip: true },
      { c: -1.75, z: 4.7, k: "pawn" },
      { c: 0.72, z: 4.5, k: "pawn" },
      { c: 1.75, z: 4.6, k: "pawn" },
      { c: 1.22, z: 2.3, k: "knight" },
      { c: -2.75, z: 2.7, k: "rook" },
    ],
    far: [
      [-2.4, 0.03], [-1.62, 0.03], [-1.58, 0.066], [-1.36, 0.066], [-1.32, 0.036], [-0.98, 0.032], [-0.95, 0.056], [-0.74, 0.056], [-0.7, 0.026],
      [-0.47, 0.024], [-0.44, 0.075], [-0.31, 0.075], [-0.28, 0.024], [0.02, 0.018], [0.26, 0.022], [0.3, 0.052], [0.52, 0.052], [0.56, 0.03],
      [0.84, 0.03], [0.88, 0.08], [1.04, 0.08], [1.08, 0.03], [2.4, 0.03],
    ],
    near: [
      [-2.4, 0.024], [-1.5, 0.024], [-1.46, 0.05], [-1.18, 0.05], [-1.12, 0.016], [-0.62, 0.012], [-0.2, 0.007], [0.12, 0.006], [0.176, 0.014],
      [0.2, 0.09], [0.213, 0.096], [0.22, 0.138], [0.318, 0.138], [0.326, 0.1], [0.342, 0.094], [0.372, 0.014], [0.62, 0.01], [0.66, 0.042],
      [0.9, 0.042], [0.96, 0.012], [2.4, 0.012],
    ],
    cacti: [
      [-0.262, 0.052],
      [-0.7, 0.036],
      [0.435, 0.045],
    ],

    mote(b, anywhere) {
      return {
        x: anywhere ? Math.random() * b.w : -10,
        y: Math.random() * b.h,
        r: Math.random() * 1.5 + 0.3,
        vx: Math.random() * 0.6 + 0.15,
        vy: (Math.random() - 0.5) * 0.15,
        a: Math.random() * 0.4 + 0.06,
        phase: Math.random() * TAU,
      };
    },

    build(b) {
      this.motes = Array.from({ length: Math.round((b.w * b.h) / 9000) }, () => this.mote(b, true));
      this.puffs = [];
    },

    press(x, y) {
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        const s = 0.6 + Math.random() * 2.6;
        this.puffs.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + Math.random() * 10, life: 1 });
      }
    },

    gust(now) {
      return 1 + Math.max(0, Math.sin(now / 5000)) * 1.8 + this.boost;
    },

    piece(c, k) {
      c.beginPath();
      if (k === "king") {
        c.moveTo(-0.5, 0);
        c.lineTo(0.5, 0);
        c.lineTo(0.49, -0.08);
        c.lineTo(0.42, -0.13);
        c.lineTo(0.42, -0.18);
        c.lineTo(0.34, -0.24);
        c.quadraticCurveTo(0.17, -0.55, 0.15, -1.12);
        c.lineTo(0.25, -1.16);
        c.lineTo(0.25, -1.23);
        c.lineTo(0.17, -1.27);
        c.lineTo(0.25, -1.66);
        c.lineTo(-0.25, -1.66);
        c.lineTo(-0.17, -1.27);
        c.lineTo(-0.25, -1.23);
        c.lineTo(-0.25, -1.16);
        c.lineTo(-0.15, -1.12);
        c.quadraticCurveTo(-0.17, -0.55, -0.34, -0.24);
        c.lineTo(-0.42, -0.18);
        c.lineTo(-0.42, -0.13);
        c.lineTo(-0.49, -0.08);
        c.closePath();
        c.moveTo(-0.68, -1.79);
        c.quadraticCurveTo(-0.46, -1.6, 0, -1.6);
        c.quadraticCurveTo(0.46, -1.6, 0.68, -1.79);
        c.quadraticCurveTo(0.52, -1.75, 0.3, -1.74);
        c.quadraticCurveTo(0.29, -2.02, 0.2, -2.12);
        c.quadraticCurveTo(0.11, -2.17, 0, -2.07);
        c.quadraticCurveTo(-0.11, -2.17, -0.2, -2.12);
        c.quadraticCurveTo(-0.29, -2.02, -0.3, -1.74);
        c.quadraticCurveTo(-0.52, -1.75, -0.68, -1.79);
        c.closePath();
        return;
      }
      c.moveTo(-0.5, 0);
      c.lineTo(0.5, 0);
      c.lineTo(0.46, -0.1);
      c.lineTo(0.34, -0.14);
      c.lineTo(0.3, -0.24);
      c.lineTo(-0.3, -0.24);
      c.lineTo(-0.34, -0.14);
      c.lineTo(-0.46, -0.1);
      c.closePath();
      if (k === "pawn") {
        c.moveTo(-0.26, -0.24);
        c.quadraticCurveTo(-0.1, -0.5, -0.13, -0.86);
        c.lineTo(0.13, -0.86);
        c.quadraticCurveTo(0.1, -0.5, 0.26, -0.24);
        c.closePath();
        c.rect(-0.24, -0.95, 0.48, 0.1);
        c.moveTo(0.27, -1.2);
        c.arc(0, -1.2, 0.27, 0, TAU);
      } else if (k === "rook") {
        c.moveTo(-0.27, -0.24);
        c.lineTo(-0.22, -1.15);
        c.lineTo(0.22, -1.15);
        c.lineTo(0.27, -0.24);
        c.closePath();
        c.rect(-0.33, -1.3, 0.66, 0.16);
        for (const x of [-0.33, -0.1, 0.13]) c.rect(x, -1.5, 0.2, 0.22);
      } else {
        c.moveTo(-0.3, -0.24);
        c.quadraticCurveTo(-0.34, -0.7, -0.12, -0.98);
        c.quadraticCurveTo(-0.3, -1.25, -0.2, -1.52);
        c.lineTo(-0.1, -1.78);
        c.lineTo(0, -1.56);
        c.quadraticCurveTo(0.22, -1.5, 0.34, -1.28);
        c.lineTo(0.52, -1);
        c.lineTo(0.47, -0.86);
        c.lineTo(0.3, -0.84);
        c.lineTo(0.12, -1);
        c.quadraticCurveTo(0.14, -0.76, 0.26, -0.56);
        c.quadraticCurveTo(0.32, -0.4, 0.28, -0.24);
        c.closePath();
      }
    },

    cactus(c, x, y, s) {
      c.lineCap = "round";
      c.lineJoin = "round";
      c.lineWidth = s * 0.2;
      c.beginPath();
      c.moveTo(x, y + s * 0.1);
      c.lineTo(x, y - s);
      c.stroke();
      c.lineWidth = s * 0.14;
      c.beginPath();
      c.moveTo(x, y - s * 0.38);
      c.lineTo(x - s * 0.3, y - s * 0.38);
      c.lineTo(x - s * 0.3, y - s * 0.7);
      c.moveTo(x, y - s * 0.52);
      c.lineTo(x + s * 0.28, y - s * 0.52);
      c.lineTo(x + s * 0.28, y - s * 0.84);
      c.stroke();
    },

    draw(c, now, dt, b) {
      const { w, h, fx: cx, top, bot, span, S, px, py, portrait } = b;
      const y0 = top + span * (portrait ? 0.7 : 0.7);
      const sunX = cx + S * (portrait ? 0.1 : 0.05) - px * 14;
      const sunY = y0 - span * 0.03 - py * 4;
      const sunR = S * (portrait ? 0.15 : 0.145);

      c.fillStyle = linear(c, 0, top, 0, y0, [
        [0, "#0d0911"],
        [0.45, "#2a1320"],
        [0.78, "#7a2c1c"],
        [0.94, "#c85a22"],
        [1, "#f0a04a"],
      ]);
      c.fillRect(0, 0, w, y0 + 1);

      const rs = rng(77);
      const high = (y0 - top) * 0.5;
      c.fillStyle = "rgba(255,236,210,0.55)";
      for (let i = 0; i < 46; i++) {
        const x = rs() * w;
        const y = rs() * high;
        c.globalAlpha = (0.15 + rs() * 0.5) * (0.5 + 0.5 * Math.sin(now / 900 + i * 2.3)) * (1 - y / high);
        c.fillRect(x - px * 3, top + y, 1.3, 1.3);
      }
      c.globalAlpha = 1;

      c.fillStyle = radial(c, sunX, sunY, sunR * 0.4, sunR * 5.2, [
        [0, "rgba(255,196,120,0.75)"],
        [0.25, "rgba(240,130,60,0.34)"],
        [1, "rgba(200,80,30,0)"],
      ]);
      c.fillRect(0, 0, w, y0 + 1);
      c.fillStyle = linear(c, 0, sunY - sunR, 0, sunY + sunR, [
        [0, "#fff1cf"],
        [1, "#ffb45e"],
      ]);
      disc(c, sunX, sunY, sunR);
      c.fill();

      const mesa = (pts, shift, col) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(-80, y0 + 2);
        for (const [x, y] of pts) c.lineTo(cx + x * S + shift, y0 - y * S * 1.18);
        c.lineTo(w + 80, y0 + 2);
        c.closePath();
        c.fill();
      };
      mesa(this.far, -px * 8, "#6a2a1a");
      c.fillStyle = linear(c, 0, y0 - S * 0.09, 0, y0, [
        [0, "rgba(240,140,66,0)"],
        [1, "rgba(240,140,66,0.4)"],
      ]);
      c.fillRect(0, y0 - S * 0.09, w, S * 0.09);
      mesa(this.near, -px * 18, "#20100f");
      c.strokeStyle = "#1a0c0b";
      for (const [x, s] of this.cacti) this.cactus(c, cx + x * S - px * 20, y0, s * S);

      c.fillStyle = linear(c, 0, y0, 0, bot, [
        [0, "#3a170b"],
        [0.25, "#1c0c07"],
        [1, "#050303"],
      ]);
      c.fillRect(0, y0, w, h - y0);

      const deep = (portrait ? S * 0.26 : bot - y0) * 0.72;
      const colW = S * 0.21;
      const yAt = (z) => y0 + deep / z;
      for (let r = 0; r < 22; r++) {
        const zA = 0.62 + r * 0.9;
        const zB = zA + 0.9;
        const yA = yAt(zA);
        const yB = yAt(zB);
        if (yB > h) continue;
        const fade = clamp(1.25 - r / 15, 0, 1);
        for (let col = -9; col < 9; col++) {
          if ((col + r) & 1) continue;
          const near = Math.abs(col + 0.5);
          const lit = Math.max(0, 1 - near / 2.6);
          c.fillStyle = `rgba(${Math.round(226 - near * 6)},${Math.round(120 + lit * 60)},${Math.round(52 + lit * 40)},${(0.07 + lit * 0.26) * fade})`;
          poly(c, [sunX + (col * colW) / zA, yA, sunX + ((col + 1) * colW) / zA, yA, sunX + ((col + 1) * colW) / zB, yB, sunX + (col * colW) / zB, yB]);
          c.fill();
        }
      }

      c.fillStyle = linear(c, 0, y0, 0, y0 + (bot - y0) * 0.6, [
        [0, "rgba(255,170,90,0.42)"],
        [1, "rgba(255,170,90,0)"],
      ]);
      poly(c, [sunX - sunR * 0.8, y0, sunX + sunR * 0.8, y0, sunX + sunR * 3.4, h, sunX - sunR * 3.4, h]);
      c.fill();

      const stand = (x, y, s, k, flip, rim) => {
        const dx = (x - sunX) * 0.9;
        c.fillStyle = linear(c, 0, y, 0, y + s * 3.4, [
          [0, "rgba(0,0,0,0.62)"],
          [1, "rgba(0,0,0,0)"],
        ]);
        poly(c, [x - s * 0.5, y, x + s * 0.5, y, x + dx + s * 1.15, y + s * 3.4, x + dx - s * 1.15, y + s * 3.4]);
        c.fill();
        c.save();
        c.translate(x, y);
        c.scale(flip ? -s : s, s);
        c.save();
        c.translate((Math.sign(sunX - x) || 1) * (flip ? -rim : rim), -rim * 0.45);
        this.piece(c, k);
        c.fillStyle = "rgba(255,174,98,0.94)";
        c.fill();
        c.restore();
        this.piece(c, k);
        c.fillStyle = "#0a0504";
        c.fill();
        c.restore();
      };
      for (const p of this.pieces.slice().sort((a, q) => q.z - a.z)) {
        stand(sunX + ((p.c + 0.5) * colW) / p.z, yAt(p.z + 0.45), (colW * 0.62) / p.z, p.k, p.flip, 0.045);
      }

      c.fillStyle = linear(c, 0, y0 - span * 0.05, 0, y0 + span * 0.07, [
        [0, "rgba(240,150,80,0)"],
        [0.5, "rgba(240,150,80,0.22)"],
        [1, "rgba(240,150,80,0)"],
      ]);
      c.fillRect(0, y0 - span * 0.05, w, span * 0.12);

      const hs = S * (portrait ? 0.152 : 0.158);
      const hx = cx - S * (portrait ? -0.012 : 0.095) - px * 32;
      const hy = y0 + (bot - y0) * (portrait ? 0.54 : 0.72);
      c.save();
      c.translate(hx, hy);
      c.rotate(Math.sin(now / 2900) * 0.003);
      c.translate(-hx, -hy);
      stand(hx, hy, hs, "king", false, 0.026);
      c.restore();
      c.save();
      c.translate(hx, hy - hs * 0.8);
      c.fillStyle = "rgba(255,190,112,0.92)";
      c.shadowColor = "rgba(255,150,70,0.9)";
      c.shadowBlur = 8;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = hs * (i % 2 ? 0.034 : 0.08);
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
      c.restore();

      const gust = this.gust(now);
      this.boost *= 0.996;
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.x += m.vx * gust;
        m.y += m.vy + Math.sin(now / 1200 + m.phase) * 0.12;
        if (m.x > w + 10 || m.y < -10 || m.y > h + 10) this.motes[i] = this.mote(b, false);
        c.fillStyle = `rgba(240,200,150,${m.a})`;
        disc(c, m.x, m.y, m.r);
        c.fill();
      }
      for (const p of this.puffs) {
        p.x += p.vx + gust * 0.25;
        p.y += p.vy;
        p.vy += 0.02;
        p.vx *= 0.97;
        p.r += 0.35;
        p.life -= 0.016;
        c.fillStyle = `rgba(214,160,104,${Math.max(0, p.life) * 0.22})`;
        disc(c, p.x, p.y, p.r);
        c.fill();
      }
      this.puffs = this.puffs.filter((p) => p.life > 0);

      if (b.hover) {
        c.globalCompositeOperation = "lighter";
        c.fillStyle = radial(c, b.mx, b.my, 0, S * 0.42, [
          [0, "rgba(255,176,96,0.2)"],
          [1, "rgba(255,176,96,0)"],
        ]);
        c.fillRect(0, 0, w, h);
        c.globalCompositeOperation = "source-over";
      }
    },
  };

  const city = {
    kick: 0,
    dark: 0,
    aim: { x: 0, y: 0, on: 0 },

    block(r, x, w, h, cols, rows, lit) {
      const win = [];
      for (let i = 0; i < cols; i++) {
        for (let k = 0; k < rows; k++) {
          if (r() < lit) win.push([(i + 0.5) / cols, (k + 0.6) / rows, r() < 0.8 ? 0 : 1, 0.35 + r() * 0.65, r() < 0.06 ? r() * 9 + 2 : 0]);
        }
      }
      return { x, w, h, win, cols, rows, cap: r() };
    },

    build(b) {
      const r = rng(1947);
      this.far = [];
      for (let x = -1.5; x < 1.5; ) {
        const w = 0.08 + r() * 0.1;
        this.far.push(this.block(r, x, w, 0.22 + r() * 0.24, 6, 22, 0.17));
        x += w + 0.004;
      }
      this.mid = [];
      for (let x = -1.55; x < 1.5; ) {
        const w = 0.13 + r() * 0.11;
        this.mid.push(this.block(r, x, w, 0.1 + r() * 0.15, 8, 11, 0.3));
        x += w + 0.006;
      }
      this.edge = [this.block(r, -1.3, 0.86, 1.4, 14, 34, 0.13), this.block(r, 0.42, 0.86, 1.4, 14, 34, 0.13)];
      this.walkers = Array.from({ length: 11 }, (_, i) => ({
        at: r(),
        v: (r() < 0.5 ? -1 : 1) * (0.006 + r() * 0.007),
        lane: i % 3,
        size: 0.066 + r() * 0.008,
        cloth: ["#241a33", "#5b1c2a", "#243463", "#3b2b58", "#6a4f1e", "#1f3d3a"][Math.floor(r() * 6)],
        dry: i === 4 || r() < 0.76,
        mark: i === 4,
        step: r() * TAU,
      }));
      this.drops = Array.from({ length: 170 }, () => ({ x: r(), y: r(), v: 0.75 + r() * 0.6, l: 0.018 + r() * 0.03, a: 0.08 + r() * 0.24 }));
      this.rings = Array.from({ length: 16 }, () => ({ x: r(), y: r(), t: r() }));
      this.smears = Array.from({ length: 20 }, () => ({ x: (r() - 0.5) * 2.4, l: 0.25 + r() * 0.6, w: 0.008 + r() * 0.02, a: 0.05 + r() * 0.13, warm: r() < 0.7 }));
      this.puddles = [];
    },

    press(x, y) {
      this.kick = 1;
      this.dark = 0.5;
      this.puddles.push({ x, y, t: 0 });
    },

    windows(c, q, x, y, w, h, now, warm, cold) {
      const ww = (w / q.cols) * 0.46;
      const wh = (h / q.rows) * 0.5;
      for (const [u, v, kind, a, beat] of q.win) {
        const on = beat ? 0.55 + 0.45 * Math.sin(now / 700 + beat * 9) : 1;
        c.fillStyle = `rgba(${kind ? cold : warm},${a * on})`;
        c.fillRect(x + u * w - ww / 2, y + v * h - wh / 2, ww, wh);
      }
    },

    man(c) {
      c.beginPath();
      c.ellipse(-0.06, -0.012, 0.05, 0.016, 0, 0, TAU);
      c.ellipse(0.068, -0.012, 0.05, 0.016, 0, 0, TAU);
      c.moveTo(-0.098, -0.015);
      c.lineTo(-0.02, -0.015);
      c.lineTo(-0.004, -0.32);
      c.lineTo(-0.12, -0.32);
      c.closePath();
      c.moveTo(0.03, -0.015);
      c.lineTo(0.106, -0.015);
      c.lineTo(0.125, -0.32);
      c.lineTo(0.004, -0.32);
      c.closePath();
      c.moveTo(-0.05, -0.838);
      c.quadraticCurveTo(-0.15, -0.825, -0.172, -0.755);
      c.quadraticCurveTo(-0.2, -0.62, -0.192, -0.47);
      c.lineTo(-0.15, -0.462);
      c.quadraticCurveTo(-0.142, -0.55, -0.128, -0.6);
      c.quadraticCurveTo(-0.13, -0.42, -0.178, -0.24);
      c.quadraticCurveTo(0, -0.215, 0.178, -0.24);
      c.quadraticCurveTo(0.13, -0.42, 0.128, -0.6);
      c.quadraticCurveTo(0.142, -0.55, 0.15, -0.462);
      c.lineTo(0.192, -0.47);
      c.quadraticCurveTo(0.2, -0.62, 0.172, -0.755);
      c.quadraticCurveTo(0.15, -0.825, 0.05, -0.838);
      c.closePath();
      c.moveTo(-0.075, -0.82);
      c.lineTo(-0.066, -0.888);
      c.lineTo(0.066, -0.888);
      c.lineTo(0.075, -0.82);
      c.closePath();
      c.moveTo(0.052, -0.905);
      c.ellipse(0, -0.905, 0.052, 0.05, 0, 0, TAU);
      c.moveTo(-0.142, -0.922);
      c.quadraticCurveTo(-0.07, -0.945, 0, -0.944);
      c.quadraticCurveTo(0.08, -0.943, 0.142, -0.93);
      c.quadraticCurveTo(0.08, -0.902, 0, -0.905);
      c.quadraticCurveTo(-0.08, -0.902, -0.142, -0.922);
      c.closePath();
      c.moveTo(-0.076, -0.932);
      c.quadraticCurveTo(-0.075, -1, -0.045, -1.008);
      c.quadraticCurveTo(0, -0.985, 0.045, -1.01);
      c.quadraticCurveTo(0.074, -1, 0.076, -0.934);
      c.closePath();
      c.rect(0.142, -0.45, 0.062, 0.018);
      c.rect(0.1, -0.436, 0.146, 0.105);
    },

    walker(c, { x, y, dir }, s, p, now, col) {
      const k = Math.sin(now / 190 + p.step);
      c.save();
      c.translate(x, y - Math.abs(k) * s * 0.02);
      c.scale(s * dir, s);
      c.strokeStyle = col || "#0b0711";
      c.lineCap = "round";
      c.lineWidth = 0.13;
      c.beginPath();
      c.moveTo(0, -0.44);
      c.lineTo(k * 0.17, -0.03);
      c.moveTo(0, -0.44);
      c.lineTo(-k * 0.17, -0.03);
      c.stroke();
      c.fillStyle = col || "#0b0711";
      c.beginPath();
      c.moveTo(-0.15, -0.36);
      c.quadraticCurveTo(-0.19, -0.7, -0.11, -0.79);
      c.lineTo(0.11, -0.79);
      c.quadraticCurveTo(0.19, -0.7, 0.15, -0.36);
      c.closePath();
      c.fill();
      disc(c, 0.02, -0.9, 0.1);
      c.fill();
      if (p.dry) {
        c.lineWidth = 0.035;
        c.beginPath();
        c.moveTo(0.13, -0.6);
        c.lineTo(0.1, -1.36);
        c.stroke();
        c.fillStyle = col ? "#8d1826" : p.cloth;
        c.beginPath();
        c.moveTo(-0.34, -1.1);
        c.quadraticCurveTo(-0.26, -1.42, 0.1, -1.43);
        c.quadraticCurveTo(0.46, -1.42, 0.54, -1.1);
        c.quadraticCurveTo(0.43, -1.16, 0.32, -1.1);
        c.quadraticCurveTo(0.21, -1.16, 0.1, -1.1);
        c.quadraticCurveTo(-0.01, -1.16, -0.12, -1.1);
        c.quadraticCurveTo(-0.23, -1.16, -0.34, -1.1);
        c.closePath();
        c.fill();
      }
      c.restore();
    },

    spot(p, b, y0) {
      if (p.mark) {
        const t = (this.clock || 0) * 0.16 + 0.6;
        const mid = b.portrait ? -0.13 : 0.06;
        const wide = b.portrait ? 0.2 : 0.27;
        return { x: b.fx + (mid + Math.sin(t) * wide) * b.S - b.px * 16, y: y0 + (b.bot - y0) * 0.09, dir: Math.sign(Math.cos(t)) || 1 };
      }
      const u = (((p.at + (this.clock || 0) * p.v) % 1) + 1) % 1;
      return { x: b.fx + (u - 0.5) * b.S * 2.5 - b.px * 16, y: y0 + (b.bot - y0) * (0.045 + p.lane * 0.045), dir: Math.sign(p.v) };
    },

    scene(c, now, b, hot) {
      const { w, h, fx: cx, top, bot, span, S, px, portrait } = b;
      const y0 = top + span * (b.portrait ? 0.76 : 0.72);

      c.fillStyle = linear(c, 0, top, 0, y0, [
        [0, "#07050c"],
        [0.4, "#150a20"],
        [0.75, "#3a1236"],
        [1, "#7a2140"],
      ]);
      c.fillRect(0, 0, w, y0 + 1);

      c.fillStyle = radial(c, cx + S * 0.1, y0, 0, S * 0.75, [
        [0, "rgba(255,96,96,0.34)"],
        [0.5, "rgba(190,40,90,0.14)"],
        [1, "rgba(120,20,80,0)"],
      ]);
      c.fillRect(0, 0, w, y0 + 1);

      for (const q of this.far) {
        const x = cx + q.x * S - px * 6;
        const H = q.h * S;
        c.fillStyle = q.cap > 0.5 ? "#4a1a47" : "#431743";
        c.fillRect(x, y0 - H, q.w * S, H + 2);
        if (q.cap > 0.6) c.fillRect(x + q.w * S * 0.35, y0 - H - S * 0.03, q.w * S * 0.3, S * 0.03);
        if (q.cap > 0.86) c.fillRect(x + q.w * S * 0.49, y0 - H - S * 0.08, 1.4, S * 0.06);
        this.windows(c, q, x, y0 - H, q.w * S, H, now, "255,176,120", "210,150,255");
      }
      c.fillStyle = linear(c, 0, y0 - S * 0.3, 0, y0, [
        [0, "rgba(90,24,70,0)"],
        [1, "rgba(150,40,80,0.35)"],
      ]);
      c.fillRect(0, y0 - S * 0.3, w, S * 0.3);

      this.mid.forEach((q, i) => {
        const x = cx + q.x * S - px * 12;
        const H = q.h * S;
        c.fillStyle = "#1a0b24";
        c.fillRect(x, y0 - H, q.w * S, H + 2);
        c.fillRect(x - S * 0.004, y0 - H - S * 0.008, q.w * S + S * 0.008, S * 0.012);
        if (i % 4 === 1) {
          const tx = x + q.w * S * 0.5;
          const ty = y0 - H - S * 0.008;
          const u = S * 0.03;
          c.fillRect(tx - u * 0.9, ty - u * 1.1, u * 0.14, u * 1.2);
          c.fillRect(tx + u * 0.76, ty - u * 1.1, u * 0.14, u * 1.2);
          c.fillRect(tx - u, ty - u * 2.5, u * 2, u * 1.5);
          poly(c, [tx - u * 1.1, ty - u * 2.45, tx, ty - u * 3.3, tx + u * 1.1, ty - u * 2.45]);
          c.fill();
        }
        this.windows(c, q, x, y0 - H, q.w * S, H, now, "255,190,112", "170,190,255");
      });

      const beat = (now / 2600) % 1;
      const glow = Math.sin(beat * Math.PI) ** 2;
      const side = Math.floor(now / 2600) % 2;
      c.globalCompositeOperation = "lighter";
      const sx = cx - S * 0.34 - px * 12;
      c.fillStyle = radial(c, sx, y0, 0, S * 0.3, [
        [0, side ? `rgba(60,120,255,${0.3 * glow})` : `rgba(255,50,60,${0.3 * glow})`],
        [1, "rgba(0,0,0,0)"],
      ]);
      c.fillRect(sx - S * 0.3, y0 - S * 0.3, S * 0.6, S * 0.6);
      c.globalCompositeOperation = "source-over";

      c.fillStyle = linear(c, 0, y0, 0, bot, [
        [0, "#2a1024"],
        [0.12, "#180b1c"],
        [0.6, "#0c0711"],
        [1, "#060408"],
      ]);
      c.fillRect(0, y0, w, h - y0);
      c.fillStyle = "rgba(255,150,150,0.16)";
      c.fillRect(0, y0 + (bot - y0) * 0.02, w, 1);
      c.fillStyle = "rgba(0,0,0,0.35)";
      c.fillRect(0, y0 + (bot - y0) * 0.165, w, Math.max(1.5, S * 0.004));

      const road = bot - y0;
      for (const q of this.smears) {
        const x = cx + q.x * S * 0.7 - px * 14 + Math.sin(now / 1400 + q.x * 9) * 1.5;
        c.fillStyle = linear(c, 0, y0 + road * 0.06, 0, y0 + road * (0.1 + q.l), [
          [0, `rgba(${q.warm ? "255,170,100" : "170,150,255"},${q.a})`],
          [1, "rgba(0,0,0,0)"],
        ]);
        c.fillRect(x, y0 + road * 0.06, q.w * S, road * q.l);
      }

      c.fillStyle = "rgba(230,220,255,0.075)";
      for (let i = -5; i <= 5; i++) {
        const a = cx - px * 20 + i * S * 0.1;
        const z = cx - px * 20 + i * S * 0.155;
        poly(c, [a - S * 0.022, y0 + road * 0.42, a + S * 0.022, y0 + road * 0.42, z + S * 0.036, y0 + road * 0.68, z - S * 0.036, y0 + road * 0.68]);
        c.fill();
      }

      const nx = cx + S * (portrait ? 0.185 : 0.148) - px * 14;
      const nh = S * 0.2;
      const nw = S * 0.05;
      const ny = y0 - S * 0.252;
      const buzz = Math.sin(now / 47) * Math.sin(now / 1300) > 0.93 || this.dark > 0 ? 0.35 : 1;
      c.globalCompositeOperation = "lighter";
      c.fillStyle = radial(c, nx, ny + nh / 2, 0, S * 0.26, [
        [0, `rgba(255,44,70,${0.42 * buzz})`],
        [1, "rgba(255,30,60,0)"],
      ]);
      c.fillRect(nx - S * 0.26, ny + nh / 2 - S * 0.26, S * 0.52, S * 0.52);
      for (let i = 0; i < 13; i++) {
        const yy = y0 + road * (0.08 + i * 0.052);
        const wob = Math.sin(now / 420 + i * 1.7) * S * 0.006;
        c.fillStyle = `rgba(255,46,70,${0.3 * buzz * (1 - i / 13)})`;
        c.fillRect(nx - nw * (0.6 + i * 0.05) + wob, yy, nw * (1.2 + i * 0.1), road * 0.03);
      }
      c.globalCompositeOperation = "source-over";
      c.fillStyle = "#12060e";
      c.fillRect(nx - nw / 2, ny, nw, nh);
      c.strokeStyle = `rgba(255,96,112,${0.95 * buzz})`;
      c.lineWidth = Math.max(1, S * 0.0026);
      c.strokeRect(nx - nw / 2, ny, nw, nh);
      c.fillStyle = `rgba(255,214,214,${buzz})`;
      c.shadowColor = "#ff2c46";
      c.shadowBlur = 12 * buzz;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `700 ${Math.round(nh * 0.145)}px Oswald, sans-serif`;
      "VELVET".split("").forEach((q, i) => c.fillText(q, nx, ny + nh * (0.112 + i * 0.156)));
      c.shadowBlur = 0;

      for (const p of this.walkers.slice().sort((a, q) => a.lane - q.lane)) {
        const at = this.spot(p, b, y0);
        const s = p.size * S * (1 + p.lane * 0.12);
        if (at.x < -S * 0.1 || at.x > w + S * 0.1) continue;
        c.globalAlpha = 0.24;
        c.fillStyle = "#000";
        c.beginPath();
        c.ellipse(at.x, at.y, s * 0.34, s * 0.05, 0, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
        if (hot && p.mark) {
          c.shadowColor = "#ff2c46";
          c.shadowBlur = 16;
          this.walker(c, at, s, p, now, "#ff4a5c");
          c.shadowBlur = 0;
        } else this.walker(c, at, s, p, now);
      }

      for (const [i, q] of this.edge.entries()) {
        const x = cx + q.x * S - px * 26;
        const H = y0 - top + S * 0.2;
        c.fillStyle = "#0a0510";
        c.fillRect(x, top - S * 0.2, q.w * S, H);
        this.windows(c, q, x, top - S * 0.2, q.w * S, H * 0.9, now, "255,186,110", "150,170,255");
        c.fillStyle = linear(c, i ? x : x + q.w * S, 0, i ? x + S * 0.05 : x + q.w * S - S * 0.05, 0, [
          [0, i ? "rgba(255,60,80,0.22)" : "rgba(90,130,255,0.2)"],
          [1, "rgba(0,0,0,0)"],
        ]);
        c.fillRect(x, top - S * 0.2, q.w * S, H);
      }

      if (portrait) return;
      const lx = cx - S * 0.2 - px * 22;
      const ly = y0 + road * 0.2;
      const lh = S * 0.36;
      c.strokeStyle = "#08040c";
      c.lineWidth = S * 0.0085;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(lx, ly);
      c.lineTo(lx, ly - lh);
      c.quadraticCurveTo(lx, ly - lh * 1.08, lx + S * 0.035, ly - lh * 1.08);
      c.stroke();
      c.fillStyle = "#08040c";
      c.fillRect(lx - S * 0.012, ly - S * 0.02, S * 0.024, S * 0.024);
      const hx = lx + S * 0.045;
      const hy = ly - lh * 1.05;
      c.globalCompositeOperation = "lighter";
      c.fillStyle = linear(c, 0, hy, 0, ly, [
        [0, "rgba(255,196,120,0.34)"],
        [1, "rgba(255,170,90,0)"],
      ]);
      poly(c, [hx - S * 0.014, hy, hx + S * 0.014, hy, hx + S * 0.15, ly, hx - S * 0.13, ly]);
      c.fill();
      c.fillStyle = radial(c, hx, hy, 0, S * 0.1, [
        [0, "rgba(255,224,170,0.95)"],
        [0.12, "rgba(255,190,110,0.6)"],
        [1, "rgba(255,160,80,0)"],
      ]);
      c.fillRect(hx - S * 0.1, hy - S * 0.1, S * 0.2, S * 0.2);
      c.save();
      c.translate(hx, ly);
      c.scale(1, 0.18);
      c.fillStyle = radial(c, 0, 0, 0, S * 0.17, [
        [0, "rgba(255,190,110,0.34)"],
        [1, "rgba(255,170,90,0)"],
      ]);
      disc(c, 0, 0, S * 0.17);
      c.fill();
      c.restore();
      c.globalCompositeOperation = "source-over";
    },

    hero(c, now, b) {
      const { fx: cx, top, bot, span, S, px } = b;
      const y0 = top + span * (b.portrait ? 0.76 : 0.72);
      const x = cx + S * (b.portrait ? -0.03 : -0.055) - px * 34;
      const y = y0 + (bot - y0) * (b.portrait ? 0.56 : 0.62);
      const H = S * (b.portrait ? 0.42 : 0.37);
      const sway = Math.sin(now / 2600) * 0.004;
      c.save();
      c.translate(x, y);
      c.scale(H, -H * 0.62);
      this.man(c);
      c.fillStyle = linear(c, 0, 0, 0, -1, [
        [0, "rgba(3,1,6,0.75)"],
        [1, "rgba(3,1,6,0)"],
      ]);
      c.fill();
      c.restore();
      for (const [dx, col] of [
        [-0.012, "rgba(255,62,84,0.95)"],
        [0.012, "rgba(88,150,255,0.85)"],
      ]) {
        c.save();
        c.translate(x + dx * H, y - H * 0.003);
        c.scale(H, H);
        c.rotate(sway);
        this.man(c);
        c.fillStyle = col;
        c.fill();
        c.restore();
      }
      c.save();
      c.translate(x, y);
      c.scale(H, H);
      c.rotate(sway);
      this.man(c);
      c.fillStyle = "#07040b";
      c.fill();
      c.restore();
    },

    rain(c, now, b) {
      const { w, h, bot, top, span, S, px } = b;
      const y0 = top + span * (b.portrait ? 0.76 : 0.72);
      c.lineWidth = 1;
      c.lineCap = "round";
      for (const d of this.drops) {
        const y = ((d.y + (now / 1000) * d.v) % 1.1) * h;
        const x = (((d.x - (y / h) * 0.05 - px * 0.01) % 1) + 1) % 1;
        c.strokeStyle = `rgba(196,206,255,${d.a})`;
        c.beginPath();
        c.moveTo(x * w, y);
        c.lineTo(x * w - d.l * h * 0.09, y + d.l * h);
        c.stroke();
      }
      for (const q of this.rings) {
        const t = (q.t + now / 900) % 1;
        const x = (q.x + Math.floor(q.t + now / 900) * 0.37) % 1;
        const deep = 0.2 + q.y * 0.8;
        c.strokeStyle = `rgba(210,200,255,${(1 - t) * 0.3})`;
        c.beginPath();
        c.ellipse(x * w, y0 + (bot - y0) * deep, t * S * 0.03 * deep, t * S * 0.008 * deep, 0, 0, TAU);
        c.stroke();
      }
    },

    draw(c, now, dt, b) {
      const { w, h, S } = b;
      this.clock = (this.clock || 0) + dt;
      this.kick = Math.max(0, this.kick - dt * 3.4);
      this.dark = Math.max(0, this.dark - dt);
      this.scene(c, now, b, false);
      this.hero(c, now, b);
      this.rain(c, now, b);

      const aim = this.aim;
      const y0 = b.top + b.span * (b.portrait ? 0.76 : 0.72);
      const mark = this.spot(this.walkers[4], b, y0);
      let tx = b.mx;
      let ty = b.my;
      if (!b.hover) {
        tx = mark.x + Math.sin(now / 900) * S * 0.012;
        ty = mark.y - S * 0.035 + Math.sin(now / 1300) * S * 0.008;
      }
      const want = b.on > 0.5 && !b.link ? 1 : 0;
      if (aim.on < 0.02) {
        aim.x = tx;
        aim.y = ty;
      }
      const pull = b.hover ? 0.3 : 0.08;
      aim.x = lerp(aim.x, tx, pull);
      aim.y = lerp(aim.y, ty, pull);
      aim.on = lerp(aim.on, want, 0.14);
      if (aim.on > 0.02) {
        const R = Math.min(S * 0.155, b.vw * 0.17) * (0.7 + 0.3 * aim.on);
        const ax = aim.x;
        const ay = aim.y - ease(this.kick) * S * 0.045;
        const zoom = 1.9;
        c.globalAlpha = aim.on;
        c.fillStyle = "rgba(3,1,7,0.16)";
        c.beginPath();
        c.rect(0, 0, w, h);
        c.arc(ax, ay, R, 0, TAU, true);
        c.fill();
        c.save();
        disc(c, ax, ay, R);
        c.clip();
        c.translate(ax, ay);
        c.scale(zoom, zoom);
        c.translate(-ax, -ay);
        this.scene(c, now, b, true);
        c.restore();
        c.globalCompositeOperation = "lighter";
        c.fillStyle = radial(c, ax, ay, 0, R, [
          [0, "rgba(255,120,150,0.13)"],
          [0.8, "rgba(120,60,140,0.08)"],
          [1, "rgba(0,0,0,0)"],
        ]);
        disc(c, ax, ay, R);
        c.fill();
        c.globalCompositeOperation = "source-over";
        c.strokeStyle = "#050308";
        c.lineWidth = R * 0.075;
        disc(c, ax, ay, R);
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.2)";
        c.lineWidth = 1;
        disc(c, ax, ay, R * 1.04);
        c.stroke();
        c.strokeStyle = "rgba(6,3,9,0.9)";
        c.lineWidth = 1.3;
        c.beginPath();
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          c.moveTo(ax + dx * R * 0.14, ay + dy * R * 0.14);
          c.lineTo(ax + dx * R * 0.96, ay + dy * R * 0.96);
        }
        c.stroke();
        c.fillStyle = "#ff3246";
        disc(c, ax, ay, 2.2);
        c.fill();
        if (this.kick > 0) {
          c.fillStyle = `rgba(255,236,220,${this.kick * 0.22})`;
          disc(c, ax, ay, R);
          c.fill();
        }
        c.globalAlpha = 1;
      }

      for (const p of this.puddles) {
        p.t += dt;
        c.strokeStyle = `rgba(255,120,130,${Math.max(0, 1 - p.t / 0.9) * 0.6})`;
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(p.x, p.y, p.t * S * 0.16, p.t * S * 0.05, 0, 0, TAU);
        c.stroke();
      }
      this.puddles = this.puddles.filter((p) => p.t < 0.9);
    },
  };

  const orbit = {
    warp: 0,
    warpTo: 0,
    u: 0.15,
    globe: null,
    seen: 0,

    build(b) {
      const r = rng(2049);
      this.stars = Array.from({ length: Math.round((b.w * b.h) / 2600) }, () => ({ x: r(), y: r(), l: 1 + Math.floor(r() * 3), a: 0.25 + r() * 0.75, p: r() * TAU, h: r() }));
      this.size = b.S;
      this.trail = [];
      this.pings = [];
      this.ret = { x: -999, y: -999 };
    },

    *surface(R) {
      const cv = document.createElement("canvas");
      const side = R * 2;
      cv.width = cv.height = side;
      const c = cv.getContext("2d");
      const img = c.createImageData(side, side);
      const v = new Float32Array(side * side);
      const n = lattice(404);
      const r = rng(88);
      for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
          const x = (i + 0.5) / R - 1;
          const y = (j + 0.5) / R - 1;
          const rr = x * x + y * y;
          if (rr > 1 || rr < 0.09 || y > 0.72) continue;
          const z = Math.sqrt(1 - rr);
          const wx = (n(x * 2.2 + 9, y * 2.2 + 9, z * 2.2) - 0.5) * 0.55;
          const wy = (n(x * 2.2 + 4, y * 2.2 + 7, z * 2.2) - 0.5) * 0.55;
          let f = 2.6;
          let amp = 0.5;
          let q = 0;
          for (let k = 0; k < 5; k++) {
            q += amp * n((x + wx) * f + 20, (y + wy) * f + 20, z * f + 20);
            f *= 2.1;
            amp *= 0.5;
          }
          q = clamp((q - 0.22) * 1.75, 0, 1);
          const crack = Math.abs(n((x + wx) * 5 + 40, (y + wy) * 5 + 40, z * 5 + 40) - 0.5);
          if (crack < 0.03) q *= 0.55 + (crack / 0.03) * 0.45;
          v[j * side + i] = q;
        }
        yield;
      }
      for (let k = 0; k < 46; k++) {
        const a = r() * TAU;
        const m = 0.3 + Math.pow(r(), 0.6) * 0.68;
        const x0 = Math.cos(a) * m;
        const y0 = Math.sin(a) * m;
        const z0 = Math.sqrt(1 - m * m);
        const size = 0.018 + r() * r() * 0.085;
        const reach = Math.ceil(size * 1.3 * R);
        const ci = Math.round((x0 + 1) * R);
        const cj = Math.round((y0 + 1) * R);
        for (let j = Math.max(0, cj - reach); j < Math.min(side, cj + reach); j++) {
          for (let i = Math.max(0, ci - reach); i < Math.min(side, ci + reach); i++) {
            const x = (i + 0.5) / R - 1;
            const y = (j + 0.5) / R - 1;
            const rr = x * x + y * y;
            if (rr > 1) continue;
            const dx = x - x0;
            const dy = y - y0;
            const d = Math.hypot(dx, dy, Math.sqrt(1 - rr) - z0) / size;
            if (d > 1.25) continue;
            const at = j * side + i;
            const lean = (dx + dy) / size;
            if (d < 0.86) v[at] = clamp(v[at] * 0.72 - 0.05 + lean * 0.09, 0, 1);
            else v[at] = clamp(v[at] - lean * 0.26 * Math.min(1, (1.25 - d) * 5), 0, 1);
          }
        }
        yield;
      }
      const ramp = [
        [58, 22, 13],
        [122, 50, 26],
        [186, 92, 48],
        [226, 142, 84],
        [246, 190, 134],
      ];
      const d = img.data;
      for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
          const at = j * side + i;
          if (!v[at]) continue;
          const t = Math.min(0.9999, v[at]) * 4;
          const lo = ramp[Math.floor(t)];
          const hi = ramp[Math.floor(t) + 1];
          const m = t - Math.floor(t);
          d[at * 4] = lerp(lo[0], hi[0], m);
          d[at * 4 + 1] = lerp(lo[1], hi[1], m);
          d[at * 4 + 2] = lerp(lo[2], hi[2], m);
          d[at * 4 + 3] = 255;
        }
        if (j % 8 === 0) yield;
      }
      c.putImageData(img, 0, 0);
      this.globe = cv;
    },

    grow(budget) {
      if (!this.job) this.job = this.surface(clamp(Math.round(this.size * 0.62), 220, 460));
      const start = performance.now();
      while (!this.job.next().done) if (performance.now() - start > budget) return;
    },

    press(x, y) {
      this.pings.push({ x, y, t: 0 });
    },

    path(u, b) {
      const { fx: cx, top, span, S } = b;
      if (b.portrait) {
        const k = clamp((u + 0.2) / 1.4, 0, 1);
        const m = 1 - k;
        return [cx + S * (-0.3 * m * m * m - 0.2 * 3 * m * m * k - 0.04 * 3 * m * k * k + 0.46 * k * k * k), top + span * (0.86 * m * m * m + 0.5 * 3 * m * m * k + 0.3 * 3 * m * k * k - 0.12 * k * k * k)];
      }
      return [cx - S * 0.8 + u * S * 1.6, top + span * 0.71 - Math.sin(clamp(u, 0, 1) * Math.PI * 0.85) * span * 0.17 - u * span * 0.05];
    },

    ship(c, dt, b, cx) {
      this.u += dt * (0.05 + this.warp * 0.16);
      if (this.u > 1.2) {
        this.u = -0.2;
        this.trail = [];
      }
      const [sx, sy] = this.path(this.u, b);
      const [nx, ny] = this.path(this.u + 0.01, b);
      const ang = Math.atan2(ny - sy, nx - sx);
      const q = b.S * 0.031;
      this.trail.push({ x: sx - Math.cos(ang) * q * 1.1 - cx, y: sy - Math.sin(ang) * q * 1.1, life: 1 });
      c.globalCompositeOperation = "lighter";
      for (const t of this.trail) {
        t.life -= dt * 0.55;
        if (t.life <= 0) continue;
        c.fillStyle = `rgba(${Math.round(120 + t.life * 135)},${Math.round(190 + t.life * 50)},255,${t.life * 0.5})`;
        disc(c, t.x + cx, t.y, q * 0.34 * t.life + 0.5);
        c.fill();
      }
      this.trail = this.trail.filter((t) => t.life > 0);
      const fx = sx - Math.cos(ang) * q;
      const fy = sy - Math.sin(ang) * q;
      c.fillStyle = radial(c, fx, fy, 0, q * (2.4 + this.warp * 2), [
        [0, "rgba(190,240,255,0.95)"],
        [0.3, "rgba(90,190,255,0.4)"],
        [1, "rgba(90,190,255,0)"],
      ]);
      disc(c, fx, fy, q * 4.5);
      c.fill();
      c.globalCompositeOperation = "source-over";
      c.save();
      c.translate(sx, sy);
      c.rotate(ang);
      c.scale(q, q);
      c.fillStyle = "#0b1118";
      poly(c, [1.5, 0, 0.5, -0.3, -0.2, -0.36, -0.7, -0.95, -1.05, -0.95, -0.85, -0.32, -1.1, -0.26, -1.1, 0.26, -0.85, 0.32, -1.05, 0.95, -0.7, 0.95, -0.2, 0.36, 0.5, 0.3]);
      c.fill();
      c.strokeStyle = "rgba(170,226,255,0.85)";
      c.lineWidth = 0.07;
      c.stroke();
      c.fillStyle = "rgba(150,230,255,0.9)";
      poly(c, [1, 0, 0.5, -0.14, 0.5, 0.14]);
      c.fill();
      c.restore();
    },

    draw(c, now, dt, b) {
      const { w, h, fx: cx, top, bot, span, S, px, py, portrait } = b;
      const cy = top + span * 0.5;
      this.warp = lerp(this.warp, this.warpTo, 0.06);
      const warp = this.warp;
      if (!this.globe) this.grow(dt ? 7 : 1e9);

      c.fillStyle = linear(c, 0, top, w, bot, [
        [0, "#02040a"],
        [0.55, "#06101f"],
        [1, "#0a1a2e"],
      ]);
      c.fillRect(0, 0, w, h);

      const cloud = (x, y, r, col) => {
        c.fillStyle = radial(c, x, y, 0, r, [
          [0, col],
          [1, "rgba(0,0,0,0)"],
        ]);
        c.fillRect(x - r, y - r, r * 2, r * 2);
      };
      cloud(cx - S * 0.24 - px * 10, cy - span * 0.32 - py * 8, S * 0.66, "rgba(36,96,150,0.30)");
      cloud(cx + S * 0.34 - px * 14, cy - span * 0.1 - py * 10, S * 0.56, "rgba(86,44,140,0.24)");
      cloud(cx - S * 0.06 - px * 6, cy + span * 0.1, S * 0.4, "rgba(20,120,130,0.14)");

      c.lineCap = "round";
      for (const s of this.stars) {
        const x = s.x * w - px * s.l * 9;
        const y = s.y * h - py * s.l * 6;
        const a = s.a * (0.6 + 0.4 * Math.sin(now / (700 + s.h * 900) + s.p)) * (0.45 + s.l * 0.2);
        const col = s.h > 0.86 ? "255,214,170" : s.h < 0.2 ? "160,210,255" : "235,244,255";
        if (warp > 0.02) {
          const dx = x - cx;
          const dy = y - cy;
          const d = Math.hypot(dx, dy) || 1;
          const len = warp * (10 + s.l * 26) * (d / (S * 0.6) + 0.2);
          c.strokeStyle = `rgba(${col},${a})`;
          c.lineWidth = 0.6 + s.l * 0.35;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + (dx / d) * len, y + (dy / d) * len);
          c.stroke();
        } else {
          const r = 0.5 + s.l * 0.42;
          c.fillStyle = `rgba(${col},${a})`;
          c.fillRect(x - r / 2, y - r / 2, r, r);
          if (s.l === 3 && s.h > 0.9) {
            c.fillRect(x - 3, y - 0.3, 6, 0.6);
            c.fillRect(x - 0.3, y - 3, 0.6, 6);
          }
        }
      }

      if (portrait) this.ship(c, dt, b, cx);

      const R = S * (portrait ? 0.9 : 0.8);
      const gx = cx + S * (portrait ? 0.1 : 0.13) - px * 26;
      const gy = top + span * (portrait ? 0.6 : 0.66) + R - py * 16;
      c.fillStyle = radial(c, gx, gy, R * 0.97, R * 1.13, [
        [0, "rgba(120,210,255,0.5)"],
        [0.35, "rgba(70,150,255,0.16)"],
        [1, "rgba(70,150,255,0)"],
      ]);
      disc(c, gx, gy, R * 1.13);
      c.fill();
      c.save();
      disc(c, gx, gy, R);
      c.clip();
      c.fillStyle = "#b8622f";
      c.fillRect(gx - R, gy - R, R * 2, R * 2);
      if (this.globe) {
        this.seen = dt ? Math.min(1, this.seen + dt * 1.6) : 1;
        c.save();
        c.globalAlpha = this.seen;
        c.translate(gx, gy);
        c.rotate(Math.sin(now / 50000) * 0.6 - 0.35);
        c.drawImage(this.globe, -R, -R, R * 2, R * 2);
        c.restore();
      }
      let g = c.createRadialGradient(gx - R * 0.42, gy - R * 0.72, 0, gx - R * 0.3, gy - R * 0.5, R * 0.95);
      g.addColorStop(0, "rgba(255,206,150,0.34)");
      g.addColorStop(1, "rgba(255,180,120,0)");
      c.fillStyle = g;
      c.fillRect(gx - R, gy - R, R * 2, R * 2);
      g = c.createRadialGradient(gx - R * 0.5, gy - R * 0.75, R * 0.5, gx - R * 0.3, gy - R * 0.5, R * 1.5);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.55, "rgba(2,3,8,0.25)");
      g.addColorStop(1, "rgba(2,3,8,0.96)");
      c.fillStyle = g;
      c.fillRect(gx - R, gy - R, R * 2, R * 2);
      c.restore();
      c.strokeStyle = "rgba(190,236,255,0.8)";
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(gx, gy, R, Math.PI * 1.08, Math.PI * 1.62);
      c.stroke();

      const mr = S * 0.036;
      const lx = cx + S * (portrait ? -0.02 : 0.17) - px * 34;
      const ly = top + span * (portrait ? 0.27 : 0.17) - py * 20;
      g = c.createRadialGradient(lx - mr * 0.4, ly - mr * 0.4, mr * 0.1, lx, ly, mr);
      g.addColorStop(0, "#e6e9ee");
      g.addColorStop(0.7, "#8d939e");
      g.addColorStop(1, "#242830");
      c.fillStyle = g;
      disc(c, lx, ly, mr);
      c.fill();
      c.fillStyle = "rgba(40,44,54,0.45)";
      for (const [dx, dy, q] of [
        [-0.25, 0.1, 0.2],
        [0.3, -0.2, 0.13],
        [0.1, 0.42, 0.11],
      ]) {
        disc(c, lx + dx * mr, ly + dy * mr, q * mr);
        c.fill();
      }

      const ea = R * 1.02;
      const eb = R * 0.2;
      c.save();
      c.translate(gx - R * 0.1, gy - R * 0.86);
      c.rotate(-0.2);
      c.strokeStyle = "rgba(130,220,255,0.26)";
      c.lineWidth = 1;
      c.setLineDash([2, 7]);
      c.beginPath();
      c.ellipse(0, 0, ea, eb, 0, Math.PI, TAU);
      c.stroke();
      c.setLineDash([]);
      const ma = Math.PI * 1.5 + Math.sin(now / 7000) * 0.5;
      const bx = Math.cos(ma) * ea;
      const by = Math.sin(ma) * eb;
      const pulse = (now / 1400) % 1;
      c.strokeStyle = `rgba(143,227,255,${0.8 * (1 - pulse)})`;
      disc(c, bx, by, 4 + pulse * 16);
      c.stroke();
      c.fillStyle = "#bff0ff";
      disc(c, bx, by, 2.6);
      c.fill();
      c.restore();

      if (!portrait) this.ship(c, dt, b, cx);

      for (const p of this.pings) {
        p.t += dt;
        for (let k = 0; k < 3; k++) {
          const t = p.t - k * 0.18;
          if (t <= 0 || t > 1.3) continue;
          c.strokeStyle = `rgba(143,227,255,${(1 - t / 1.3) * 0.7})`;
          c.lineWidth = 1.2;
          disc(c, p.x, p.y, t * S * 0.26);
          c.stroke();
        }
      }
      this.pings = this.pings.filter((p) => p.t < 1.9);

      const ret = this.ret;
      if (b.hover && !b.link) {
        ret.x = lerp(ret.x, b.mx, 0.2);
        ret.y = lerp(ret.y, b.my, 0.2);
        c.strokeStyle = "rgba(143,227,255,0.9)";
        c.lineWidth = 1.2;
        disc(c, b.mx, b.my, 3);
        c.stroke();
        c.strokeStyle = "rgba(143,227,255,0.55)";
        c.save();
        c.translate(ret.x, ret.y);
        c.rotate(now / 2600);
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.arc(0, 0, 17, (k * Math.PI) / 2 + 0.25, (k * Math.PI) / 2 + Math.PI / 2 - 0.25);
          c.stroke();
        }
        c.restore();
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          c.beginPath();
          c.moveTo(ret.x + dx * 23, ret.y + dy * 23);
          c.lineTo(ret.x + dx * 30, ret.y + dy * 30);
          c.stroke();
        }
      } else {
        ret.x = b.mx;
        ret.y = b.my;
      }

      const sc = top + ((now / 9000) % 1) * (span + 200) - 100;
      c.fillStyle = linear(c, 0, sc - 46, 0, sc + 46, [
        [0, "rgba(143,227,255,0)"],
        [0.5, "rgba(143,227,255,0.06)"],
        [1, "rgba(143,227,255,0)"],
      ]);
      c.fillRect(0, sc - 46, w, 92);
    },
  };

  const field = {
    ball: null,
    wait: 0.4,
    cheer: 0,
    good: 0,
    lean: 0,

    build() {
      const r = rng(1967);
      this.fans = Array.from({ length: 1500 }, () => ({ x: (r() - 0.5) * 3.2, y: r(), k: r(), p: r() * TAU }));
      this.flashes = Array.from({ length: 34 }, () => ({ x: (r() - 0.5) * 2.6, y: 0.12 + r() * 0.8, t: r() * 6, gap: 2.5 + r() * 6 }));
      this.motes = Array.from({ length: 46 }, () => ({ x: r(), y: r(), r: 0.4 + r() * 1.3, a: 0.06 + r() * 0.26, v: 0.4 + r() * 0.9 }));
      this.paper = [];
      this.marks = [];
    },

    eye(b) {
      const yh = b.top + b.span * (b.portrait ? 0.6 : 0.635);
      return { yh, F: b.S * 1.06, e: 2.05, cx: b.fx - b.S * (b.portrait ? 0.07 : 0.055) - b.px * 20 };
    },

    at(o, x, y, z) {
      return [o.cx + (o.F * x) / z, o.yh + (o.F * (o.e - y)) / z];
    },

    throwTo(x, y, z, posts) {
      const time = posts ? 2.4 : clamp(0.75 + z / 30, 0.8, 2.3);
      this.lean = 1;
      this.ball = { x0: 0.72, y0: 2.05, z0: 5.6, x1: x, y1: y, z1: z, time, t: 0, posts, high: posts ? 8.6 : 1.6 + z * 0.13 };
    },

    press(x, y, b) {
      const o = this.eye(b);
      if (y < o.yh + b.S * 0.05) {
        this.cheer = 1;
        return;
      }
      const z = clamp((o.F * o.e) / (y - o.yh), 6, 47);
      const fx = clamp(((x - o.cx) * z) / o.F, -26, 26);
      this.throwTo(fx, 0.3, z, false);
    },

    rim(x) {
      return 1 - Math.min(1, (x * x) / 1.7);
    },

    player(c) {
      c.beginPath();
      c.moveTo(-0.2, 0);
      c.lineTo(-0.078, 0);
      c.quadraticCurveTo(-0.076, -0.03, -0.1, -0.045);
      c.quadraticCurveTo(-0.092, -0.12, -0.07, -0.17);
      c.quadraticCurveTo(-0.058, -0.22, -0.064, -0.25);
      c.quadraticCurveTo(-0.028, -0.34, -0.006, -0.42);
      c.lineTo(0.006, -0.42);
      c.quadraticCurveTo(0.028, -0.34, 0.064, -0.25);
      c.quadraticCurveTo(0.058, -0.22, 0.07, -0.17);
      c.quadraticCurveTo(0.092, -0.12, 0.1, -0.045);
      c.quadraticCurveTo(0.076, -0.03, 0.078, 0);
      c.lineTo(0.2, 0);
      c.quadraticCurveTo(0.196, -0.035, 0.158, -0.045);
      c.quadraticCurveTo(0.178, -0.13, 0.162, -0.2);
      c.quadraticCurveTo(0.152, -0.24, 0.156, -0.27);
      c.quadraticCurveTo(0.186, -0.37, 0.152, -0.475);
      c.lineTo(0.126, -0.53);
      c.quadraticCurveTo(0.136, -0.62, 0.164, -0.7);
      c.lineTo(0.204, -0.735);
      c.quadraticCurveTo(0.25, -0.78, 0.226, -0.83);
      c.quadraticCurveTo(0.18, -0.872, 0.066, -0.872);
      c.lineTo(-0.066, -0.872);
      c.quadraticCurveTo(-0.18, -0.872, -0.226, -0.83);
      c.quadraticCurveTo(-0.25, -0.78, -0.204, -0.735);
      c.lineTo(-0.164, -0.7);
      c.quadraticCurveTo(-0.136, -0.62, -0.126, -0.53);
      c.lineTo(-0.152, -0.475);
      c.quadraticCurveTo(-0.186, -0.37, -0.156, -0.27);
      c.quadraticCurveTo(-0.152, -0.24, -0.162, -0.2);
      c.quadraticCurveTo(-0.178, -0.13, -0.158, -0.045);
      c.quadraticCurveTo(-0.196, -0.035, -0.2, 0);
      c.closePath();
      c.moveTo(-0.19, -0.81);
      c.quadraticCurveTo(-0.25, -0.79, -0.256, -0.72);
      c.quadraticCurveTo(-0.29, -0.65, -0.288, -0.6);
      c.quadraticCurveTo(-0.268, -0.52, -0.226, -0.455);
      c.quadraticCurveTo(-0.196, -0.43, -0.178, -0.46);
      c.quadraticCurveTo(-0.18, -0.49, -0.2, -0.51);
      c.quadraticCurveTo(-0.226, -0.56, -0.224, -0.6);
      c.quadraticCurveTo(-0.2, -0.65, -0.184, -0.71);
      c.closePath();
      c.moveTo(0.19, -0.81);
      c.lineTo(0.184, -0.71);
      c.quadraticCurveTo(0.2, -0.65, 0.224, -0.6);
      c.quadraticCurveTo(0.226, -0.56, 0.2, -0.51);
      c.quadraticCurveTo(0.18, -0.49, 0.178, -0.46);
      c.quadraticCurveTo(0.196, -0.43, 0.226, -0.455);
      c.quadraticCurveTo(0.268, -0.52, 0.288, -0.6);
      c.quadraticCurveTo(0.29, -0.65, 0.256, -0.72);
      c.quadraticCurveTo(0.25, -0.79, 0.19, -0.81);
      c.closePath();
      c.moveTo(0.078, -0.86);
      c.quadraticCurveTo(0.09, -0.9, 0.086, -0.935);
      c.quadraticCurveTo(0.074, -1.012, 0, -1.014);
      c.quadraticCurveTo(-0.074, -1.012, -0.086, -0.935);
      c.quadraticCurveTo(-0.09, -0.9, -0.078, -0.86);
      c.closePath();
    },

    hero(c, now, b, o) {
      const z = 5.6;
      const H = (o.F * 1.98) / z;
      const [x, y] = this.at(o, 0.92, 0, z);
      const X = x - b.px * 14;
      const sway = Math.sin(now / 1900) * 0.004 + Math.sin(clamp(this.lean, 0, 1) * Math.PI) * 0.07;
      c.fillStyle = "rgba(0,0,0,0.45)";
      c.beginPath();
      c.ellipse(X, y, H * 0.3, H * 0.035, 0, 0, TAU);
      c.fill();
      for (const [dx, dy, col] of [
        [-0.0115, -0.004, "rgba(214,238,255,0.96)"],
        [0.0115, -0.004, "rgba(255,214,120,0.9)"],
        [0, 0, "#070b0f"],
      ]) {
        c.save();
        c.translate(X + dx * H, y + dy * H);
        c.scale(H, H);
        c.rotate(sway);
        this.player(c);
        c.fillStyle = col;
        c.fill();
        c.restore();
      }
      c.save();
      c.translate(X, y);
      c.rotate(sway);
      c.fillStyle = "rgba(255,212,92,0.92)";
      c.font = `400 ${Math.round(H * 0.2)}px Graduate, Rockwell, Georgia, serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("1", 0, -H * 0.675);
      c.fillStyle = "rgba(255,212,92,0.75)";
      c.fillRect(-H * 0.011, -H * 1.004, H * 0.022, H * 0.12);
      c.fillStyle = "rgba(255,212,92,0.5)";
      c.fillRect(-H * 0.125, -H * 0.53, H * 0.25, H * 0.008);
      if (!this.ball && this.wait < 1.6) {
        c.translate(H * 0.232, -H * 0.462);
        c.rotate(-0.5);
        this.leather(c, H * 0.15, 0.3);
      }
      c.restore();
    },

    leather(c, len, roll) {
      const L = len * 0.5;
      const T = len * 0.32;
      c.beginPath();
      c.moveTo(-L, 0);
      c.quadraticCurveTo(-L * 0.45, -T * 1.25, 0, -T);
      c.quadraticCurveTo(L * 0.45, -T * 1.25, L, 0);
      c.quadraticCurveTo(L * 0.45, T * 1.25, 0, T);
      c.quadraticCurveTo(-L * 0.45, T * 1.25, -L, 0);
      c.closePath();
      c.fillStyle = linear(c, 0, -T, 0, T, [
        [0, "#cf7643"],
        [0.5, "#8f4322"],
        [1, "#431c0e"],
      ]);
      c.fill();
      if (Math.abs(roll) > 0.86) return;
      c.strokeStyle = "rgba(255,250,240,0.92)";
      c.lineWidth = Math.max(0.7, len * 0.035);
      c.beginPath();
      c.moveTo(-L * 0.36, roll * T * 0.7);
      c.lineTo(L * 0.36, roll * T * 0.7);
      if (len > 13) {
        for (let i = -2; i <= 2; i++) {
          c.moveTo(i * L * 0.15, roll * T * 0.7 - T * 0.17);
          c.lineTo(i * L * 0.15, roll * T * 0.7 + T * 0.17);
        }
      }
      c.stroke();
    },

    draw(c, now, dt, b) {
      const { w, h, top, bot, span, S, px, py, portrait } = b;
      const o = this.eye(b);
      const { yh, F, e } = o;
      const cx = o.cx;
      const P = (x, y, z) => this.at(o, x, y, z);

      c.fillStyle = linear(c, 0, top, 0, yh, [
        [0, "#04070d"],
        [0.5, "#0a1723"],
        [1, "#1b3f48"],
      ]);
      c.fillRect(0, 0, w, h);

      const rise = S * 0.235;
      const roof = (x) => yh - rise * (0.62 + 0.55 * (1 - this.rim(x)));
      const foot = yh + (F * e) / 66;
      const ring = (k) => {
        for (let i = 0; i <= 40; i++) {
          const x = -1.6 + i * 0.08;
          const a = roof(x);
          c.lineTo(cx + x * S, a + (foot - a) * k);
        }
      };
      c.beginPath();
      c.moveTo(cx - S * 1.6, foot);
      ring(0);
      c.lineTo(cx + S * 1.6, foot);
      c.closePath();
      c.fillStyle = linear(c, 0, yh - rise, 0, foot, [
        [0, "#0b161c"],
        [0.45, "#1a363d"],
        [0.5, "#0a1519"],
        [1, "#1c3a3d"],
      ]);
      c.fill();

      const big = Math.max(1, S * 0.0031);
      this.cheer = Math.max(0, this.cheer - dt * 0.55);
      this.lean = Math.max(0, this.lean - dt * 1.7);
      for (const q of this.fans) {
        const x = cx + q.x * S * 0.86;
        if (x < -4 || x > w + 4) continue;
        const a = roof(q.x * 0.86) + S * 0.02;
        const y = a + (foot - S * 0.018 - a) * (q.y < 0.46 ? q.y * 0.9 : 0.5 + (q.y - 0.46) * 0.92);
        const hop = Math.max(0, Math.sin(now / 160 + q.p)) * this.cheer * S * 0.006;
        c.fillStyle = q.k < 0.42 ? `rgba(236,104,46,${0.3 + q.k * 0.7})` : q.k < 0.82 ? `rgba(220,232,238,${0.12 + (q.k - 0.4) * 0.7})` : "rgba(60,180,190,0.45)";
        c.fillRect(x, y - hop, big, big * 1.4);
      }
      c.strokeStyle = "#060d11";
      c.lineWidth = S * 0.014;
      c.beginPath();
      ring(0.47);
      c.stroke();
      c.strokeStyle = "rgba(255,206,90,0.7)";
      c.lineWidth = Math.max(1, S * 0.0024);
      c.beginPath();
      ring(0.47);
      c.stroke();

      c.globalCompositeOperation = "lighter";
      for (const q of this.flashes) {
        q.t -= dt * (1 + this.cheer * 9);
        if (q.t < 0) q.t = q.gap;
        if (q.t > 0.16) continue;
        const k = Math.sin((q.t / 0.16) * Math.PI);
        const x = cx + q.x * S * 0.8;
        const a = roof(q.x * 0.8);
        const y = a + (foot - a) * q.y;
        c.fillStyle = `rgba(235,246,255,${k * 0.85})`;
        disc(c, x, y, S * 0.0045);
        c.fill();
        c.fillStyle = `rgba(200,226,255,${k * 0.16})`;
        disc(c, x, y, S * 0.02);
        c.fill();
      }
      for (let i = 0; i <= 88; i++) {
        const x = -1.6 + i * (3.2 / 88);
        const X = cx + x * S;
        if (X < -20 || X > w + 20) continue;
        const Y = roof(x) - S * 0.004;
        c.fillStyle = "rgba(214,238,255,0.13)";
        disc(c, X, Y, S * 0.011);
        c.fill();
        c.fillStyle = "rgba(246,252,255,0.95)";
        disc(c, X, Y, S * 0.0032);
        c.fill();
      }

      const lamps = (portrait ? [0.23] : [-0.38, 0.48]).map((x) => [cx + x * S - px * 6, yh - S * (portrait ? 0.33 : 0.31) - py * 5]);
      for (const [bx, by] of lamps) {
        c.fillStyle = radial(c, bx, by, 0, S * 0.34, [
          [0, "rgba(214,238,255,0.5)"],
          [0.2, "rgba(160,206,240,0.2)"],
          [1, "rgba(120,180,230,0)"],
        ]);
        c.fillRect(bx - S * 0.34, by - S * 0.34, S * 0.68, S * 0.68);
      }
      c.globalCompositeOperation = "source-over";
      for (const [bx, by] of lamps) {
        c.fillStyle = "#070d13";
        c.fillRect(bx - S * 0.004, by, S * 0.008, S * 0.12);
        c.fillRect(bx - S * 0.056, by - S * 0.032, S * 0.112, S * 0.064);
        for (let i = 0; i < 5; i++) {
          for (let k = 0; k < 3; k++) {
            const X = bx + (i - 2) * S * 0.0212;
            const Y = by + (k - 1) * S * 0.02;
            c.fillStyle = "rgba(200,230,255,0.35)";
            disc(c, X, Y, S * 0.012);
            c.fill();
            c.fillStyle = "#fbfeff";
            disc(c, X, Y, S * 0.0064);
            c.fill();
          }
        }
      }

      const near = (F * e) / (h - yh + 40);
      const band = (z0, z1, col) => {
        const a = Math.max(z0, near);
        if (z1 <= a) return;
        const ya = yh + (F * e) / z1;
        c.fillStyle = col;
        c.fillRect(0, ya, w, yh + (F * e) / a - ya + 0.6);
      };
      band(near, 66, "#144227");
      for (let z = 0; z < 50; z += 5) band(z, z + 5, (z / 5) % 2 ? "#1d6338" : "#17532e");
      const quad = (x0, x1, z0, z1, col) => {
        const a = Math.max(z0, near);
        if (z1 <= a) return;
        poly(c, [...P(x0, 0, z1), ...P(x1, 0, z1), ...P(x1, 0, a), ...P(x0, 0, a)]);
        c.fillStyle = col;
        c.fill();
      };
      quad(-26.6, 26.6, 50, 60, "#c24a1e");
      const chalk = "rgba(238,246,240,0.85)";
      quad(-26.6, 26.6, 59.4, 60, chalk);
      quad(-26.6, 26.6, 49.7, 50.3, chalk);
      for (let z = 5; z < 50; z += 5) quad(-26.6, 26.6, z - 0.09, z + 0.09, "rgba(236,246,238,0.62)");
      for (const s of [-1, 1]) quad(s * 26.6 - 0.3, s * 26.6 + 0.3, near, 60, chalk);
      for (let z = 4; z < 50; z++) for (const x of [-3.1, 3.1]) quad(x - 0.32, x + 0.32, z - 0.05, z + 0.05, "rgba(236,246,238,0.5)");
      c.globalCompositeOperation = "lighter";
      quad(-26.6, 26.6, 11.86, 12.14, "rgba(60,140,255,0.9)");
      quad(-26.6, 26.6, 11.5, 12.5, "rgba(60,140,255,0.16)");
      quad(-26.6, 26.6, 21.8, 22.2, "rgba(255,206,60,0.9)");
      quad(-26.6, 26.6, 21.2, 22.8, "rgba(255,206,60,0.14)");
      c.save();
      c.translate(cx, yh + S * 0.13);
      c.scale(1, 0.42);
      c.fillStyle = radial(c, 0, 0, 0, S * 0.56, [
        [0, "rgba(190,255,214,0.24)"],
        [1, "rgba(120,220,170,0)"],
      ]);
      disc(c, 0, 0, S * 0.56);
      c.fill();
      c.restore();
      c.globalCompositeOperation = "source-over";
      c.fillStyle = linear(c, 0, yh + (bot - yh) * 0.3, 0, bot, [
        [0, "rgba(2,8,5,0)"],
        [1, "rgba(2,8,5,0.78)"],
      ]);
      c.fillRect(0, yh, w, h - yh);

      this.good = Math.max(0, this.good - dt * 0.7);
      const bar = 3.33;
      const tall = 10.4;
      const half = 3.08;
      const zp = 60;
      c.strokeStyle = "#ffd23c";
      c.lineCap = "round";
      c.shadowColor = "#ffd23c";
      c.shadowBlur = 4 + this.good * 22;
      c.lineWidth = Math.max(1.6, (F * 0.18) / zp);
      c.beginPath();
      c.moveTo(...P(0, 0, zp));
      c.lineTo(...P(0, bar, zp));
      c.moveTo(...P(-half, tall, zp));
      c.lineTo(...P(-half, bar, zp));
      c.lineTo(...P(half, bar, zp));
      c.lineTo(...P(half, tall, zp));
      c.stroke();
      c.shadowBlur = 0;

      if (b.hover && !b.link && b.my > yh + S * 0.05) {
        const z = clamp((F * e) / (b.my - yh), 6, 47);
        const x = ((b.mx - cx) * z) / F;
        const [X, Y] = P(x, 0, z);
        const breathe = 1 + Math.sin(now / 260) * 0.06;
        for (const [r, a] of [
          [1.5, 0.95],
          [0.8, 0.5],
        ]) {
          c.strokeStyle = `rgba(255,206,70,${a})`;
          c.lineWidth = 1.8;
          c.beginPath();
          c.ellipse(X, Y, ((F * r) / z) * breathe, Math.max(2, ((F * e * r) / (z * z)) * breathe), 0, 0, TAU);
          c.stroke();
        }
      }
      for (const m of this.marks) {
        m.t += dt;
        const [X, Y] = P(m.x, 0, m.z);
        const k = m.t / 0.7;
        c.strokeStyle = `rgba(255,236,170,${Math.max(0, 1 - k)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(X, Y, (F * (0.6 + k * 3)) / m.z, Math.max(1, (F * e * (0.6 + k * 3)) / (m.z * m.z)), 0, 0, TAU);
        c.stroke();
      }
      this.marks = this.marks.filter((m) => m.t < 0.7);

      if (!this.ball) {
        this.wait -= dt;
        if (this.wait <= 0) this.throwTo((Math.random() - 0.5) * 2.4, 6.9, 61, true);
      }
      this.flight(c, now, dt, o);

      for (const p of this.paper) {
        p.vy += dt * 0.11;
        p.vx *= 0.99;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.w * dt;
        p.life -= dt * 0.3;
        c.save();
        c.translate(cx + p.x * S, yh - S * 0.16 + p.y * S);
        c.rotate(p.r);
        c.globalAlpha = clamp(p.life * 2, 0, 1);
        c.fillStyle = p.col;
        c.fillRect(-p.s * S, (-p.s * S) / 3, p.s * S * 2, ((p.s * S) / 1.5) * Math.abs(Math.cos(p.r * 1.7)) + 0.6);
        c.restore();
      }
      this.paper = this.paper.filter((p) => p.life > 0);

      this.hero(c, now, b, o);

      for (const m of this.motes) {
        const x = (((m.x + (now / 60000) * m.v - px * 0.01) % 1) + 1) % 1;
        const y = (m.y + (now / 42000) * m.v) % 1;
        c.fillStyle = `rgba(226,242,255,${m.a})`;
        disc(c, x * w, y * h, m.r);
        c.fill();
      }
    },

    flight(c, now, dt, o) {
      const q = this.ball;
      if (!q) return;
      const { F, e } = o;
      q.t += dt / q.time;
      if (q.t >= 1) {
        if (q.posts) {
          this.good = 1;
          this.cheer = 1;
          if (this.onGood) this.onGood();
          for (let i = 0; i < 70; i++) {
            const a = Math.random() * TAU;
            const v = 0.05 + Math.random() * 0.22;
            this.paper.push({
              x: (Math.random() - 0.5) * 0.9,
              y: -0.02 - Math.random() * 0.1,
              vx: Math.cos(a) * v * 0.6,
              vy: -0.03 - Math.random() * 0.1,
              s: 0.0035 + Math.random() * 0.0045,
              r: a,
              w: (Math.random() - 0.5) * 9,
              col: ["#ff7a2e", "#ffffff", "#ffd23c", "#3fb7bd"][i % 4],
              life: 1,
            });
          }
        } else this.marks.push({ x: q.x1, z: q.z1, t: 0 });
        this.ball = null;
        this.wait = q.posts ? 3.4 : 2.4;
        return;
      }
      const spot = (u) => {
        const z = 1 / lerp(1 / q.z0, 1 / q.z1, 1 - Math.pow(1 - u, 1.9));
        const k = (z - q.z0) / (q.z1 - q.z0);
        return [lerp(q.x0, q.x1, k), lerp(q.y0, q.y1, k) + 4 * q.high * k * (1 - k), z];
      };
      const [x, y, z] = spot(q.t);
      const [X, Y] = this.at(o, x, y, z);
      const [X2, Y2] = this.at(o, ...spot(Math.min(1, q.t + 0.015)));
      const len = Math.max(6, (F * 0.31) / z);
      const [GX, GY] = this.at(o, x, 0, z);
      c.fillStyle = `rgba(0,0,0,${0.35 * (1 - Math.min(0.7, y / 16))})`;
      c.beginPath();
      c.ellipse(GX, GY, len * 0.5, Math.max(1, (len * 0.5 * e) / z), 0, 0, TAU);
      c.fill();
      c.save();
      c.translate(X, Y);
      c.rotate(Math.atan2(Y2 - Y, X2 - X || 0.001));
      c.fillStyle = linear(c, -len * 4, 0, 0, 0, [
        [0, "rgba(255,255,255,0)"],
        [1, "rgba(255,250,240,0.34)"],
      ]);
      poly(c, [-len * 4, 0, 0, -len * 0.26, 0, len * 0.26]);
      c.fill();
      this.leather(c, len, Math.cos(now / 62) > -0.2 ? Math.sin(now / 62) : 1);
      c.restore();
    },
  };

  return { west, city, orbit, field };
})();
