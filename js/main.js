/* ==========================================================================
   FRESH FOOD DISTRIBUIDORA - Interacciones y animación
   Mejora progresiva: sin GSAP / Lenis la página sigue siendo completa y usable.

   ÍNDICE
   01 Helpers y configuración     08 Presentaciones (panel horizontal)
   02 Loader                      09 Pestañas 100% leche / imitación
   03 WhatsApp                    10 Acordeón de clientes
   04 Navegación y menú           11 Tarjetas apiladas y línea de tiempo
   05 Hero (canvas, órbita)       12 Preguntas frecuentes
   06 Reveal, scrub y contadores  13 Formulario
   07 GSAP: scroll y parallax     14 Arranque

   No se usa window.addEventListener("scroll"): el scroll lo gestionan
   ScrollTrigger e IntersectionObserver.
   ========================================================================== */

(() => {
  "use strict";

  /* ------------------------------------------------------------------------
     01 HELPERS Y CONFIGURACIÓN
     ------------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const root = document.documentElement;
  const body = document.body;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  const WA_NUMBER = (body.dataset.whatsapp || "").replace(/\D/g, "");
  const WA_DEFAULT = "Hola, quiero pedir una cotización de queso para mi negocio.";

  let lenis = null;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  // Un solo refresco de ScrollTrigger con antirrebote (cada refresco mide y re-maqueta toda la página)
  let refreshTimer = 0;
  const refreshST = (delay = 250) => {
    if (!hasGSAP) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => window.ScrollTrigger.refresh(), delay);
  };

  // Ejecuta tareas una por una en tiempo inactivo para no crear una sola tarea larga
  const idle = (cb) => ("requestIdleCallback" in window ? window.requestIdleCallback(cb, { timeout: 300 }) : setTimeout(cb, 16));
  const runChunks = (list, done) => {
    const step = () => {
      const fn = list.shift();
      if (!fn) { if (done) done(); return; }
      safe(fn);
      idle(step);
    };
    idle(step);
  };
  const pad3 = (n) => String(Math.round(n)).padStart(3, "0");

  const waUrl = (text) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text || WA_DEFAULT)}`;

  const scrollToTarget = (target, offset = 0) => {
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.6 });
    else target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  };

  const lockScroll = (locked) => {
    if (lenis) (locked ? lenis.stop() : lenis.start());
    root.style.overflow = locked ? "hidden" : "";
  };

  /* ------------------------------------------------------------------------
     02 LOADER
     Avance real: espera fuentes + imagen principal; progreso con curva suave.
     ------------------------------------------------------------------------ */
  function initLoader() {
    const loader = $("#loader");
    if (!loader) { revealSite(); return; }

    const fill = $("#loaderFill");
    const pctEl = $("#loaderPct");
    const statusEl = $("#loaderStatus");
    const stages = [
      [0, "Cargando catálogo"],
      [34, "Preparando presentaciones"],
      [68, "Listo para tu pedido"],
    ];

    const minTime = reduceMotion ? 500 : 1700;
    const maxTime = 7000;
    const start = performance.now();
    let assetsReady = false;
    let shown = 0;
    let finished = false;

    const heroImg = $(".orbit__core img");
    const waitFonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    const waitImg = new Promise((res) => {
      if (!heroImg || heroImg.complete) return res();
      heroImg.addEventListener("load", res, { once: true });
      heroImg.addEventListener("error", res, { once: true });
    });
    Promise.all([waitFonts, waitImg]).then(() => { assetsReady = true; });

    const finish = () => {
      if (finished) return;
      finished = true;
      loader.classList.add("is-leaving");
      setTimeout(() => {
        loader.classList.add("is-done");
        setTimeout(revealSite, 380);
        setTimeout(() => {
          loader.classList.add("is-gone");
          loader.setAttribute("aria-hidden", "true");
          loader.remove();
        }, 1500);
      }, 450);
    };

    const tick = (now) => {
      const t = now - start;
      // Curva ease-out hasta 92%; el último tramo sólo avanza cuando hay assets listos
      const timed = 1 - Math.pow(1 - clamp(t / minTime, 0, 1), 2.2);
      const cap = assetsReady || t > maxTime ? 1 : 0.92;
      const target = Math.min(timed, cap);
      shown += (target - shown) * 0.18;
      if (target - shown < 0.0008) shown = target;

      const pct = shown * 100;
      if (fill) fill.style.transform = `scaleX(${shown})`;
      if (pctEl) pctEl.textContent = pad3(pct);
      if (statusEl) {
        const stage = stages.filter(([from]) => pct >= from).pop();
        if (stage && statusEl.textContent !== stage[1]) statusEl.textContent = stage[1];
      }

      if (shown >= 0.999 && t >= minTime) {
        if (pctEl) pctEl.textContent = "100";
        finish();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* Libera el sitio: arranca animaciones de entrada y devuelve el scroll */
  let siteRevealed = false;
  function revealSite() {
    if (siteRevealed) return;
    siteRevealed = true;
    root.classList.add("is-ready");
    setTimeout(() => {
      root.classList.remove("is-loading");
      root.style.overflow = "";
      if (lenis) lenis.start();
    }, 700);

    // Mensaje del botón de WhatsApp: se muestra una vez en escritorio
    const wa = $("#waFloat");
    if (wa && finePointer) {
      setTimeout(() => wa.classList.add("show-tip"), 3200);
      setTimeout(() => wa.classList.remove("show-tip"), 7600);
    }
  }

  /* ------------------------------------------------------------------------
     03 WHATSAPP: todos los [data-wa] abren el chat con mensaje prellenado
     ------------------------------------------------------------------------ */
  function initWhatsApp() {
    if (!WA_NUMBER || /^0+$/.test(WA_NUMBER.slice(2))) {
      console.warn("[Fresh Food] Configura el número real en <body data-whatsapp=\"52XXXXXXXXXX\">. Ahora usa un número de ejemplo.");
    }
    $$("[data-wa]").forEach((a) => {
      a.href = waUrl(a.dataset.wa);
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    });
  }

  /* ------------------------------------------------------------------------
     04 NAVEGACIÓN, MENÚ MÓVIL, ANCLAS
     ------------------------------------------------------------------------ */
  function initNav() {
    const nav = $("#nav");
    const toggle = $("#navToggle");
    const menu = $("#menu");

    const setMenu = (open) => {
      if (!toggle || !menu) return;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      menu.classList.toggle("is-open", open);
      menu.setAttribute("aria-hidden", String(!open));
      lockScroll(open);
      if (nav) nav.classList.remove("is-hidden");
    };

    if (toggle && menu) {
      toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && menu.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
      });
      window.matchMedia("(min-width: 1024px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });
    }

    // Anclas internas con scroll suave (Lenis o nativo)
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.hasAttribute("data-wa")) return;
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      const wasOpen = menu && menu.classList.contains("is-open");
      if (wasOpen) setMenu(false);
      // Con el panel horizontal fijado, anclar al inicio de la sección
      setTimeout(() => scrollToTarget(target, id === "#inicio" ? 0 : -12), wasOpen ? 80 : 0);
      history.replaceState(null, "", id);
    });

    // Enlace activo según la sección visible
    const links = $$(".nav__links a");
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          links.forEach((l) => l.classList.remove("is-active"));
          const link = map.get(en.target.id);
          if (link) link.classList.add("is-active");
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      map.forEach((_, id) => { const sec = document.getElementById(id); if (sec) io.observe(sec); });
      // Al volver al hero o al llegar a secciones sin enlace, se limpia
      ["inicio", "preguntas", "contacto", "tipos", "clientes"].forEach((id) => {
        const sec = document.getElementById(id);
        if (!sec) return;
        new IntersectionObserver((entries) => {
          entries.forEach((en) => { if (en.isIntersecting) links.forEach((l) => l.classList.remove("is-active")); });
        }, { rootMargin: "-45% 0px -50% 0px" }).observe(sec);
      });
    }
  }

  /* ------------------------------------------------------------------------
     05 HERO: texto circular, canvas de partículas, magnetismo, inclinación
     ------------------------------------------------------------------------ */
  function initCircleText() {
    const el = $("[data-circle-text]");
    if (!el) return;
    const chars = Array.from(el.dataset.circleText);
    const step = 360 / chars.length;
    const frag = document.createDocumentFragment();
    chars.forEach((ch, i) => {
      const s = document.createElement("span");
      s.textContent = ch === " " ? " " : ch;
      s.style.setProperty("--a", `${(i * step).toFixed(3)}deg`);
      if (ch === "/") s.className = "sep";
      frag.appendChild(s);
    });
    el.appendChild(frag);
  }

  /* Partículas cálidas que suben (migas de queso / brasas) y se unen por proximidad */
  function initHeroCanvas() {
    const canvas = $("#heroCanvas");
    const hero = $(".hero");
    if (!canvas || !hero || reduceMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const colors = ["255,179,15", "255,106,16", "255,214,120", "255,255,255"];
    const pointer = { x: -9999, y: -9999 };
    let w = 0, h = 0, particles = [], running = false, raf = 0;

    const make = (randomY) => ({
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + 10,
      r: Math.random() * 2 + 0.7,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -(Math.random() * 0.34 + 0.08),
      c: colors[(Math.random() * colors.length) | 0],
      a: Math.random() * 0.55 + 0.2,
      p: Math.random() * Math.PI * 2,
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = clamp(Math.round((w * h) / 17000), 24, w < 640 ? 34 : 80);
      particles = Array.from({ length: count }, () => make(true));
    };

    let last = 0;
    const frame = (t) => {
      if (running && t - last < 30) { raf = requestAnimationFrame(frame); return; } // tope ~33 fps
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = p.x - pointer.x, dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 19600) { // repulsión suave a 140px del cursor
          const f = (1 - Math.sqrt(d2) / 140) * 1.4;
          p.x += (dx / (Math.sqrt(d2) || 1)) * f;
          p.y += (dy / (Math.sqrt(d2) || 1)) * f;
        }
        p.x += p.vx + Math.sin(t * 0.0006 + p.p) * 0.12;
        p.y += p.vy;
        if (p.y < -12 || p.x < -12 || p.x > w + 12) { particles[i] = make(false); continue; }

        const tw = 0.6 + Math.sin(t * 0.002 + p.p) * 0.4;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${p.c},${(p.a * tw).toFixed(3)})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const ex = p.x - q.x, ey = p.y - q.y;
          const dd = ex * ex + ey * ey;
          if (dd < 9000) {
            ctx.strokeStyle = `rgba(255,179,15,${((1 - dd / 9000) * 0.16).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
      }
      if (running) raf = requestAnimationFrame(frame);
    };

    const play = () => { if (!running) { running = true; raf = requestAnimationFrame(frame); } };
    const pause = () => { running = false; cancelAnimationFrame(raf); };

    resize();
    new ResizeObserver(resize).observe(canvas);
    // Sólo anima cuando el hero se ve y la pestaña está activa
    new IntersectionObserver(([en]) => (en.isIntersecting ? play() : pause()), { threshold: 0.01 }).observe(hero);
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

    if (finePointer) {
      hero.addEventListener("pointermove", (e) => {
        const r = canvas.getBoundingClientRect();
        pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
      });
      hero.addEventListener("pointerleave", () => { pointer.x = pointer.y = -9999; });
    }
  }

  /* Botones magnéticos: se acercan al cursor (sólo con ratón) */
  function initMagnetic() {
    if (!finePointer || reduceMotion) return;
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${((e.clientX - (r.left + r.width / 2)) * 0.22).toFixed(1)}px`);
        el.style.setProperty("--my", `${((e.clientY - (r.top + r.height / 2)) * 0.32).toFixed(1)}px`);
      });
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--mx", "0px");
        el.style.setProperty("--my", "0px");
      });
    });
  }

  /* Inclinación 3D de la órbita del hero */
  function initTilt() {
    if (!finePointer || reduceMotion) return;
    $$("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--ry", `${(nx * 12).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${(-ny * 12).toFixed(2)}deg`);
      });
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* Foco luminoso que sigue al cursor en las tarjetas del bento */
  function initSpotlight() {
    if (!finePointer) return;
    $$("[data-spot]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    });
  }

  /* ------------------------------------------------------------------------
     06 REVEAL AL ENTRAR EN PANTALLA, TEXTO SCRUB, CONTADORES
     ------------------------------------------------------------------------ */
  function initReveal() {
    const items = $$("[data-reveal]");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.removeAttribute("data-reveal"));
      return;
    }
    const show = (el) => {
      el.classList.add("is-in");
      // Cuando termina, se libera el elemento para que recupere sus propias transiciones
      const delay = parseFloat(getComputedStyle(el).getPropertyValue("--d")) || 0;
      setTimeout(() => {
        el.removeAttribute("data-reveal");
        el.classList.remove("is-in");
      }, (delay + 1.6) * 1000);
    };
    // Los elementos "mask" nacen recortados al 100%: se observa su contenedor, no el elemento
    const groups = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        (groups.get(en.target) || [en.target]).forEach(show);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach((el) => {
      if (el.dataset.reveal === "mask") {
        const host = el.parentElement;
        if (!groups.has(host)) { groups.set(host, []); io.observe(host); }
        groups.get(host).push(el);
      } else {
        io.observe(el);
      }
    });
  }

  /* Divide el párrafo en palabras; GSAP las pasa de gris a tinta con el scroll.
     El texto completo queda como sr-only para lectores de pantalla (las palabras sueltas son aria-hidden). */
  function initScrubText() {
    const p = $("[data-scrub]");
    if (!p || !hasGSAP || reduceMotion) return;
    const keys = ["restaurantes,", "cafeterías", "quesos", "WhatsApp"];
    const original = p.textContent.trim();
    const words = original.split(/\s+/);

    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = original;

    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    words.forEach((word, i) => {
      const s = document.createElement("span");
      s.className = "w" + (keys.includes(word) ? " w--key" : "");
      s.textContent = word;
      visual.appendChild(s);
      if (i < words.length - 1) visual.appendChild(document.createTextNode(" "));
    });
    p.textContent = "";
    p.append(sr, visual);
    root.classList.add("has-scrub");

    const tl = window.gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: p, start: "top 82%", end: "bottom 48%", scrub: 0.6 },
    });
    $$(".w", visual).forEach((w, i) => {
      const vars = { color: "#0a0a0c", duration: 1 };
      if (w.classList.contains("w--key")) vars.backgroundSize = "100% 100%";
      tl.to(w, vars, i * 0.5);
    });
  }

  function initCounters() {
    const nums = $$("[data-count]");
    if (!nums.length || reduceMotion || !("IntersectionObserver" in window)) return;
    nums.forEach((n) => { n.textContent = "0"; });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const el = en.target;
        const end = parseInt(el.dataset.count, 10) || 0;
        const dur = 1400;
        const t0 = performance.now();
        const step = (now) => {
          const k = clamp((now - t0) / dur, 0, 1);
          el.textContent = String(Math.round(end * (1 - Math.pow(1 - k, 4))));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    nums.forEach((n) => io.observe(n));
  }

  /* ------------------------------------------------------------------------
     07 GSAP: Lenis, progreso, parallax y salida del hero
     ------------------------------------------------------------------------ */
  function initScrollEngine() {
    if (!hasGSAP) return;
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    // Los refrescos automáticos de load/DOMContentLoaded se sustituyen por refreshST()
    ScrollTrigger.config({ autoRefreshEvents: "visibilitychange,resize" });

    // Scroll suave. Se omite con reduced-motion y en táctil (el nativo ya es fluido)
    if (typeof window.Lenis !== "undefined" && !reduceMotion) {
      lenis = new window.Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
      // Si el loader sigue activo, el scroll arranca bloqueado
      if (root.classList.contains("is-loading")) lenis.stop();
    }

    // Barra de progreso de lectura
    const bar = $("#progressBar");
    if (bar) {
      gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
    }

    // Navegación: estilo al hacer scroll y ocultar al bajar
    const nav = $("#nav");
    if (nav) {
      ScrollTrigger.create({
        start: 0, end: "max",
        onUpdate: (self) => {
          const y = self.scroll();
          nav.classList.toggle("is-scrolled", y > 40);
          const menuOpen = $("#menu") && $("#menu").classList.contains("is-open");
          nav.classList.toggle("is-hidden", self.direction === 1 && y > 520 && !menuOpen);
          if (self.direction === -1) nav.classList.remove("is-hidden");
        },
      });
    }

    if (reduceMotion) return;

    // Hero: el contenido se desliza más lento que el scroll (profundidad)
    const hero = $(".hero");
    if (hero) {
      gsap.to($(".hero__grid"), { y: 90, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      gsap.to($(".hero__bg"), { y: 60, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
    }

    // Parallax en imágenes con data-parallax
    $$("[data-parallax]").forEach((img) => {
      const v = parseFloat(img.dataset.parallax) || 0.1;
      const scale = 1 + v * 1.6;
      gsap.set(img, { scale });
      gsap.fromTo(img, { yPercent: -v * 50 }, {
        yPercent: v * 50, ease: "none",
        scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true },
      });
    });
  }

  /* ------------------------------------------------------------------------
     08 PRESENTACIONES: panel horizontal fijado (≥900px, sin reduced-motion)
     En móvil se apila en vertical.
     ------------------------------------------------------------------------ */
  function initFormats() {
    if (!hasGSAP || reduceMotion) return;
    const section = $(".formats");
    const track = $("#formatsTrack");
    const bar = $("#formatsBar");
    if (!section || !track) return;
    const { gsap, ScrollTrigger } = window;

    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px)", () => {
      root.classList.add("has-pan");
      const distance = () => Math.max(0, track.scrollWidth - section.clientWidth);

      gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top+=" + 12,
          end: () => "+=" + distance(),
          pin: true,
          scrub: 0.7,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => { if (bar) bar.style.transform = `scaleX(${self.progress.toFixed(4)})`; },
        },
      });

      refreshST(60);
      return () => {
        root.classList.remove("has-pan");
        if (bar) bar.style.transform = "";
        refreshST(60);
      };
    });
  }

  /* ------------------------------------------------------------------------
     09 PESTAÑAS: 100% leche / imitación
     ------------------------------------------------------------------------ */
  function initTabs() {
    const seg = $(".seg");
    if (!seg) return;
    const tabs = $$('[role="tab"]', seg);
    const thumb = $(".seg__thumb", seg);
    const panels = tabs.map((t) => document.getElementById(t.getAttribute("aria-controls")));
    const medias = $$(".tmedia");

    const place = (animate) => {
      const active = tabs.find((t) => t.getAttribute("aria-selected") === "true");
      if (!active || !thumb) return;
      if (!animate) thumb.style.transition = "none";
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.transform = `translateX(${active.offsetLeft}px)`;
      if (!animate) { void thumb.offsetWidth; thumb.style.transition = ""; }
      seg.classList.add("seg--js");
    };

    const select = (idx, focus) => {
      tabs.forEach((t, i) => {
        const on = i === idx;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        t.classList.toggle("is-active", on);
        const panel = panels[i];
        if (panel) { panel.hidden = !on; panel.classList.toggle("is-active", on); }
      });
      const key = tabs[idx].id.replace("tab-", "");
      medias.forEach((m) => m.classList.toggle("is-active", m.dataset.for === key));
      place(true);
      if (focus) tabs[idx].focus();
    };

    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(i));
      t.addEventListener("keydown", (e) => {
        const last = tabs.length - 1;
        let n = null;
        if (e.key === "ArrowRight") n = i === last ? 0 : i + 1;
        else if (e.key === "ArrowLeft") n = i === 0 ? last : i - 1;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = last;
        if (n !== null) { e.preventDefault(); select(n, true); }
      });
    });

    place(false);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => place(false));
    window.addEventListener("resize", () => place(false));
  }

  /* ------------------------------------------------------------------------
     10 ACORDEÓN DE CLIENTES (un panel abierto a la vez)
     ------------------------------------------------------------------------ */
  function initAccordion() {
    const items = $$(".acc__item");
    if (!items.length) return;
    const open = (item) => {
      items.forEach((i) => i.classList.toggle("is-open", i === item));
    };
    items.forEach((item) => {
      item.addEventListener("click", () => open(item));
      item.addEventListener("focus", () => open(item));
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(item); }
      });
      if (finePointer) item.addEventListener("pointerenter", () => open(item));
    });
  }

  /* ------------------------------------------------------------------------
     11 TARJETAS APILADAS + LÍNEA DE TIEMPO
     ------------------------------------------------------------------------ */
  function initStack() {
    if (!hasGSAP || reduceMotion) return;
    const cards = $$(".scard");
    if (cards.length < 2) return;
    const { gsap } = window;

    // Cada tarjeta se reduce y se oscurece cuando la siguiente se le sube encima.
    // El oscurecimiento es un velo con opacity (barato para el compositor), no filter.
    cards.forEach((card, i) => {
      if (i === cards.length - 1) return;
      const next = cards[i + 1];
      const veil = document.createElement("span");
      veil.className = "scard__veil";
      veil.setAttribute("aria-hidden", "true");
      card.appendChild(veil);
      gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: next,
          start: "top bottom",
          end: () => "top " + (parseFloat(getComputedStyle(next).top) || 100) + "px",
          scrub: true,
        },
      })
        .fromTo(card, { scale: 1 }, { scale: 0.93 - (cards.length - 1 - i) * 0.004 }, 0)
        .fromTo(veil, { opacity: 0 }, { opacity: 0.16 }, 0);
    });
  }

  function initTimeline() {
    const wrap = $("#timeline");
    const fill = $("#timelineFill");
    const head = $("#timelineHead");
    const steps = $$(".tstep", wrap || document);
    if (!wrap || !steps.length) return;

    if (!hasGSAP || reduceMotion) {
      steps.forEach((s) => s.classList.add("is-lit"));
      if (fill) fill.style.transform = "scaleY(1)";
      return;
    }
    root.classList.add("has-tl");
    const { ScrollTrigger } = window;

    ScrollTrigger.create({
      trigger: wrap,
      start: "top 62%",
      end: "bottom 62%",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        const h = wrap.offsetHeight;
        const y = p * (h - 16);
        if (fill) fill.style.transform = `scaleY(${p.toFixed(4)})`;
        if (head) head.style.transform = `translateY(${y.toFixed(1)}px)`;
        steps.forEach((s) => {
          s.classList.toggle("is-lit", s.offsetTop + 30 <= y + 40);
        });
      },
    });
  }

  /* ------------------------------------------------------------------------
     12 PREGUNTAS FRECUENTES (acordeón accesible)
     ------------------------------------------------------------------------ */
  function initFAQ() {
    const items = $$(".qa");
    items.forEach((item) => {
      const btn = $(".qa__q", item);
      btn.addEventListener("click", () => {
        const willOpen = btn.getAttribute("aria-expanded") !== "true";
        items.forEach((other) => {
          const b = $(".qa__q", other);
          const on = other === item && willOpen;
          b.setAttribute("aria-expanded", String(on));
          other.classList.toggle("is-open", on);
        });
        // La altura cambia: se recalculan los puntos de scroll
        refreshST(650);
      });
    });
  }

  /* ------------------------------------------------------------------------
     13 FORMULARIO: valida y abre WhatsApp con el pedido armado
     ------------------------------------------------------------------------ */
  function initForm() {
    const form = $("#quoteForm");
    if (!form) return;
    const submit = $("#formSubmit");
    const label = $(".btn__label", submit);
    const note = $("#formNote");
    const idleLabel = label.textContent;
    const idleNote = note.textContent;

    const setError = (field, msg) => {
      field.classList.toggle("has-error", Boolean(msg));
      const err = $(".field__error", field);
      if (err) err.textContent = msg || "";
      const input = $("input[type=text], textarea", field);
      if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    };

    const validate = () => {
      let firstBad = null;
      const checks = [
        ["#f-name", "tu nombre"],
        ["#f-biz", "el nombre de tu negocio"],
      ];
      checks.forEach(([sel, what]) => {
        const input = $(sel, form);
        const field = input.closest(".field");
        const bad = input.value.trim().length < 2;
        setError(field, bad ? `escribe ${what}.` : "");
        if (bad && !firstBad) firstBad = input;
      });
      const cheeseField = $('input[name="cheese"]', form).closest(".fieldset");
      const picked = $$('input[name="cheese"]:checked', form).length;
      setError(cheeseField, picked ? "" : "elige al menos un queso.");
      if (!picked && !firstBad) firstBad = $('input[name="cheese"]', form);
      return firstBad;
    };

    // Limpia el error en cuanto el usuario corrige
    form.addEventListener("input", (e) => {
      const field = e.target.closest(".field");
      if (field && field.classList.contains("has-error")) {
        if (e.target.type === "checkbox") setError(field, "");
        else if (e.target.value.trim().length >= 2) setError(field, "");
      }
    });

    const buildMessage = () => {
      const data = new FormData(form);
      const cheeses = data.getAll("cheese").join(", ");
      const details = (data.get("details") || "").toString().trim();
      return [
        "Hola, quiero pedir una cotización.",
        "",
        `Nombre: ${data.get("name").toString().trim()}`,
        `Negocio: ${data.get("business").toString().trim()} (${data.get("type")})`,
        `Quesos: ${cheeses}`,
        `Presentación: ${data.get("format")}`,
        `Tipo: ${data.get("milk")}`,
        details ? `Detalles: ${details}` : null,
      ].filter((l) => l !== null).join("\n");
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const bad = validate();
      if (bad) { bad.focus(); return; }

      submit.classList.add("is-loading");
      label.textContent = "Abriendo WhatsApp";
      note.classList.remove("is-ok");

      // Se abre dentro del gesto del usuario para que ningún bloqueador lo frene
      const url = waUrl(buildMessage());
      const win = window.open(url, "_blank", "noopener");
      if (!win) window.location.href = url;

      setTimeout(() => {
        submit.classList.remove("is-loading");
        label.textContent = "Pedido listo";
        note.textContent = "Tu pedido está en WhatsApp. Solo falta enviarlo.";
        note.classList.add("is-ok");
      }, 900);
      setTimeout(() => {
        label.textContent = idleLabel;
        note.textContent = idleNote;
        note.classList.remove("is-ok");
      }, 6000);
    });
  }

  /* ------------------------------------------------------------------------
     14 ARRANQUE
     ------------------------------------------------------------------------ */
  function safe(fn) {
    try { fn(); } catch (err) { console.error("[Fresh Food]", fn.name, err); }
  }

  function boot() {
    // Primero lo imprescindible para el primer vistazo (el loader va aislado)
    safe(initLoader);
    safe(initWhatsApp);
    safe(initCircleText);
    safe(initNav);
    const year = $("#year");
    if (year) year.textContent = new Date().getFullYear();

    // Lo demás se reparte en tareas inactivas. El orden importa: el motor de scroll antes que los triggers,
    // y el panel fijado antes que lo que va debajo, para que ScrollTrigger mida bien.
    runChunks([
      initReveal,
      initScrollEngine,
      initFormats,
      initScrubText,
      initStack,
      initTimeline,
      initHeroCanvas,
      initMagnetic,
      initTilt,
      initSpotlight,
      initCounters,
      initTabs,
      initAccordion,
      initFAQ,
      initForm,
    ], () => {
      refreshST(120);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => refreshST(200));
      window.addEventListener("load", () => refreshST(200), { once: true });
    });
  }

  // Failsafe: si por cualquier motivo el loader no termina, el sitio se libera
  setTimeout(() => {
    if (!siteRevealed) {
      const l = $("#loader");
      if (l) l.remove();
      revealSite();
    }
  }, 12000);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
