(() => {
  const ns = "http://www.w3.org/2000/svg";
  function crop(url, w, h, rect, alt) {
    let svg = document.createElementNS(ns, "svg"),
      image = document.createElementNS(ns, "image");
    svg.setAttribute("viewBox", rect.join(" "));
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", alt);
    image.setAttribute("href", url);
    image.setAttribute("width", w);
    image.setAttribute("height", h);
    svg.append(image);
    return svg;
  }
  function strip(target, buttons, url, w, h, rects, initial, ms) {
    let el = $(target),
      group = buttons && $(buttons),
      version = 0,
      error;
    async function show(i) {
      let token = ++version;
      error?.remove();
      try {
        let im = await decoded(url, "Full comparison");
        if (version !== token) return;
        if (im.naturalWidth !== w || im.naturalHeight !== h) {
          el.style.aspectRatio = "auto";
          el.replaceChildren(im);
          if (group) group.hidden = true;
          return;
        }
        const label = group
          ? group.children[i].textContent
          : "Magnified pedestrian beside the sign";
        replaceLayer(el, crop(url, w, h, rects[i], label), ms);
        if (group) active(group, i);
      } catch {
        if (version === token) error = retry(el, () => show(i));
      }
    }
    if (group) bind(group, show);
    near(el, () => {
      if (!version) show(initial);
    });
  }
  for (const row of all(".motives")) {
    const rect = row.dataset.rect.split(" ").map(Number),
      im = row.querySelector("img");
    const [x, y, w, h] = rect,
      W = +im.getAttribute("width"),
      H = +im.getAttribute("height");
    Object.assign(row.querySelector(".mark").style, {
      left: (x / W) * 100 + "%",
      top: (y / H) * 100 + "%",
      width: (w / W) * 100 + "%",
      height: (h / H) * 100 + "%",
    });
    const link = row.querySelector(".crop + a");
    row
      .querySelector(".crop")
      .replaceChildren(crop(im.src, W, H, rect, link.dataset.alt));
  }
  for (let i of [0, 1])
    strip(
      "#case" + i + " + .zoomPlate .crop",
      "#case" + i,
      pathFor(5 + i, "10_zoom"),
      1114,
      732,
      [
        [18, 52],
        [566, 52],
        [18, 408],
        [566, 408],
      ].map((p) => [...p, 530, 298]),
      0,
      120,
    );

  const tabs = $("#archTabs"),
    original = $("#originalArch"),
    team = $("#teamArch");
  function architecture(i){
    active(tabs,i);
    original.hidden=i!==0;
    team.hidden=i!==1;
  }
  architecture(0);
  bind(tabs,architecture);
  const explainers = all(".explain");
  for (const button of explainers)
    button.onclick = () => {
      const open = true;
      for (const other of explainers) {
        const expanded = open && other === button;
        other.setAttribute("aria-expanded", expanded);
        document.getElementById(other.getAttribute("aria-controls")).hidden =
          !expanded;
      }
    };
  explainers[1].click();
  const modal = $("#light"),
    canvas = $("#canvas");
  let z = 1,
    ratio,
    opener,
    drag,
    request = 0;
  function size() {
    let child = canvas.firstElementChild;
    if (!child || !ratio) return;
    const width = Math.min(canvas.clientWidth, canvas.clientHeight * ratio) * z;
    Object.assign(child.style, {
      width: width + "px",
      height: width / ratio + "px",
    });
    canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
    canvas.scrollTop = (canvas.scrollHeight - canvas.clientHeight) / 2;
    sync(z);
  }
  const sync = zoomControls(
    "#lz",
    (d) => {
      z = clamp(z + d, 1, 4);
      size();
    },
    () => {
      z = 1;
      size();
    },
  );
  new ResizeObserver(size).observe(canvas);
  let currentChart = null;
  async function inspect(detail) {
    const { opener: a, src, title, chart } = detail;
    opener = a;
    currentChart = chart;
    const item = charts[chart],
      token = ++request;
    const alt = item?.title || title || a.dataset.alt;
    const web = item
      ? base + "figures/web/" + item.key + ".webp"
      : src || a.href;
    const svg = item
      ? base + "figures/svg/" + item.key + ".svg"
      : a.dataset.svg;
    $("#extra").hidden = !item;
    $("#imageTitle").textContent = item
      ? item.key.slice(0, 2) + " / 12 · " + alt
      : alt;
    $("#imageCaption").hidden = $("#chartNav").hidden = !item;
    $("#imageCaption").textContent = item?.caption || "";
    $("#backChart").disabled = chart === 0;
    $("#nextChart").disabled = chart === 11;

    modal.setAttribute("aria-label", alt);
    canvas.textContent = "Loading…";
    z = 1;
    ratio = null;
    sync(z);
    drag = null;
    if (!modal.open) {
      modal.showModal();
      $("#close").focus();
    }
    try {
      const im = await (svg
        ? decoded(svg, alt).catch(() => decoded(web, alt))
        : decoded(web, alt));
      if (token !== request) return;
      const row = a.closest(".motives");
      ratio = im.naturalWidth / im.naturalHeight;
      if (row && a.previousElementSibling.matches(".crop")) {
        ratio = 4 / 3;
        canvas.replaceChildren(
          crop(
            web,
            im.naturalWidth,
            im.naturalHeight,
            row.dataset.rect.split(" ").map(Number),
            alt,
          ),
        );
      } else if (row) {
        const full = document.createElement("div");
        full.className = "full";
        full.append(im, row.querySelector(".mark").cloneNode(true));
        canvas.replaceChildren(full);
      } else canvas.replaceChildren(im);
      size();
    } catch {
      if (token !== request) return;
      const b = document.createElement("button");
      b.textContent = "Retry";
      b.onclick = () => inspect(detail);
      canvas.replaceChildren("Could not open this image. ", b);
    }
  }
  for (const a of all(".enlarge"))
    a.onclick = (e) => {
      e.preventDefault();
      inspect({ opener: a });
    };
  document.addEventListener("inspect", (e) => inspect(e.detail));
  function step(d) {
    const next = currentChart + d;
    if (next >= 0 && next < charts.length) inspect({ opener, chart: next });
  }
  $("#backChart").onclick = () => step(-1);
  $("#nextChart").onclick = () => step(1);
  modal.onkeydown = (e) => {
    if (!Number.isInteger(currentChart) || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const x = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const y = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (z > 1) canvas.scrollBy(x * 75, y * 75);
    else if (x) step(x);
  };
  canvas.onpointerdown = (e) => {
    if (z === 1) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX + canvas.scrollLeft, e.clientY + canvas.scrollTop];
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      canvas.scrollLeft = drag[0] - e.clientX;
      canvas.scrollTop = drag[1] - e.clientY;
    }
  };
  canvas.onlostpointercapture = () => (drag = null);
  $("#close").onclick = () => modal.close();
  modal.onclose = () => {
    request++;
    canvas.replaceChildren();
    if (opener.getClientRects().length) opener.focus({ preventScroll: true });
  };
})();
