/* ============================================================================
   VIEWS, LIKES AND COMMENTS — settings in engage-config.js, data rules in
   firestore.rules, setup steps in README → "Views, likes and comments".
   Pages opt in with these attributes:
     data-engage-bar="id" data-track   views and a like button; data-track counts the visit
     data-engage-stats="id"            views and a like button (homepage cards); data-title names the project
     data-engage-talk="id"             top comment and links to the comments page (homepage cards)
     data-engage-open="id"             counts a view when the link is opened (projects hosted elsewhere)
     data-engage-comments="id"         comments; data-mode="preview" on a project page, "all" on comments.html
     data-engage-fallback              shown until the service connects, then removed
   The id is the project's id in config.js. On comments.html the id is left empty
   and comes from the address (comments.html?project=id). Homepage cards get their
   markers from script.js, so a new card in config.js needs nothing else.
   Everything visitors type is inserted as plain text, never as HTML.
   ============================================================================ */
"use strict";
(() => {
  if (typeof ENGAGE === "undefined" || !ENGAGE.firebase || !ENGAGE.firebase.projectId) return;
  // Firebase needs a web address: use the live site or a local server, not a file opened from disk.
  if (location.protocol === "file:") return;

  const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
  const MAX_TEXT = 1000; // These three match firestore.rules.
  const MAX_NAME = 40;
  const RECOUNT_MS = 30 * 60 * 1000;
  const RESERVED_NAMES = ["james qin", "jamesqin", "author"];
  const PROJECT_ID = /^[a-z0-9-]{1,40}$/;
  const pageProject = new URLSearchParams(location.search).get("project") || "";
  const projectOf = (value) => value || pageProject; // An empty marker means "the project in the address".
  const commentsPage = (pid) => `comments.html?project=${encodeURIComponent(pid)}`;

  // ---------------------------------------------------------------- helpers
  const all = (selector) => [...document.querySelectorAll(selector)];
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(className, text, onClick) {
    const node = el("button", className, text);
    node.type = "button";
    if (onClick) node.addEventListener("click", onClick);
    return node;
  }
  const store = {
    get(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch { /* Private browsing: skip. */ }
    },
  };
  const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  const exact = new Intl.NumberFormat("en");
  const count = (n, one, many = `${one}s`) => `${exact.format(n)} ${n === 1 ? one : many}`;
  const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const UNITS = [["year", 31536e3], ["month", 2592e3], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
  function ago(date) {
    const seconds = (date.getTime() - Date.now()) / 1000;
    for (const [unit, size] of UNITS) {
      if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
    }
    return "just now";
  }
  // Fixed icon shapes (not visitor content), drawn in the text color.
  const ICONS = {
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    thumb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M7 10v11H3V10h4Zm0 0 4-8a3 3 0 0 1 3 3v4h5.6a2 2 0 0 1 2 2.3l-1.4 8a2 2 0 0 1-2 1.7H7"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M12 17v5M8 3h8M9 3v7.5L6 14v3h12v-3l-3-3.5V3"/></svg>',
  };
  function icon(name) {
    const node = el("span", "engage-icon");
    node.setAttribute("aria-hidden", "true");
    node.innerHTML = ICONS[name];
    return node;
  }

  // ---------------------------------------------------------------- connection
  let fb; // { fs, authApi, auth, db } once connected
  let user = null;
  const onUserChange = new Set();
  const isAuthor = () => Boolean(user && ENGAGE.authorUid && user.uid === ENGAGE.authorUid);

  async function connect() {
    const [appApi, authApi, fs] = await Promise.all(
      ["firebase-app", "firebase-auth", "firebase-firestore"].map((name) => import(`${SDK}${name}.js`)),
    );
    const app = appApi.initializeApp(ENGAGE.firebase);
    const auth = authApi.getAuth(app);
    const db = fs.getFirestore(app);
    // Local testing against the Firebase emulator only; leave ENGAGE.emulator unset on the live site.
    if (ENGAGE.emulator) {
      authApi.connectAuthEmulator(auth, `http://${ENGAGE.emulator}:9099`, { disableWarnings: true });
      fs.connectFirestoreEmulator(db, ENGAGE.emulator, 8080);
    }
    fb = { fs, authApi, auth, db };
    // Every visitor gets an anonymous ID, kept by this browser, so likes and votes count once each.
    await new Promise((resolve, reject) => {
      authApi.onAuthStateChanged(auth, (next) => {
        if (!next) {
          authApi.signInAnonymously(auth).catch(reject);
          return;
        }
        const changed = user !== null && user.uid !== next.uid;
        user = next;
        resolve();
        if (changed) onUserChange.forEach((fn) => fn());
      });
    });
  }
  const projectDoc = (pid, ...path) => fb.fs.doc(fb.db, "projects", pid, ...path);
  const projectCol = (pid, ...path) => fb.fs.collection(fb.db, "projects", pid, ...path);

  // Firestore comment document → plain object. Pending server times count as now.
  function toComment(d) {
    const data = d.data({ serverTimestamps: "estimate" });
    return {
      id: d.id,
      text: String(data.text || ""),
      name: String(data.name || ""),
      uid: data.uid,
      author: data.author === true,
      parent: typeof data.parent === "string" ? data.parent : null,
      upvotes: Number(data.upvotes) || 0,
      createdAt: data.createdAt && data.createdAt.toDate ? data.createdAt.toDate() : new Date(),
    };
  }
  // The project's pinned comment ID (projects/<id> → pinned), or null. Only the author can set it.
  const pinnedId = (snap) => (snap && snap.exists() && typeof snap.data().pinned === "string" ? snap.data().pinned : null);
  // "Top": most upvotes first, newest first among equals.
  const byNewest = (a, b) => b.createdAt - a.createdAt;
  const byTop = (a, b) => b.upvotes - a.upvotes || byNewest(a, b);

  // ---------------------------------------------------------------- views
  async function countView(pid) {
    if (isAuthor()) return; // Your own visits don't count.
    const key = `engage:viewed:${pid}`;
    if (Date.now() - Number(store.get(key) || 0) < RECOUNT_MS) return;
    store.set(key, String(Date.now()));
    const { fs, db } = fb;
    const viewer = projectDoc(pid, "viewers", user.uid);
    try {
      await fs.runTransaction(db, async (tx) => {
        const snap = await tx.get(viewer);
        if (snap.exists()) tx.update(viewer, { count: fs.increment(1), last: fs.serverTimestamp() });
        else tx.set(viewer, { count: 1, last: fs.serverTimestamp() });
      });
    } catch {
      // Usually the 30-minute window in firestore.rules. Nothing to show.
    }
  }
  async function viewStats(pid) {
    const { fs } = fb;
    const snap = await fs.getAggregateFromServer(projectCol(pid, "viewers"), {
      people: fs.count(),
      views: fs.sum("count"),
    });
    const data = snap.data();
    return { views: Number(data.views) || 0, people: Number(data.people) || 0 };
  }
  function viewsLabel({ views, people }) {
    return `${count(views, "view")} by ${count(people, "person", "people")}`;
  }

  async function likeCount(pid) {
    return (await fb.fs.getCountFromServer(projectCol(pid, "likes"))).data().count;
  }

  // A Like button for one project: one like per visitor. It changes at once and changes back if saving fails.
  function likeButton(pid, liked, total, label) {
    const { fs } = fb;
    let busy = false;
    const number = el("b", "engage-like-count");
    const like = button("engage-like");
    like.append(icon("thumb"), el("span", "", "Like"), number);
    const paint = () => {
      like.setAttribute("aria-pressed", String(liked));
      number.textContent = compact.format(total);
      like.title = `${count(total, "like")}${liked ? " · you liked this" : ""}`;
      like.setAttribute("aria-label", `${label}, ${count(total, "like")}`);
    };
    like.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      liked = !liked;
      total += liked ? 1 : -1;
      paint();
      try {
        const ref = projectDoc(pid, "likes", user.uid);
        if (liked) await fs.setDoc(ref, { at: fs.serverTimestamp() });
        else await fs.deleteDoc(ref);
      } catch {
        liked = !liked;
        total += liked ? 1 : -1;
        paint();
      }
      busy = false;
    });
    paint();
    return like;
  }

  // Homepage cards: an eye with the view count, and a Like button so visitors can like without opening the project.
  async function mountStats(node) {
    const pid = node.dataset.engageStats;
    const [stats, likes, mine] = await Promise.all([viewStats(pid), likeCount(pid), fb.fs.getDoc(projectDoc(pid, "likes", user.uid))]);
    const views = el("span", "card-views");
    views.append(icon("eye"), el("span", "", compact.format(stats.views)), el("span", "engage-sr", stats.views === 1 ? " view" : " views"));
    views.title = viewsLabel(stats);
    const label = node.dataset.title ? `Like ${node.dataset.title}` : "Like this project";
    node.replaceChildren(views, likeButton(pid, mine.exists(), likes, label));
    node.hidden = false;
  }

  // Homepage cards: the pinned comment (or else the top one) and a nudge to join in, linking to comments.html.
  async function mountTalk(node) {
    const pid = node.dataset.engageTalk;
    const { fs } = fb;
    const comments = projectCol(pid, "comments");
    const [total, top, project] = await Promise.all([
      fs.getCountFromServer(comments),
      fs.getDocs(fs.query(comments, fs.orderBy("upvotes", "desc"), fs.limit(6))),
      fs.getDoc(projectDoc(pid)).catch(() => null),
    ]);
    const n = total.data().count;
    let pinned = null;
    const pin = pinnedId(project);
    if (pin) {
      const snap = await fs.getDoc(projectDoc(pid, "comments", pin)).catch(() => null);
      if (snap && snap.exists()) pinned = toComment(snap);
    }
    const best = pinned || top.docs.map(toComment).filter((c) => !c.parent).sort(byTop)[0];
    const links = el("p", "card-talk-links");
    const link = (text, hash = "") => {
      const a = el("a", "", text);
      a.href = commentsPage(pid) + hash;
      return a;
    };
    if (best) {
      const by = el("p", "card-talk-by");
      by.append(el("b", "", best.name || "Anonymous"));
      if (best.author) by.append(el("span", "engage-badge", "Author"));
      by.append(el("span", "engage-time", ago(best.createdAt)));
      links.append(link(n > 1 ? `See all ${count(n, "comment")} →` : "Open comments →"), link("Leave a comment", "#write"));
      const label = el("p", "card-talk-label");
      if (pinned) label.append(icon("pin"), "Pinned comment");
      else label.textContent = "Top comment";
      node.replaceChildren(label, el("p", "card-talk-quote", best.text), by, links);
    } else if (n) {
      // Only replies came back in the top few (rare): skip the quote.
      links.append(link(`See all ${count(n, "comment")} →`), link("Leave a comment", "#write"));
      node.replaceChildren(el("p", "card-talk-label", "Comments"), el("p", "card-talk-empty", "Join the conversation."), links);
    } else {
      links.append(link("Leave the first comment →", "#write"));
      node.replaceChildren(el("p", "card-talk-label", "Comments"), el("p", "card-talk-empty", "No comments yet. Questions or thoughts?"), links);
    }
    node.hidden = false;
  }

  // ---------------------------------------------------------------- views + like bar
  async function mountBar(bar) {
    const pid = projectOf(bar.dataset.engageBar);
    if (!PROJECT_ID.test(pid)) return;
    if (bar.hasAttribute("data-track")) await countView(pid);
    const [stats, likes, mine] = await Promise.all([viewStats(pid), likeCount(pid), fb.fs.getDoc(projectDoc(pid, "likes", user.uid))]);
    const views = el("span", "engage-views");
    views.append(icon("eye"), el("span", "", `${count(stats.views, "view")} · ${count(stats.people, "person", "people")}`));
    views.title = viewsLabel(stats);
    bar.replaceChildren(views, likeButton(pid, mine.exists(), likes, "Like this project"));
    bar.hidden = false;
  }

  // ---------------------------------------------------------------- email
  // Emails the author about a visitor's new comment or reply, through Web3Forms
  // (engage-config.js → notifyKey; README → "Email when someone comments"). It runs in the
  // commenter's browser once the comment is saved. If it fails, the comment still stands.
  function notifyAuthor(pid, c) {
    if (!ENGAGE.notifyKey) return;
    const project = typeof SITE !== "undefined" && SITE.projects ? SITE.projects.find((p) => p.id === pid) : null;
    const title = project ? project.title : document.title.split(" | ")[0].replace(/^Comments · /, "") || pid;
    const message = {
      access_key: ENGAGE.notifyKey,
      subject: `${c.parent ? "New reply" : "New comment"} on ${title}`,
      from_name: "Portfolio comments",
      Name: c.name || "Anonymous",
      Comment: c.text,
    };
    if (c.parent) message["In reply to"] = c.parent;
    message["Open it"] = new URL(`${commentsPage(pid)}#c-${c.id}`, location.href).href;
    fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(message),
    }).catch(() => {});
  }

  // ---------------------------------------------------------------- comments
  function mountComments(root) {
    const pid = projectOf(root.dataset.engageComments);
    if (!PROJECT_ID.test(pid)) {
      root.replaceChildren(el("p", "engage-note", "This project doesn't have comments."));
      root.hidden = false;
      return;
    }
    const full = root.dataset.mode === "all";
    const { fs, db } = fb;
    const commentRef = (cid) => projectDoc(pid, "comments", cid);
    const pageUrl = commentsPage(pid);
    const state = { comments: [], votes: new Map(), pending: new Set(), sort: "top", replyTo: null, drafts: new Map(), loaded: false, pinned: null };

    const head = el("div", "engage-head");
    const total = el("p", "engage-total");
    head.append(total);
    const sorts = el("div", "engage-sort");
    if (full) {
      sorts.setAttribute("role", "group");
      sorts.setAttribute("aria-label", "Sort comments");
      [["top", "Top"], ["new", "Newest"]].forEach(([value, label]) => {
        sorts.append(button("", label, () => {
          state.sort = value;
          render();
        }));
        sorts.lastChild.value = value;
      });
      head.append(sorts);
    }
    let compose = composeForm(null);
    const topLabel = el("p", "engage-label", "Top comment");
    const list = el("ol", "engage-list");
    const empty = el("p", "engage-empty", "No comments yet. Start the conversation.");
    const seeAll = el("a", "engage-all");
    seeAll.href = pageUrl;
    const panel = el("div", "engage-author-panel");
    root.replaceChildren(head, compose, ...(full ? [list, empty, panel] : [topLabel, list, empty, seeAll]));

    // A comment box. parent is the comment being replied to, or null for a new comment.
    function composeForm(parent) {
      const form = el("form", "engage-compose");
      const key = parent || "new";
      const text = el("textarea");
      text.id = `engage-${pid}-${key}`;
      text.maxLength = MAX_TEXT;
      text.rows = parent ? 2 : 3;
      text.required = true;
      text.placeholder = parent ? "Add a reply…" : "Add a comment…";
      text.value = state.drafts.get(key) || "";
      text.addEventListener("input", () => state.drafts.set(key, text.value));
      const textLabel = el("label", "engage-sr", parent ? "Your reply" : "Your comment");
      textLabel.htmlFor = text.id;

      const row = el("div", "engage-compose-row");
      const who = el("div", "engage-who");
      let name = null;
      if (isAuthor()) {
        who.append(el("span", "", "Posting as "), el("b", "", ENGAGE.authorName), el("span", "engage-badge", "Author"));
      } else {
        name = el("input");
        name.type = "text";
        name.id = `${text.id}-name`;
        name.maxLength = MAX_NAME;
        name.placeholder = "Name (optional)";
        name.autocomplete = "nickname";
        name.value = store.get("engage:name") || "";
        const nameLabel = el("label", "engage-sr", "Your name (optional)");
        nameLabel.htmlFor = name.id;
        who.append(nameLabel, name, el("small", "engage-hint", "Leave blank to post as Anonymous."));
      }
      const actions = el("div", "engage-compose-actions");
      if (parent) {
        actions.append(button("engage-cancel", "Cancel", () => {
          state.replyTo = null;
          state.drafts.delete(key);
          render();
        }));
      }
      const submit = el("button", "engage-submit", parent ? "Reply" : "Comment");
      submit.type = "submit";
      actions.append(submit);
      row.append(who, actions);
      const status = el("p", "engage-status");
      status.setAttribute("role", "status");
      form.append(textLabel, text, row, status);

      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const body = text.value.trim();
        if (!body) return;
        const author = isAuthor();
        const display = author ? ENGAGE.authorName : name.value.trim().slice(0, MAX_NAME);
        if (!author && RESERVED_NAMES.includes(display.toLowerCase())) {
          status.textContent = "That name is reserved for the author. Pick another, or leave it blank.";
          return;
        }
        if (!author) store.set("engage:name", display);
        submit.disabled = true;
        status.textContent = "Posting…";
        try {
          const batch = fs.writeBatch(db);
          batch.set(fs.doc(db, "commenters", user.uid), { last: fs.serverTimestamp() });
          const posted = fs.doc(projectCol(pid, "comments"));
          batch.set(posted, {
            text: body,
            name: display,
            uid: user.uid,
            author,
            parent: parent || null,
            createdAt: fs.serverTimestamp(),
            upvotes: 0,
          });
          await batch.commit();
          if (!author) {
            const replyingTo = parent ? state.comments.find((c) => c.id === parent) : null;
            notifyAuthor(pid, {
              id: posted.id,
              name: display,
              text: body,
              parent: replyingTo ? `${replyingTo.name || "Anonymous"}: “${replyingTo.text.slice(0, 200)}”` : "",
            });
          }
          state.drafts.delete(key);
          text.value = "";
          status.textContent = "";
          if (parent) {
            state.replyTo = null;
            render();
          } else if (!full && !document.getElementById(`c-${posted.id}`)) {
            // The preview shows only the top comment, so point to where the new one is.
            const link = el("a", "", "See it with all comments →");
            link.href = pageUrl;
            status.replaceChildren(el("span", "", "Posted. "), link);
          }
        } catch (error) {
          status.textContent =
            error && error.code === "permission-denied"
              ? "Please wait a few seconds between comments."
              : "Couldn't post that. Check your connection and try again.";
        } finally {
          submit.disabled = false;
        }
      });
      return form;
    }

    // Sorted by Top or Newest, with the pinned comment always first.
    function ordered(comments) {
      const sorted = [...comments].sort(state.sort === "new" ? byNewest : byTop);
      const at = sorted.findIndex((c) => c.id === state.pinned);
      if (at > 0) sorted.unshift(...sorted.splice(at, 1));
      return sorted;
    }

    function render() {
      const tops = state.comments.filter((c) => !c.parent);
      const replies = new Map();
      state.comments
        .filter((c) => c.parent)
        .sort((a, b) => a.createdAt - b.createdAt)
        .forEach((c) => replies.set(c.parent, [...(replies.get(c.parent) || []), c]));
      const n = state.comments.length;
      total.textContent = count(n, "comment");
      for (const sortButton of sorts.children) {
        sortButton.setAttribute("aria-pressed", String(sortButton.value === state.sort));
      }
      const shown = full ? ordered(tops) : ordered(tops).slice(0, 1);
      const focused = document.activeElement && document.activeElement.id;
      list.replaceChildren(...shown.map((c) => item(c, replies.get(c.id) || [])));
      if (focused && list.querySelector(`#${CSS.escape(focused)}`)) document.getElementById(focused).focus();
      empty.hidden = !state.loaded || tops.length > 0;
      topLabel.hidden = tops.length === 0;
      topLabel.textContent = shown.length && shown[0].id === state.pinned ? "Pinned comment" : "Top comment";
      seeAll.hidden = n < 2;
      seeAll.textContent = `See all ${count(n, "comment")} →`;
      renderPanel();
    }

    function item(c, replies) {
      const li = el("li", "engage-comment");
      li.id = `c-${c.id}`;
      if (c.author) li.classList.add("is-author");
      const pinned = !c.parent && c.id === state.pinned;
      if (pinned) li.classList.add("is-pinned");
      const named = c.name || "Anonymous";
      const avatar = el("span", "engage-avatar", c.name ? c.name.trim().charAt(0).toUpperCase() : "?");
      avatar.setAttribute("aria-hidden", "true");
      if (!c.name) avatar.classList.add("is-anonymous");
      const body = el("div", "engage-body");
      const meta = el("p", "engage-meta");
      meta.append(el("b", "engage-name", named));
      if (c.author) meta.append(el("span", "engage-badge", "Author"));
      const time = el("time", "engage-time", ago(c.createdAt));
      time.dateTime = c.createdAt.toISOString();
      time.title = c.createdAt.toLocaleString();
      meta.append(time);

      const actions = el("div", "engage-actions");
      const voted = state.votes.get(c.id) === true;
      const vote = button("engage-vote", "", () => toggleVote(c));
      vote.append(icon("thumb"), el("span", "", c.upvotes ? compact.format(c.upvotes) : ""));
      vote.setAttribute("aria-pressed", String(voted));
      vote.setAttribute("aria-label", `Upvote. ${count(c.upvotes, "upvote")}`);
      actions.append(vote);
      if (!c.parent) {
        if (full) {
          actions.append(button("engage-text-button", "Reply", () => {
            state.replyTo = c.id;
            render();
            const box = document.getElementById(`engage-${pid}-${c.id}`);
            if (box) box.focus();
          }));
        } else {
          const reply = el("a", "engage-text-button", "Reply");
          reply.href = `${pageUrl}#c-${c.id}`;
          actions.append(reply);
        }
      }
      if (!c.parent && isAuthor()) {
        const pin = button("engage-text-button", pinned ? "Unpin" : "Pin", () => setPin(pinned ? null : c.id));
        pin.title = pinned ? "Stop showing this comment first" : "Show this comment first, for everyone";
        actions.append(pin);
      }
      if (isAuthor() || c.uid === user.uid) {
        actions.append(button("engage-text-button engage-delete", "Delete", () => remove(c, replies)));
      }
      if (pinned) {
        const tag = el("p", "engage-pinned");
        tag.append(icon("pin"), el("span", "", `Pinned by ${ENGAGE.authorName || "the author"}`));
        body.append(tag);
      }
      body.append(meta, el("p", "engage-text", c.text), actions);
      if (state.replyTo === c.id) body.append(composeForm(c.id));
      if (replies.length && full) {
        const thread = el("ol", "engage-replies");
        thread.append(...replies.map((r) => item(r, [])));
        body.append(thread);
      } else if (replies.length) {
        const more = el("a", "engage-more", `View ${count(replies.length, "reply", "replies")}`);
        more.href = `${pageUrl}#c-${c.id}`;
        body.append(more);
      }
      li.append(avatar, body);
      return li;
    }

    async function toggleVote(c) {
      if (state.pending.has(c.id)) return;
      const voted = state.votes.get(c.id) === true;
      state.pending.add(c.id);
      state.votes.set(c.id, !voted);
      try {
        const batch = fs.writeBatch(db);
        const voteRef = fs.doc(commentRef(c.id), "votes", user.uid);
        if (voted) batch.delete(voteRef);
        else batch.set(voteRef, { at: fs.serverTimestamp() });
        batch.update(commentRef(c.id), { upvotes: fs.increment(voted ? -1 : 1) });
        const done = batch.commit();
        render(); // The count updates at once; the server confirms in the background.
        await done;
      } catch {
        state.votes.set(c.id, voted);
        render();
      }
      state.pending.delete(c.id);
    }

    // Author only: pin a comment (one per project; pinning another replaces it), or unpin with null.
    async function setPin(cid) {
      const before = state.pinned;
      state.pinned = cid;
      render();
      try {
        await fs.setDoc(projectDoc(pid), { pinned: cid });
      } catch {
        state.pinned = before;
        render();
        alert("Couldn't change the pinned comment. Try again.");
      }
    }

    async function remove(c, replies) {
      if (!confirm(c.parent ? "Delete this reply?" : "Delete this comment?")) return;
      const batch = fs.writeBatch(db);
      batch.delete(commentRef(c.id));
      // The author's delete takes the replies with it, and the pin if this comment had it.
      // A visitor's leaves the replies hidden.
      if (isAuthor()) replies.forEach((r) => batch.delete(commentRef(r.id)));
      if (isAuthor() && c.id === state.pinned) batch.set(projectDoc(pid), { pinned: null });
      try {
        await batch.commit();
      } catch {
        alert("Couldn't delete that comment. Try again.");
      }
    }

    // Which comments this visitor has upvoted (one small read per comment shown).
    async function loadVotes() {
      const wanted = state.comments.filter((c) => !state.votes.has(c.id) && !state.pending.has(c.id));
      if (!wanted.length) return;
      const uid = user.uid;
      const snaps = await Promise.all(wanted.map((c) => fs.getDoc(fs.doc(commentRef(c.id), "votes", uid)).catch(() => null)));
      if (uid !== user.uid) return;
      snaps.forEach((snap, i) => state.votes.set(wanted[i].id, Boolean(snap && snap.exists())));
      refresh();
    }

    // Author sign-in, only on comments.html. Shown when the address ends in ?author or
    // &author, or while signed in with Google.
    function renderPanel() {
      if (!full) return;
      const asked = new URLSearchParams(location.search).has("author");
      const google = user && !user.isAnonymous;
      panel.hidden = !asked && !google;
      if (panel.hidden) return;
      const status = el("p", "engage-status");
      status.setAttribute("role", "status");
      if (!google) {
        panel.replaceChildren(
          el("p", "", "Author: sign in with Google to reply as the author, pin comments and remove comments."),
          button("engage-submit", "Author sign in", async () => {
            try {
              await fb.authApi.signInWithPopup(fb.auth, new fb.authApi.GoogleAuthProvider());
            } catch (error) {
              status.textContent = `Sign-in didn't finish (${(error && error.code) || "unknown error"}).`;
            }
          }),
          status,
        );
      } else if (isAuthor()) {
        panel.replaceChildren(
          el("p", "", "Signed in as the author. Your comments show the Author badge, and you can pin or delete any comment."),
          button("engage-text-button", "Sign out", () => fb.authApi.signOut(fb.auth)),
        );
      } else {
        const id = el("code", "engage-uid", user.uid);
        panel.replaceChildren(
          el("p", "", "Signed in, but this account isn't set as the author yet. Its author ID is:"),
          id,
          el("p", "", "Put it in engage-config.js (authorUid) and in firestore.rules (PASTE_AUTHOR_ID), publish the rules, then reload."),
          button("engage-text-button", "Sign out", () => fb.authApi.signOut(fb.auth)),
        );
      }
    }

    onUserChange.add(() => {
      state.votes.clear();
      state.replyTo = null;
      const fresh = composeForm(null);
      compose.replaceWith(fresh);
      compose = fresh;
      refresh();
      loadVotes();
    });

    // Comments and the pin load side by side; nothing is drawn until both are in, so the
    // preview doesn't show the top comment and then jump to the pinned one.
    let pinLoaded = false;
    let arrived = false;
    function refresh() {
      if (!state.loaded || !pinLoaded) return;
      render();
      if (arrived) return;
      arrived = true;
      // Opened from a "Reply" or "View replies" link: bring that comment into view.
      if (full && location.hash.startsWith("#c-")) {
        const target = document.getElementById(location.hash.slice(1));
        if (target) {
          target.classList.add("is-target");
          target.scrollIntoView({ block: "center" });
        }
      }
    }
    fs.onSnapshot(
      projectDoc(pid),
      (snap) => {
        state.pinned = pinnedId(snap);
        pinLoaded = true;
        refresh();
      },
      () => {
        pinLoaded = true;
        refresh();
      },
    );
    const query = fs.query(projectCol(pid, "comments"), fs.orderBy("createdAt", "desc"), fs.limit(500));
    fs.onSnapshot(
      query,
      (snap) => {
        const comments = snap.docs.map(toComment);
        const ids = new Set(comments.map((c) => c.id));
        state.comments = comments.filter((c) => !c.parent || ids.has(c.parent)); // Replies to deleted comments stay hidden.
        state.loaded = true;
        refresh();
        loadVotes();
      },
      () => {
        empty.hidden = false;
        empty.textContent = "Comments couldn't load right now. Try again later.";
      },
    );
    root.hidden = false;
    // Opened from a card's "Add yours" link: go straight to the comment box.
    if (full && location.hash === "#write") {
      const box = compose.querySelector("textarea");
      box.scrollIntoView({ block: "center" });
      box.focus({ preventScroll: true });
    }
  }

  // ---------------------------------------------------------------- start
  connect()
    .then(() => {
      all("[data-engage-fallback]").forEach((node) => node.remove());
      all("[data-engage-bar]").forEach((node) => mountBar(node).catch((error) => console.warn("Views and likes:", error)));
      all("[data-engage-stats]").forEach((node) => mountStats(node).catch((error) => console.warn("Card counts:", error)));
      all("[data-engage-talk]").forEach((node) => mountTalk(node).catch((error) => console.warn("Card comments:", error)));
      all("[data-engage-open]").forEach((link) => link.addEventListener("click", () => countView(link.dataset.engageOpen)));
      all("[data-engage-comments]").forEach(mountComments);
    })
    .catch((error) => console.warn("Views, likes and comments are offline:", error));
})();
