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
