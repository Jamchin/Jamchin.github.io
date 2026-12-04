// Open supporting content when an existing bookmark links into it.
(() => {
  function revealHash() {
    if (!location.hash) return;
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;
    let expanded = false;
    for (let node = target; node; node = node.parentElement) {
      if (node.tagName === "DETAILS" && !node.open) {
        node.open = true;
        expanded = true;
      }
    }
    if (expanded) requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
  }
  document.querySelectorAll("details").forEach((panel) => {
    panel.addEventListener("toggle", () => {
      if (!panel.open) panel.querySelectorAll("video").forEach((video) => video.pause());
      // Existing HONG walkthroughs measure their positions on resize.
      window.dispatchEvent(new Event("resize"));
    });
  });
  window.addEventListener("hashchange", revealHash);
  document.addEventListener("click", (event) => {
    if (event.target.closest('a[href^="#"]')) requestAnimationFrame(revealHash);
  });
  revealHash();
})();
