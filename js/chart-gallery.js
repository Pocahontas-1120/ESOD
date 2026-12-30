(() => {
  const list = $("#charts"),
    toggle = $("#allCharts"),
    root = base + "figures/";
  let full = false;
  function render() {
    list.replaceChildren();$("#additional").classList.toggle("open",full);
    const nav = $("#chartGroups");
    nav.replaceChildren();
    nav.hidden = !full;
    let group;
    charts.forEach((chart, i) => {
      if (!full && (i < 6 || i > 7)) return;
      if (!group || (full && i % 3 === 0)) {
        if (full) {
          const title = document.createElement("h4");
          title.textContent = chart.group;
          title.id = "group" + i;
          list.append(title);
          const jump = document.createElement("a");
          jump.href = "#" + title.id;
          jump.textContent = chart.group;
          nav.append(jump);
        }
        group = document.createElement("div");
        group.className = full ? "collection" : "featured";
        list.append(group);
      }
      const item = document.createElement("figure"),
        button = document.createElement("button"),
        im = new Image(),
        caption = document.createElement("figcaption"),
        title = document.createElement("strong");
      im.alt = "";
      im.loading = "lazy";
      im.src = root + "web/" + chart.key + ".webp";
      title.textContent = chart.title;
      button.append(im);
      button.setAttribute("aria-label", "Enlarge " + chart.title);
      if (full) button.append(title);
      button.dataset.chart = i;
      caption.textContent =
        !full && i === 7
          ? "Latency includes the forward pass and NMS on a shared RTX A6000. Each trial used 150 images at batch size 1."
          : chart.short;
      item.append(button);if(full)item.append(caption);
      group.append(item);
    });
    toggle.textContent = full ? "Show Featured Charts" : "View All 12 Charts";
    toggle.setAttribute("aria-expanded", full);
  }
  toggle.onclick = () => {
    full = !full;
    render();
    $("#additional h3").focus({ preventScroll: true });
    $("#additional").scrollIntoView({ block: "start" });
  };
  $("#additional h3").tabIndex = -1;
  list.onclick = (e) => {
    const opener = e.target.closest("button");
    if (!opener) return;
    document.dispatchEvent(
      new CustomEvent("inspect", {
        detail: { opener, chart: +opener.dataset.chart },
      }),
    );
  };
  render();
})();
