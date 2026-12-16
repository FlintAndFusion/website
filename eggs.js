/* Flint & Fusion — easter eggs. If you're reading this, you found the first one. */
(() => {
  const FF = window.FF;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  const ORIGINAL = "High noon is coming...";

  /* ========== 1. A note for the curious (browser console) ========== */
  console.log(
    "%c" +
      [
        "              /\\",
        "     ________/  \\________",
        "     \\      SHERIFF     /",
        "       \\     F & F    /",
        "        /     ★      \\",
        "       /     /  \\     \\",
        "      /___ /      \\ ___\\",
      ].join("\n"),
    "color:#c4572a;font-family:monospace;font-size:13px;line-height:1.2"
  );
  console.log("%cLookin' for something, partner?", "color:#d9c9a8;font-size:15px;font-style:italic");
  console.log("%cFeelin' quick? Strike the flint three times.", "color:#8a7a62");

  /* ========== Keyboard listener shared by the eggs ========== */
  let keys = "";
  window.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, textarea")) return;
    if (e.key === "Escape") return duel.close();
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    keys = (keys + e.key.toLowerCase()).slice(-8);
    if (keys.endsWith("draw")) {
      keys = "";
      duel.open();
    } else if (keys.endsWith("e4")) {
      keys = "";
      showPawn();
    }
  });

  /* ========== 2. Quick-draw duel with a top-ten ledger ========== */
  // The shared ledger lives in Supabase. This key is the public "publishable" key:
  // it is meant to be in web pages, and the database only lets it read scores and add new ones.
  const DB = {
    url: "https://fabpqazgkjwfnszqppld.supabase.co/rest/v1/quickdraw_scores",
    key: "sb_publishable_byHAISvB1h5LYGDjjSKNng_RiMUdCtP",
  };
  const MIN_MS = 120; // faster than humanly possible; the database rejects it too

  async function api(query, opts = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch(DB.url + query, {
        ...opts,
        signal: ctrl.signal,
        headers: { apikey: DB.key, "Content-Type": "application/json", ...(opts.headers || {}) },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback if the database can't be reached: a ledger kept in this browser only
  const local = {
    key: "ff-quickdraw-top10",
    load() {
      try {
        const list = JSON.parse(localStorage.getItem(this.key));
        return Array.isArray(list) ? list.map((e) => ({ id: "local-" + e.at, ...e })) : [];
      } catch {
        return [];
      }
    },
    add(name, ms) {
      const entry = { name, ms, at: Date.now() };
      const list = [...this.load(), entry].sort((a, b) => a.ms - b.ms).slice(0, 10);
      try {
        localStorage.setItem(this.key, JSON.stringify(list.map(({ name, ms, at }) => ({ name, ms, at }))));
      } catch {}
      return "local-" + entry.at;
    },
  };

  const board = {
    online: true,
    async load() {
      try {
        const rows = await api("?select=id,name,ms&order=ms.asc,created_at.asc&limit=10");
        this.online = true;
        return rows;
      } catch {
        this.online = false;
        return local.load();
      }
    },
    async add(name, ms) {
      if (this.online) {
        try {
          const rows = await api("", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify({ name, ms }),
          });
          return rows[0].id;
        } catch {
          this.online = false;
        }
      }
      return local.add(name, ms);
    },
    qualifies(ms, entries) {
      return ms >= MIN_MS && (entries.length < 10 || ms < entries[entries.length - 1].ms);
    },
  };

  function rank(ms) {
    if (ms < 300) return "A legend. They'll write songs about you.";
    if (ms < 400) return "Fastest gun in the West.";
    if (ms < 500) return "Quick on the draw.";
    if (ms < 650) return "Deputy material.";
    if (ms < 850) return "Greenhorn.";
    return "Slower than molasses in January.";
  }

  const duel = (() => {
    const el = document.createElement("div");
    el.id = "duel";
    el.className = "overlay";
    el.hidden = true;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Quick draw");
    el.innerHTML = `
      <p class="duel-msg" aria-live="assertive"></p>
      <button class="draw-btn" type="button" hidden>Draw!</button>
      <div class="duel-panel" hidden>
        <p class="duel-time"></p>
        <p class="duel-title"></p>
        <form class="duel-form" hidden>
          <label for="duel-name">Sign the ledger</label>
          <div class="duel-sign">
            <input id="duel-name" maxlength="3" autocomplete="off" spellcheck="false" placeholder="AAA" />
            <button type="submit">Sign</button>
          </div>
        </form>
        <div class="ledger">
          <figure class="wanted" aria-label="Wanted poster: Liam. Draws faster than he thinks. Which ain't sayin' much. Reward: 5 cents. He's quick, not dangerous.">
            <p class="w-head" aria-hidden="true">Wanted</p>
            <svg class="w-sil" viewBox="0 0 100 100" aria-hidden="true">
              <path d="M14 100 Q16 72 38 66 L62 66 Q84 72 86 100 Z" />
              <rect x="44" y="52" width="12" height="16" />
              <ellipse cx="50" cy="44" rx="13" ry="15" />
              <path d="M36 32 Q36 14 44 15 Q50 19 56 15 Q64 14 64 32 Z" />
              <path d="M18 34 Q25 25 38 31 L62 31 Q75 25 82 34 Q50 43 18 34 Z" />
            </svg>
            <p class="w-name" aria-hidden="true">Liam</p>
            <p class="w-line" aria-hidden="true">Draws faster than he thinks. Which ain't sayin' much.</p>
            <p class="w-reward" aria-hidden="true">Reward: 5¢. He's quick, not dangerous.</p>
          </figure>
          <div class="board">
            <h2>Fastest guns</h2>
            <ol></ol>
          </div>
        </div>
        <div class="duel-actions">
          <button type="button" data-a="again">Draw again</button>
          <button type="button" data-a="close">Holster</button>
        </div>
      </div>`;
    document.body.appendChild(el);

    const msg = el.querySelector(".duel-msg");
    const btn = el.querySelector(".draw-btn");
    const panel = el.querySelector(".duel-panel");
    const time = el.querySelector(".duel-time");
    const title = el.querySelector(".duel-title");
    const form = el.querySelector(".duel-form");
    const input = el.querySelector("#duel-name");
    const list = el.querySelector(".board ol");

    let state = "idle"; // idle | waiting | live | done | closing
    let t0 = 0;
    let lastMs = 0;
    let roundId = 0;
    const heading = el.querySelector(".board h2");
    let timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };

    function open() {
      if (state !== "idle") return;
      el.hidden = false;
      document.body.classList.add("duel-open");
      requestAnimationFrame(() => el.classList.add("open"));
      round();
    }

    function close() {
      if (state === "idle" || state === "closing") return;
      clear();
      state = "closing";
      el.classList.remove("open");
      setTimeout(() => {
        el.hidden = true;
        document.body.classList.remove("duel-open");
        state = "idle";
      }, 500);
    }

    function round() {
      clear();
      roundId++;
      panel.hidden = true;
      btn.hidden = true;
      msg.hidden = false;
      state = "waiting";
      msg.textContent = "Steady now...";
      later(() => (msg.textContent = "Wait for it..."), 1400);
      later(appear, 2600 + Math.random() * 4000);
    }

    function appear() {
      msg.hidden = true;
      btn.hidden = false;
      const r = btn.getBoundingClientRect();
      const pad = 20;
      btn.style.left = pad + Math.random() * Math.max(0, innerWidth - r.width - pad * 2) + "px";
      btn.style.top = pad + Math.random() * Math.max(0, innerHeight - r.height - pad * 2) + "px";
      btn.style.setProperty("--tilt", (Math.random() * 12 - 6).toFixed(1) + "deg");
      state = "live";
      t0 = performance.now();
      requestAnimationFrame(() => (t0 = performance.now())); // start the clock when it's painted
      FF.sfx.bell(262);
      later(() => end("slow"), 2000);
    }

    function hit(ts) {
      if (state !== "live") return;
      clear();
      state = "done";
      lastMs = Math.max(1, Math.round(ts - t0));
      FF.sfx.shot();
      btn.hidden = true;
      time.textContent = lastMs + " ms";
      title.textContent = lastMs < MIN_MS ? "Suspiciously quick, stranger." : rank(lastMs);
      form.hidden = true;
      panel.hidden = false;
      const myRound = ++roundId;
      showLoading();
      board.load().then((entries) => {
        if (myRound !== roundId) return; // they already drew again
        renderBoard(entries);
        if (board.qualifies(lastMs, entries)) {
          form.hidden = false;
          input.value = "";
          setTimeout(() => input.focus(), 50);
        }
      });
    }

    function showLoading() {
      list.textContent = "";
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "Checkin' the ledger...";
      list.appendChild(li);
    }

    function end(kind) {
      clear();
      state = "done";
      btn.hidden = true;
      msg.hidden = true;
      const text = {
        early: ["Too eager.", "You drew before the bell, partner. That ain't how it's done."],
        miss: ["Missed.", "Your shot went wide. Theirs didn't."],
        slow: ["Too slow.", "You're pushin' up daisies."],
      }[kind];
      if (kind === "slow") FF.sfx.shot();
      time.textContent = text[0];
      title.textContent = text[1];
      form.hidden = true;
      panel.hidden = false;
      const myRound = ++roundId;
      showLoading();
      board.load().then((entries) => myRound === roundId && renderBoard(entries));
    }

    function renderBoard(entries, highlight) {
      list.textContent = "";
      heading.textContent = board.online ? "Fastest guns" : "Fastest guns (this browser)";
      if (!entries.length) {
        const li = document.createElement("li");
        li.className = "empty";
        li.textContent = "No names in the ledger yet.";
        list.appendChild(li);
        return;
      }
      entries.forEach((e, i) => {
        const li = document.createElement("li");
        if (highlight && e.id === highlight) li.className = "me";
        [String(i + 1), e.name, e.ms + " ms"].forEach((t) => {
          const s = document.createElement("span");
          s.textContent = t;
          li.appendChild(s);
        });
        list.appendChild(li);
      });
    }

    // Any press counts: early, on target, or a miss
    el.addEventListener("pointerdown", (e) => {
      if (panel.contains(e.target)) return;
      const ts = e.timeStamp > 1e12 ? performance.now() : e.timeStamp;
      if (state === "waiting") end("early");
      else if (state === "live") e.target === btn ? hit(ts) : end("miss");
    });
    // Keyboard users can fire with Enter or Space once Draw! has focus
    btn.addEventListener("click", (e) => {
      if (e.detail === 0) hit(performance.now());
    });

    let signing = false;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (signing) return;
      signing = true;
      const myRound = roundId;
      const name = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) || "???";
      form.hidden = true;
      showLoading();
      try {
        const id = await board.add(name, lastMs);
        const entries = await board.load();
        if (myRound === roundId) renderBoard(entries, id);
      } finally {
        signing = false;
      }
    });
    input.addEventListener("input", () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    });

    el.querySelector('[data-a="again"]').addEventListener("click", round);
    el.querySelector('[data-a="close"]').addEventListener("click", close);

    return { open, close, busy: () => state !== "idle" };
  })();


  /* ========== 3. e4: the opening move ========== */
  const pawn = document.createElement("div");
  pawn.id = "pawn";
  pawn.setAttribute("aria-hidden", "true");
  pawn.innerHTML = `
    <svg viewBox="0 0 100 140">
      <circle cx="50" cy="55" r="15" />
      <path d="M33 37 Q33 15 43 17 Q50 22 57 17 Q67 15 67 37 Z" />
      <path d="M10 41 Q16 29 30 36 L70 36 Q84 29 90 41 Q50 52 10 41 Z" />
      <path d="M34 72 h32 a4 4 0 0 1 0 8 h-32 a4 4 0 0 1 0 -8 z" />
      <path d="M40 80 Q38 104 26 117 h48 Q62 104 60 80 Z" />
      <path d="M20 117 h60 a6 6 0 0 1 6 6 v7 h-72 v-7 a6 6 0 0 1 6 -6 z" />
    </svg>
    <span>Your move, partner.</span>`;
  document.body.appendChild(pawn);
  // On phones: a firm swipe up "pushes the pawn" up the board, e2 to e4
  let swipe = null;
  window.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0];
      swipe = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: performance.now() } : null;
    },
    { passive: true }
  );
  window.addEventListener(
    "touchend",
    (e) => {
      if (!swipe) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - swipe.x;
      const dy = t.clientY - swipe.y;
      const quick = performance.now() - swipe.at < 900;
      swipe = null;
      if (quick && dy < -Math.min(180, innerHeight * 0.22) && Math.abs(dx) < Math.abs(dy) * 0.5) showPawn();
    },
    { passive: true }
  );

  let pawnTimer;
  function showPawn() {
    if (duel.busy()) return;
    pawn.classList.remove("show");
    void pawn.offsetWidth;
    pawn.classList.add("show");
    clearTimeout(pawnTimer);
    pawnTimer = setTimeout(() => pawn.classList.remove("show"), 4500);
  }

  /* ========== 4. Strike the flint: sparks from the studio name ========== */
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
  window.addEventListener("resize", sizeSparks);
  sizeSparks();

  function burst(x, y) {
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const s = 2 + Math.random() * 7;
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: 0.012 + Math.random() * 0.025 });
    }
    FF.sfx.strike();
    if (!sparking) {
      sparking = true;
      requestAnimationFrame(stepSparks);
    }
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

  // Every strike throws sparks; three quick strikes call out a duel
  let strikes = [];
  document.getElementById("mark").addEventListener("click", (e) => {
    burst(e.clientX, e.clientY);
    const now = performance.now();
    strikes = strikes.filter((t) => now - t < 800);
    strikes.push(now);
    if (strikes.length >= 3) {
      strikes = [];
      setTimeout(duel.open, 350); // let the last sparks fly first
    }
  });

  /* ========== 5. Tumbleweed for anyone who sits still ========== */
  const tw = document.createElement("div");
  tw.id = "tumbleweed";
  tw.setAttribute("aria-hidden", "true");
  let strands = "";
  const pt = (r) => {
    const a = Math.random() * Math.PI * 2;
    const d = r * Math.sqrt(Math.random());
    return [(50 + Math.cos(a) * d).toFixed(1), (50 + Math.sin(a) * d).toFixed(1)];
  };
  for (let i = 0; i < 46; i++) {
    const [x1, y1] = pt(44);
    const [cx, cy] = pt(30);
    const [x2, y2] = pt(44);
    strands += `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" />`;
  }
  // Looping outer branches give it a round, tangled silhouette
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2;
    const span = 0.6 + Math.random() * 1.2;
    const r = 36 + Math.random() * 10;
    const p = (ang, rad) => [(50 + Math.cos(ang) * rad).toFixed(1), (50 + Math.sin(ang) * rad).toFixed(1)];
    const [x1, y1] = p(a, r);
    const [x2, y2] = p(a + span, r);
    const [cx, cy] = p(a + span / 2, r * (1.15 + Math.random() * 0.15));
    strands += `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" />`;
  }
  tw.innerHTML = `<svg viewBox="0 0 100 100">${strands}</svg>`;
  document.body.appendChild(tw);

  const IDLE_MS = params.has("tumbleweed") ? 3000 : 75000;
  let idleTimer;
  let rolling = false;
  function resetIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(roll, IDLE_MS);
  }
  ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"].forEach((ev) =>
    window.addEventListener(ev, () => !rolling && resetIdle(), { passive: true })
  );

  function roll() {
    if (reduced || rolling || duel.busy() || document.hidden) return resetIdle();
    rolling = true;
    FF.gust(1.6);
    tw.classList.add("on");
    const size = tw.offsetWidth || 90;
    const dist = innerWidth + size * 2;
    const dur = 9000 + Math.random() * 3000;
    const hop = 25 + Math.random() * 30;
    const start = performance.now();
    function frame(now) {
      const t = (now - start) / dur;
      if (t >= 1) {
        tw.classList.remove("on");
        rolling = false;
        return resetIdle();
      }
      const x = -size + t * dist;
      const y = -Math.abs(Math.sin(t * Math.PI * 6)) * hop * (1 - t * 0.5);
      const rot = (x / (size * Math.PI)) * 360;
      tw.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  resetIdle();

  /* ========== 6. Real high noon: 12:00 in the visitor's own time zone ========== */
  const forceNoon = params.has("noon");
  let noon = false;

  function checkNoon() {
    const d = new Date();
    const isNoon = forceNoon || (d.getHours() === 12 && d.getMinutes() === 0);
    if (isNoon && !noon) {
      noon = true;
      FF.setLine("It's high noon.", false);
      toll12();
    } else if (!isNoon && noon) {
      noon = false;
      FF.setLine(ORIGINAL, true);
      FF.soundBtn.classList.remove("beckon");
    }
  }

  function toll12() {
    if (!FF.soundOn()) FF.soundBtn.classList.add("beckon"); // hint that there's something to hear
    FF.holdBells(true);
    let i = 0;
    (function ring() {
      if (!noon || i >= 12) return FF.holdBells(false);
      FF.sfx.bell(196);
      FF.line.classList.remove("toll");
      void FF.line.offsetWidth;
      FF.line.classList.add("toll");
      i++;
      setTimeout(ring, 2800);
    })();
  }

  FF.soundBtn.addEventListener("click", () => FF.soundBtn.classList.remove("beckon"));

  const startNoon = () => {
    checkNoon();
    setInterval(checkNoon, 1000);
  };
  if (FF.ready) startNoon();
  else document.addEventListener("ff:ready", startNoon, { once: true });
})();
