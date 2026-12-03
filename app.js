/* Daycoat product page. No framework: one fetch of product.json, a small state object, a render. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const DATA_URL = "kit/content/product.json";

  // Short "who is it for" lines, keyed by a slug of the variant title. Copy is ours; facts stay as the kit gives them.
  const FOR = {
    pocket: "To start. One for the bag.",
    twin: "One at home, one by the door.",
    refill: "Already have the case.",
    weekender: "Stick, spare and a tin for trips."
  };

  const money = (n) => "$" + n.toFixed(2);
  const perDayFmt = (n) => money(n) + "/day";
  const slug = (t) => t.toLowerCase().split(/[\s:]/)[0];

  /* Normalise whatever shape the real kit uses into what the page needs.
     Tolerates price in dollars or cents, "available" or "stock", "compare_at" names, etc. */
  function normalise(raw) {
    const num = (v) => (v == null || v === "" ? null : typeof v === "string" ? parseFloat(v.replace(/[^0-9.]/g, "")) : v);
    const toDollars = (v) => { const n = num(v); return n == null ? null : n > 500 ? n / 100 : n; };
    const daysPer = raw.facts?.days_per_stick ?? 30;
    const variants = (raw.variants || []).map((v) => {
      const title = v.title || v.name;
      const s = slug(title);
      const stock = v.available ?? v.inStock ?? (typeof v.stock === "string" ? !/sold/i.test(v.stock) : v.stock > 0);
      const sticks = v.days ? v.days / daysPer : /twin|weekender/.test(s) ? 2 : 1;
      return {
        id: v.id || s, key: s, title, detail: v.detail || v.size || "",
        price: toDollars(v.price), compare: toDollars(v.compare_at_price ?? v.compareAtPrice ?? v.was),
        available: !!stock, image: "kit/" + (v.image || `images/${s === "weekender" ? "set-weekender" : "stick-" + s}.svg`).replace(/^\.?\/?(kit\/)?/, ""),
        days: Math.round(sticks * daysPer)
      };
    });
    const codes = {};
    (raw.promo_codes || raw.promos || raw.codes || []).forEach((c) => { codes[String(c.code).toUpperCase()] = c; });
    const faqs = (raw.support?.faqs || raw.faqs || raw.support || []).map?.((f) => ({ q: f.q || f.question, a: f.a || f.answer })) || [];
    return {
      raw, variants, codes, faqs,
      unknownMsg: raw.promo_unknown_message || "We do not know this code.",
      desc: raw.description || "",
      shipping: raw.shipping?.rule || raw.shipping || "",
      freeOver: num(raw.shipping?.free_over),
      returns: raw.returns || "",
      contact: raw.support?.contact || raw.contact || ""
    };
  }

  const state = { data: null, selected: null, promo: null, buying: false };

  /* ---------- pricing ---------- */
  function totals() {
    const v = state.data.variants.find((x) => x.id === state.selected);
    const sub = v.price;
    const pct = state.promo ? Number(state.promo.value || 10) : 0;
    const disc = Math.round(sub * pct) / 100;
    const total = Math.max(0, sub - disc);
    return { v, sub, disc, total, perDay: total / v.days };
  }

  /* ---------- render ---------- */
  function renderVariants() {
    const list = $("[data-variants]");
    const best = Math.min(...state.data.variants.filter((v) => v.available).map((v) => v.price / v.days));
    list.innerHTML = state.data.variants.map((v) => {
      const perDay = v.price / v.days;
      const save = v.compare && v.compare > v.price ? v.compare - v.price : 0;
      const badge = !v.available ? `<span class="badge badge-out">Sold out</span>`
        : save ? `<span class="badge">Save ${money(save).replace(".00", "")}</span>` : "";
      const note = !v.available && state.data.variants.some((x) => x.key === "weekender" && x.available)
        ? `<p class="soldout-note">Back soon. <button type="button" class="link-btn" data-pick="weekender">The Weekender set includes a refill.</button></p>` : "";
      const tag = v.available ? "label" : "div";
      return `
      <${tag} class="variant${v.available ? "" : " is-soldout"}">
        ${badge}
        <input type="radio" name="variant" value="${v.id}" ${v.available ? "" : "disabled"} ${v.id === state.selected ? "checked" : ""}
          aria-describedby="vd-${v.id}" ${v.available ? "" : `aria-labelledby="vn-${v.id}"`}>
        <img class="v-img" src="${v.image}" alt="" width="800" height="1000" loading="lazy" decoding="async">
        <span class="v-name" id="vn-${v.id}">${v.title}</span>
        <span class="v-detail" id="vd-${v.id}">${v.detail}${FOR[v.key] ? ". " + FOR[v.key] : ""}${v.available ? "" : " Sold out."}</span>
        <span class="v-price">${money(v.price)}${v.compare ? ` <s><span class="sr-only">was </span>${money(v.compare)}</s>` : ""}</span>
        ${v.available ? `<span class="v-day"><b>${perDayFmt(perDay)}</b> <span>${v.days} days${Math.abs(perDay - best) < 1e-9 ? " · best value" : ""}</span></span>` : note}
      </${tag}>`;
    }).join("");
  }

  function renderSummary() {
    const t = totals();
    $("[data-subtotal]").textContent = money(t.sub);
    const row = $(".discount-row");
    row.hidden = !state.promo;
    if (state.promo) { $("[data-code-name]").textContent = state.promo.code.toUpperCase(); $("[data-discount]").textContent = "−" + money(t.disc); }
    $("[data-total]").textContent = money(t.total);
    $("[data-total-day]").textContent = `${perDayFmt(t.perDay)} for ${t.v.days} days`;
    if (!state.buying) $("[data-buy]").textContent = `Add to bag · ${money(t.total)}`;
    $("[data-sel-name]").textContent = t.v.title;
    $("[data-sticky-name]").textContent = t.v.title;
    $("[data-sticky-price]").textContent = money(t.total);
    renderShipping(t.total);
  }

  function renderShipping(total) {
    const d = state.data;
    let txt = d.shipping;
    if (d.freeOver) txt = total >= d.freeOver ? "Free shipping on this order." : `${money(d.freeOver - total)} away from free shipping. ` + d.shipping;
    $("[data-shipping]").textContent = txt;
  }

  function renderSupport() {
    const d = state.data;
    $("[data-desc]").textContent = d.desc;
    $("[data-returns]").textContent = d.returns;
    $("[data-faq]").innerHTML = d.faqs.map((f, i) => `
      <details${i === 0 ? " open" : ""}>
        <summary>${f.q}</summary>
        <div class="answer">${String(f.a).split(/\n+/).map((p) => `<p>${p}</p>`).join("")}</div>
      </details>`).join("");
    const c = $("[data-contact]");
    if (d.contact) { c.href = "mailto:" + d.contact; c.insertAdjacentHTML("afterend", `<p class="addr">${d.contact}</p>`); }
    const cheapest = Math.min(...d.variants.filter((v) => v.available).map((v) => v.price / v.days));
    $("[data-cheapest]").textContent = `from ${perDayFmt(cheapest)}`;
    const from = Math.min(...d.variants.filter((v) => v.available).map((v) => v.price));
    $("[data-from]").textContent = "from " + money(from).replace(".00", "");
    const offer = d.variants.find((v) => v.available && v.compare) || d.variants.find((v) => v.available);
    $("[data-offer-name]").textContent = offer.title;
    $("[data-offer-day]").textContent = money(offer.price / offer.days);
    $("[data-offer-save]").textContent = offer.compare ? `Save ${money(offer.compare - offer.price).replace(".00", "")}` : money(offer.price);
    $("[data-header-offer]").addEventListener("click", () => { state.selected = offer.id; renderVariants(); renderSummary(); });
  }

  /* ---------- promo ---------- */
  function applyPromo() {
    const input = $("#promo-input");
    const msg = $("#promo-msg");
    const code = input.value.trim().toUpperCase();
    input.value = code;
    input.removeAttribute("aria-invalid");
    if (!code) { msg.textContent = ""; return; }
    const c = state.data.codes[code];
    const expired = c && (/expired/i.test(c.status || "") || (c.ends && new Date(c.ends) < new Date()));
    if (c && !expired) {
      state.promo = c;
      msg.dataset.state = "ok";
      msg.innerHTML = `<span>✓ ${c.message || "Code applied."}</span><button type="button" class="link-btn" data-remove>Remove</button>`;
    } else {
      state.promo = null; // a new, failed code replaces the old one, so the total never shows a stale discount
      msg.dataset.state = c ? "expired" : "error";
      msg.textContent = c ? c.message : state.data.unknownMsg;
      if (!c) input.setAttribute("aria-invalid", "true");
    }
    renderSummary();
  }

  /* ---------- buy ---------- */
  function buy(e) {
    e.preventDefault();
    if (state.buying) return;
    const t = totals();
    if (!t.v.available) { $("[data-buy-error]").textContent = "That size is sold out. Pick another."; return; }
    state.buying = true;
    const btn = $("[data-buy]");
    btn.setAttribute("aria-disabled", "true");
    btn.textContent = "Adding…";
    setTimeout(() => {
      const box = $("[data-confirm]");
      box.innerHTML = `
        <h3><span data-icon="check"></span>In your bag.</h3>
        <p><strong>${t.v.title}</strong> · ${t.v.detail}</p>
        ${state.promo ? `<p>Code ${state.promo.code.toUpperCase()}: −${money(t.disc)}</p>` : ""}
        <p>Total <strong>${money(t.total)}</strong>. That is ${t.v.days} mornings covered, Tuesdays included.</p>
        <p class="muted">This is a demo page: nothing was charged.</p>`;
      box.hidden = false;
      inlineIcons(box);
      box.focus();
      state.buying = false;
      btn.removeAttribute("aria-disabled");
      btn.textContent = "Added ✓ · add another";
    }, 700);
  }

  /* ---------- icons: inline the kit's line icons so they take currentColor ---------- */
  const iconCache = {};
  function inlineIcons(root = document) {
    $$("[data-icon]", root).forEach(async (el) => {
      if (el.firstElementChild) return;
      const name = el.dataset.icon;
      iconCache[name] ??= fetch(`kit/icons/${name}.svg`).then((r) => r.text()).catch(() => "");
      el.innerHTML = await iconCache[name];
      el.querySelector("svg")?.setAttribute("aria-hidden", "true");
    });
  }

  /* ---------- wire up ---------- */
  function bind() {
    const form = $("#buy-form");
    form.addEventListener("change", (e) => {
      if (e.target.name === "variant") { state.selected = e.target.value; $("[data-buy-error]").textContent = ""; renderSummary(); }
    });
    form.addEventListener("click", (e) => {
      const pick = e.target.closest("[data-pick]");
      if (pick) {
        const v = state.data.variants.find((x) => x.key === pick.dataset.pick);
        state.selected = v.id; renderVariants(); renderSummary();
        $(`input[value="${v.id}"]`).focus();
      }
      if (e.target.closest("[data-apply]")) applyPromo();
      if (e.target.closest("[data-remove]")) { state.promo = null; $("#promo-input").value = ""; $("#promo-msg").textContent = ""; renderSummary(); $("#promo-input").focus(); }
    });
    $("#promo-input").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(); } });
    form.addEventListener("submit", buy);

    // Sticky bar on small screens once the buy button is out of view.
    const bar = $("[data-sticky]");
    const buyBtn = $("[data-buy]");
    const hero = $(".hero");
    let buyVisible = false, heroVisible = true;
    const sync = () => { const show = !buyVisible && !heroVisible; bar.classList.toggle("show", show); bar.toggleAttribute("inert", !show); bar.setAttribute("aria-hidden", String(!show)); };
    new IntersectionObserver(([e]) => { buyVisible = e.isIntersecting; sync(); }).observe($(".buy"));
    new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; sync(); }).observe(hero);
    $("[data-sticky-btn]").addEventListener("click", (e) => { e.preventDefault(); $("#buy").scrollIntoView(); $(`input[value="${state.selected}"]`).focus({ preventScroll: true }); });

  }


  /* ---------- hero demo: stick makes four swipes, film fades to clear ---------- */
  function heroDemo() {
    const svg = $(".demo"); if (!svg) return;
    const films = $$(".film", svg), gloss = $$(".gloss", svg), stick = $(".d-stick", svg);
    const step = $("[data-demo-step]"), toggle = $("[data-demo-toggle]");
    const proofs = $$(".proofs li");
    let phase = "";
    const setPhase = (ph) => { if (ph !== phase) { phase = ph; proofs.forEach((li) => li.classList.toggle("on", li.dataset.phase === ph)); } };
    const lens = films.map((p) => p.getTotalLength());
    films.forEach((p, i) => { p.style.strokeDasharray = lens[i]; });
    const REST = { x: 236, y: 250 };
    const SW = 700, GAP = 250, MOVE = 300;          // ms per swipe, pause, travel between swipes
    const swipeEnd = 4 * (SW + GAP + MOVE);           // about 5 s of swiping
    const DRY = 3200, WAKE = 2200, OUT = 4600, LOOP = WAKE + swipeEnd + DRY + OUT;
    const outEl = $(".sc-out", svg), zz = $(".sc-zz", svg), eyes = $(".d-eyes", svg), closedEyes = $(".d-closed", svg);
    const sealSvg = $(".seal svg"), sNum = $("[data-seal-num]"), sUnit = $("[data-seal-unit]"), prog = $(".clk-progress"), track = $(".clk-track"), ticks = $(".clk-ticks"), face = $(".clk-face"), disc = $(".sun-disc"), rays = $(".sun-rays");
    const CIRC = 2 * Math.PI * 66;
    prog.style.strokeDasharray = CIRC;
    const sealText = (n, u) => { if (sNum.textContent !== n) sNum.textContent = n; if (sUnit.textContent !== u) sUnit.textContent = u; };
    const sealState = (dryK, sunK, n, u) => { prog.style.strokeDashoffset = CIRC * (1 - dryK); [prog, track, ticks, face].forEach((el) => el.setAttribute("opacity", 1 - sunK)); disc.setAttribute("opacity", sunK); sealSvg.classList.toggle("is-sun", sunK > 0.5); rays.setAttribute("opacity", sunK); rays.style.transform = `scale(${0.6 + 0.4 * sunK})`; sealText(n, u); };
    const lerp = (a, b, t) => a + (b - a) * t;
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
    const place = (x, y) => stick.setAttribute("transform", `translate(${x} ${y})`);
    let start = null, paused = false, pausedAt = 0, visible = true, raf = 0, last = "";
    const say = (t) => { if (t !== last) { step.textContent = t; last = t; } };

    function frame(now) {
      if (start == null) start = now;
      const T = (now - start) % LOOP, t = T - WAKE;
      let prev = REST;
      for (let i = 0; i < 4; i++) {
        const t0 = i * (SW + GAP + MOVE), p = films[i];
        const a = p.getPointAtLength(0), b = p.getPointAtLength(lens[i]);
        if (t < t0) { p.style.strokeDashoffset = lens[i]; }
        else if (t < t0 + MOVE) { const k = ease((t - t0) / MOVE); place(lerp(prev.x, a.x, k), lerp(prev.y, a.y, k)); p.style.strokeDashoffset = lens[i]; say(["Forehead.", "Left cheek.", "Right cheek.", "Nose. Done."][i]); }
        else if (t < t0 + MOVE + SW) { const k = ease((t - t0 - MOVE) / SW), q = p.getPointAtLength(lens[i] * k); place(q.x, q.y); p.style.strokeDashoffset = lens[i] * (1 - k); say(["Forehead.", "Left cheek.", "Right cheek.", "Nose. Done."][i]); }
        else { p.style.strokeDashoffset = 0; }
        prev = b;
      }
      if (t >= swipeEnd - GAP) {                      // stick goes home while the film dries clear
        const k = Math.min(1, (t - swipeEnd + GAP) / 600);
        place(lerp(prev.x, REST.x, ease(k)), lerp(prev.y, REST.y, ease(k)));
      }
      const dry = Math.max(0, Math.min(1, (t - swipeEnd) / DRY));
      films.forEach((p) => { p.style.opacity = 1 - ease(dry); });
      gloss.forEach((g) => { g.style.strokeOpacity = Math.sin(dry * Math.PI) * 0.7; });
      const outK = Math.max(0, Math.min(1, (t - swipeEnd - DRY) / 700));
      outEl.setAttribute("opacity", ease(outK));
      zz.setAttribute("opacity", T < WAKE * 0.6 ? 1 : Math.max(0, 1 - (T - WAKE * 0.6) / 400));
      eyes.setAttribute("opacity", T > WAKE * 0.6 ? 1 : 0); closedEyes.setAttribute("opacity", T > WAKE * 0.6 ? 0 : 1);
      if (T < WAKE) sealState(0, 0, "7:00", "AM");
      else if (t < swipeEnd) sealState(0, 0, `${Math.min(4, Math.floor(t / (SW + GAP + MOVE)) + 1)}/4`, "SWIPES");
      else if (t < swipeEnd + DRY) sealState(dry, 0, String(Math.max(0, Math.round(60 * (1 - dry)))), "SEC");
      else sealState(1, outK, outK < 0.5 ? "0" : "50", outK < 0.5 ? "SEC" : "SPF");
      if (T < WAKE) { say("7:00. Tuesday."); setPhase(""); }
      else if (t < swipeEnd) setPhase("swipe");
      else if (t < swipeEnd + DRY * 0.75) { say("Dries clear in 60 seconds. (Sped up.)"); setPhase("dry"); }
      else if (t < swipeEnd + DRY) say("Clear. No film. No scent.");
      else if (t < swipeEnd + DRY + OUT / 2) { say("7:03. Out the door."); setPhase("dry"); }
      else { say(`${$("[data-cheapest]").textContent.replace("from ", "From ")}. Every day.`); setPhase("price"); }
      raf = requestAnimationFrame(frame);
    }
    const run = () => { cancelAnimationFrame(raf); if (!paused && visible) { if (pausedAt) { start = performance.now() - pausedAt; pausedAt = 0; } raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); if (start != null && !pausedAt) pausedAt = (performance.now() - start) % LOOP || 1; };
    const finalState = () => { films.forEach((p) => { p.style.strokeDashoffset = 0; p.style.opacity = 0; }); place(REST.x, REST.y); outEl.setAttribute("opacity", 1); zz.setAttribute("opacity", 0); eyes.setAttribute("opacity", 1); closedEyes.setAttribute("opacity", 0); sealState(1, 1, "50", "SPF"); say("Four swipes. Clear in a minute. Out the door."); };

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { finalState(); toggle.hidden = true; return; }
    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.setAttribute("aria-pressed", String(paused));
      toggle.textContent = paused ? "Play animation" : "Pause animation";
      if (paused) stop(); else run();
    });
    const demoIO = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); else stop(); });
    demoIO.observe(svg);
  }

  async function init() {
    inlineIcons();
    heroDemo();
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error(res.status);
      state.data = normalise(await res.json());
    } catch (err) {
      $("[data-variants]").innerHTML = `<p class="error-msg" role="alert">Sizes did not load. Refresh the page, or email us.</p>`;
      return;
    }
    const d = state.data;
    // Preselect the anchor (variant with a was-price, i.e. Twin), else the first in stock. Never a sold-out one.
    state.selected = (d.variants.find((v) => v.available && v.compare) || d.variants.find((v) => v.available)).id;
    renderVariants();
    renderSupport();
    renderSummary();
    bind();
  }

  init();
})();
