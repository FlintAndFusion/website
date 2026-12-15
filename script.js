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
    await sleep(reduced ? 0 : 1400); // let the dark sit first

    for (let i = 0; i < TEXT.length; i++) {
      const c = TEXT[i];
      const span = document.createElement("span");
      span.className = c === "." ? "ch dot" : "ch";
      span.textContent = c;
      typeEl.appendChild(span);

      if (reduced) continue;
      // Uneven rhythm: hesitate on spaces, crawl through the ellipsis
      let delay = 90 + Math.random() * 90;
      if (c === " ") delay += 180;
      if (c === ".") delay = 650;
      if (TEXT.slice(i + 1).startsWith("...")) delay += 500;
      await sleep(delay);
    }

    await sleep(1200);
    cursor.classList.add("gone");
    document.querySelectorAll(".dot").forEach((d) => d.classList.add("pulse"));
    mark.classList.add("show");
    if (!reduced) scheduleFlicker();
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

  let gust = 0;
  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    // Slow gusts of wind that come and go
    gust = 1 + Math.max(0, Math.sin(now / 5000)) * 1.8;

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

  window.addEventListener("resize", resize);
  resize();

  if (!reduced) {
    requestAnimationFrame(draw);
    requestAnimationFrame(shimmer);
  }
  type();
})();
