/* Asah Edit page: the app moving in as you scroll, the tour, the live edit, cuts on the beat and the colour wipe. */
(function () {
  const IMG = "/assets/img/edit/", VID = "/assets/vid/edit/";
  const LEN = 12; // seconds in the little film
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (id) => document.getElementById(id);

  // ---- The same footage, cut five ways. cuts: [shot, seconds] ----
  const STYLES = {
    breath: { cuts: [["station", 4.4], ["lake", 4.4], ["window", 3.2]], look: "saturate(.8) brightness(1.06) contrast(.95)", cap: "Stay here a moment.", at: [1, 4.8], type: "400 clamp(18px,2.6vw,38px)/1 inherit", space: "0.01em" },
    glow: { cuts: [["hills", 3.4], ["laugh", 2.8], ["pottery", 2.8], ["friends", 3]], look: "sepia(.22) saturate(1.3) brightness(1.08)", cap: "It was the good kind of day.", at: [0.6, 5.4], type: "600 clamp(19px,2.9vw,44px)/1 inherit", space: "-0.02em" },
    shadow: { cuts: [["road", 3.6], ["drive", 2.6], ["interview2", 3], ["station", 2.8]], look: "contrast(1.22) brightness(.82) saturate(.7)", cap: "Nobody said a word.", at: [1.2, 5.6], type: "500 clamp(17px,2.3vw,34px)/1 inherit", space: "0.05em" },
    saga: { cuts: [["coast", 2.8], ["hills", 2.4], ["forest", 1.8], ["florist", 2.2], ["friends", 2.8]], look: "contrast(1.08) saturate(1.1)", cap: "This is where it began.", at: [0.4, 4.8], type: "700 clamp(24px,4.4vw,68px)/1 inherit", space: "-0.035em" },
    rush: { cuts: [["drive", 1], ["florist", 0.6], ["road", 0.6], ["boots", 0.5], ["laugh", 0.9], ["forest", 0.6], ["pottery", 0.6], ["mug", 0.5], ["friends", 1], ["coast", 0.7], ["window", 0.5], ["road", 0.7], ["hills", 0.8], ["florist", 0.6], ["drive", 0.8], ["friends", 1.6]], look: "contrast(1.15) saturate(1.35)", cap: "Go, go, go.", at: [0.2, 5], type: "800 clamp(38px,9vw,140px)/1 inherit", space: "-0.055em" }
  };

  const screen = $("screen"), cap = $("cap"), clips = $("clips"), head = $("head"), scrub = $("scrub");
  if (!screen) return;
  const play = $("play"), time = $("time"), count = $("count"), t1 = $("t1");
  const pics = {};
  let from = [], style = STYLES.rush, t = 2.6, playing = false, last = 0, now = -1, seen = true;

  // every shot is a short silent clip; its still shows until the clip is ready, and instead of it if it can't play
  const light = innerWidth <= 700 || !!(navigator.connection && navigator.connection.saveData);
  function pic(name) {
    if (!pics[name]) {
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      v.preload = "auto"; v.tabIndex = -1; v.setAttribute("aria-hidden", "true");
      v.poster = IMG + name + ".webp"; v.src = VID + name + (light ? "-m" : "") + ".mp4";
      v.style.filter = style.look;
      v.addEventListener("seeked", () => { if (!playing) show(); });   // a quick drag ends on the right frame
      screen.insertBefore(v, cap);
      pics[name] = v;
    }
    return pics[name];
  }
  // where in its clip each cut starts: a shot used twice shows a later moment the second time
  function starts(cuts) {
    const used = {};
    return cuts.map(([shot, d]) => { const n = used[shot] = (used[shot] || 0) + 1; return Math.min((n - 1) * 1.9, Math.max(0, 5 - d)); });
  }
  function seek(v, s, slack) { if (!v.seeking && Math.abs(v.currentTime - s) > slack) v.currentTime = s; }
  const roll = (v) => { if (v.paused) { const p = v.play(); if (p) p.catch(() => {}); } };
  // a music bed that hits on each cut
  function beat(cuts) {
    const starts = []; let a = 0;
    cuts.forEach((c) => { starts.push(a); a += c[1]; });
    let d = "";
    for (let i = 0; i < 200; i++) {
      const s = (i / 200) * LEN;
      const hit = starts.reduce((m, x) => (s >= x ? Math.max(m, Math.exp(-(s - x) * 3)) : m), 0);
      const h = 3 + 6 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.31)) + 11 * hit;
      d += "M" + (i * 6 + 3) + " " + (22 - h).toFixed(1) + "V" + (22 + h).toFixed(1);
    }
    return d;
  }
  function voice(n, h, seed) {
    let d = "";
    for (let i = 0; i < n; i++) {
      const v = Math.max(0.06, 0.45 * (Math.sin(i * 0.13 + seed) + 0.6 * Math.sin(i * 0.051 + seed * 2)) + 0.25) * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.3)));
      d += "M" + (i * 6 + 3) + " " + (h - v * h * 0.8).toFixed(1) + "V" + (h + v * h * 0.8).toFixed(1);
    }
    return d;
  }

  function show() {
    let a = 0, i = 0, into = 0;
    for (; i < style.cuts.length; i++) {
      const d = style.cuts[i][1];
      if (t < a + d || i === style.cuts.length - 1) { into = (t - a) / d; break; }
      a += d;
    }
    const on = pic(style.cuts[i][0]), want = from[i] + into * style.cuts[i][1];
    if (i !== now) {
      now = i;
      for (const k in pics) { pics[k].classList.toggle("on", pics[k] === on); if (pics[k] !== on) pics[k].pause(); }
      [...clips.children].forEach((c, k) => c.classList.toggle("on", k === i));
      seek(on, want, 0.06);
      // the next shot waits on its first frame, so the cut is clean
      const n = (i + 1) % style.cuts.length, next = pic(style.cuts[n][0]);
      if (next !== on) seek(next, from[n], 0.03);
      for (let k = 2; k < 4; k++) pic(style.cuts[(i + k) % style.cuts.length][0]);   // and the two after it start loading
    }
    if (playing) { roll(on); seek(on, want, on.paused ? 0.08 : 0.3); } else { on.pause(); seek(on, want, 0.03); }
    cap.style.opacity = t >= style.at[0] && t <= style.at[1] ? 1 : 0;
    head.style.left = (t / LEN) * 100 + "%";
    scrub.value = t;
    time.textContent = "00:00:" + String(Math.floor(t)).padStart(2, "0") + ":" + String(Math.floor((t % 1) * 25)).padStart(2, "0");
  }

  function pick(name) {
    style = STYLES[name]; now = -1; from = starts(style.cuts);
    clips.replaceChildren(...style.cuts.map(([shot, d]) => {
      const el = document.createElement("div");
      el.className = "clip"; el.style.flex = d + " 1 0";
      el.style.backgroundImage = "url(" + IMG + shot + "-s.webp)"; el.style.filter = style.look;
      return el;
    }));
    screen.style.setProperty("--look", style.look);
    for (const k in pics) pics[k].style.filter = style.look;
    cap.textContent = style.cap; cap.style.font = style.type.replace("inherit", getComputedStyle(document.body).fontFamily); cap.style.letterSpacing = style.space;
    t1.textContent = style.cap; t1.style.left = (style.at[0] / LEN) * 100 + "%"; t1.style.width = ((style.at[1] - style.at[0]) / LEN) * 100 + "%";
    $("beat").setAttribute("d", beat(style.cuts));
    count.textContent = style.cuts.length + " shots, 12 seconds";
    document.querySelectorAll("[data-style]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.style === name)));
    show();
  }

  function step(ms) {
    if (!playing) return;
    if (seen && !document.hidden) { t = (t + Math.min((ms - last) / 1000, 0.1)) % LEN; show(); }
    last = ms; requestAnimationFrame(step);
  }
  function go(on) {
    if (on === playing) return;
    playing = on; play.textContent = on ? "Pause" : "Play";
    if (on) requestAnimationFrame((ms) => { last = ms; step(ms); }); else show();
  }

  play.addEventListener("click", () => go(!playing));
  scrub.addEventListener("input", () => { const to = +scrub.value; go(false); t = to; show(); });
  document.querySelectorAll("[data-style]").forEach((b) => b.addEventListener("click", () => {
    t = 0; pick(b.dataset.style); if (!calm.matches) go(true);
    if (b.closest(".looks")) $("cut").scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
  }));
  calm.addEventListener("change", () => { if (calm.matches) go(false); });
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (!seen) for (const k in pics) pics[k].pause(); }).observe($("cut"));

  document.querySelectorAll("[data-voice]").forEach((p, i) => p.setAttribute("d", voice(200, +p.dataset.voice, i + 1)));
  document.querySelectorAll("[data-beat]").forEach((p) => p.setAttribute("d", beat(STYLES.saga.cuts)));
  pick("rush");
  if (!calm.matches) go(true);

  // ---- Copy an edit: the same rhythm, twice ----
  const rhythm = [["florist", 3], ["mug", 1], ["boots", 1], ["pottery", 0.6], ["friends", 2.6], ["laugh", 0.6], ["road", 0.6], ["forest", 1.6], ["coast", 3.4]];
  const cell = (d, shot) => { const el = document.createElement("i"); el.style.flex = d + " 1 0"; if (!shot) return el;
    if (d < 1.6) { el.style.backgroundImage = "url(" + IMG + shot + "-s.webp)"; return el; }
    const v = document.createElement("video");
    v.className = "loop"; v.muted = v.loop = v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    v.preload = "none"; v.tabIndex = -1; v.poster = IMG + shot + ".webp"; v.dataset.src = VID + shot + "-loop.mp4";
    el.append(v); return el; };
  $("ref").replaceChildren(...rhythm.map((r) => cell(r[1])));
  $("yours").replaceChildren(...rhythm.map((r) => cell(r[1], r[0])));

  // ---- The other clips: load when they're near, play only while they're on screen, stay still if the visitor prefers less motion ----
  const loops = [...document.querySelectorAll("video.loop")], near = new Set();
  const run = (v) => { if (near.has(v) && !calm.matches && !document.hidden) { if (!v.src) v.src = v.dataset.src; roll(v); } else v.pause(); };
  if ("IntersectionObserver" in window) {
    const eye = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); run(e.target); }), { rootMargin: "120px" });
    loops.forEach((v) => { v.muted = true; eye.observe(v); });
  }
  calm.addEventListener("change", () => loops.forEach(run));
  document.addEventListener("visibilitychange", () => loops.forEach(run));
  // the wide shot and its close-up are the same moment
  const pair = [...document.querySelectorAll(".talk video")];
  if (pair.length === 2) setInterval(() => { const [a, b] = pair; if (!a.paused && !b.paused && !b.seeking && Math.abs(a.currentTime - b.currentTime) > 0.12) b.currentTime = a.currentTime; }, 1000);

  // ---- Colour wipe ----
  const wipe = $("wipe");
  wipe.addEventListener("input", () => wipe.parentElement.style.setProperty("--w", wipe.value + "%"));

  // ---- The app: moving in on the timeline as the page scrolls ----
  const stage = $("stage"), frame = $("frame");
  let due = false;
  const move = () => {
    due = false;
    const r = stage.getBoundingClientRect(), room = r.height - frame.parentElement.offsetHeight;
    const p = Math.max(0, Math.min(1, (56 - r.top - 40) / Math.max(1, room - 80)));
    frame.style.setProperty("--p", calm.matches ? 0 : (p * p * (3 - 2 * p)).toFixed(4));
  };
  addEventListener("scroll", () => { if (!due) { due = true; requestAnimationFrame(move); } }, { passive: true });
  addEventListener("resize", move); move();

  // ---- The tour: moves on by itself while it's on screen, until you take over ----
  const slides = $("slides"), cards = [...slides.children], dots = $("dots"), auto = $("auto");
  let at = 0, going = !calm.matches, inView = false, timer = 0;
  const leftOf = (k) => cards[k].offsetLeft - (slides.clientWidth - cards[k].offsetWidth) / 2;
  const goTo = (k) => slides.scrollTo({ left: leftOf(k), behavior: calm.matches ? "auto" : "smooth" });
  cards.forEach((c, k) => {
    const b = document.createElement("button"); b.type = "button";
    b.setAttribute("aria-label", c.querySelector("h3").textContent);
    b.addEventListener("click", () => { setAuto(false); goTo(k); });
    dots.append(b);
  });
  const mark = () => {
    const mid = slides.scrollLeft + slides.clientWidth / 2;
    at = cards.reduce((m, c, k) => (Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(cards[m].offsetLeft + cards[m].offsetWidth / 2 - mid) ? k : m), 0);
    [...dots.children].forEach((d, k) => d.setAttribute("aria-current", String(k === at)));
  };
  function tick() { clearInterval(timer); if (going && inView) timer = setInterval(() => { if (!document.hidden) goTo((at + 1) % cards.length); }, 5000); }
  function setAuto(on) { going = on; auto.classList.toggle("off", !on); auto.setAttribute("aria-label", on ? "Pause the tour" : "Play the tour"); tick(); }
  slides.addEventListener("scroll", mark, { passive: true });
  ["pointerdown", "wheel", "keydown"].forEach((n) => slides.addEventListener(n, (e) => { if (n !== "wheel" || Math.abs(e.deltaX) > Math.abs(e.deltaY)) setAuto(false); }, { passive: true }));
  auto.addEventListener("click", () => { setAuto(!going); if (going) goTo((at + 1) % cards.length); });
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { inView = e[0].isIntersecting; tick(); }, { threshold: 0.5 }).observe(slides);
  mark(); setAuto(going);

  // ---- Cuts sliding onto the beat. Positions are in beats: 24 across ----
  const BEATS = 24, bt = $("bt"), btGo = $("btGo"), btSay = $("btSay");
  const shots = ["florist", "mug", "boots", "pottery", "friends", "forest", "road", "laugh"];
  const loose = [3.35, 5.7, 8.4, 11.62, 15.3, 17.68, 20.4, 24], tightTo = loose.map((x) => Math.round(x));
  for (let k = 0; k <= BEATS; k++) { const l = document.createElement("i"); l.style.left = (k / BEATS) * 100 + "%"; if (k < BEATS && tightTo.includes(k)) l.className = "hit"; $("btGrid").append(l); }
  $("btClips").replaceChildren(...shots.map((s) => { const c = document.createElement("i"); c.style.backgroundImage = "url(" + IMG + s + "-s.webp)"; return c; }));
  let d = "";
  for (let i = 0; i < 200; i++) { const b = (i / 200) * BEATS, x = 3 + 4 * Math.abs(Math.sin(i * 1.7)) + 13 * Math.exp(-(b % 1) * 3.2); d += "M" + (i * 6 + 3) + " " + (22 - x).toFixed(1) + "V" + (22 + x).toFixed(1); }
  $("btWave").setAttribute("d", d);
  function snapTo(on) {
    const ends = on ? tightTo : loose;
    [...$("btClips").children].forEach((c, k) => { c.style.width = ((ends[k] - (k ? ends[k - 1] : 0)) / BEATS) * 100 + "%"; });
    bt.classList.toggle("on", on); btGo.setAttribute("aria-pressed", String(on));
    btGo.textContent = on ? "Put them back" : "Put the cuts on the beat";
    btSay.textContent = on ? "7 cuts moved to the beat" : "7 cuts, none of them on the beat";
  }
  snapTo(false);
  btGo.addEventListener("click", () => snapTo(!bt.classList.contains("on")));
})();
