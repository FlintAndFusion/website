(() => {
  const $ = (id) => document.getElementById(id);
  const mark = $("mark");
  const stage = $("stage");
  const soundBtn = $("sound");
  const seams = [...document.querySelectorAll(".seam")];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const lerp = (a, b, t) => a + (b - a) * t;

  const { orbit, field } = window.WORLDS;
  const sides = ["city", "orbit", "field"].map((id, i) => ({
    id,
    i,
    art: window.WORLDS[id],
    el: $(id),
    cv: $(`cv-${id}`),
    c: $(`cv-${id}`).getContext("2d"),
    copy: $(`copy-${id}`),
    link: $(`t-${id}`),
    on: 0,
    late: 0,
    box: {},
  }));

  const view = { W: 0, H: 0, portrait: false, cut: [0, 0.33, 0.67, 1], aim: [0, 0.33, 0.67, 1], side: -1, mx: 0, my: 0, px: 0, py: 0, cx: -999, cy: -999, link: false };
  let dpr = 1;

  const slant = () => (view.portrait ? 0.026 : 0.042);
  const size = () => (view.portrait ? view.H : view.W);

  function cuts(f) {
    const rest = view.portrait ? [0.335, 0.305, 0.36] : [1 / 3, 1 / 3, 1 / 3];
    const open = view.portrait ? 0.46 : 0.46;
    const out = [0];
    rest.forEach((r, i) => out.push(out[i] + (f < 0 ? r : i === f ? open : (r * (1 - open)) / (1 - rest[f]))));
    out[3] = 1;
    return out;
  }

  function edge(k, t) {
    if (k === 0) return 0;
    if (k === 3) return size();
    return (view.cut[k] + slant() * (1 - 2 * t)) * size();
  }

  function sideAt(x, y) {
    const main = view.portrait ? y : x;
    const t = view.portrait ? x / view.W : y / view.H;
    for (let k = 1; k < 3; k++) if (main < edge(k, t)) return k - 1;
    return 2;
  }

  function measure() {
    for (const s of sides) {
      s.nw = s.copy.offsetWidth;
      s.nh = s.copy.offsetHeight;
      s.tag = s.copy.lastElementChild.previousElementSibling.offsetHeight;
    }
  }

  function layout() {
    const { W, H, portrait } = view;
    const k = slant();
    sides.forEach((s, i) => {
      const a = edge(i, 0);
      const b = edge(i + 1, 0);
      const c = edge(i + 1, 1);
      const d = edge(i, 1);
      s.el.style.clipPath = portrait ? `polygon(0 ${a}px, ${W}px ${d}px, ${W}px ${c}px, 0 ${b}px)` : `polygon(${a}px 0, ${b}px 0, ${c}px ${H}px, ${d}px ${H}px)`;

      const cue = 64 * s.on;
      let x;
      let y;
      let z;
      if (portrait) {
        const from = edge(i, 0.32) + (i === 0 ? Math.max(30, H * 0.045) : 0);
        const to = edge(i + 1, 0.32) - (i === 2 ? 74 : 0);
        const room = to - from - k * H * 0.6;
        z = Math.min(1.1, (W * 0.6) / s.nw, (room * 0.86) / (s.nh + cue));
        x = Math.max(18, W * 0.055);
        y = (from + to) / 2 - (cue * z) / 2;
      } else {
        const at = 0.34;
        const from = edge(i, at);
        const to = edge(i + 1, at);
        const lean = 2 * k * W * 0.2;
        z = Math.min(1, ((to - from - lean) * 0.92) / s.nw, (H * (0.27 + 0.12 * s.on)) / (s.nh + cue));
        x = (from + to) / 2;
        y = H * at - (cue * z) / 2;
      }
      s.copy.style.transform = `translate(${x}px, ${y}px) translate(${portrait ? 0 : -50}%, -50%) scale(${z})`;
    });

    seams.forEach((el, i) => {
      const at = view.cut[i + 1] * size();
      const cross = portrait ? W : H;
      const len = Math.hypot(cross, 2 * k * size());
      el.style.height = `${len}px`;
      el.style.transform = portrait
        ? `translate(${W / 2}px, ${at - len / 2}px) rotate(${Math.atan2(-2 * k * H, W) - Math.PI / 2}rad)`
        : `translate(${at}px, ${H / 2 - len / 2}px) rotate(${Math.atan2(2 * k * W, H)}rad)`;
    });
  }

  function boxOf(s) {
    const { W, H, portrait, cut } = view;
    const b = s.box;
    b.w = s.w;
    b.h = s.h;
    b.portrait = portrait;
    if (portrait) {
      const spill = slant() * H * 0.6;
      b.top = cut[s.i] * H - s.y - (s.i ? spill : 0);
      b.bot = cut[s.i + 1] * H - s.y + (s.i < 2 ? spill : 0);
      b.cx = W / 2;
      b.fx = W * 0.77;
      b.vw = W;
      b.span = b.bot - b.top;
      b.S = Math.min(W, b.span * 1.55);
    } else {
      const from = edge(s.i, 0.7);
      const to = edge(s.i + 1, 0.7);
      b.top = 0;
      b.bot = H;
      b.cx = (from + to) / 2 - s.x;
      b.fx = b.cx;
      b.vw = to - from;
      b.span = H;
      b.S = Math.min(H, W * 0.475);
    }
    b.on = s.on;
    b.px = view.px;
    b.py = view.py;
    b.hover = view.side === s.i && view.cx > -100;
    b.link = view.link;
    b.mx = view.cx - s.x;
    b.my = view.cy - s.y;
    return b;
  }

  function resize() {
    const W = (view.W = window.innerWidth);
    const H = (view.H = window.innerHeight);
    view.portrait = H > W * 1.05;
    dpr = Math.min(window.devicePixelRatio || 1, W * H < 600000 ? 2 : 1.5);
    document.body.classList.toggle("tall", view.portrait);
    view.aim = cuts(view.side);
    view.cut = view.aim.slice();

    const k = slant();
    const states = [-1, 0, 1, 2].map(cuts);
    sides.forEach((s, i) => {
      const lo = i === 0 ? 0 : Math.min(...states.map((q) => q[i])) - k;
      const hi = i === 2 ? 1 : Math.max(...states.map((q) => q[i + 1])) + k;
      const from = Math.max(0, Math.floor(lo * size()) - 2);
      const to = Math.min(size(), Math.ceil(hi * size()) + 2);
      s.x = view.portrait ? 0 : from;
      s.y = view.portrait ? from : 0;
      s.w = view.portrait ? W : to - from;
      s.h = view.portrait ? to - from : H;
      s.cv.style.cssText = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px`;
      s.cv.width = Math.round(s.w * dpr);
      s.cv.height = Math.round(s.h * dpr);
      s.c.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.art.build(boxOf(s));
    });
    measure();
    layout();
    if (reduced) paint(0, 0);
  }

  function setFocus(i) {
    if (view.side === i) return;
    view.side = i;
    view.aim = cuts(i);
    sides.forEach((s) => s.el.classList.toggle("on", s.i === i));
    document.body.classList.toggle("lean", i >= 0);
    applyMix();
    if (reduced) {
      view.cut = view.aim.slice();
      sides.forEach((s) => (s.on = s.i === i ? 1 : 0));
      layout();
      paint(0, 0);
    }
  }

  stage.addEventListener("pointermove", (e) => {
    view.cx = e.clientX;
    view.cy = e.clientY;
    view.mx = (e.clientX / view.W) * 2 - 1;
    view.my = (e.clientY / view.H) * 2 - 1;
    view.link = !!(e.target.closest && e.target.closest("a"));
    if (e.pointerType !== "touch") setFocus(sideAt(e.clientX, e.clientY));
  });
  const letGo = (e) => {
    view.cx = view.cy = -999;
    view.link = false;
    if (e.pointerType !== "touch") setFocus(-1);
  };
  stage.addEventListener("pointerleave", letGo);
  stage.addEventListener("pointercancel", letGo);
  stage.addEventListener("pointerdown", (e) => {
    const i = sideAt(e.clientX, e.clientY);
    if (e.pointerType === "touch") {
      view.cx = e.clientX;
      view.cy = e.clientY;
      setFocus(i);
    }
    if (e.target.closest && e.target.closest("a")) return;
    const s = sides[i];
    s.art.press(e.clientX - s.x, e.clientY - s.y, boxOf(s));
    [sfx.thud, sfx.ping, sfx.kick][i]();
  });

  sides.forEach((s) => s.link.addEventListener("focus", () => setFocus(s.i)));
  for (const ev of ["pointerenter", "focus"]) $("t-orbit").addEventListener(ev, () => (orbit.warpTo = 1));
  for (const ev of ["pointerleave", "blur"]) $("t-orbit").addEventListener(ev, () => (orbit.warpTo = 0));

  let last = 0;
  let tick = 0;
  let slow = 0;
  let halves = false;

  function draw(s, now, dt) {
    const { W, H, portrait } = view;
    const from = Math.min(edge(s.i, 0), edge(s.i, 1)) - 3;
    const to = Math.max(edge(s.i + 1, 0), edge(s.i + 1, 1)) + 3;
    s.c.save();
    s.c.beginPath();
    if (portrait) s.c.rect(0, from - s.y, W, to - from);
    else s.c.rect(from - s.x, 0, to - from, H);
    s.c.clip();
    s.art.draw(s.c, now, dt + s.late, boxOf(s));
    s.c.restore();
    s.late = 0;
  }

  function paint(now, dt) {
    for (const s of sides) draw(s, now, dt);
  }

  function frame(now) {
    const gap = now - last || 16;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    tick++;
    view.px = lerp(view.px, view.mx, 0.06);
    view.py = lerp(view.py, view.my, 0.06);

    const pull = 1 - Math.pow(0.925, dt * 60);
    let moving = false;
    for (let k = 1; k < 3; k++) {
      const d = view.aim[k] - view.cut[k];
      if (Math.abs(d) > 0.0003) {
        view.cut[k] += d * pull;
        moving = true;
      }
    }
    for (const s of sides) {
      const d = (view.side === s.i ? 1 : 0) - s.on;
      if (Math.abs(d) > 0.002) {
        s.on += d * pull;
        moving = true;
      }
    }
    if (moving) layout();

    slow = lerp(slow, gap > 26 ? 1 : 0, 0.03);
    if (!halves && slow > 0.75) halves = true;
    for (const s of sides) {
      const rest = view.side >= 0 && view.side !== s.i;
      if (!moving && (rest || halves) && (tick + s.i) % 2) {
        s.late = Math.min(0.05, s.late + dt);
        continue;
      }
      draw(s, now, dt);
    }
    requestAnimationFrame(frame);
  }

  async function intro() {
    await sleep(reduced ? 0 : 350);
    seams.forEach((el) => el.classList.add("on"));
    await sleep(reduced ? 0 : 650);
    document.body.classList.add("opened");
    document.body.classList.remove("boot");
    await sleep(reduced ? 0 : 1100);
    mark.classList.add("show");
    soundBtn.classList.add("show");
  }

  let audio = null;
  let hissBuf = null;
  const soundOn = () => !!audio && soundBtn.getAttribute("aria-pressed") === "true";

  function brownNoise(ac, seconds) {
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const d = buf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) {
      v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = v * 3.5;
    }
    return buf;
  }

  function whiteNoise(ac, seconds) {
    const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function impulse(ac, seconds, decay) {
    const len = ac.sampleRate * seconds;
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let k = 0; k < 2; k++) {
      const d = buf.getChannelData(k);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function startAudio() {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const gain = (value, to) => {
      const g = ac.createGain();
      g.gain.value = value;
      if (to) g.connect(to);
      return g;
    };
    const filter = (type, freq, q, to) => {
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      if (to) f.connect(to);
      return f;
    };

    const master = gain(0, ac.destination);
    const verb = ac.createConvolver();
    verb.buffer = impulse(ac, 5, 2.5);
    verb.connect(gain(0.9, master));
    const rooms = [0, 1, 2].map(() => gain(0, master));

    const noise = ac.createBufferSource();
    noise.buffer = brownNoise(ac, 6);
    noise.loop = true;
    const hiss = ac.createBufferSource();
    hissBuf = whiteNoise(ac, 4);
    hiss.buffer = hissBuf;
    hiss.loop = true;

    hiss.connect(filter("bandpass", 2400, 0.35, gain(0.045, rooms[0])));
    hiss.connect(filter("highpass", 5600, 0.5, gain(0.01, rooms[0])));
    noise.connect(filter("lowpass", 120, 0.6, gain(0.6, rooms[0])));

    const hum = gain(0.05, filter("lowpass", 160, 1, rooms[1]));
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
    noise.connect(filter("bandpass", 2400, 3, gain(0.02, rooms[1])));

    const roar = gain(1, rooms[2]);
    hiss.connect(filter("bandpass", 560, 0.9, gain(0.07, roar)));
    hiss.connect(filter("bandpass", 1150, 1.4, gain(0.03, roar)));
    noise.connect(filter("lowpass", 240, 0.6, gain(0.35, roar)));

    noise.start();
    hiss.start();
    audio = { ac, master, verb, rooms, roar };
    applyMix();

    setInterval(() => {
      if (field.cheer < 0.1) roar.gain.setTargetAtTime(0.75 + Math.random() * 0.45, ac.currentTime, 1.2);
    }, 400);
  }

  function applyMix() {
    if (!audio) return;
    const t = audio.ac.currentTime;
    const rest = [0.42, 0.48, 0.38];
    audio.rooms.forEach((g, i) => g.gain.setTargetAtTime(view.side < 0 ? rest[i] : view.side === i ? 1 : 0.07, t, 0.5));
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
      setSound(false);
      audio.suspendTimer = setTimeout(() => ac.suspend(), 1200);
    } else {
      await ac.resume();
      master.gain.setTargetAtTime(0.9, ac.currentTime, 1.2);
      setSound(true);
    }
  });

  function burst({ type, from, to, slide, peak, fade, far }) {
    if (!soundOn()) return;
    const { ac, master, verb } = audio;
    const t = ac.currentTime + 0.01;
    const src = ac.createBufferSource();
    src.buffer = hissBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(from, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + slide);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    src.connect(f).connect(g).connect(master);
    if (far) g.connect(verb);
    src.start(t, Math.random() * 3);
    src.stop(t + fade + 0.1);
  }

  function tone({ type, from, to, slide, peak, attack, fade, far }) {
    if (!soundOn()) return;
    const { ac, master, verb } = audio;
    const t = ac.currentTime + 0.01;
    const o = ac.createOscillator();
    o.type = type || "sine";
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + slide);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    o.connect(g).connect(master);
    if (far) g.connect(verb);
    o.start(t);
    o.stop(t + fade + 0.1);
  }

  const sfx = {
    strike() {
      burst({ type: "highpass", from: 2500, peak: 0.35, fade: 0.15 });
    },
    thud() {
      burst({ type: "lowpass", from: 1500, to: 220, slide: 0.12, peak: 0.5, fade: 0.2, far: true });
    },
    ping() {
      tone({ from: 1320, to: 990, slide: 0.5, peak: 0.16, attack: 0.01, fade: 1.1, far: true });
    },
    kick() {
      burst({ type: "lowpass", from: 900, to: 160, slide: 0.08, peak: 0.55, fade: 0.14 });
      tone({ from: 120, to: 55, slide: 0.09, peak: 0.5, attack: 0.004, fade: 0.16 });
    },
    cheer() {
      if (!soundOn()) return;
      const { ac, roar } = audio;
      roar.gain.setTargetAtTime(2.6, ac.currentTime, 0.18);
      roar.gain.setTargetAtTime(1, ac.currentTime + 1.4, 1.1);
    },
  };
  field.onGood = sfx.cheer;

  const sc = document.createElement("canvas");
  sc.id = "sparks";
  sc.setAttribute("aria-hidden", "true");
  document.body.appendChild(sc);
  const sx = sc.getContext("2d");
  let sparks = [];
  let sparking = false;

  function sizeSparks() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    sc.width = innerWidth * d;
    sc.height = innerHeight * d;
    sx.setTransform(d, 0, 0, d, 0, 0);
  }

  function stepSparks() {
    sx.clearRect(0, 0, innerWidth, innerHeight);
    sparks = sparks.filter((p) => p.life > 0);
    sx.lineWidth = 1.4;
    sx.lineCap = "round";
    for (const p of sparks) {
      p.vy += 0.16;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      const h = Math.max(0, p.life);
      sx.strokeStyle = `rgba(255, ${Math.round(130 + h * 110)}, ${Math.round(40 + h * 140)}, ${h})`;
      sx.beginPath();
      sx.moveTo(p.x, p.y);
      sx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
      sx.stroke();
    }
    if (sparks.length) requestAnimationFrame(stepSparks);
    else sparking = false;
  }

  mark.addEventListener("click", (e) => {
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const v = 2 + Math.random() * 7;
      sparks.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, decay: 0.012 + Math.random() * 0.025 });
    }
    sfx.strike();
    if (!sparking) {
      sparking = true;
      requestAnimationFrame(stepSparks);
    }
  });
  window.addEventListener("resize", sizeSparks);
  sizeSparks();

  window.addEventListener("resize", resize);
  resize();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      measure();
      layout();
    });
  }

  if (!reduced) requestAnimationFrame(frame);
  intro();
})();
