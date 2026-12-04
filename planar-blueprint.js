// Blueprint page behavior: highlight the current sheet in the side index, show "Sheet N / total" in the top bar,
// and fade sheets in as they arrive. Everything degrades gracefully if this script doesn't run.
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const scenes = [...document.querySelectorAll(".scene[data-sheet]")];
  const links = [...document.querySelectorAll(".sheet-index a")];
  const sheetNo = document.querySelector("[data-sheet-no]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Which sheet is on screen? The one crossing the middle of the viewport.
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      links.forEach((a) => {
        const on = a.getAttribute("href") === "#" + id;
        a.classList.toggle("active", on);
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
      if (sheetNo) sheetNo.textContent = String(entry.target.dataset.sheet).padStart(2, "0");
    });
  }, { rootMargin: "-45% 0px -45% 0px" });
  scenes.forEach((s) => spy.observe(s));

  // Side-by-side text columns: record each one's height so the CSS can hold it at the middle of the screen.
  if ("ResizeObserver" in window) {
    const sizer = new ResizeObserver((entries) => entries.forEach((entry) => {
      entry.target.style.setProperty("--lead-h", `${Math.round(entry.target.offsetHeight)}px`);
    }));
    document.querySelectorAll(".split > .lead-copy").forEach((el) => sizer.observe(el));
  }

  // "IK / Control sim" swaps the 3D model for the simulation GIF; pressing it again, or any of the
  // assembly buttons, brings the model back. It and Exploded view turn each other off: opening the
  // sim puts the exploded model back together. The GIF only downloads the first time it's shown.
  const viewer = document.querySelector("#cad-viewer");
  const simButton = viewer && viewer.querySelector("[data-sim-toggle]");
  if (simButton) {
    const cadView = viewer.querySelector("#cad-view-cad");
    const simView = viewer.querySelector("#cad-view-sim");
    const gif = simView.querySelector("img[data-sim-src]");
    const explode = viewer.querySelector('[data-cad-action="explode"]');
    let quiet = false; // set while this code presses Exploded view itself
    const showSim = (on) => {
      viewer.dataset.view = on ? "sim" : "cad";
      simButton.setAttribute("aria-pressed", String(on));
      cadView.hidden = on;
      simView.hidden = !on;
      if (on && !gif.getAttribute("src")) gif.src = gif.dataset.simSrc;
      if (on && explode && explode.getAttribute("aria-pressed") === "true") {
        quiet = true;
        explode.click(); // the 3D viewer reassembles the model
        quiet = false;
      }
    };
    simButton.addEventListener("click", () => showSim(simButton.getAttribute("aria-pressed") !== "true"));
    viewer.querySelectorAll(".cad-toolbar [data-cad-action]").forEach((button) => button.addEventListener("click", () => {
      if (!quiet) showSim(false);
    }));
  }

  // Fade-up reveal. Anything already in view on load is shown immediately.
  const items = [...document.querySelectorAll(".reveal")];
  if (reduce || !("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("in")); return; }
  const fade = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("in"); fade.unobserve(entry.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  items.forEach((el) => fade.observe(el));
})();
