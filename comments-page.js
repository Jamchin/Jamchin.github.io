/* comments.html: fills in the project's title and back link from config.js → projects,
   using the ?project=<id> in the address. engage.js then loads the comments. */
"use strict";
(() => {
  const id = new URLSearchParams(location.search).get("project") || "";
  const project = (typeof SITE !== "undefined" ? SITE.projects : []).find((p) => p.id === id);
  const back = document.querySelector("[data-back]");
  if (!project) {
    document.querySelector("[data-project-title]").textContent = "Project not found";
    back.textContent = "← All projects";
    return;
  }
  document.querySelector("[data-project-title]").textContent = project.title;
  document.title = `Comments · ${project.title} | James Qin`;
  // Pages on this site link back to the project; projects hosted elsewhere go back to the list.
  if (project.url && !/^[a-z]+:/i.test(project.url)) back.href = `${project.url}#comments`;
  else back.textContent = "← All projects";
})();
