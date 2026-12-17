(() => {
  const TEXT = "High noon is coming...";
  const typeEl = document.getElementById("type");
  const line = document.getElementById("line");
  const cursor = document.querySelector(".cursor");
  const mark = document.getElementById("mark");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Typewriter ---------- */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function type() {
    await sleep(reduced ? 0 : 600); // let the dark sit first

    // The play button fades in alongside the headline, not after it
    const play = document.getElementById("play");
    if (play) play.classList.add("show");

    for (let i = 0; i < TEXT.length; i++) {
      const c = TEXT[i];
      const span = document.createElement("span");
      span.className = c === "." ? "ch dot" : "ch";
      span.textContent = c;
      typeEl.appendChild(span);

      if (reduced) continue;
      // Uneven rhythm: hesitate on spaces, crawl through the ellipsis
      let delay = 45 + Math.random() * 45;
      if (c === " ") delay += 90;
      if (c === ".") delay = 300;
      if (TEXT.slice(i + 1).startsWith("...")) delay += 200;
      await sleep(delay);
    }

    await sleep(reduced ? 0 : 400);
    cursor.classList.add("gone");
    document.querySelectorAll(".dot").forEach((d) => d.classList.add("pulse"));
    mark.classList.add("show");
    soundBtn.classList.add("show");
    if (!reduced) scheduleFlicker();
    window.FF.ready = true;
    document.dispatchEvent(new Event("ff:ready"));
  }

  // Swap the headline (used by the noon easter egg)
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

  /* ---------- Heat shimmer ---------- */
  const turb = document.getElementById("turb");
  let t = 0;
  function shimmer() {
    t += 0.004;
    const fy = 0.06 + Math.sin(t) * 0.015;
    turb.setAttribute("baseFrequency", `0.012 ${fy.toFixed(4)}`);
    requestAnimationFrame(shimmer);
  }

  /* ---------- Dust on the wind ---------- */
  const canvas = document.getElementById("dust");
  const ctx = canvas.getContext("2d");
  let W, H, motes = [];
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const count = Math.round((W * H) / 14000);
    motes = Array.from({ length: count }, () => spawn(true));
  }

  function spawn(anywhere) {
    return {
      x: anywhere ? Math.random() * W : -10,
      y: Math.random() * H,
      r: Math.random() * 1.4 + 0.3,
      vx: Math.random() * 0.6 + 0.15,
      vy: (Math.random() - 0.5) * 0.15,
      a: Math.random() * 0.35 + 0.05,
      phase: Math.random() * Math.PI * 2,
    };
  }

  // Slow gusts of wind that come and go (shared by the dust and the wind sound)
  let gustBoost = 0; // extra wind, e.g. when the tumbleweed rolls through
  const gustAt = (now) => 1 + Math.max(0, Math.sin(now / 5000)) * 1.8 + gustBoost;

  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    const gust = gustAt(now);
    gustBoost *= 0.996;

    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += m.vx * gust;
      m.y += m.vy + Math.sin(now / 1200 + m.phase) * 0.12;
      if (m.x > W + 10 || m.y < -10 || m.y > H + 10) motes[i] = spawn(false);

      ctx.beginPath();
      ctx.fillStyle = `rgba(217, 190, 150, ${m.a})`;
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }

  /* ---------- Ambient sound (all generated live, no audio files) ---------- */
  const soundBtn = document.getElementById("sound");
  let audio = null;
  let bellHold = false; // pauses the ambient tolls (the noon egg rings its own)
  const soundOn = () => !!audio && soundBtn.getAttribute("aria-pressed") === "true";

  function noiseBuffer(ac, seconds) {
    // Brownish noise: deeper and softer than white noise, good for wind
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

    // Big open-air echo, used mostly by the bell
    const verb = ac.createConvolver();
    verb.buffer = reverbImpulse(ac, 5, 2.5);
    const verbOut = ac.createGain();
    verbOut.gain.value = 0.9;
    verb.connect(verbOut).connect(master);

    // Wind: one noise source through a low rushing band and a thin whistling band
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

    noise.connect(rush).connect(rushGain).connect(master);
    noise.connect(whistle).connect(whistleGain).connect(master);
    noise.start();

    // Low, uneasy drone
    const drone = ac.createGain();
    drone.gain.value = 0.035;
    const droneLP = ac.createBiquadFilter();
    droneLP.type = "lowpass";
    droneLP.frequency.value = 220;
    drone.connect(droneLP).connect(master);
    [55, 82.4, 55.4].forEach((f) => {
      const o = ac.createOscillator();
      o.frequency.value = f;
      o.connect(drone);
      o.start();
    });

    audio = { ac, master, verb, rush, rushGain, whistle, whistleGain };

    // Follow the dust gusts, and let the wind's pitch wander
    audio.windTimer = setInterval(() => {
      const t = ac.currentTime;
      const g = gustAt(performance.now()) - 1; // 0 .. 1.8
      rushGain.gain.setTargetAtTime(0.18 + g * 0.22, t, 0.6);
      whistleGain.gain.setTargetAtTime(g > 1 ? (g - 1) * 0.05 : 0, t, 0.8);
      rush.frequency.setTargetAtTime(350 + Math.random() * 350 + g * 120, t, 1.5);
      whistle.frequency.setTargetAtTime(900 + Math.random() * 600, t, 2);
    }, 400);

    audio.bellTimer = setTimeout(tollBells, 3500);
  }

  function bell(when, pitch) {
    const { ac, master, verb } = audio;
    // Inharmonic partials are what make a bell sound like a bell
    const partials = [
      [0.5, 0.5, 1.0], [1, 1, 0.8], [1.19, 0.45, 0.6], [1.5, 0.3, 0.5],
      [2, 0.35, 0.45], [2.52, 0.2, 0.3], [2.67, 0.15, 0.25], [3.02, 0.1, 0.2], [4.08, 0.06, 0.15],
    ];
    const out = ac.createGain();
    out.gain.value = 0.07;
    const far = ac.createBiquadFilter(); // distance: dull the top end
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
    const tolls = 2 + Math.floor(Math.random() * 3); // 2 to 4 tolls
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

  /* ---------- Sound effects for the easter eggs ---------- */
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
      // Crack: a burst of noise that darkens fast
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
      // Thump underneath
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
    requestAnimationFrame(draw);
    requestAnimationFrame(shimmer);
  }
  type();
})();
