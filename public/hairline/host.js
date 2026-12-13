/* Monta uma figura hairline num [data-hairline-host] da página, como o bench do pacote faz. */
(() => {
  window.hairline = (figure) => {
    const host = document.querySelector('[data-hairline-host="' + figure.name + '"]');
    if (!host) return;
    const stage = host.querySelector("[data-stage]");
    const out = host.querySelector("[data-read]");
    const labels = JSON.parse(host.dataset.labels || "{}");
    const keys = Object.keys(labels).filter((k) => k !== "rest");
    const rows = document.querySelectorAll('[data-hairline-index="' + figure.name + '"] > li');
    const ticks = host.closest("section")?.querySelectorAll("[data-ticks] > span") ?? [];
    const [, mid] = figure.range;
    HL.inject(document);
    stage.setAttribute("data-hairline", figure.name);
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    const read = {
      set textContent(value) {
        if (out) out.textContent = labels[value] || "";
        // the index beside the figure lights the row of the plate under the pointer
        rows.forEach((li, i) => li.classList.toggle("is-on", keys[i] === value));
        ticks.forEach((t, i) => t.classList.toggle("is-on", keys[i] === value));
      },
      get textContent() { return out ? out.textContent : ""; },
    };
    const ctl = figure.mount({ stage, svg, read }, mid);

    // a pinned section walks the plates one by one as the page scrolls past it
    const track = host.closest("[data-pin-track]");
    if (!track || !ctl.show || !ctl.names) return;
    track.closest("section").classList.add("is-pinned");
    let last = -2, queued = false;
    const update = () => {
      queued = false;
      const r = track.getBoundingClientRect();
      const p = -r.top / Math.max(1, r.height - window.innerHeight);
      const i = p < 0 ? -1 : Math.min(keys.length - 1, Math.floor(p * keys.length));
      // step i walks the list in page order; the figure counts plates from the bottom
      if (i !== last) { last = i; ctl.show(i < 0 ? -1 : ctl.names.indexOf(keys[i])); }
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    update();
  };
})();
