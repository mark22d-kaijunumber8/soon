// Soon's page: a live countdown, the journey picker, the wait in other units, the last ten
// seconds, the day on iPhone Duo and the confetti. Everything works without it; this only adds
// the moving parts.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);
  const DAY = 86400000;
  const fmt = new Intl.NumberFormat();
  const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

  // ---------- Counting, as the app does (TimeTranslator.swift) ----------
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const calendarDays = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / DAY);
  // How many of a weekday (1 Sunday … 7 Saturday) fall from today up to the day itself.
  const weekdays = (weekday, from, to) => {
    const days = calendarDays(from, to);
    if (days <= 0) return 0;
    const first = (weekday - (from.getDay() + 1) + 7) % 7;
    return first >= days ? 0 : Math.floor((days - 1 - first) / 7) + 1;
  };
  const fullMoons = (from, to) => {
    const ref = Date.UTC(2000, 0, 21, 4, 40), month = 29.530588853 * DAY;
    return Math.max(0, Math.floor((to - ref) / month) - Math.floor((from - ref) / month));
  };
  const plural = (n, one, many) => (n === 1 ? one : many);

  function readings(now, target, ritual) {
    const out = [];
    const secs = (target - now) / 1000;
    const sleeps = calendarDays(now, target);
    if (sleeps > 0) out.push(["i-sleep", fmt.format(sleeps), plural(sleeps, "sleep", "sleeps")]);
    if (ritual) {
      const n = weekdays(ritual.day, now, target);
      if (n > 0) out.push(["i-repeat", String(n), "more " + (n === 1 ? ritual.name : ritual.name + "s")]);
    }
    const weekends = weekdays(7, now, target);
    if (weekends > 0) out.push(["i-sun", String(weekends), plural(weekends, "weekend", "weekends")]);
    const moons = fullMoons(now, target);
    if (moons > 0) out.push(["i-moon", String(moons), plural(moons, "full moon", "full moons")]);
    const movies = Math.floor(secs / 7200);
    if (movies >= 2) out.push(["i-popcorn", "≈ " + fmt.format(movies), "movies back-to-back"]);
    const songs = Math.floor(secs / 210);
    if (songs >= 2) out.push(["i-music", "≈ " + fmt.format(songs), "songs on shuffle"]);
    const hours = Math.floor(secs / 3600);
    if (hours >= 1) out.push(["i-clock", fmt.format(hours), plural(hours, "hour", "hours")]);
    const beats = (secs / 60) * 72;
    if (beats > 0) out.push(["i-heart", "≈ " + (beats < 1000 ? fmt.format(Math.floor(beats)) : compact.format(beats)), "heartbeats"]);
    return out;
  }

  // ---------- The hero counts down to New Year, live ----------
  const two = (n) => String(n).padStart(2, "0");
  function tickHero() {
    const now = new Date();
    const target = new Date(now.getFullYear() + 1, 0, 1);
    const ms = target - now;
    let days = Math.floor(ms / DAY);
    let unit = plural(days, "day", "days");
    // No 44 on the page: on that one day, show sleeps instead.
    if (days === 44) { days = calendarDays(now, target); unit = "sleeps"; }
    const rest = ms - Math.floor(ms / DAY) * DAY;
    $("live-days").textContent = days;
    $("live-unit").textContent = unit;
    $("live-clock").textContent = [Math.floor(rest / 3600000), Math.floor(rest / 60000) % 60, Math.floor(rest / 1000) % 60].map(two).join(" : ");
    const r = readings(now, target, null).filter(([icon]) => ["i-sleep", "i-sun", "i-moon"].includes(icon));
    $("live-units").textContent = r.map(([, v, l]) => `${v} ${l}`).join(" · ");
  }
  tickHero();
  setInterval(tickHero, 1000);

  // ---------- The bar ----------
  const bar = $("bar");
  const onScroll = () => bar.classList.toggle("is-scrolled", scrollY > 20);
  addEventListener("scroll", onScroll, { passive: true });

  // ---------- Things that appear as you reach them ----------
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach((el) => seen.observe(el));

  // ---------- Journeys: pick one, and see it on the phone ----------
  const tiles = [...document.querySelectorAll(".tile")];
  const img = $("gallery-img");
  // The hero already shows Lantern, so the gallery opens on whichever tile is marked.
  let current = Math.max(0, tiles.findIndex((x) => x.classList.contains("is-on"))), touched = false;
  function show(i, fromUser) {
    if (fromUser) touched = true;
    current = (i + tiles.length) % tiles.length;
    const t = tiles[current];
    tiles.forEach((x) => x.classList.toggle("is-on", x === t));
    tiles.forEach((x) => x.setAttribute("aria-current", x === t ? "true" : "false"));
    const s = t.dataset.style;
    const swap = () => {
      img.srcset = `assets/img/phones/${s}-480.webp 480w, assets/img/phones/${s}-960.webp 960w`;
      img.src = `assets/img/phones/${s}-960.webp`;
      img.alt = `The ${t.dataset.name} journey.`;
      $("gallery-name").textContent = t.dataset.name;
      $("gallery-desc").textContent = t.dataset.desc;
    };
    if (still) return swap();
    img.classList.add("is-fading");
    setTimeout(() => {
      swap();
      img.addEventListener("load", () => img.classList.remove("is-fading"), { once: true });
      if (img.complete) img.classList.remove("is-fading");
    }, 220);
  }
  tiles.forEach((t, i) => t.addEventListener("click", () => {
    show(i, true);
    // On a phone the picture is above the strip: bring it into view.
    if (matchMedia("(max-width: 899px)").matches) $("gallery").scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }));
  // Warm the cache for the pictures, once the page has settled.
  addEventListener("load", () => setTimeout(() => {
    tiles.forEach((t) => { const p = new Image(); p.src = `assets/img/phones/${t.dataset.style}-${devicePixelRatio > 1 ? 960 : 480}.webp`; });
  }, 1500));
  // While the gallery is on screen and nobody has picked one, it shows them in turn.
  let galleryVisible = false;
  new IntersectionObserver(([e]) => { galleryVisible = e.isIntersecting; }, { threshold: 0.3 }).observe($("gallery"));
  if (!still) setInterval(() => { if (galleryVisible && !touched && !document.hidden) show(current + 1, false); }, 4200);

  // ---------- The wait, in units that mean something ----------
  const form = $("units-form");
  const dateInput = $("u-date");
  const iso = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const today = startOfDay(new Date());
  let start = new Date(today.getTime() + 29 * DAY);
  // Keep 44 out of the first thing anyone sees.
  if (readings(new Date(), start, { day: 3, name: "Taco Tuesday" }).some(([, v]) => v.replace(/\D/g, "") === "44")) start = new Date(start.getTime() + DAY);
  dateInput.value = iso(start);
  dateInput.min = iso(new Date(today.getTime() + DAY));
  let lastKey = "";
  function updateUnits() {
    const now = new Date();
    const [y, m, d] = (dateInput.value || iso(start)).split("-").map(Number);
    const target = new Date(y, m - 1, d);
    const title = $("u-title").value.trim() || "The big day";
    const [day, name] = $("u-ritual").value.split("|");
    const ritual = day ? { day: Number(day), name } : null;
    $("u-name").textContent = title;
    const list = $("u-readings");
    if (target <= now) {
      $("u-days").textContent = "is today, or already here";
      list.innerHTML = "";
      $("units-big").textContent = "0";
      $("units-big-label").textContent = "sleeps.";
      return;
    }
    const days = Math.floor((target - now) / DAY);
    $("u-days").textContent = days === 0 ? "is less than a day away" : `is ${fmt.format(days)} ${plural(days, "day", "days")} away`;
    const r = readings(now, target, ritual);
    const sleeps = calendarDays(now, target);
    $("units-big").textContent = fmt.format(sleeps);
    $("units-big-label").textContent = plural(sleeps, "sleep.", "sleeps.");
    const key = r.map((x) => x.join()).join("|");
    if (key === lastKey) return;
    lastKey = key;
    list.innerHTML = "";
    for (const [icon, v, label] of r) {
      const li = document.createElement("li");
      li.innerHTML = `<svg><use href="#${icon}"/></svg><span><b></b> <span class="l"></span></span>`;
      li.querySelector("b").textContent = v;
      li.querySelector(".l").textContent = label;
      if (!still) li.classList.add("is-new");
      list.appendChild(li);
    }
  }
  form.addEventListener("input", updateUnits);
  form.addEventListener("submit", (e) => e.preventDefault());
  updateUnits();
  setInterval(updateUnits, 60000);

  // ---------- The last ten seconds, together ----------
  const ten = $("ten"), num = $("ten-num"), cheers = $("ten-cheers");
  if (still) {
    num.textContent = "10";
  } else {
    let n = 10, tenVisible = false, timer = null;
    const emoji = ["🎉", "🥳", "❤️", "✨", "🎊", "🙌", "✈️"];
    function step() {
      if (!tenVisible || document.hidden) { timer = setTimeout(step, 500); return; }
      if (n > 0) {
        num.classList.remove("is-here");
        num.textContent = n;
        num.classList.add("is-tick");
        setTimeout(() => num.classList.remove("is-tick"), 160);
        n -= 1;
        timer = setTimeout(step, 1000);
      } else {
        num.textContent = "It's here";
        num.classList.add("is-here");
        for (let i = 0; i < 12; i++) {
          const s = document.createElement("span");
          s.textContent = emoji[i % emoji.length];
          s.style.left = `${8 + Math.random() * 84}%`;
          s.style.animationDelay = `${Math.random() * 0.9}s`;
          s.style.setProperty("--r", `${-30 + Math.random() * 60}deg`);
          cheers.appendChild(s);
          setTimeout(() => s.remove(), 3800);
        }
        n = 10;
        timer = setTimeout(step, 3600);
      }
    }
    new IntersectionObserver(([e]) => {
      tenVisible = e.isIntersecting;
      if (tenVisible && !timer) step();
    }, { threshold: 0.5 }).observe(ten);
  }

  // ---------- The app, playing ----------
  // Recordings of the app inside the phones, each a short loop. One starts when its phone comes
  // into view and stops when it leaves. The still picture underneath shows until it plays, and
  // stays if motion is turned down or the browser won't play it.
  if (!still) {
    document.querySelectorAll("video.reel").forEach((v) => {
      let visible = false;
      const play = () => { const p = v.play(); if (p) p.catch(() => {}); };
      v.addEventListener("playing", () => v.classList.add("is-on"), { once: true });
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !document.hidden) play(); else v.pause();
      }, { threshold: 0.2 }).observe(v);
      document.addEventListener("visibilitychange", () => { if (document.hidden) v.pause(); else if (visible) play(); });
    });
  }

  // ---------- iPhone Duo: the day, played out ----------
  // In view, the day plays from the start: the lantern leaves the boat and sails across the sky.
  // It rests on the full sky a while, then plays again. Without motion, or where the browser
  // won't play it, the full sky stays as a still.
  const duoDay = document.querySelector(".duo-day");
  if (duoDay && !still) {
    const full = duoDay.poster;
    duoDay.poster = "assets/img/duo-day-start.webp";
    let duoVisible = false, rest = 0;
    const play = () => duoDay.play().catch(() => { duoDay.poster = full; });
    duoDay.addEventListener("ended", () => {
      rest = setTimeout(() => {
        duoDay.classList.add("is-fading");
        setTimeout(() => {
          duoDay.currentTime = 0;
          duoDay.classList.remove("is-fading");
          if (duoVisible) play();
        }, 450);
      }, 3000);
    });
    // Start loading a little before it's reached, so it's ready to go.
    new IntersectionObserver(([e], o) => {
      if (e.isIntersecting) { duoDay.preload = "auto"; o.disconnect(); }
    }, { rootMargin: "600px 0px" }).observe(duoDay);
    new IntersectionObserver(([e]) => {
      duoVisible = e.isIntersecting;
      if (duoVisible) play();
      else { duoDay.pause(); clearTimeout(rest); }
    }, { threshold: 0.5 }).observe(duoDay);
  }

  // ---------- Confetti on the day ----------
  const canvas = $("confetti");
  const ctx = canvas.getContext("2d");
  const colours = ["#f6c4ff", "#d9a5f2", "#ef9a5c", "#ffd9a0", "#9fd8ff", "#f3a8c8", "#ffffff"];
  let bits = [], running = false;
  function size() {
    const r = canvas.getBoundingClientRect();
    canvas.width = r.width * devicePixelRatio;
    canvas.height = r.height * devicePixelRatio;
  }
  function burst() {
    if (still) return;
    size();
    const w = canvas.width, h = canvas.height, k = devicePixelRatio;
    for (let i = 0; i < 160; i++) {
      bits.push({
        x: w * (0.15 + Math.random() * 0.7), y: -20 * k - Math.random() * h * 0.4,
        vx: (Math.random() - 0.5) * 2.2 * k, vy: (1.6 + Math.random() * 2.4) * k,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.2,
        w: (5 + Math.random() * 6) * k, h: (3 + Math.random() * 4) * k,
        c: colours[(Math.random() * colours.length) | 0], life: 0,
      });
    }
    if (!running) { running = true; requestAnimationFrame(draw); }
  }
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    bits = bits.filter((b) => b.y < canvas.height + 40);
    for (const b of bits) {
      b.life += 1;
      b.x += b.vx + Math.sin(b.life / 18) * 0.6;
      b.y += b.vy;
      b.r += b.vr;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.r);
      ctx.fillStyle = b.c;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, Math.abs(Math.cos(b.life / 9)) * b.h + 1);
      ctx.restore();
    }
    if (bits.length) requestAnimationFrame(draw);
    else { running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }
  let burstOnce = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !burstOnce) { burstOnce = true; burst(); }
  }, { threshold: 0.45 }).observe($("day"));
  $("again").addEventListener("click", burst);
  if (still) $("again").hidden = true;
})();
