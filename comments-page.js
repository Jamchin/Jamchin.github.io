/* comments.html: fills in the project's title and links from config.js → projects,
   using the ?project=<id> in the address. engage.js then loads the views, likes and comments. */
"use strict";
(() => {
  const id = new URLSearchParams(location.search).get("project") || "";
  const project = (typeof SITE !== "undefined" ? SITE.projects : []).find((p) => p.id === id);
  const back = document.querySelector("[data-back]");
  if (!project) {
    document.querySelector("[data-project-title]").textContent = "Project not found";
    back.textContent = "← All projects";
    document.querySelectorAll("[data-engage-bar], [data-engage-comments], [data-engage-fallback], .engage-page-intro").forEach((node) => node.remove());
    return;
  }
  document.querySelector("[data-project-title]").textContent = project.title;
  document.title = `Comments · ${project.title} | James Qin`;
  if (!project.url) {
    back.textContent = "← All projects";
    return;
  }
  // Pages on this site: back goes to the project's comments. Elsewhere: back to the list,
  // plus a link that opens the project (and counts a view, like the homepage card does).
  const external = /^[a-z]+:/i.test(project.url);
  const open = document.createElement("a");
  open.href = project.url;
  if (external) {
    back.textContent = "← All projects";
    open.textContent = "Open project ↗";
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.dataset.engageOpen = project.id;
  } else {
    back.href = `${project.url}#comments`;
    open.textContent = "Read the project →";
  }
  const links = document.querySelector("[data-project-links]");
  links.append(open);
  links.hidden = false;
})();
