// ===== Fondo animado (OPTIMIZADO para rendimiento): estrellas + confeti + fuegos artificiales =====
(function () {
  const canvas = document.getElementById("fireworks-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const panelInicio = document.getElementById("panel-inicio");
  const panelDatos = document.getElementById("panel-datos");
  let fireworkTimer = null;
  let resizeFrame = null;
  let width, height;
  let ambientParticles = [];
  let confettiInicio = [[], [], []]; // multicolor, solo en la portada
  let confettiDatos = [[], [], []];  // dorado, solo en el panel de detalles
  let fireworks = [];

  // En pantallas chicas (celulares) bajamos la densidad de todo para que rinda mejor
  let isSmallScreen = window.innerWidth < 640;

  const PALETTE = [
    "212, 175, 55",  // dorado
    "244, 228, 166", // dorado claro
    "255, 255, 255", // blanco
    "255, 99, 132",  // rosa/coral
    "100, 181, 246", // celeste
    "186, 104, 200", // lila
    "129, 199, 132", // verde esmeralda
    "255, 179, 71",  // naranja suave
  ];

  const GOLD_PALETTE = [
    "212, 175, 55",  // dorado
    "244, 228, 166", // dorado claro
    "184, 134, 11",  // dorado oscuro
    "255, 223, 128", // dorado suave
  ];

  // Config de profundidad: [lejos, medio, cerca]
  // Nota: ya NO usamos blur() real (es carísimo en canvas); la profundidad
  // se logra solo con tamaño, velocidad y opacidad, que es igual de efectivo
  // visualmente y muchísimo más liviano.
  const CONFETTI_LAYERS = [
    { scale: 0.45, speedMul: 0.45, alphaMul: 0.4, proportion: 0.35 },
    { scale: 0.9,  speedMul: 0.85, alphaMul: 0.75, proportion: 0.35 },
    { scale: 1.5,  speedMul: 1.5,  alphaMul: 1,    proportion: 0.3 },
  ];

  function resize() {
    const nextWidth = window.innerWidth;
    const nextHeight = window.innerHeight;
    if (width === nextWidth && height === nextHeight) return false;
    width = canvas.width = nextWidth;
    height = canvas.height = nextHeight;
    isSmallScreen = width < 640;
    return true;
  }

  // ----- Estrellitas de fondo (ambiente, en toda la página) -----
  function createAmbientParticles() {
    const divisor = isSmallScreen ? 26000 : 16000;
    const count = Math.floor((width * height) / divisor);
    ambientParticles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.3 + 0.3,
      speedY: Math.random() * 0.12 + 0.03,
      opacity: Math.random() * 0.5 + 0.15,
      twinkleSpeed: Math.random() * 0.02 + 0.005,
      twinklePhase: Math.random() * Math.PI * 2,
    }));
  }

  function drawAmbient() {
    ctx.fillStyle = "rgb(244, 228, 166)";
    for (const p of ambientParticles) {
      p.twinklePhase += p.twinkleSpeed;
      const twinkle = (Math.sin(p.twinklePhase) + 1) / 2;
      const alpha = p.opacity * (0.5 + twinkle * 0.5);

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.globalAlpha = alpha;
      ctx.fill();

      p.y -= p.speedY;
      if (p.y < -5) {
        p.y = height + 5;
        p.x = Math.random() * width;
      }
    }
    ctx.globalAlpha = 1;
  }

  // ----- Confeti con profundidad (sin blur real, solo tamaño/velocidad/opacidad) -----
  function buildConfettiLayers(palette) {
    const divisor = isSmallScreen ? 18000 : 11000;
    const totalCount = Math.floor((width * height) / divisor);
    const layers = [[], [], []];

    CONFETTI_LAYERS.forEach((cfg, li) => {
      const layerCount = Math.floor(totalCount * cfg.proportion);
      for (let i = 0; i < layerCount; i++) {
        layers[li].push({
          x: Math.random() * width,
          y: Math.random() * height,
          width: (5 + Math.random() * 5) * cfg.scale,
          height: (8 + Math.random() * 6) * cfg.scale,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: (0.6 + Math.random() * 0.4) * cfg.alphaMul,
          speedY: (0.6 + Math.random() * 1.3) * cfg.speedMul,
          swingSpeed: 0.015 + Math.random() * 0.02,
          swingPhase: Math.random() * Math.PI * 2,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.06,
        });
      }
      // El color y la opacidad de cada pieza no cambian durante su animación.
      layers[li].forEach((c) => {
        c.fillStyle = `rgba(${c.color}, ${c.alpha})`;
      });
    });

    return layers;
  }

  function createConfetti() {
    confettiInicio = buildConfettiLayers(PALETTE);
    confettiDatos = buildConfettiLayers(GOLD_PALETTE);
  }

  function drawConfettiLayers(layers) {
    // Se dibuja de atrás hacia adelante: lejos → medio → cerca (sin ctx.filter)
    for (let li = 0; li < layers.length; li++) {
      for (const c of layers[li]) {
        const cosine = Math.cos(c.rotation);
        const sine = Math.sin(c.rotation);
        ctx.setTransform(cosine, sine, -sine, cosine, c.x, c.y);
        ctx.fillStyle = c.fillStyle;
        ctx.fillRect(-c.width / 2, -c.height / 2, c.width, c.height);

        c.swingPhase += c.swingSpeed;
        c.x += Math.sin(c.swingPhase) * 0.7;
        c.y += c.speedY;
        c.rotation += c.rotationSpeed;

        if (c.y > height + 15) {
          c.y = -15;
          c.x = Math.random() * width;
        }
      }
    }
    ctx.resetTransform();
  }

  function drawConfetti() {
    if (panelInicio && panelInicio.classList.contains("active")) {
      drawConfettiLayers(confettiInicio); // multicolor
    } else if (panelDatos && panelDatos.classList.contains("active")) {
      drawConfettiLayers(confettiDatos); // dorado
    }
  }

  // ----- Fuegos artificiales (glow SIN shadowBlur: mucho más liviano) -----
  function inHero() {
    return window.scrollY < window.innerHeight * 0.95;
  }

  function spawnFirework() {
    if (document.hidden || motionPreference.matches) return;
    const x = width * (0.12 + Math.random() * 0.76);
    const apexY = height * (0.12 + Math.random() * 0.35);
    fireworks.push({
      x,
      y: height,
      apexY,
      speed: 6 + Math.random() * 3,
      trail: [],
      exploded: false,
      particles: [],
      small: inHero(),
    });

    const nextDelay = inHero()
      ? 4200 + Math.random() * 2600
      : (isSmallScreen ? 1800 : 1200) + Math.random() * 1600;
    fireworkTimer = setTimeout(spawnFirework, nextDelay);
  }

  function explode(fw) {
    const baseCount = fw.small
      ? 16 + Math.floor(Math.random() * 10)
      : (isSmallScreen ? 32 : 55) + Math.floor(Math.random() * 20);

    for (let i = 0; i < baseCount; i++) {
      const angle = (Math.PI * 2 * i) / baseCount + Math.random() * 0.25;
      const speed = (fw.small ? 1.6 : 2.6) + Math.random() * (fw.small ? 2.2 : 4.5);
      fw.particles.push({
        x: fw.x,
        y: fw.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        radius: (fw.small ? 1.3 : 2) + Math.random() * (fw.small ? 1 : 1.8),
        color: `rgb(${PALETTE[Math.floor(Math.random() * PALETTE.length)]})`,
      });
    }
    fw.exploded = true;
  }

  function updateAndDrawFireworks() {
    for (let f = fireworks.length - 1; f >= 0; f--) {
      const fw = fireworks[f];

      if (!fw.exploded) {
        ctx.globalAlpha = 1;
        fw.trail.push({ x: fw.x, y: fw.y, alpha: 1 });
        if (fw.trail.length > 10) fw.trail.shift();

        for (const t of fw.trail) {
          ctx.beginPath();
          ctx.arc(t.x, t.y, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(244, 228, 166, ${t.alpha * 0.8})`;
          ctx.fill();
          t.alpha *= 0.85;
        }

        fw.y -= fw.speed;
        if (fw.y <= fw.apexY) {
          explode(fw);
        }
      } else {
        let alive = false;
        for (const p of fw.particles) {
          if (p.alpha <= 0.02) continue;
          alive = true;

          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.985;
          p.vy += 0.04;
          p.alpha *= 0.965;

          // Halo suave (sin shadowBlur): círculo grande y tenue detrás...
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha * 0.22;
          ctx.fill();

          // ...y el núcleo brillante encima. Mismo efecto visual, sin el costo de shadowBlur.
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.globalAlpha = p.alpha;
          ctx.fill();
        }
        if (!alive) fireworks.splice(f, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  let animationId = null;

  function draw() {
    if (document.hidden || motionPreference.matches) {
      animationId = null;
      ctx.clearRect(0, 0, width, height);
      return;
    }
    ctx.clearRect(0, 0, width, height);
    drawAmbient();
    drawConfetti();
    updateAndDrawFireworks();
    animationId = requestAnimationFrame(draw);
  }

  function init() {
    resize();
    createAmbientParticles();
    createConfetti();
  }

  // Pausar/reanudar el fondo animado según si la pestaña está visible (ahorra batería/CPU)
  function syncAnimation() {
    clearTimeout(fireworkTimer);
    if (document.hidden || motionPreference.matches) {
      if (animationId) cancelAnimationFrame(animationId);
      animationId = null;
      fireworks = [];
      ctx.clearRect(0, 0, width, height);
    } else {
      if (!animationId) draw();
      fireworkTimer = setTimeout(spawnFirework, 700);
    }
  }
  document.addEventListener("visibilitychange", syncAnimation);
  motionPreference.addEventListener("change", syncAnimation);

  window.addEventListener("resize", () => {
    if (resizeFrame !== null) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      if (!resize()) return;
      createAmbientParticles();
      createConfetti();
    });
  });

  init();
  syncAnimation();
})();

// ===== Botón "Ver detalles": View Transition + fallback con destello =====
(function () {
  const scrollBtn = document.getElementById("scroll-cta");
  const panelInicio = document.getElementById("panel-inicio");
  const panelDatos = document.getElementById("panel-datos");
  const flash = document.getElementById("flash-overlay");
  if (!scrollBtn || !panelInicio || !panelDatos || !flash) return;

  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let cancelNavigationScroll = () => {};

  // Listen from the click onward, including while the panel transition is pending.
  function prepareDetailsScroll() {
    cancelNavigationScroll();
    let cancelled = false;
    let paused = false;
    let ready = false;
    let resumeTimer = null;
    let nextPassTimer = null;
    let direction = 1;
    let touches = 0;
    const pointers = new Set();
    const heldKeys = new Set();
    const events = new AbortController();
    let frame = null;
    let viewTransition = null;
    const scrollKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", " "]);
    function cleanup() {
      cancelled = true;
      clearTimeout(resumeTimer);
      clearTimeout(nextPassTimer);
      events.abort();
      modalObserver.disconnect();
    }
    function stopFrame() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    }
    function interrupt() {
      stopFrame();
      cleanup();
      viewTransition?.skipTransition();
    }
    function editing() {
      return document.activeElement?.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
    }
    function scheduleResume() {
      clearTimeout(resumeTimer);
      if (cancelled || !paused || pointers.size || touches || heldKeys.size || editing() || document.body.classList.contains("lightbox-open")) return;
      resumeTimer = setTimeout(() => {
        if (cancelled || document.hidden || motionPreference.matches || !ready) return;
        if (editing() || pointers.size || touches || heldKeys.size || document.body.classList.contains("lightbox-open")) return;
        paused = false;
        begin();
      }, 2000);
    }
    function pause() {
      if (cancelled) return;
      paused = true;
      clearTimeout(nextPassTimer);
      stopFrame();
      viewTransition?.skipTransition();
      scheduleResume();
    }
    function onKey(event) {
      if (scrollKeys.has(event.key)) heldKeys.add(event.key);
      if (scrollKeys.has(event.key) || editing()) pause();
    }
    function onVisibility() {
      if (document.hidden) interrupt();
    }
    function onPreference() { interrupt(); }
    const passive = { passive: true, signal: events.signal };
    window.addEventListener("wheel", pause, passive);
    window.addEventListener("touchstart", (event) => { touches = event.touches.length; pause(); }, passive);
    window.addEventListener("touchmove", pause, passive);
    const releaseTouch = (event) => { touches = event.touches.length; scheduleResume(); };
    window.addEventListener("touchend", releaseTouch, passive);
    window.addEventListener("touchcancel", releaseTouch, passive);
    window.addEventListener("pointerdown", (event) => { pointers.add(event.pointerId); pause(); }, passive);
    const releasePointer = (event) => { pointers.delete(event.pointerId); scheduleResume(); };
    window.addEventListener("pointerup", releasePointer, passive);
    window.addEventListener("pointercancel", releasePointer, passive);
    window.addEventListener("keydown", onKey, { signal: events.signal });
    window.addEventListener("keyup", (event) => { heldKeys.delete(event.key); scheduleResume(); }, { signal: events.signal });
    window.addEventListener("scroll", () => { if (paused) scheduleResume(); }, passive);
    document.addEventListener("focusin", () => { if (editing()) pause(); }, { signal: events.signal });
    document.addEventListener("focusout", () => { queueMicrotask(scheduleResume); }, { signal: events.signal });
    const modalObserver = new MutationObserver(() => {
      if (document.body.classList.contains("lightbox-open")) pause();
      else scheduleResume();
    });
    modalObserver.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", onVisibility, { signal: events.signal });
    motionPreference.addEventListener("change", onPreference, { signal: events.signal });
    cancelNavigationScroll = interrupt;
    function nextPass() {
      frame = null;
      direction *= -1;
      // Deja leer el extremo de la página antes de recorrerla en sentido contrario.
      nextPassTimer = setTimeout(begin, 1800);
    }
    function begin() {
      ready = true;
      if (paused) return;
      if (cancelled || !panelDatos.classList.contains("active")) {
        cleanup();
        return;
      }
      // Measure after the transition so the panel's entrance transform is finished.
      const start = window.scrollY;
      const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const destination = direction > 0 ? limit : 0;
      const distance = destination - start;
      if (motionPreference.matches || limit < 2) {
        window.scrollTo({ top: destination, behavior: "instant" });
        cleanup();
        return;
      }
      if (Math.abs(distance) < 2) {
        window.scrollTo({ top: destination, behavior: "instant" });
        nextPass();
        return;
      }
      // Baja despacio para leer y vuelve al inicio más rápido, siempre con frenado suave.
      // La duración se adapta al largo de la página también en celulares.
      const ramp = 1.4;
      const pixelsPerSecond = direction > 0 ? 140 : 420;
      const duration = Math.max(4, Math.abs(distance) / pixelsPerSecond + ramp);
      const speed = Math.abs(distance) / (duration - ramp);
      const rampDistance = (seconds) => speed * (seconds / 2 - ramp * Math.sin(Math.PI * seconds / ramp) / (2 * Math.PI));
      let started = null;
      function step(now) {
        if (cancelled) return;
        if (editing() || document.body.classList.contains("lightbox-open")) { pause(); return; }
        if (started === null) started = now;
        const elapsed = Math.min(duration, (now - started) / 1000);
        let travelled;
        if (elapsed < ramp) travelled = rampDistance(elapsed);
        else if (elapsed > duration - ramp) travelled = Math.abs(distance) - rampDistance(duration - elapsed);
        else travelled = speed * (elapsed - ramp / 2);
        window.scrollTo({ top: start + Math.sign(distance) * travelled, behavior: "instant" });
        if (elapsed < duration) frame = requestAnimationFrame(step);
        else nextPass();
      }
      frame = requestAnimationFrame(step);
    }
    return { begin, setTransition: (transition) => { viewTransition = transition; } };
  }

  function startMusic() {
    const musicBtn = document.getElementById("music-toggle");
    if (musicBtn && !musicBtn.classList.contains("playing")) {
      musicBtn.click();
    }
  }

  function showInvitation() {
    panelInicio.classList.remove("active");
    panelDatos.classList.add("active");
    panelDatos.querySelectorAll(".quote-section .reveal").forEach((element) => {
      element.classList.add("visible");
    });
    window.scrollTo({ top: 0, behavior: "auto" });
    panelDatos.setAttribute("tabindex", "-1");
    panelDatos.focus({ preventScroll: true });
  }

  function showWithFlashFallback(navigation) {
    flash.style.transition = "opacity 0.15s ease-in";
    flash.style.opacity = "1";

    setTimeout(() => {
      showInvitation();

      flash.style.transition = "opacity 0.6s ease-out";
      flash.style.opacity = "0";
      // Match the existing panel entrance; cancellation also covers this delay.
      setTimeout(navigation.begin, 700);
    }, 150);
  }

  scrollBtn.addEventListener("click", () => {
    const navigation = prepareDetailsScroll();
    startMusic();

    if (motionPreference.matches) {
      showInvitation();
      navigation.begin();
      return;
    }

    if (typeof document.startViewTransition === "function") {
      document.documentElement.classList.add("is-view-transitioning");
      panelDatos.classList.add("view-transition-entered");
      const transition = document.startViewTransition(showInvitation);
      navigation.setTransition(transition);
      const finish = () => {
        document.documentElement.classList.remove("is-view-transitioning");
        navigation.begin();
      };
      transition.finished.then(finish, finish);
      return;
    }

    showWithFlashFallback(navigation);
  });
})();

// ===== Animación de aparición al hacer scroll (scroll-reveal) =====
(function () {
  const revealElements = document.querySelectorAll(".reveal");
  if (!revealElements.length) return;
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motionPreference.matches || !("IntersectionObserver" in window)) {
    revealElements.forEach((el) => el.classList.add("visible"));
    return;
  }
  document.documentElement.classList.add("motion-ready");
  document.querySelectorAll(".gallery-grid, .details-grid, .quote-section").forEach((group) => {
    group.querySelectorAll(".reveal").forEach((el, index) => {
      el.style.setProperty("--reveal-delay", `${(index % 4) * 75}ms`);
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
  );

  revealElements.forEach((el) => observer.observe(el));
  motionPreference.addEventListener("change", () => {
    if (motionPreference.matches) {
      observer.disconnect();
      revealElements.forEach((el) => el.classList.add("visible"));
    }
  });
})();

// ===== Cuenta regresiva =====
(function () {
  // La fecha del evento incluye la zona horaria de Bolivia, también para invitados en otro país.
  const eventDateElement = document.getElementById("graduation-date");
  if (!eventDateElement) return;
  const eventDate = new Date(eventDateElement.dateTime).getTime();

  const daysEl = document.getElementById("days");
  const hoursEl = document.getElementById("hours");
  const minutesEl = document.getElementById("minutes");
  const secondsEl = document.getElementById("seconds");

  if (!daysEl) return;

  function pad(num) {
    return String(num).padStart(2, "0");
  }

  function setNumber(element, value) {
    const text = pad(value);
    if (element.textContent !== text) element.textContent = text;
  }

  function updateCountdown() {
    const now = Date.now();
    const distance = eventDate - now;

    if (distance <= 0) {
      [daysEl, hoursEl, minutesEl, secondsEl].forEach((element) => setNumber(element, 0));
      clearInterval(timer);
      return;
    }

    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
    const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((distance % (1000 * 60)) / 1000);

    setNumber(daysEl, days);
    setNumber(hoursEl, hours);
    setNumber(minutesEl, minutes);
    setNumber(secondsEl, seconds);
  }

  let timer = null;
  function syncCountdown() {
    clearInterval(timer);
    if (document.hidden) return;
    timer = setInterval(updateCountdown, 1000);
    updateCountdown();
  }
  document.addEventListener("visibilitychange", syncCountdown);
  syncCountdown();
})();

// ===== Galería: abrir foto en grande (lightbox) =====
(function () {
  const galleryImages = document.querySelectorAll(".gallery-item img");
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const closeBtn = document.getElementById("lightbox-close");

  if (!galleryImages.length || !lightbox || !lightboxImg || !closeBtn) return;
  let previousFocus = null;
  let activeImage = null;

  // Prepara los fondos próximos a entrar en pantalla y libera los que ya quedaron lejos.
  if ("IntersectionObserver" in window) {
    const nearbyPhotos = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-near-viewport", entry.isIntersecting));
    }, { rootMargin: "160px 0px" });
    galleryImages.forEach((img) => nearbyPhotos.observe(img.closest(".gallery-item")));
  }

  function sizeLightboxImage() {
    if (!activeImage) return;
    const rotation = Number(activeImage.closest(".gallery-item").dataset.rotation || 0);
    const rotated = Math.abs(rotation) % 180 === 90;
    // El visor siempre usa las dimensiones originales, aunque la galería cargue una miniatura.
    const width = Number(activeImage.getAttribute("width")) || activeImage.naturalWidth;
    const height = Number(activeImage.getAttribute("height")) || activeImage.naturalHeight;
    // Calcula el espacio después del giro para que la foto completa quepa también en celular.
    const scale = Math.min(
      (window.innerWidth - 48) / (rotated ? height : width),
      (window.innerHeight - 120) / (rotated ? width : height),
      1
    );
    lightboxImg.style.width = `${width * scale}px`;
    lightboxImg.style.height = `${height * scale}px`;
    lightboxImg.style.setProperty("--photo-rotation", `${rotation}deg`);
  }

  galleryImages.forEach((img) => {
    const item = img.closest(".gallery-item");
    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.setAttribute("aria-label", `Ampliar ${img.alt}`);
    function openLightbox() {
      previousFocus = item;
      activeImage = img;
      sizeLightboxImage();
      // Muestra la miniatura de inmediato y cambia al original cuando termina de decodificarse.
      const fullSizeSrc = img.src;
      lightboxImg.src = img.currentSrc || fullSizeSrc;
      lightboxImg.alt = img.alt;
      lightboxImg.style.setProperty("--photo-filter", getComputedStyle(item).getPropertyValue("--photo-filter").trim() || "none");
      lightbox.classList.add("active");
      document.body.classList.add("lightbox-open");
      closeBtn.focus();

      if (lightboxImg.src !== fullSizeSrc) {
        const fullImage = new Image();
        fullImage.decoding = "async";
        const showOriginal = () => {
          if (activeImage === img && lightbox.classList.contains("active")) lightboxImg.src = fullSizeSrc;
        };
        if (typeof fullImage.decode === "function") {
          fullImage.src = fullSizeSrc;
          fullImage.decode().then(showOriginal).catch(() => {});
        } else {
          fullImage.onload = showOriginal;
          fullImage.src = fullSizeSrc;
        }
      }
    }
    item.addEventListener("click", openLightbox);
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLightbox();
      }
    });
  });

  function closeLightbox() {
    lightbox.classList.remove("active");
    document.body.classList.remove("lightbox-open");
    lightboxImg.removeAttribute("src");
    activeImage = null;
    previousFocus?.focus();
  }

  closeBtn.addEventListener("click", closeLightbox);
  window.addEventListener("resize", sizeLightboxImage);

  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("active")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "Tab") {
      e.preventDefault();
      closeBtn.focus();
    }
  });
})();

// ===== Formulario de confirmación por WhatsApp =====
(function () {
  const rsvpForm = document.getElementById("rsvp-form");
  const guestNameInput = document.getElementById("guest-name");
  const guestNameError = document.getElementById("guest-name-error");
  const attendanceOptions = document.querySelectorAll('input[name="attendance"]');
  const attendanceGroup = document.querySelector(".attendance-options");
  const attendanceError = document.getElementById("attendance-error");
  const waButton = document.getElementById("whatsapp-button");
  const buttonIcon = waButton?.querySelector(".whatsapp-button-icon");
  const buttonLabel = waButton?.querySelector(".whatsapp-button-label");

  if (
    !rsvpForm ||
    !guestNameInput ||
    !guestNameError ||
    !attendanceOptions.length ||
    !attendanceGroup ||
    !attendanceError ||
    !waButton ||
    !buttonIcon ||
    !buttonLabel
  ) return;

  // 👇 CAMBIA el número por el tuyo, con código de país y SIN el símbolo +
  const phone = "59173555357";
  const defaultButtonIcon = buttonIcon.textContent;
  const defaultButtonLabel = buttonLabel.textContent;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function showNameError(message) {
    guestNameError.textContent = message;
    guestNameInput.setAttribute("aria-invalid", "true");
    guestNameInput.focus();
  }

  function clearNameError() {
    guestNameError.textContent = "";
    guestNameInput.removeAttribute("aria-invalid");
  }

  function clearAttendanceError() {
    attendanceError.textContent = "";
    attendanceGroup.removeAttribute("aria-invalid");
  }

  function resetConfirmationState() {
    rsvpForm.classList.remove("is-confirming");
    waButton.disabled = false;
    buttonIcon.textContent = defaultButtonIcon;
    buttonLabel.textContent = defaultButtonLabel;
  }

  guestNameInput.addEventListener("input", clearNameError);
  attendanceOptions.forEach((option) => {
    option.addEventListener("change", clearAttendanceError);
  });
  window.addEventListener("pageshow", resetConfirmationState);

  rsvpForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const guestName = guestNameInput.value.trim().replace(/\s+/g, " ");
    const selectedAttendance = document.querySelector('input[name="attendance"]:checked');

    if (!guestName) {
      showNameError("Por favor, escribe tu nombre para confirmar.");
      return;
    }

    clearNameError();

    if (!selectedAttendance) {
      attendanceError.textContent = "Selecciona una de las dos opciones.";
      attendanceGroup.setAttribute("aria-invalid", "true");
      attendanceOptions[0].focus();
      return;
    }

    clearAttendanceError();

    const isAttending = selectedAttendance.value === "yes";
    const message = isAttending
      ? `¡Hola! Soy ${guestName} y confirmo que sí asistiré a tu graduación 🎓✨`
      : `¡Hola! Soy ${guestName}. Muchas gracias por la invitación, pero no podré asistir a tu graduación.`;
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;

    rsvpForm.classList.add("is-confirming");
    waButton.disabled = true;
    buttonIcon.textContent = "✓";
    buttonLabel.textContent = isAttending ? "¡Asistencia confirmada!" : "¡Respuesta preparada!";

    window.setTimeout(() => {
      window.location.href = whatsappUrl;
    }, prefersReducedMotion ? 150 : 850);
  });
})();

// ===== Inclinación 3D sutil para tarjetas (solo escritorio) =====
(function () {
  const supportsFinePointer = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 769px)").matches;
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!supportsFinePointer) return;

  document.querySelectorAll(".tilt-card").forEach((card) => {
    let animationFrame = null;
    let pointerX = 0;
    let pointerY = 0;

    function updateTilt() {
      const rect = card.getBoundingClientRect();
      const normalizedX = (pointerX - rect.left) / rect.width - 0.5;
      const normalizedY = (pointerY - rect.top) / rect.height - 0.5;
      const strength = 4;

      card.style.setProperty("--tilt-x", `${(-normalizedY * strength).toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${(normalizedX * strength).toFixed(2)}deg`);
      animationFrame = null;
    }

    card.addEventListener("pointermove", (event) => {
      if (motionPreference.matches) return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!animationFrame) animationFrame = requestAnimationFrame(updateTilt);
    });

    card.addEventListener("pointerleave", () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = null;
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
    });
  });
})();

// ===== Música de fondo (botón flotante) =====
(function () {
  const musicBtn = document.getElementById("music-toggle");
  const audio = document.getElementById("bg-audio");
  if (!musicBtn || !audio) return;

  let isPlaying = false;

  musicBtn.addEventListener("click", () => {
    if (!isPlaying) {
      audio.play().catch(() => {
        console.warn("No se pudo reproducir el audio. ¿Ya agregaste tu archivo en assets/audio/musica.mp3?");
      });
      musicBtn.textContent = "⏸";
      musicBtn.classList.add("playing");
      isPlaying = true;
    } else {
      audio.pause();
      musicBtn.textContent = "🎵";
      musicBtn.classList.remove("playing");
      isPlaying = false;
    }
  });
})();
