// Control sheet · IK explorer. Re-runs the IK loop from TrajectoryPlanner.m in the browser, so a visitor can scrub
// the trajectory, drag the tip, and read each line's value as the loop would compute it. The math below follows the
// MATLAB script line for line (angles in degrees, lengths in cm). Without JavaScript, the code listing still shows.
(() => {
  const panel = document.querySelector("[data-ik]");
  if (!panel) return;

  // ---- Same setup as the MATLAB script -------------------------------------------------------------------------
  const N = 1000, l1 = 80, l2 = 50, l3 = 15, angleOfAttack = -90;
  const X0 = 52.5, X1 = 82.5, T_END = 10; // x = linspace(52.5, 82.5, N); t = linspace(0, 10, N)
  const D = Math.PI / 180;
  const cosd = (a) => Math.cos(a * D), sind = (a) => Math.sin(a * D);
  const acosd = (v) => Math.acos(v) / D, atan2d = (y, x) => Math.atan2(y, x) / D;
  const curve = (x) => 28 - (x - 67.5) ** 6 / 495244.565217 + 10.5;

  const poses = Array.from({ length: N }, (_, i) => {
    const x = X0 + ((X1 - X0) * i) / (N - 1);
    const y = curve(x);
    // Work back from the end effector to the wrist
    const Px = x - l3 * cosd(angleOfAttack);
    const Py = y - l3 * sind(angleOfAttack);
    const ell = Math.hypot(Px, Py);
    const theta2 = acosd((l1 ** 2 + l2 ** 2 - ell ** 2) / (2 * l1 * l2));
    const beta = acosd((l1 ** 2 + ell ** 2 - l2 ** 2) / (2 * l1 * ell));
    const alpha = atan2d(Py, Px);
    const q1 = alpha + beta, q2 = theta2 - 180, q3 = angleOfAttack - q1 - q2;
    // Forward kinematics, exactly as the script plots the arm
    const x1 = l1 * cosd(q1), y1 = l1 * sind(q1);
    const x2 = x1 + l2 * cosd(q1 + q2), y2 = y1 + l2 * sind(q1 + q2);
    const x3 = x2 + l3 * cosd(q1 + q2 + q3), y3 = y2 + l3 * sind(q1 + q2 + q3);
    return {
      t: (T_END * i) / (N - 1), x, y, Px, Py, ell, theta2, beta, alpha, q1, q2, q3,
      joints: [[0, 0], [x1, y1], [x2, y2], [x3, y3]],
      fk: Math.hypot(x3 - x, y3 - y), // how far forward kinematics lands from the path point
    };
  });

  // ---- Drawing helpers: world cm → SVG units (SVG's y axis points down) ---------------------------------------
  const r2 = (v) => Math.round(v * 100) / 100;
  const S = (x, y) => [r2(x), r2(-y)];
  const polar = (cx, cy, r, a) => S(cx + r * cosd(a), cy + r * sind(a));
  // An arc from angle a0 sweeping `sweep` degrees (positive = counterclockwise, like the joint angles).
  const arc = (cx, cy, r, a0, sweep) => {
    const [xa, ya] = polar(cx, cy, r, a0), [xb, yb] = polar(cx, cy, r, a0 + sweep);
    return `M${xa} ${ya}A${r} ${r} 0 ${Math.abs(sweep) > 180 ? 1 : 0} ${sweep > 0 ? 0 : 1} ${xb} ${yb}`;
  };
  const fmt = (v, digits) => (v < -1e-9 ? "−" : "") + Math.abs(v).toFixed(digits);
  const deg = (v) => fmt(v, 1) + "°";
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const sci = (v) => { // 1.4e-14 → "1.4 × 10⁻¹⁴"
    if (v === 0) return "0";
    const [m, e] = v.toExponential(1).split("e");
    return `${m} × 10${[...String(+e)].map((c) => SUP[c]).join("")}`;
  };

  // ---- Build the arm plot ----------------------------------------------------------------------------------------
  const plot = panel.querySelector("[data-ik-plot]");
  const pathPts = poses.map((p) => S(p.x, p.y).join(","));
  const ghosts = poses.filter((_, i) => i % 50 === 0 || i === N - 1)
    .map((p) => `<polyline class="ik-ghost" points="${p.joints.map(([x, y]) => S(x, y).join(",")).join(" ")}"/>`).join("");
  const obstacles = [30, 60, 90].map((x) => `<rect class="ik-obstacle" x="${x}" y="-15" width="15" height="15"/>`).join("");
  // Each step's geometry lives in its own layer, shown while that step is hovered, focused, or tapped.
  // Colors: link/joint 1 coral (q1), 2 amber (q2), 3 lime (q3); the right triangle for ℓ and α is blue ("leg").
  plot.innerHTML = `
    <defs>
      <pattern id="ik-hatch" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="ik-hatch-line" x1="0" y1="0" x2="0" y2="2.4"/></pattern>
      <marker id="ik-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path class="ik-arrowhead" d="M0 0L6 3L0 6z"/></marker>
    </defs>
    <line class="ik-ground" x1="-14" y1="0" x2="114" y2="0"/>
    <rect class="ik-obstacle" x="-5" y="0" width="10" height="2.6"/>
    ${obstacles}
    <g class="ik-ghosts">${ghosts}</g>
    <polyline class="ik-path" points="${pathPts.join(" ")}"/>
    <polyline class="ik-path-done" data-el="done"/>

    <!-- 1 · sample: the point on the curve, plus the curve's 23 cm drop over ±15 cm (495244.565 = 15⁶/23) -->
    <g class="ik-layer" data-layer="sample">
      <line class="ik-guide-soft" x1="52.5" y1="-38.5" x2="91" y2="-38.5"/>
      <line class="ik-guide-soft" x1="82.5" y1="-15.5" x2="91" y2="-15.5"/>
      <line class="ik-guide-soft" x1="67.5" y1="-38.5" x2="67.5" y2="-43.5"/>
      <path class="ik-dim" d="M89 -15.5V-38.5M87.8 -15.5h2.4M87.8 -38.5h2.4"/>
      <text class="ik-label" x="90.6" y="-26">23</text>
      <path class="ik-dim" d="M67.5 -42.5H82.5M67.5 -43.7v2.4M82.5 -43.7v2.4"/>
      <text class="ik-label" x="75" y="-44" text-anchor="middle">15</text>
      <line class="ik-guide" data-el="drop"/>
      <text class="ik-label" data-el="xlabel" text-anchor="middle">x(i)</text>
      <text class="ik-label" data-el="ylabel" text-anchor="end">y(i)</text>
    </g>

    <!-- 2 · wrist: the tool direction φ at the tip, and the 15 cm back-off along it to P -->
    <g class="ik-layer" data-layer="wrist">
      <line class="ik-ref" data-el="toolRef"/>
      <path class="ik-arc" data-el="phiArc"/>
      <text class="ik-label" data-el="tPhi" text-anchor="middle">φ</text>
      <line class="ik-vec" data-el="toolArrow" marker-end="url(#ik-arrow)"/>
      <path class="ik-dim" data-el="dim"/>
      <text class="ik-label q3" data-el="l3label" text-anchor="end">l3 = 15</text>
      <text class="ik-label ik-strong" data-el="plabel">P</text>
    </g>

    <!-- 3 · triangle: right triangle (Px, Py, ℓ) gives ℓ and α; triangle (l1, l2, ℓ) gives θ2 and β -->
    <g class="ik-layer" data-layer="triangle">
      <polygon class="ik-tri" data-el="tri"/>
      <line class="ik-leg" data-el="legX"/><line class="ik-leg ik-dashed" data-el="legY"/>
      <path class="ik-leg-mark" data-el="rightMark"/>
      <line class="ik-guide" data-el="ell"/>
      <path class="ik-arc leg" data-el="aAlpha"/><path class="ik-arc" data-el="aBeta"/><path class="ik-arc" data-el="aTheta"/>
      <text class="ik-label ik-strong" data-el="tEll" text-anchor="middle">ℓ</text>
      <text class="ik-label leg" data-el="tPx" text-anchor="middle">Px</text>
      <text class="ik-label leg" data-el="tPy">Py</text>
      <text class="ik-label q1" data-el="tL1" text-anchor="middle">l1</text>
      <text class="ik-label q2" data-el="tL2" text-anchor="middle">l2</text>
      <text class="ik-label leg" data-el="tAlpha" text-anchor="middle">α</text>
      <text class="ik-label" data-el="tBeta" text-anchor="middle">β</text>
      <text class="ik-label" data-el="tTheta" text-anchor="middle">θ2</text>
    </g>

    <!-- 4 · angles: q1 from the floor, q2 off link 1's line (supplementary to θ2), q3 off link 2's line -->
    <g class="ik-layer" data-layer="angles">
      <line class="ik-ref" data-el="ref2"/><line class="ik-ref" data-el="ref3"/>
      <path class="ik-arc ik-thin" data-el="aTh2"/>
      <text class="ik-label ik-faint" data-el="tTh2" text-anchor="middle">θ2</text>
      <path class="ik-arc q1" data-el="aQ1"/><path class="ik-arc q2" data-el="aQ2"/><path class="ik-arc q3" data-el="aQ3"/>
      <text class="ik-label q1" data-el="tQ1" text-anchor="middle">q1</text>
      <text class="ik-label q2" data-el="tQ2" text-anchor="middle">q2</text>
      <text class="ik-label q3" data-el="tQ3" text-anchor="middle">q3</text>
    </g>

    <!-- 5 · export: the stored poses (ghosts brighten) and the forward-kinematics check at the tip -->
    <g class="ik-layer" data-layer="export">
      <text class="ik-label ik-strong" data-el="fkLabel">FK(q) = EE ✓</text>
    </g>
    <line class="ik-link q1" data-el="link1"/><line class="ik-link q2" data-el="link2"/><line class="ik-link q3" data-el="link3"/>
    <circle class="ik-joint" r="1.5" data-el="j0"/><circle class="ik-joint" r="1.5" data-el="j1"/><circle class="ik-joint" r="1.5" data-el="j2"/>
    <circle class="ik-tip-ring" r="2.6" data-el="ring"/>
    <circle class="ik-tip" r="2.1" data-el="tip"/>
    <text class="ik-label ik-strong" data-el="eelabel">EE</text>`;
  const el = Object.fromEntries([...plot.querySelectorAll("[data-el]")].map((n) => [n.dataset.el, n]));

  // ---- Build the time-series strip (one line per joint, like joint1/2/3 = timeseries(...)) -----------------------
  const strip = panel.querySelector("[data-ik-strip]");
  const all = poses.flatMap((p) => [p.q1, p.q2, p.q3]);
  const lo = Math.min(...all) - 12, hi = Math.max(...all) + 12;
  const sy = (v) => r2(((hi - v) / (hi - lo)) * 100);
  const series = (key) => poses.map((p, i) => `${r2((i / (N - 1)) * 1000)},${sy(p[key])}`).join(" ");
  strip.innerHTML = `
    <line class="ik-zero" x1="0" x2="1000" y1="${sy(0)}" y2="${sy(0)}"/>
    <polyline class="q1" points="${series("q1")}"/><polyline class="q2" points="${series("q2")}"/><polyline class="q3" points="${series("q3")}"/>
    <line class="ik-head-line" data-el="head" y1="0" y2="100"/>`;
  const head = strip.querySelector("[data-el=head]");

  // ---- Live values next to each code line, the time readout, and the scrubber -----------------------------------
  const vals = Object.fromEntries([...panel.querySelectorAll("[data-v]")].map((n) => [n.dataset.v, n]));
  const dv = {}; // derivation card: a key can appear in several equations
  panel.querySelectorAll("[data-dv]").forEach((n) => (dv[n.dataset.dv] ??= []).push(n));
  const put = (key, text) => dv[key]?.forEach((n) => { n.textContent = text; });
  const derivs = [...panel.querySelectorAll("[data-d]")];
  const timeOut = panel.querySelector("[data-ik-time]");
  const scrub = panel.querySelector("[data-ik-scrub]");
  const playBtn = panel.querySelector("[data-ik-play]");
  const set = (node, attrs) => { for (const k in attrs) node.setAttribute(k, attrs[k]); };
  const line = (node, a, b) => set(node, { x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
  const at = (node, [x, y]) => set(node, { x, y });

  let cur = -1;
  function render(i) {
    cur = i;
    const p = poses[i];
    const [O, E, W, Tp] = p.joints;
    const [o, e, w, tp] = p.joints.map(([x, y]) => S(x, y));

    // Arm, joints, tip, and the part of the path already travelled
    line(el.link1, o, e); line(el.link2, e, w); line(el.link3, w, tp);
    [o, e, w].forEach((pt, k) => set(el["j" + k], { cx: pt[0], cy: pt[1] }));
    set(el.tip, { cx: tp[0], cy: tp[1] }); set(el.ring, { cx: tp[0], cy: tp[1] });
    at(el.eelabel, S(Tp[0] + 3.2, Tp[1] - 1));
    el.done.setAttribute("points", pathPts.slice(0, i + 1).join(" "));

    const label = (node, pt) => { at(node, pt); node.setAttribute("dy", "1"); }; // dy centers the text on the point

    // Step 1 · sample: drop lines from the tip to the floor, labeled x(i) and y(i)
    line(el.drop, tp, S(p.x, 0));
    at(el.xlabel, S(p.x, -4.6));
    label(el.ylabel, S(p.x - 1.6, p.y / 2));

    // Step 2 · wrist: φ measured from +x at the tip, the tool direction arrow, and the l3 dimension back to P
    const phi = angleOfAttack;
    line(el.toolRef, tp, S(Tp[0] + 7, Tp[1]));
    el.phiArc.setAttribute("d", arc(Tp[0], Tp[1], 4.2, 0, phi));
    label(el.tPhi, polar(Tp[0], Tp[1], 6.8, phi / 2));
    line(el.toolArrow, tp, S(Tp[0] + 8 * cosd(phi), Tp[1] + 8 * sind(phi)));
    const dx = Tp[0] - 4.5;
    const [a1, a2] = [S(dx, Tp[1]), S(dx, W[1])];
    el.dim.setAttribute("d", `M${a1[0]} ${a1[1]}V${a2[1]}M${a1[0] - 1.2} ${a1[1]}h2.4M${a2[0] - 1.2} ${a2[1]}h2.4`);
    label(el.l3label, S(dx - 1.4, (Tp[1] + W[1]) / 2));
    label(el.plabel, S(W[0] + 2.6, W[1] + 1.4));

    // Step 3 · triangle: legs Px and Py with a right-angle mark, hypotenuse ℓ, the l1–l2–ℓ triangle, α, β, θ2
    el.tri.setAttribute("points", [o, e, w].map((pt) => pt.join(",")).join(" "));
    line(el.legX, o, S(W[0], 0));
    line(el.legY, S(W[0], 0), w);
    const [m1, m2, m3] = [S(W[0] - 2.2, 0), S(W[0] - 2.2, 2.2), S(W[0], 2.2)];
    el.rightMark.setAttribute("d", `M${m1[0]} ${m1[1]}L${m2[0]} ${m2[1]}L${m3[0]} ${m3[1]}`);
    line(el.ell, o, w);
    label(el.tEll, S(W[0] / 2 + 3.2 * sind(p.alpha), W[1] / 2 - 3.2 * cosd(p.alpha)));
    at(el.tPx, S(W[0] / 2, -4.6));
    label(el.tPy, S(W[0] + 1.6, W[1] / 2));
    label(el.tL1, S(E[0] / 2 - 3.4 * sind(p.q1), E[1] / 2 + 3.4 * cosd(p.q1)));
    const d2 = p.q1 + p.q2; // link 2's direction
    label(el.tL2, S((E[0] + W[0]) / 2 - 3.4 * sind(d2), (E[1] + W[1]) / 2 + 3.4 * cosd(d2)));
    el.aAlpha.setAttribute("d", arc(0, 0, 10, 0, p.alpha));
    el.aBeta.setAttribute("d", arc(0, 0, 17, p.alpha, p.beta));
    el.aTheta.setAttribute("d", arc(E[0], E[1], 7, p.q1 + 180, p.theta2));
    label(el.tAlpha, polar(0, 0, 13.5, p.alpha / 2));
    label(el.tBeta, polar(0, 0, 20.5, p.alpha + p.beta / 2));
    label(el.tTheta, polar(E[0], E[1], 10.5, p.q1 + 180 + p.theta2 / 2));

    // Step 4 · joint angles: q1 from the floor, q2 off link 1's extension, q3 off link 2's extension.
    // θ2 is drawn faintly on the inside of the elbow: it and |q2| together make the straight line through link 1.
    line(el.ref2, e, polar(E[0], E[1], 13, p.q1)); line(el.ref3, w, polar(W[0], W[1], 10, d2));
    el.aTh2.setAttribute("d", arc(E[0], E[1], 5, p.q1 + 180, p.theta2));
    label(el.tTh2, polar(E[0], E[1], 8.5, p.q1 + 180 + p.theta2 / 2));
    el.aQ1.setAttribute("d", arc(0, 0, 13, 0, p.q1));
    el.aQ2.setAttribute("d", arc(E[0], E[1], 8, p.q1, p.q2));
    el.aQ3.setAttribute("d", arc(W[0], W[1], 6.5, d2, p.q3));
    label(el.tQ1, polar(0, 0, 17, p.q1 / 2));
    label(el.tQ2, polar(E[0], E[1], 12, p.q1 + p.q2 / 2));
    label(el.tQ3, polar(W[0], W[1], 10, d2 + p.q3 / 2));

    // Step 5 · export: the forward-kinematics check beside the tip
    at(el.fkLabel, S(Tp[0] + 3.2, Tp[1] - 4.8));

    // Derivation card numbers for this point
    put("x", fmt(p.x, 2)); put("y", fmt(p.y, 2)); put("drop", fmt((p.x - 67.5) ** 6 / 495244.565217, 2));
    put("px", fmt(p.Px, 2)); put("py", fmt(p.Py, 2)); put("ell", fmt(p.ell, 2));
    put("cth", fmt((l1 ** 2 + l2 ** 2 - p.ell ** 2) / (2 * l1 * l2), 3)); put("th2", deg(p.theta2));
    put("cbe", fmt((l1 ** 2 + p.ell ** 2 - l2 ** 2) / (2 * l1 * p.ell), 3)); put("be", deg(p.beta));
    put("al", deg(p.alpha)); put("q1", deg(p.q1)); put("q2", deg(p.q2)); put("q3", deg(p.q3));
    put("t", p.t.toFixed(2)); put("fk", sci(p.fk));

    // Code values, readouts, strip playhead
    vals.i.textContent = `i = ${i + 1}`;
    vals.ee.textContent = `${fmt(p.x, 2)}, ${fmt(p.y, 2)}`;
    vals.px.textContent = fmt(p.Px, 2);
    vals.py.textContent = fmt(p.Py, 2);
    vals.ell.textContent = fmt(p.ell, 2);
    vals.theta2.textContent = deg(p.theta2);
    vals.beta.textContent = deg(p.beta);
    vals.alpha.textContent = deg(p.alpha);
    vals.q1.textContent = deg(p.q1);
    vals.q2.textContent = deg(p.q2);
    vals.q3.textContent = deg(p.q3);
    vals.store.textContent = `${i + 1} / ${N}`;
    timeOut.textContent = `t = ${p.t.toFixed(2)} s`;
    const hx = r2((i / (N - 1)) * 1000);
    set(head, { x1: hx, x2: hx });
    scrub.value = i;
    scrub.setAttribute("aria-valuetext", `t = ${p.t.toFixed(2)} seconds, tip at x = ${fmt(p.x, 1)} cm`);
  }

  // ---- Playback: real time, so 10 s of trajectory takes 10 s ----------------------------------------------------
  let raf = 0, t0 = 0, i0 = 0, touched = false;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; playBtn.setAttribute("aria-pressed", "false"); playBtn.textContent = "Play"; };
  const tick = (now) => {
    const i = Math.min(N - 1, i0 + Math.round(((now - t0) / (T_END * 1000)) * (N - 1)));
    render(i);
    if (i < N - 1) raf = requestAnimationFrame(tick); else stop();
  };
  const play = () => {
    if (cur >= N - 1) render(0);
    i0 = cur; t0 = performance.now();
    playBtn.setAttribute("aria-pressed", "true"); playBtn.textContent = "Pause";
    raf = requestAnimationFrame(tick);
  };
  const interact = () => { touched = true; panel.classList.add("is-touched"); };
  playBtn.addEventListener("click", () => { interact(); raf ? stop() : play(); });
  scrub.addEventListener("input", () => { interact(); stop(); render(+scrub.value); });

  // ---- Drag along the path: the tip follows the pointer's x, and the arm re-solves ------------------------------
  const pt = plot.createSVGPoint();
  const indexAt = (ev) => {
    pt.x = ev.clientX; pt.y = ev.clientY;
    const x = pt.matrixTransform(plot.getScreenCTM().inverse()).x;
    return Math.round(Math.min(1, Math.max(0, (x - X0) / (X1 - X0))) * (N - 1));
  };
  let dragging = false;
  plot.addEventListener("pointerdown", (ev) => { interact(); stop(); dragging = true; plot.setPointerCapture(ev.pointerId); render(indexAt(ev)); });
  plot.addEventListener("pointermove", (ev) => { if (dragging) render(indexAt(ev)); });
  ["pointerup", "pointercancel"].forEach((type) => plot.addEventListener(type, () => { dragging = false; }));

  // ---- Code steps: hover, focus, or tap a step to trace it on the arm -------------------------------------------
  const steps = [...panel.querySelectorAll("[data-step]")];
  let pinned = null;
  const show = (name) => {
    if (name) panel.dataset.active = name; else delete panel.dataset.active;
    steps.forEach((s) => s.classList.toggle("on", s.dataset.step === name));
    plot.querySelectorAll("[data-layer]").forEach((g) => g.classList.toggle("on", g.dataset.layer === name));
    derivs.forEach((d) => d.classList.toggle("on", d.dataset.d === (name || "none")));
  };
  steps.forEach((s) => {
    const name = s.dataset.step;
    s.addEventListener("pointerenter", (ev) => { if (ev.pointerType === "mouse") show(name); });
    s.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") show(pinned); });
    s.addEventListener("focus", () => show(name));
    s.addEventListener("blur", () => show(pinned));
    s.addEventListener("click", () => {
      pinned = pinned === name ? null : name;
      s.setAttribute("aria-pressed", String(pinned === name));
      steps.forEach((o) => { if (o !== s) o.setAttribute("aria-pressed", "false"); });
      show(pinned);
    });
    s.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); s.click(); } });
  });

  // ---- First view: play the path once, unless the visitor prefers reduced motion --------------------------------
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  render(reduce ? Math.floor(N / 2) : 0);
  if (!reduce && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      if (!touched) play();
    }, { threshold: 0.5 });
    io.observe(plot);
  }
})();
