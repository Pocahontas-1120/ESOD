(() => {
  const loop = $("#loop"),
    toggle = $("#preview"),
    demo = $("#demo"),
    chapters = $("#chapters"),
    times = [0, 14, 20, 31, 37, 43];
  let visible = false,
    manual = false,
    blocked = false,
    requested = false,
    pending = null;
  function label() {
    toggle.textContent = loop.paused ? "Play preview" : "Pause preview";
    toggle.setAttribute("aria-label", toggle.textContent);
    toggle.title = toggle.textContent;
    toggle.classList.toggle("playing", !loop.paused);
  }
  loop.onplay = loop.onpause = label;
  async function update() {
    if (
      !visible ||
      document.hidden ||
      manual ||
      !demo.paused ||
      (!requested &&
        (blocked || motion.matches || navigator.connection?.saveData))
    ) {
      loop.pause();
      return;
    }
    try {
      await loop.play();
    } catch (e) {
      if (e.name !== "AbortError") blocked = true;
    }
    label();
  }
  toggle.onclick = () => {
    if (!loop.paused) {
      manual = true;
      loop.pause();
    } else {
      demo.pause();
      requested = true;
      manual = false;
      loop.play().catch(() => {
        blocked = true;
        label();
      });
    }
  };
  new IntersectionObserver(
    (es) => {
      visible = es.at(-1).intersectionRatio >= 0.5;
      update();
    },
    { threshold: [0, 0.5] },
  ).observe(loop);
  motion.addEventListener("change", () => {
    requested = false;
    update();
  });
  document.addEventListener("visibilitychange", update);
  demo.onplay = () => loop.pause();
  demo.onpause = update;
  demo.onerror = () => ($("#videoFile").hidden = false);
  function chapter() {
    const i = times.findLastIndex((t) => t <= demo.currentTime + 0.01);
    Array.from(chapters.children).forEach((b, j) => {
      if (i === j) b.setAttribute("aria-current", "time");
      else b.removeAttribute("aria-current");
    });
  }
  demo.ontimeupdate = demo.onseeked = chapter;
  demo.onloadedmetadata = () => {
    if (pending !== null) {
      demo.currentTime = pending;
      pending = null;
      chapter();
    }
  };
  bind(chapters, (i) => {
    if (!demo.readyState) {
      pending = times[i];
      if (demo.networkState !== 2) demo.load();
    } else {
      demo.currentTime = times[i];
      chapter();
    }
  });
  chapter();
})();
