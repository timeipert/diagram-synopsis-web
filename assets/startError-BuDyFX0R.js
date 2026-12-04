(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=`// Coding editor, part 2 of 4: drawing the coding, handles, mouse and keys, operations on marks.

// ------------------------------------------------------------------------------------------------ drawing

function draw() {
  const world = $("#world"); world.replaceChildren();
  const { x, y, k } = S.view; world.setAttribute("transform", \`translate(\${x},\${y}) scale(\${k})\`);
  $("#empty").hidden = !!S.d; $("#zoom-pct") && ($("#zoom-pct").textContent = Math.round(k * 100) + "%");
  if (!S.d) return;
  if (S.img.url && $("#show-img").checked) world.append(sv("image", { href: S.img.url, x: 0, y: 0, width: S.img.w, height: S.img.h }));
  else world.append(sv("rect", { x: 0, y: 0, width: S.img.w, height: S.img.h, fill: "#ece4d4" }));
  const g = sv("g", { opacity: +$("#opacity").value / 100 }), labels = sv("g"); world.append(g, labels);
  const all = marks(), rel = S.sel ? related(S.sel, all) : new Set(), bad = problemIds(), lw = 2 / k, fs = 12 / k;
  const order = Object.entries(all).sort((a, b) => (isImplied(b[1]) - isImplied(a[1])) || ((isContainer(b[1]) || isImplied(b[1]) ? area(b[1]) : 0) - (isContainer(a[1]) || isImplied(a[1]) ? area(a[1]) : 0)));
  for (const [id, m] of order) {
    const grp = sv("g", { class: id === S.pick?.suggest ? "sug" : id === S.sel || S.multi.has(id) ? "sel" : S.found.has(id) ? "found" : rel.has(id) ? "rel" : null }); g.append(grp);
    drawMark(grp, id, m, all, lw, fs);
    const p = ref(m, all); if (!p) continue;
    const fam = family(m.form), showMean = $("#show-mean").checked && fam !== "schrift", showId = $("#show-ids").checked;
    const lab = [showId ? id : null, showMean ? [...new Set(meanings(id, all).map(x => x.c))].join(", ") : null].filter(Boolean).join(" · ");
    if (lab) { const t = sv("text", { x: p[0] + 6 / k, y: p[1] - 6 / k, "font-size": fs * .9, fill: "#222", "stroke-width": 3 / k }); t.textContent = lab; labels.append(t); }
    if (bad.has(id)) { const c = [p[0] - 9 / k, p[1] - 9 / k]; labels.append(sv("circle", { cx: c[0], cy: c[1], r: 6 / k, fill: bad.get(id) === "error" ? "#c62828" : "#d9a400" }));
      const t = sv("text", { x: c[0], y: c[1] + 3.5 / k, "font-size": 10 / k, fill: "#fff", "text-anchor": "middle", "stroke-width": 0, "font-weight": 700 }); t.textContent = "!"; labels.append(t); }
  }
  if ($("#show-joints").checked) drawJoints(labels, all);
  if (S.sel && all[S.sel] && S.tool === "select" && !S.pick) drawHandles(world, all[S.sel]);
  if (S.handleSnap) world.append(sv("circle", { cx: S.handleSnap.p[0], cy: S.handleSnap.p[1], r: 9 / k, fill: "#13865b33", stroke: "#13865b", "stroke-width": 2 / k }));
  drawDraft(world);
}

function drawMark(g, id, m, all, lw, fs) {
  const fam = family(m.form), col = COLORS[fam], geo = m.geo || {}, k = S.view.k, selected = id === S.sel;
  const imp = isImplied(m);              // an implied mark (formed by others): dashed, with a light fill, underneath the drawn marks
  const st = { stroke: col, "stroke-width": selected ? lw * 1.8 : lw, fill: "none", class: "mk", "data-id": id, "stroke-dasharray": imp ? \`\${7 / k} \${4 / k}\` : null };
  const fill = col + (selected ? "30" : imp ? "1c" : "12"), out = [];
  if (imp && fam !== "flaeche" && fam !== "figur" && geo.polygon) { out.push(sv("polygon", { ...st, points: geo.polygon.map(p => p.join(",")).join(" "), fill })); out.forEach(s => g.append(s)); return; }
  if (fam === "flaeche" || fam === "figur") {
    if (geo.mitte && geo.r) { out.push(sv("ellipse", { ...st, cx: geo.mitte[0], cy: geo.mitte[1], rx: geo.r[0], ry: geo.r[1], fill: geo.r_innen ? "none" : fill }));
      if (geo.r_innen) { out.push(sv("ellipse", { ...st, cx: geo.mitte[0], cy: geo.mitte[1], rx: geo.r_innen[0], ry: geo.r_innen[1] }));
        out.unshift(sv("path", { class: "mk", "data-id": id, fill, "fill-rule": "evenodd", stroke: "none", d: ellipsePath(geo.mitte, geo.r) + ellipsePath(geo.mitte, geo.r_innen) })); } }
    else if (geo.box) out.push(sv("rect", { ...st, x: geo.box[0], y: geo.box[1], width: geo.box[2], height: geo.box[3], fill }));
    else if (geo.polygon) out.push(sv("polygon", { ...st, points: geo.polygon.map(p => p.join(",")).join(" "), fill }));
    else if (geo.pfad) out.push(sv("path", { ...st, d: geo.pfad, fill }));
  } else if (fam === "verbinder") {
    const e = ends(m, all), arc = broader(m.form).includes("bogen");
    if (geo.von && geo.bis) out.push(sv("path", { ...st, d: arcPath(geo.von, geo.bis, geo.h || 0) }));
    else if (geo.punkte) out.push(sv("polyline", { ...st, points: geo.punkte.map(p => p.join(",")).join(" ") }));
    else if (e) out.push(sv(arc ? "path" : "line", arc ? { ...st, d: arcPath(e[0], e[1], dist(e[0], e[1]) / 4), "stroke-dasharray": \`\${4 / k}\` }
                                                      : { ...st, x1: e[0][0], y1: e[0][1], x2: e[1][0], y2: e[1][1], "stroke-dasharray": \`\${4 / k}\` }));
    for (const s of [...out]) { const h = s.cloneNode(); h.setAttribute("stroke", "transparent"); h.setAttribute("stroke-width", 14 / k); h.removeAttribute("stroke-dasharray"); out.push(h); }   // wide invisible hit zone
    if (m.gerichtet && e) { const [a, b] = e, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), s = 10 / k;
      out.push(sv("polygon", { class: "mk", "data-id": id, points: [b, [b[0] - s * Math.cos(ang - .4), b[1] - s * Math.sin(ang - .4)], [b[0] - s * Math.cos(ang + .4), b[1] - s * Math.sin(ang + .4)]].map(p => p.join(",")).join(" "), fill: col })); }
  } else if (fam === "punkt") {
    const pts = geo.punkte || (geo.punkt ? [geo.punkt] : []);
    if (pts.length > 1) out.push(sv("polyline", { ...st, points: pts.map(p => p.join(",")).join(" "), "stroke-dasharray": \`\${2 / k}\` }));
    for (const p of pts) out.push(sv("circle", { ...st, cx: p[0], cy: p[1], r: (selected ? 6 : 4.5) / k, fill: col, stroke: "#fff", "stroke-width": 1.2 / k }));
  } else if (fam === "schrift") {
    const p = ref(m, all);
    if (geo.box) out.push(sv("rect", { ...st, x: geo.box[0], y: geo.box[1], width: geo.box[2], height: geo.box[3], "stroke-dasharray": \`\${3 / k}\`, fill: "#ffffff22" }));
    if (p) { const t = sv("text", { x: p[0], y: p[1] + fs / 3, "font-size": fs * 1.05, fill: col, "text-anchor": "middle", class: "mk", "data-id": id, "stroke-width": 3 / k }); t.textContent = m.norm || m.text || "?"; out.push(t);
      if (m.an && all[m.an]) { const q = ref(all[m.an], all); if (q) out.unshift(sv("line", { x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: col, "stroke-width": lw * .7, "stroke-dasharray": \`\${2 / k} \${3 / k}\` })); } }
  }
  out.forEach(s => g.append(s));
}
function drawJoints(layer, all) {          // the ends of drawn lines and arcs: filled green when connected (verbindet) or when the end sits on the mark the line hangs on (an), hollow orange when open
  const k = S.view.k;
  for (const [id, m] of Object.entries(all)) {
    if (family(m.form) !== "verbinder" || !hasGeo(m) || isImplied(m)) continue;
    const e = ends(m, all), v = ids(m.verbindet); if (!e) continue;
    const onAn = (p) => !!m.an && snap(p, id, guessTol())?.id === m.an;
    [[e[0], v.length >= 2 || onAn(e[0])], [e[1], v.length >= 2 || onAn(e[1])]].forEach(([p, ok]) => layer.append(sv("circle", { cx: p[0], cy: p[1], r: (ok ? 3.6 : 4.2) / k, fill: ok ? "#13865b" : "#fff", stroke: ok ? "#fff" : "#e07000", "stroke-width": (ok ? 1.2 : 2) / k, "pointer-events": "none" })));
  }
}
const ellipsePath = (c, r) => \`M\${c[0] - r[0]},\${c[1]} a\${r[0]},\${r[1]} 0 1,0 \${2 * r[0]},0 a\${r[0]},\${r[1]} 0 1,0 \${-2 * r[0]},0 \`;

// handles of the selected mark: [{key, p, ins}] in image pixels
function handles(m) {
  const g = m.geo || {}, out = [];
  if (g.punkt) out.push({ key: "punkt", p: g.punkt });
  (g.punkte || []).forEach((p, i) => out.push({ key: "punkte:" + i, p }));
  if (g.von && g.bis) out.push({ key: "von", p: g.von }, { key: "bis", p: g.bis }, { key: "apex", p: arcPts(g.von, g.bis, g.h || 0).apex });
  if (g.mitte && g.r) { out.push({ key: "rx", p: [g.mitte[0] + g.r[0], g.mitte[1]] }, { key: "ry", p: [g.mitte[0], g.mitte[1] + g.r[1]] }); if (g.r_innen) out.push({ key: "ri", p: [g.mitte[0] - g.r_innen[0], g.mitte[1]] }); }
  if (g.box) corners(g.box).forEach((p, i) => out.push({ key: "box:" + i, p }));
  if (g.polygon) { g.polygon.forEach((p, i) => out.push({ key: "polygon:" + i, p })); g.polygon.forEach((p, i) => out.push({ key: "ins:" + (i + 1), p: mid(p, g.polygon[(i + 1) % g.polygon.length]), ins: true })); }
  return out;
}
function drawHandles(world, m) {
  const k = S.view.k, s = 8 / k;
  for (const h of handles(m)) world.append(h.ins ? sv("circle", { class: "hd m", "data-h": h.key, cx: h.p[0], cy: h.p[1], r: 3.5 / k, "stroke-width": 0 })
                                                 : sv("rect", { class: "hd", "data-h": h.key, x: h.p[0] - s / 2, y: h.p[1] - s / 2, width: s, height: s, "stroke-width": 1.2 / k }));
}
function drawDraft(world) {
  const d = S.draft; if (!d) return;
  const k = S.view.k, st = { stroke: "#ff8a00", "stroke-width": 2 / k, fill: "none", "stroke-dasharray": \`\${5 / k}\` };
  if ((d.tool === "linie" || (d.tool === "bogen" && !d.b)) && d.a) world.append(sv("line", { ...st, x1: d.a[0], y1: d.a[1], x2: d.cur[0], y2: d.cur[1] }));
  if (d.tool === "bogen" && d.b) world.append(sv("path", { ...st, d: arcPath(d.a, d.b, bulge(d.a, d.b, d.cur)) }));
  if ((d.tool === "kreis" || d.tool === "ring") && d.c) { const r = dist(d.cur, d.c);
    world.append(sv("circle", { ...st, cx: d.c[0], cy: d.c[1], r: d.r || r })); if (d.r) world.append(sv("circle", { ...st, cx: d.c[0], cy: d.c[1], r: Math.min(r, d.r) })); }
  if ((d.tool === "rechteck" || d.tool === "schrift") && d.a) { const b = box(d.a, d.cur); world.append(sv("rect", { ...st, x: b[0], y: b[1], width: b[2], height: b[3] })); }
  if (d.tool === "polygon" && d.pts.length) { world.append(sv("polyline", { ...st, points: [...d.pts, d.cur].map(p => p.join(",")).join(" ") }));
    world.append(sv("circle", { cx: d.pts[0][0], cy: d.pts[0][1], r: 6 / k, fill: "#ff8a0066", stroke: "#ff8a00", "stroke-width": 1 / k })); }
  if (d.snap) { world.append(sv("circle", { cx: d.snap.p[0], cy: d.snap.p[1], r: 9 / k, fill: "#13865b33", stroke: "#13865b", "stroke-width": 2 / k }));
    const t = sv("text", { x: d.snap.p[0] + 12 / k, y: d.snap.p[1] - 10 / k, "font-size": 12 / k, fill: "#13865b", "stroke-width": 3 / k, "font-weight": 600 }); t.textContent = "→ " + d.snap.id; world.append(t); }
}

// ------------------------------------------------------------------------------------------------ view

function toWorld(e) { const r = $("#svg").getBoundingClientRect(); return [(e.clientX - r.left - S.view.x) / S.view.k, (e.clientY - r.top - S.view.y) / S.view.k]; }
function zoomAt(f, sx, sy) { const r = $("#stage").getBoundingClientRect(); if (sx == null) { sx = r.width / 2; sy = r.height / 2; }
  const k = Math.min(Math.max(S.view.k * f, .02), 40); f = k / S.view.k; S.view.x = sx - (sx - S.view.x) * f; S.view.y = sy - (sy - S.view.y) * f; S.view.k = k; draw(); }
function fitBox(b, pad = .9) { const r = $("#stage").getBoundingClientRect(), w = Math.max(b[2] - b[0], 1), h = Math.max(b[3] - b[1], 1); let k = Math.min(r.width / w, r.height / h) * pad;
  if (!(k > 0 && isFinite(k))) { requestAnimationFrame(() => { if ($("#stage").getBoundingClientRect().width > 0) fitBox(b, pad); }); return; }   // the stage has no size yet
  S.view = { k, x: r.width / 2 - (b[0] + w / 2) * k, y: r.height / 2 - (b[1] + h / 2) * k }; draw(); }
const fit = () => fitBox([0, 0, S.img.w, S.img.h], .96);
function zoomTo(id) { const m = marks()[id], b = m && bbox(m); if (!b) return toast(\`\${id} is not drawn on this image\`); const pad = Math.max(b[2] - b[0], b[3] - b[1], 60) * .6;
  fitBox([b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad], 1); }
function setTool(t, keepTarget = false) {
  S.tool = t; S.draft = null; if (!keepTarget) { S.target = null; S.chain = false; } cancelPick(false);
  document.querySelectorAll("#tools button[data-tool]").forEach(b => b.classList.toggle("on", b.dataset.tool === t));
  $("#stage").classList.toggle("select", t === "select");
  hint(toolHint()); draw();
}

// pick mode: the next click on a mark answers a question of the side panel ("which mark does this label?")
function pick(text, cb, suggest) { S.pick = { cb, suggest }; S.draft = null; $("#stage").classList.add("picking");
  hint(text + (suggest ? \` · suggested: \${suggest}, Enter accepts\` : "") + " (Esc: cancel)", true); draw(); }
function acceptSuggestion() { const p = S.pick; if (!p?.suggest) return false; cancelPick(false); p.cb(p.suggest); return true; }

// what a text most likely labels: the arc whose bow holds it (the open half circle of a pendant, closed by its chord), else the arc
// whose apex it sits at (a label written just under or over the apex). Only arcs are suggested: letters and numbers sit nearer to
// stems and frame lines than to the points they label, so nearness alone misleads. A suggestion only: the coder confirms it with a
// click or Enter (section 1: 'an' is not guessed). Tried on the examples c1 and c2 (2026-12-02): 7 of 7 arc labels with geometry
// found, no wrong suggestion among 27 texts.
function arcOf(m, all) {                 // ends and height of an arc: its own geometry, else the marks it connects (drawn with h = chord / 4)
  const g = m.geo || {}, e = ends(m, all); if (!e) return null;
  return { e, h: g.von && g.bis ? (g.h || 0) : dist(e[0], e[1]) / 4 };
}
function labelCandidate(id) {
  const all = marks(), t = all[id], p = t && ref(t, all); if (!p) return null;
  const arcs = Object.entries(all).filter(([k, m]) => k !== id && broader(m.form || "").includes("bogen")).map(([k, m]) => [k, arcOf(m, all)]).filter(([, a]) => a);
  let best = null, bestA = Infinity;
  for (const [k, a] of arcs) { const bow = { geo: { polygon: arcSample(a.e[0], a.e[1], a.h) } }; if (inside(bow, p) && area(bow) < bestA) { bestA = area(bow); best = k; } }
  for (const [k, m] of Object.entries(all)) if (k !== id && isImplied(m) && m.geo?.polygon && broader(m.form || "").includes("bogen") && inside(m, p) && area(m) <= bestA * 1.5) { bestA = area(m); best = k; }   // a loop formed by an arc and its stems
  if (best) return best;
  let bd = Infinity;
  for (const [k, a] of arcs) { const d = dist(p, arcPts(a.e[0], a.e[1], a.h).apex); if (d < .8 * Math.max(Math.abs(a.h), dist(a.e[0], a.e[1]) / 4) && d < bd) { bd = d; best = k; } }
  return best;
}
function cancelPick(msg = true) { if (!S.pick) return; S.pick = null; $("#stage").classList.remove("picking"); hint(msg ? "nothing picked" : toolHint()); }

// ------------------------------------------------------------------------------------------------ mouse

function setupStage() {
  const stage = $("#stage");
  stage.addEventListener("wheel", (e) => { e.preventDefault(); const r = stage.getBoundingClientRect();
    if (e.ctrlKey || !e.shiftKey && Math.abs(e.deltaX) < 1 && e.deltaMode === 0 || e.deltaMode) zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015)), e.clientX - r.left, e.clientY - r.top);
    else { S.view.x -= e.deltaX; S.view.y -= e.deltaY; draw(); } }, { passive: false });
  stage.addEventListener("pointerdown", (e) => {
    if (!S.d || e.target.closest("#empty")) return;
    const p = toWorld(e), hkey = e.target.dataset?.h, hit = e.target.closest?.(".mk")?.dataset.id;
    if (hkey && S.sel && e.button === 0) { startHandle(hkey, p, e.altKey); return; }
    if (e.button === 1 || e.button === 2 || S.space || e.altKey) { S.drag = { kind: "pan", x: e.clientX, y: e.clientY, vx: S.view.x, vy: S.view.y }; stage.classList.add("pan"); return; }
    if (S.pick) { const cb = S.pick.cb; cancelPick(false); if (hit) cb(hit); else hint("nothing picked"); return; }
    const d = S.draft;
    switch (S.tool) {
      case "select":
        if (hit) { if (!e.shiftKey) { S.multi.clear(); if (S.sel !== hit) { S.sel = hit; renderAll(); } }
          S.drag = { kind: "move", shift: e.shiftKey ? hit : null, ids: e.shiftKey && isContainer(marks()[hit]) ? [hit, ...Object.keys(marks()).filter(k => containedIn(k, hit))] : [hit], last: p, pushed: false }; }
        else S.drag = { kind: "pan", x: e.clientX, y: e.clientY, vx: S.view.x, vy: S.view.y, deselect: true };
        return;
      case "punkt": { const q = nearestEnd(p, magnetTol())?.p || p; const id = finish({ form: "punkt", geo: { punkt: RP(q) } }, "P"); magnetPoint(id); renderAll(); return; }
      case "linie": case "bogen": {
        if (!d) { const s = snap(p), q = s ? s.p : p; S.draft = { tool: S.tool, a: q, aid: s?.id, cur: q, down: [e.clientX, e.clientY] }; break; }
        if (!d.b) { secondEnd(p); return; }
        const m = { form: "bogen", geo: { von: RP(d.a), bis: RP(d.b), h: R(bulge(d.a, d.b, p)) } }; joinEnds(m, d.aid, d.bid); const nid = finish(m, "b"); autoJunction(nid); renderAll(); return; }
      case "kreis": case "rechteck": case "schrift": S.draft = { tool: S.tool, a: p, c: p, cur: p }; break;
      case "ring":
        if (!d) S.draft = { tool: "ring", c: p, cur: p };
        else if (d.r) { const ri = Math.min(dist(p, d.c), d.r * .95); finish({ form: "ring", geo: { mitte: RP(d.c), r: [R(d.r), R(d.r)], r_innen: [R(ri), R(ri)] } }, "ring"); renderAll(); return; }
        break;
      case "polygon": {                  // a second click on the last corner within 400 ms, or a click on the first corner, closes the area
        const now = performance.now();
        if (!d) S.draft = { tool: "polygon", pts: [p], cur: p, t: now };
        else { const last = d.pts[d.pts.length - 1];
          if ((now - d.t < 400 && dist(p, last) * S.view.k < 6) || (d.pts.length >= 3 && dist(p, d.pts[0]) * S.view.k < 8)) { closePolygon(); return; }
          d.pts.push(p); d.t = now; }
        break; }
    }
    draw();
  });
  window.addEventListener("pointermove", (e) => {
    const dr = S.drag;
    if (dr?.kind === "pan") { if (Math.abs(e.clientX - dr.x) + Math.abs(e.clientY - dr.y) > 3) dr.moved = true; S.view.x = dr.vx + e.clientX - dr.x; S.view.y = dr.vy + e.clientY - dr.y; draw(); return; }
    if (!S.d) return;
    const onStage = stage.contains(e.target), p = toWorld(e);
    if (onStage) $("#coords").textContent = \`x \${Math.round(p[0])} · y \${Math.round(p[1])}\`;
    if (dr?.kind === "move") { if (!dr.pushed) { push(); dr.pushed = true; } for (const id of dr.ids) moveMark(id, p[0] - dr.last[0], p[1] - dr.last[1], dr.ids); dr.last = p; draw(); return; }
    if (dr?.kind === "handle") { moveHandle(dr, p, e.shiftKey); draw(); return; }
    if (S.draft) { const sn = (S.draft.tool === "linie" || (S.draft.tool === "bogen" && !S.draft.b)) ? snap(p) : null;
      S.draft.cur = sn ? sn.p : p; S.draft.snap = sn ? { p: sn.p, id: sn.id } : null; draw(); }
    tooltip(e, onStage ? e.target.closest?.(".mk")?.dataset.id : null);
  });
  window.addEventListener("pointerup", (e) => {
    const dr = S.drag; S.drag = null;
    if (dr?.kind === "pan") { stage.classList.remove("pan"); if (dr.deselect && !dr.moved && (S.sel || S.multi.size)) { S.sel = null; S.multi.clear(); renderAll(); } return; }
    if (dr?.kind === "move" && dr.shift && !dr.pushed) { toggleMulti(dr.shift); return; }   // Shift+click without moving: add to or remove from the selection
    if (dr?.kind === "move") { if (dr.pushed) { if (dr.ids.length === 1 && family(marks()[dr.ids[0]].form) === "punkt") magnetPoint(dr.ids[0]); renderAll(); } return; }
    if (dr?.kind === "handle") { endHandle(dr); return; }
    const d = S.draft; if (!d || !S.d) return;
    const p = toWorld(e);
    if ((d.tool === "linie" || d.tool === "bogen") && d.down) { const moved = Math.hypot(e.clientX - d.down[0], e.clientY - d.down[1]) > 8; d.down = null; if (moved && !d.b) secondEnd(p); return; }
    if (d.tool === "kreis") { const r = dist(p, d.c); if (r > 3 / S.view.k) { finish({ form: "kreis", geo: { mitte: RP(d.c), r: [R(r), R(r)] } }, "k"); renderAll(); } else S.draft = null; }
    if (d.tool === "ring" && !d.r) { const r = dist(p, d.c); if (r > 3 / S.view.k) { d.r = r; hint("move to the inner edge and click"); } else S.draft = null; }
    if (d.tool === "rechteck") { const b = box(d.a, p); if (b[2] * S.view.k > 4 && b[3] * S.view.k > 4) { finish({ form: "rechteck", geo: { box: b.map(R) } }, "r"); renderAll(); } else S.draft = null; }
    if (d.tool === "schrift") { let b = box(d.a, p); if (b[2] * S.view.k < 5 || b[3] * S.view.k < 5) b = [p[0] - 20 / S.view.k, p[1] - 8 / S.view.k, 40 / S.view.k, 16 / S.view.k]; S.draft = null; draw(); newText(b.map(R)); return; }
    draw();
  });
  stage.addEventListener("dblclick", (e) => { if (S.draft?.tool === "polygon") closePolygon(); else if (S.tool === "select" && e.target.closest?.(".mk")) zoomTo(e.target.closest(".mk").dataset.id); });
  stage.addEventListener("contextmenu", (e) => e.preventDefault());
  stage.addEventListener("pointerleave", () => { $("#tip").hidden = true; S.hover = null; });
}
function tooltip(e, id) {
  const tip = $("#tip");
  if (!id || S.drag || S.draft) { tip.hidden = true; S.hover = null; return; }
  const r = $("#stage").getBoundingClientRect(); tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 200) + "px"; tip.style.top = (e.clientY - r.top + 16) + "px";
  if (S.hover === id) return;
  S.hover = id; const all = marks(), m = all[id]; if (!m) { tip.hidden = true; return; }
  const means = [...new Set(meanings(id, all).map(x => x.c))];
  tip.replaceChildren(el("b", {}, id), " ", el("span", { class: "mute" }, m.form || "?"), m.text ? el("div", {}, "“" + (m.norm || m.text) + "”") : null,
    means.length ? el("div", {}, "stands for ", el("b", {}, means.join(", "))) : null,
    ids(m.verbindet).length ? el("div", {}, "connects ", el("b", {}, ids(m.verbindet).join(" → "))) : family(m.form) === "verbinder" && hasGeo(m) ? el("div", { class: "mute" }, "ends not connected") : null,
    (() => { const j = Object.entries(all).filter(([k, o]) => ids(o.verbindet).includes(id)).map(([k]) => k); return j.length ? el("div", {}, "joined by ", el("b", {}, j.join(", "))) : null; })(), m.an ? el("div", { class: "mute" }, "hangs on " + m.an) : null, isImplied(m) ? el("div", {}, "formed by ", el("b", {}, m.aus.join(", ")), el("span", { class: "mute" }, " (implied)")) : null, ids(m.in).length ? el("div", { class: "mute" }, "inside " + ids(m.in).join(", ")) : null);
  tip.hidden = false;
}

// handles: reshape the selected mark; Alt-click on a corner removes it; a click on a small dot between corners adds one
function startHandle(key, p, alt) {
  const id = S.sel, all = marks(), e = entry(id); push(); if (!e.geo) e.geo = clone(all[id].geo || {});
  const g = e.geo, [k, i] = key.split(":");
  if (alt && (k === "polygon" && g.polygon.length > 3 || k === "punkte" && g.punkte.length > 2)) { g[k].splice(+i, 1); renderAll(); return; }
  if (k === "ins") { g.polygon.splice(+i, 0, RP(p)); S.drag = { kind: "handle", id, key: "polygon:" + i, last: p }; draw(); return; }
  S.drag = { kind: "handle", id, key, last: p, pt: k === "punkt" || (k === "punkte" && family(all[id].form) === "punkt") };
}
function moveHandle(dr, p, shift) {
  const g = entry(dr.id).geo, [k, i] = dr.key.split(":"), m = marks()[dr.id];
  if (dr.pt) { const old = k === "punkt" ? g.punkt : g.punkte[+i], nu = RP(p); followPoint(dr.id, [old], p[0] - old[0], p[1] - old[1], null); if (k === "punkt") g.punkt = nu; else g.punkte[+i] = nu; return; }
  const isEnd = k === "von" || k === "bis" || (k === "punkte" && (+i === 0 || +i === g.punkte.length - 1));
  const sn = family(m.form) === "verbinder" && isEnd ? snap(p, dr.id) : null, q = sn && sn.kind !== "text" ? sn.p : p;
  dr.snapped = sn; S.handleSnap = sn;
  const rr = (v, key, axis) => { const r = R(Math.abs(v)); return !shift && g[key][0] === g[key][1] ? [r, r] : (axis === 0 ? [r, g[key][1]] : [g[key][0], r]); };
  switch (k) {
    case "punkte": g.punkte[+i] = RP(q); break;
    case "von": case "bis": g[k] = RP(q); break;
    case "apex": g.h = R(bulge(g.von, g.bis, p)); break;
    case "rx": g.r = rr(p[0] - g.mitte[0], "r", 0); if (g.r_innen) g.r_innen = g.r_innen.map((v, j) => Math.min(v, g.r[j] * .98)); break;
    case "ry": g.r = rr(p[1] - g.mitte[1], "r", 1); if (g.r_innen) g.r_innen = g.r_innen.map((v, j) => Math.min(v, g.r[j] * .98)); break;
    case "ri": g.r_innen = rr(Math.min(Math.abs(p[0] - g.mitte[0]), g.r[0] * .98), "r_innen", 0); break;
    case "box": { const opp = corners(g.box)[(+i + 2) % 4]; g.box = box(opp, p).map(R); break; }
    case "polygon": g.polygon[+i] = RP(p); break;
  }
}
function endHandle(dr) {
  const m = marks()[dr.id]; S.handleSnap = null;
  if (dr.snapped && family(m.form) === "verbinder") {       // an end dropped on a point, text or stroke: join the line to it
    const [k, i] = dr.key.split(":"), first = k === "von" || (k === "punkte" && +i === 0), last = k === "bis" || (k === "punkte" && +i === m.geo.punkte.length - 1);
    if (first || last) { setEndConn(dr.id, first ? 0 : 1, dr.snapped.id); toast(joinText(dr.id)); autoJunction(dr.id); }
  }
  renderAll();
}

// ------------------------------------------------------------------------------------------------ operations on marks

function finish(m, prefix) {             // add a drawn mark (or the geometry of the mark being placed), guess its container, select it
  push();
  let id;
  if (S.target && marks()[S.target]) {
    id = S.target; const e = entry(id); e.geo = m.geo;
    if (m.verbindet && !marks()[id].verbindet) e.verbindet = m.verbindet;
    const got = inheritRelations(id);
    if (!marks()[id].in) { const c = container(id); if (c) e.in = c; }
    S.target = null; toast(\`\${id} drawn\` + (got.length ? \` · \${got.join(", ")} taken from the other witnesses\` : ""));
  } else { id = newId(prefix); wmarks()[id] = m; const c = container(id); if (c) m.in = c; }
  S.sel = id; S.draft = null;
  if (S.chain) setTimeout(drawNext, 0); else hint(toolHint());
  return id;
}
function inheritRelations(id) {           // a canonical mark drawn in a further witness: take an, verbindet and lage from a witness that has them, if their marks exist here
  const here = marks(), e = entry(id), got = [];
  for (const [w, z] of Object.entries(S.d.zeugen)) { if (w === S.wit || !z.zeichen?.[id]) continue; const o = z.zeichen[id];
    if (o.an && !here[id].an && here[o.an]) { e.an = o.an; got.push("an"); }
    if (o.verbindet && !here[id].verbindet && o.verbindet.every(x => here[x])) { e.verbindet = [...o.verbindet]; got.push("verbindet"); }
    if (o.lage && !here[id].lage && here[o.lage.raum]) { e.lage = { ...o.lage }; got.push("lage"); } }
  return [...new Set(got)];
}
// join one end (0: start, 1: end) of a line or arc to mark t. With the other end also on a mark, the line connects them (verbindet,
// keeping any marks it passes on the way); else it hangs on t (an).
function setEndConn(k, i, t) {
  const all = marks(), m = all[k], e = entry(k), v = ids(m.verbindet);
  let a = null, b = null, via = [];
  if (v.length >= 2) { a = v[0]; b = v[v.length - 1]; via = v.slice(1, -1); }
  else { const en = ends(m, all), o = en && snap(en[1 - i], k, guessTol()); if (o && o.id !== t) { if (i === 0) b = o.id; else a = o.id; } }   // the other end, if it sits on a mark
  if (i === 0) a = t; else b = t;
  if (a && b && a !== b) { e.verbindet = [a, ...via.filter(x => x !== a && x !== b), b]; if (e.an === a || e.an === b) delete e.an; }
  else if (!e.verbindet) e.an = t;
}
const joinText = (k) => { const m = marks()[k]; return ids(m.verbindet).length >= 2 ? \`\${k} connects \${ids(m.verbindet).join(" → ")}\` : m.an ? \`\${k} hangs on \${m.an}\` : \`\${k} is open\`; };
function nearestEnd(p, tol) {            // the end of a drawn line or arc nearest to p, within tol
  let best = null; for (const [k, m] of Object.entries(marks())) { if (family(m.form) !== "verbinder" || !hasGeo(m)) continue; const e = ends(m, marks()); if (!e) continue;
    e.forEach((q, i) => { const d = dist(p, q); if (d <= tol && (!best || d < best.d)) best = { id: k, i, p: q, d }; }); }
  return best;
}
function magnetPoint(id, tol = magnetTol()) {   // the magnet pulls the line and arc ends near a point onto it and joins them there
  if (!tol) return;
  const all = marks(), p = all[id]?.geo?.punkt; if (!p) return;
  const joined = [];
  for (const [k, m] of Object.entries(all)) { if (k === id || family(m.form) !== "verbinder" || !hasGeo(m)) continue; const e = ends(m, all); if (!e) continue;
    e.forEach((q, i) => { if (dist(p, q) > tol) return; const g = entry(k).geo = entry(k).geo || clone(m.geo);
      if (g.von && g.bis) g[i === 0 ? "von" : "bis"] = [...p]; else if (g.punkte) g.punkte[i === 0 ? 0 : g.punkte.length - 1] = [...p];
      setEndConn(k, i, id); joined.push(k); }); }
  if (joined.length) toast(\`\${id} joins \${[...new Set(joined)].join(", ")}\`);
  return [...new Set(joined)];
}
// where the end of a line or arc meets the ends of other lines or arcs, the meeting place is a point: set one there (unless a point
// is there already) and join every end that meets there to it. An end can name only one mark, so the junction is that mark.
const pointAt = (q, tol) => Object.entries(marks()).find(([k, m]) => family(m.form) === "punkt" && (m.geo?.punkte || (m.geo?.punkt ? [m.geo.punkt] : [])).some(p => dist(p, q) <= tol))?.[0];
function autoJunction(k, tol = magnetTol()) {
  const made = []; if (!tol) return made;
  for (let i = 0; i < 2; i++) {
    const all = marks(), m = all[k], e = m && hasGeo(m) && ends(m, all); if (!e) return made;
    const q = e[i]; if (pointAt(q, tol)) continue;
    const meet = [];
    for (const [k2, m2] of Object.entries(all)) { if (k2 === k || family(m2.form) !== "verbinder" || !hasGeo(m2)) continue; const e2 = ends(m2, all); if (e2) e2.forEach(q2 => { if (dist(q, q2) <= tol) meet.push(q2); }); }
    if (!meet.length) continue;
    const pts = [q, ...meet], c = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
    const pid = newId("P"); wmarks()[pid] = { form: "punkt", geo: { punkt: RP(c) } }; const cn = container(pid); if (cn) wmarks()[pid].in = cn;
    const joined = magnetPoint(pid, tol) || []; made.push(pid); toast(\`point \${pid} set where \${joined.join(", ")} meet\`);
  }
  return made;
}
function joinEnds(m, a, b) {             // both ends on marks: the line connects them (verbindet); one end only: it hangs on that mark (an)
  if (a && b && a !== b) m.verbindet = [a, b]; else if (a || b) m.an = a || b;
}
function secondEnd(p) {                 // the second end of a line (which finishes it) or of an arc (then its bulge is set)
  const d = S.draft, s = snap(p), q = s ? s.p : p;
  if (d.tool === "linie") { const m = { form: "linie", geo: { punkte: [RP(d.a), RP(q)] } }; joinEnds(m, d.aid, s?.id); const id = finish(m, "l"); autoJunction(id); renderAll(); return; }
  d.b = q; d.bid = s?.id; d.snap = null; d.cur = p; hint("move to set the bulge (past half the chord makes a round loop), click to finish"); draw();
}
function closePolygon() { const d = S.draft; if (!d || d.pts.length < 3) { S.draft = null; draw(); return; } finish({ form: "flaeche", geo: { polygon: d.pts.map(RP) } }, "f"); renderAll(); }
async function newText(b) {
  if (S.target && marks()[S.target]?.form === "schrift") { finish({ form: "schrift", geo: { box: b } }, "s"); renderAll(); return; }
  const v = await ask("New text", [
    { key: "text", label: "reading", required: true, placeholder: "as written (diplomatic)" },
    { key: "norm", label: "normalised", placeholder: "empty: the same" },
    { key: "concept", label: "names the concept", list: "concept-list", placeholder: "optional: any name, new names make a concept", note: "A label passes this meaning to the mark it is attached to." },
    { key: "rolle", label: "role", type: "select", options: ROLES, value: "" }], "Add text");
  if (!v) { draw(); return; }
  const m = { form: "schrift", text: v.text, geo: { box: b } }; if (v.norm && v.norm !== v.text) m.norm = v.norm; if (v.rolle) m.rolle = v.rolle;
  if (v.concept) { const c = findConcept(v.concept) || createConcept(v.concept); if (c) m.bedeutet = c; }
  const id = finish(m, "s"); renderAll();
  if (!v.rolle || v.rolle === "bereichsbeschriftung") pick(\`click the mark that \${id} labels\`, (t) => { if (t !== id) { set(id, "an", t); hint(\`\${id} labels \${t}\`); } }, labelCandidate(id));
}
function followPoint(id, olds, dx, dy, box0) {   // lines and arcs that end at a moved point (or in a moved text box) follow it
  const was = (q) => olds.some(o => dist(o, q) < .8) || (box0 && q[0] >= box0[0] - 1 && q[0] <= box0[0] + box0[2] + 1 && q[1] >= box0[1] - 1 && q[1] <= box0[1] + box0[3] + 1);
  for (const [k, m] of Object.entries(marks())) if (k !== id && ids(m.verbindet).includes(id) && m.geo) {
    const g = entry(k).geo = entry(k).geo || clone(m.geo);
    for (const key of ["von", "bis"]) if (g[key] && was(g[key])) g[key] = [R(g[key][0] + dx), R(g[key][1] + dy)];
    if (g.punkte) g.punkte = g.punkte.map(q => was(q) ? [R(q[0] + dx), R(q[1] + dy)] : q);
  }
}
function moveMark(id, dx, dy, moving = [id]) {
  const all = marks(), e = entry(id); if (!hasGeo(all[id])) return;
  if (!e.geo) e.geo = clone(all[id].geo);
  const before = clone(e.geo); translateGeo(e.geo, dx, dy);
  const fam = family(all[id].form);
  if (fam === "punkt" || fam === "schrift") followPoint(id, before.punkte || (before.punkt ? [before.punkt] : []), dx, dy, fam === "schrift" ? before.box : null);
}
function nudge(dx, dy) { const now = performance.now(); if (!S.nudgeT || now - S.nudgeT > 700) push(); S.nudgeT = now; moveMark(S.sel, dx, dy); renderAll(); }
function cleanRefs(z, id) {
  for (const m of Object.values(z || {})) { if (!m) continue;
    if (m.an === id) delete m.an;
    if (m.in) { const v = ids(m.in).filter(x => x !== id); if (v.length) m.in = one(v); else delete m.in; }
    if (m.verbindet && m.verbindet.includes(id)) delete m.verbindet;
    if (m.lage && m.lage.raum === id) delete m.lage;
    if (m.aus) { const v = m.aus.filter(x => x !== id); if (v.length) m.aus = v; else delete m.aus; } }
}
async function removeMark(id) {
  let everywhere = false;
  const users = Object.entries(S.d.zeugen).filter(([w, z]) => w !== S.wit && z.zeichen && id in z.zeichen).map(([w]) => w);
  const named = (S.d.aussagen || []).filter(a => a.args.includes(id)).map(a => a.id);
  if (isCanon(id)) {
    const r = await dialog({ title: \`Delete \${id}?\`, text: \`\${id} is a canonical mark\${users.length ? \`, drawn also in \${users.join(", ")}\` : ""}. Deleting it from this witness records that \${S.wit} lacks it.\` + (named.length ? \` Statements that name it stay: \${named.join(", ")}.\` : ""),
      buttons: [["here", \`Only in \${S.wit}\`, "primary"], ["all", "Everywhere", "danger"], ["", "Cancel"]] });
    if (!r.action) return; everywhere = r.action === "all";
  } else if (named.length && !await confirmDlg(\`Delete \${id}?\`, \`Statements that name it stay and will need a fix: \${named.join(", ")}.\`, "Delete", "danger")) return;
  push();
  const zs = everywhere ? Object.values(S.d.zeugen).map(z => z.zeichen) : [wmarks()];
  for (const z of zs) if (z) { delete z[id]; cleanRefs(z, id); }
  if (everywhere) { delete S.d.zeichen[id]; cleanRefs(S.d.zeichen, id); }
  S.sel = null; S.found.delete(id); renderAll(); toast(\`\${id} deleted\`);
}
function renameMark(old, nu) {
  if (!nu || nu === old) return false;
  if (!ID_OK.test(nu)) { toast("An id may hold letters, digits, dot, dash and underscore.", true); return false; }
  if (marks()[nu] || isCanon(nu)) { toast(\`\${nu} is taken.\`, true); return false; }
  push();
  const canonical = isCanon(old), zs = canonical ? [S.d.zeichen, ...Object.values(S.d.zeugen).map(z => z.zeichen)] : [wmarks()];
  for (const z of zs) { if (!z) continue;
    if (old in z) { const rebuilt = {}; for (const [k, v] of Object.entries(z)) rebuilt[k === old ? nu : k] = v; for (const k of Object.keys(z)) delete z[k]; Object.assign(z, rebuilt); }
    for (const m of Object.values(z)) { if (!m) continue;
      if (m.an === old) m.an = nu; if (m.in) m.in = Array.isArray(m.in) ? m.in.map(x => x === old ? nu : x) : (m.in === old ? nu : m.in);
      if (m.verbindet) m.verbindet = m.verbindet.map(x => x === old ? nu : x); if (m.lage && m.lage.raum === old) m.lage.raum = nu; if (m.aus) m.aus = m.aus.map(x => x === old ? nu : x); } }
  for (const a of S.d.aussagen || []) a.args = a.args.map(x => x === old ? nu : x);
  if (S.sel === old) S.sel = nu; return true;
}
function duplicate(id) {
  const m = clone(marks()[id]); if (!m) return;
  for (const k of ["verbindet", "an", "lage"]) delete m[k];
  if (m.geo) translateGeo(m.geo, 14 / S.view.k, 14 / S.view.k);
  push(); const nid = newId(prefixFor(m.form)); wmarks()[nid] = m; S.sel = nid; renderAll(); toast(\`\${nid} is a copy of \${id}\`);
}
function makeCanonical(id, render = true) {   // shared fields move to the canonical layer; geometry and graphic relations stay with the witness
  if (render) push();
  const w = entry(id), c = canon()[id] = S.d.zeichen[id] || {};
  for (const k of CANON_KEYS) if (k in w) { c[k] = w[k]; delete w[k]; }
  if (render) { renderAll(); toast(\`\${id} is canonical: other witnesses can realise it under the same id\`); }
}
const DRAW_ORDER = { flaeche: 0, figur: 0, punkt: 1, verbinder: 2, schrift: 3 };   // areas first, then the points that lines and arcs connect, texts last
// connect the ends of drawn lines and arcs to what lies very near them (guessTol), for one mark or for all open ones; undoable in one step
function guessConnections(only) {
  const before = JSON.stringify(S.d), tol = guessTol(), made = [];
  for (const [k, m] of Object.entries(marks())) if ((!only || k === only) && family(m.form) === "verbinder" && hasGeo(m) && !isImplied(m)) made.push(...autoJunction(k, tol));
  const all = marks(); let n = 0, hung = 0, open = 0, via = 0, pushed = false;
  if (made.length) { S.hist.push(before); S.fut = []; S.dirty = true; pushed = true; }
  for (const [k, m] of Object.entries(all)) {
    if ((only && k !== only) || family(m.form) !== "verbinder" || !hasGeo(m) || isImplied(m) || ids(m.verbindet).length >= 2) continue;
    const e = ends(m, all); if (!e) continue;
    const a = snap(e[0], k, tol), b = snap(e[1], k, tol);
    if (a && b && a.id !== b.id) { if (!pushed) { push(); pushed = true; } entry(k).verbindet = [a.id, b.id]; if (entry(k).an === a.id || entry(k).an === b.id) delete entry(k).an; n++; }
    else if ((a || b) && !m.an) { if (!pushed) { push(); pushed = true; } entry(k).an = (a || b).id; hung++; }
    else if (!m.an) open++;
  }
  for (const [k, m] of Object.entries(marks())) {     // points the stroke passes on the way become via marks of verbindet
    if ((only && k !== only) || family(m.form) !== "verbinder" || !hasGeo(m) || ids(m.verbindet).length < 2) continue;
    const add = Object.entries(marks()).filter(([q, o]) => family(o.form) === "punkt" && o.geo?.punkt && !ids(m.verbindet).includes(q) && nearestOn(o.geo.punkt, outlines(m))?.d < tol).map(([q]) => q);
    if (add.length) { if (!pushed) { push(); pushed = true; } entry(k).verbindet = orderAlong(k, [...m.verbindet, ...add]); via += add.length; }
  }
  renderAll();
  const msg = [made.length ? \`\${made.length} meeting points set (\${made.join(", ")})\` : "", n ? \`\${n} connected at both ends\` : "", via ? \`\${via} points on the way added\` : "", hung ? \`\${hung} attached at one end (an)\` : "", open ? \`\${open} with no mark near an end\` : ""].filter(Boolean).join(", ");
  toast(msg || "every drawn line and arc is connected or attached");
}
function orderAlong(k, list) {           // keep the first and last mark, order the marks between them along the stroke of k
  const m = marks()[k], line = outlines(m)[0]; if (!line || list.length < 3) return list;
  const pos = (id) => { const p = ref(marks()[id]); if (!p) return 0; let bi = 0, bd = Infinity; line.forEach((q, i) => { const d = dist(p, q); if (d < bd) { bd = d; bi = i; } }); return bi; };
  const mid = [...new Set(list.slice(1, -1))].sort((a, b) => pos(a) - pos(b));
  return [list[0], ...mid, list[list.length - 1]];
}
function toggleMagnet() { S.magnet = !S.magnet; try { localStorage.setItem(MAGNET_KEY, S.magnet ? "on" : "off"); } catch {} $("#magnet")?.classList.toggle("on", S.magnet); toast(S.magnet ? "magnet on: ends jump onto near marks and are joined" : "magnet off: ends stay where they are drawn"); }
function toggleMulti(id) {
  if (!S.multi.size && S.sel) S.multi.add(S.sel);
  if (S.multi.has(id)) S.multi.delete(id); else S.multi.add(id);
  if (S.multi.size === 1) { S.sel = [...S.multi][0]; S.multi.clear(); } else S.sel = null;
  renderAll(); if (S.multi.size > 1) hint(\`\${S.multi.size} marks selected: form a mark from them in the panel (Shift+click adds or removes)\`);
}
function hullOf(list) {                  // convex hull (monotone chain) of the drawn strokes and points of the marks
  const all = marks(), pts = [];
  for (const id of list) { const m = all[id]; if (!m) continue; outlines(m).forEach(l => pts.push(...l)); const g = m.geo || {}; if (g.punkt) pts.push(g.punkt); (g.punkte || []).forEach(q => pts.push(q)); if (g.box) pts.push(...corners(g.box)); }
  const P = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (P.length < 3) return null;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of P) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...P].reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  let h = [...lo.slice(0, -1), ...up.slice(0, -1)];
  for (let tol = 4; h.length > 40 && tol < 40; tol += 4)   // thin out nearly straight runs, keep the corners: at most about 40, enough to edit by hand
    h = h.filter((q, i) => { const a = h[(i - 1 + h.length) % h.length], b = h[(i + 1) % h.length], t = Math.abs(Math.atan2(q[1] - a[1], q[0] - a[0]) - Math.atan2(b[1] - q[1], b[0] - q[0])) * 180 / Math.PI; return Math.min(t, 360 - t) > tol || i % 2 === 0; });
  return h.map(RP);
}
async function formMark(list = [...S.multi]) {   // a mark formed by the selected marks (aus): a loop of an arc and its stems, a field bounded by lines
  const all = marks(); list = list.filter(k => all[k]); if (list.length < 1) return;
  const hasArc = list.some(k => broader(all[k].form || "").includes("bogen")), hasArea = list.some(k => isContainer(all[k]));
  const form0 = hasArc ? "schlaufe" : "zelle";
  const labels = Object.entries(all).filter(([k, m]) => m.form === "schrift" && list.includes(m.an)).map(([k]) => k);
  const v = await ask("Form a mark from the selection", [
    { key: "form", label: "shape", type: "select", value: form0, options: Object.keys(S.shapes.formen).map(f => [f, f + (S.shapes.formen[f].oberbegriff ? \` (a kind of \${S.shapes.formen[f].oberbegriff})\` : "")]) },
    { key: "id", label: "id", value: newId(prefixFor(form0)) },
    { key: "outline", label: "outline", type: "select", value: hasArea ? "draw" : "hull", options: [["hull", "the hull around the parts (edit its corners afterwards)"], ["draw", "draw it now with the area tool"], ["none", "none"]] },
    ...(labels.length ? [{ key: "labels", label: \`move \${labels.join(", ")}\`, type: "checkbox", value: true, note: "labels that hang on a part hang on the new mark instead, so that it gets their meaning" }] : [])],
    "Form", \`The new mark is implied: formed by \${list.join(", ")}, which stay as drawn marks.\`);
  if (!v) return;
  if (!ID_OK.test(v.id) || all[v.id] || isCanon(v.id)) return toast("that id is invalid or taken", true);
  push();
  const m = { form: v.form, aus: [...list] }; if (v.outline === "hull") { const h = hullOf(list); if (h) m.geo = { polygon: h }; }
  wmarks()[v.id] = m;
  if (v.labels) for (const k of labels) entry(k).an = v.id;
  if (m.geo) { const c = container(v.id); if (c && !list.includes(c)) m.in = c; }
  S.multi.clear(); S.sel = v.id;
  if (v.outline === "draw") { placeMark(v.id); if (family(v.form) === "verbinder") setTool("polygon", true); toast(\`draw the outline of \${v.id}\`); } else { renderAll(); toast(\`\${v.id} formed by \${list.join(", ")}\`); }
}
function undrawn() { const all = marks(); return Object.keys(all).filter(k => !bbox(all[k], all))
  .sort((a, b) => DRAW_ORDER[family(all[a].form)] - DRAW_ORDER[family(all[b].form)] || a.localeCompare(b, undefined, { numeric: true })); }
function placeMark(id, chain = false) { S.chain = chain; S.target = id; S.sel = id; setTool(toolFor(marks()[id].form), true); renderAll(); }
function drawNext() { const u = undrawn(); if (!u.length) { S.chain = false; S.target = null; setTool("select"); toast("every mark is drawn on this image"); return; } placeMark(u[0], true); }

// helpers for ordered spaces: number cells by row and column, sectors by angle, rings by size
function numberGrid(space) {
  const all = marks(), kids = Object.entries(all).filter(([k, m]) => ids(m.in).includes(space) && m.form !== "schrift" && ref(m, all));
  if (!kids.length) return toast(\`nothing is drawn inside \${space}\`, true);
  const cluster = (vals) => { const s = [...new Set(vals.map(v => Math.round(v)))].sort((a, b) => a - b), out = []; for (const v of s) if (!out.length || v - out[out.length - 1] > 8) out.push(v); return (v) => out.reduce((bi, c, i) => Math.abs(c - v) < Math.abs(out[bi] - v) ? i : bi, 0) + 1; };
  const rows = cluster(kids.map(([k, m]) => ref(m, all)[1])), cols = cluster(kids.map(([k, m]) => ref(m, all)[0]));
  push(); for (const [k, m] of kids) { const p = ref(m, all); entry(k).lage = { raum: space, zeile: rows(p[1]), spalte: cols(p[0]) }; } renderAll(); toast(\`\${kids.length} marks numbered by row and column\`);
}
function numberAngles(space) {
  const all = marks(), c = ref(all[space], all), kids = Object.entries(all).filter(([k, m]) => m.form !== "schrift" && containedIn(k, space, all) && !isRing(m) && ref(m, all));
  const ang = ([k, m]) => { const p = ref(m, all); return (Math.atan2(p[0] - c[0], c[1] - p[1]) + 2 * Math.PI) % (2 * Math.PI); };   // clockwise from the top
  const groups = {}; for (const kv of kids) (groups[ids(kv[1].in)[0]] = groups[ids(kv[1].in)[0]] || []).push(kv);
  push();
  for (const g of Object.values(groups)) g.sort((a, b) => ang(a) - ang(b)).forEach(([k], i) => { entry(k).lage = { raum: space, winkel: i + 1 }; });
  const rings = Object.entries(all).filter(([k, m]) => isRing(m) && containedIn(k, space, all)).sort((a, b) => (a[1].geo?.r?.[0] || 0) - (b[1].geo?.r?.[0] || 0));
  rings.forEach(([k], i) => { entry(k).lage = { raum: space, ring: i + 1 }; });
  renderAll(); toast(\`\${kids.length} marks numbered by angle, \${rings.length} rings by size\`);
}

// ------------------------------------------------------------------------------------------------ keys

function setupKeys() {
  window.addEventListener("keydown", (e) => {
    if ($("#dlg").open) return;
    const mod = e.ctrlKey || e.metaKey, typing = e.target.matches("input, textarea, select");
    if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); if (S.d) save(e.shiftKey); return; }
    if (typing) { if (mod && e.key === "Enter" && e.target.id === "query") runQuery(); return; }
    if (!S.d) return;
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
    if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); if (S.sel) duplicate(S.sel); return; }
    if (mod) return;
    if (e.key === " ") { e.preventDefault(); if (!S.space) { S.space = true; $("#stage").classList.add("space"); } return; }
    if (e.key === "Escape") { if (S.multi.size) { S.multi.clear(); renderAll(); return; } if (S.pick) cancelPick(); else if (S.draft) { S.draft = null; hint(toolHint()); } else if (S.target) { S.target = null; S.chain = false; setTool("select"); } else if (S.sel) { S.sel = null; renderAll(); } draw(); return; }
    if (e.key === "Enter" && S.draft?.tool === "polygon") { closePolygon(); return; }
    if (e.key === "Enter" && S.pick?.suggest) { acceptSuggestion(); return; }
    if ((e.key === "Delete" || e.key === "Backspace") && S.sel) { e.preventDefault(); removeMark(S.sel); return; }
    if (e.key.startsWith("Arrow") && S.sel) { e.preventDefault(); const s = (e.shiftKey ? 10 : 1) / Math.max(S.view.k, .25); nudge(e.key === "ArrowLeft" ? -s : e.key === "ArrowRight" ? s : 0, e.key === "ArrowUp" ? -s : e.key === "ArrowDown" ? s : 0); return; }
    if (e.key === "+" || e.key === "=") return zoomAt(1.25);
    if (e.key === "-") return zoomAt(.8);
    if (e.key === "0") return fit();
    if (e.key === "?") return showHelp();
    if (e.key.toLowerCase() === "f" && S.sel) return zoomTo(S.sel);
    if (e.key.toLowerCase() === "n") return drawNext();
    if (e.key.toLowerCase() === "m") return toggleMagnet();
    if (e.key.toLowerCase() === "j") return guessConnections(S.sel && family(marks()[S.sel]?.form) === "verbinder" ? S.sel : null);
    const t = TOOLS.find(x => x[2].toLowerCase() === e.key.toLowerCase()); if (t) setTool(t[0]);
  });
  window.addEventListener("keyup", (e) => { if (e.key === " ") { S.space = false; $("#stage").classList.remove("space"); } });
}
function showHelp() {
  const keys = [["V P L B C O R G T", "tools: select, point, line, arc, circle, ring, box, area, text"], ["drag empty image, Space+drag, middle button", "pan"], ["wheel, + −, 0", "zoom, fit the image"],
    ["F, double-click", "zoom to the selected mark"], ["arrows (Shift: ×10)", "move the selected mark"], ["Shift+drag an area", "move it with what lies inside"], ["Alt+click a corner", "remove the corner of an area or line"],
    ["Shift+click", "select several marks, then form a mark from them (a loop, a field)"], ["Delete", "delete the selected mark"], ["Ctrl+D", "duplicate"], ["Ctrl+Z, Ctrl+Shift+Z", "undo, redo"], ["Ctrl+S", "save"], ["N", "draw the next mark that has no geometry on this image"], ["M", "magnet on or off (on by default): ends of lines and arcs jump onto near marks and are joined"], ["J", "connect open ends to what lies very near them (the selected line or arc, else all)"], ["Enter", "while picking: accept the outlined suggestion (what a new text labels)"], ["Esc", "cancel drawing or picking, then deselect"]];
  dialog({ title: "Keys and workflow", buttons: [["ok", "Close", "primary"]], body: el("div", {},
    el("div", { class: "intro" }, el("ol", {}, el("li", {}, "Choose a witness and its image (left)."), el("li", {}, "Draw the marks: points, lines and arcs between points, areas, texts. A line or arc drawn from point to point connects them; a new mark is put inside the smallest area around it."),
      el("li", {}, "After a text, click the mark it labels: the label's concept then becomes the meaning of that mark."), el("li", {}, "Set the rest in the side panel: shape, inside, position, stands for, statements."), el("li", {}, "Watch the Check tab and ask the coding in the Query tab. Save writes data folder/codings/<name>.yaml."))),
    el("div", { class: "keys" }, ...keys.flatMap(([k, t]) => [el("span", {}, ...k.split(", ").flatMap((x, i) => [i ? ", " : "", el("kbd", {}, x)])), el("span", {}, t)])),
    el("p", { class: "sm mute" }, "Guide: docs/diagram-standard.md, sections 1–10. Unsaved work is also kept in this browser and offered again after a reload.")) });
}
`,t=`// Coding editor, part 1 of 4: helpers, vocabulary of the page, state, model access, geometry, history, dialogs.
// The editor draws a coding in the diagram core model (diag/0.3, docs/diagram-standard.md) on the image of a witness.
// Coordinates are pixels of the original image and are kept in geo of each mark. No build step; the four files share globals.
// Order: coding-core.js, coding-canvas.js, coding-panels.js, coding.js (files, query, start).

const $ = (s) => document.querySelector(s);
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v); } kids.flat().forEach(c => c !== null && c !== undefined && c !== false && e.append(c)); return e; };
const sv = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v); return e; };
// The server of the editor: the Python program answers api/coding/* over HTTP (src/diagcode/editor_api.py). The browser version
// (web/src/codingMain.ts) sets window.codingHost before these scripts run and answers the same requests itself: api(url, body),
// imageUrl(url) (an address the page can show) and upload(file).
const host = window.codingHost;
const api = host ? host.api : async (url, body) => { const r = await fetch(url, body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) { let t = await r.text(); try { t = JSON.parse(t).detail; } catch {} throw new Error(t); } return r.json(); };
const imageUrl = async (url) => host ? host.imageUrl(url) : url;
const clone = (x) => JSON.parse(JSON.stringify(x));
const ids = (v) => v == null ? [] : Array.isArray(v) ? v : [v];
const one = (l) => l.length === 0 ? undefined : l.length === 1 ? l[0] : l;     // a list of one id is written as the id
const R = (v) => Math.round(v * 10) / 10;
const RP = (p) => [R(p[0]), R(p[1])];
const ID_OK = /^[A-Za-z0-9_.\\-]+$/;
const slug = (s) => s.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "concept";

const ICON = {
  select: '<path d="M3 2l9 6.5-4 .8 2.4 4.6-1.8.9-2.4-4.6L3 13z" fill="currentColor" stroke="none"/>',
  punkt: '<circle cx="8" cy="8" r="3" fill="currentColor" stroke="none"/>',
  linie: '<path d="M3 13L13 3"/><circle cx="3" cy="13" r="1.4" fill="currentColor"/><circle cx="13" cy="3" r="1.4" fill="currentColor"/>',
  bogen: '<path d="M2 12C2 3 14 3 14 12"/>',
  kreis: '<circle cx="8" cy="8" r="6"/>',
  ring: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="3"/>',
  rechteck: '<rect x="2" y="4" width="12" height="8"/>',
  polygon: '<path d="M3 12L5 3l8 2-1 8z"/>',
  schrift: '<path d="M3 4V3h10v1M8 3v10M6 13h4"/>',
};
// [tool, label, key, hint, group]
const TOOLS = [
  ["select", "Select", "V", "click a mark to select it, drag to move it, drag its handles to reshape it; drag the image to pan", 0],
  ["punkt", "Point", "P", "click to set a point; with the magnet, line ends near it are pulled onto it and joined", 1],
  ["linie", "Line", "L", "drag from start to end (or click both); with the magnet, an end near a point, text, line or edge jumps onto it and is joined (green ring)", 1],
  ["bogen", "Arc", "B", "drag from start to end (or click both), then move to set the bulge and click; ends on marks connect (green ring)", 1],
  ["kreis", "Circle", "C", "drag from the centre to the edge", 2],
  ["ring", "Ring", "O", "drag from the centre to the outer edge, then move to the inner edge and click", 2],
  ["rechteck", "Box", "R", "drag a box: frame, cell, table", 2],
  ["polygon", "Area", "G", "click the corners; double-click, Enter or a click on the first corner closes the area", 2],
  ["schrift", "Text", "T", "drag a box over the writing, type its reading, then click the mark it labels", 3],
];
const COLORS = { schrift: "#a3461a", verbinder: "#2364d2", flaeche: "#13865b", punkt: "#d1202f", figur: "#7b3fb8" };
const FAMILY_NAME = { schrift: "text", verbinder: "line, arc", flaeche: "area", punkt: "point", figur: "figure" };
const ROLES = [["", "label (default)"], ["bereichsbeschriftung", "label of an area"], ["titel", "title"], ["erklaerung", "explanation"], ["knoten", "node (a text joined by lines)"]];
const PREDICATES = [["ist", "ist: the mark stands for the concept"], ["teil_von", "teil_von: part of"], ["folgt_auf", "folgt_auf: follows"], ["gleich", "gleich: equal"], ["groesser", "groesser: greater than"],
  ["wert", "wert: has the value"], ["erwaehnt", "erwaehnt: mentions"], ["verhaeltnis", "verhaeltnis: ratio (music profile)"], ["summe", "summe: sum (music profile)"]];
const EVIDENCE = [["beschriftung", "the writing in the diagram"], ["bild", "the drawing"], ["hrsg", "the editor"], ["konvention", "a drawing convention"]];
const AXES = ["zeile", "spalte", "winkel", "ring", "vertikal", "horizontal", "stufe"];
const DIAGRAM_TYPES = ["bogendiagramm", "rota", "arbor", "tafel", "quadrat", "karte", "figur"];
const CANON_KEYS = ["form", "bedeutet", "zeigt", "text", "norm", "rolle", "gerichtet"];   // what a canonical mark shares; geometry and graphic relations stay with each witness
const PREFIX = { punkt: "P", linie: "l", diagonale: "d", bogen: "b", schlaufe: "b", kreis: "k", ring: "ring", sektor: "sek", rechteck: "r", zelle: "z", tafel: "taf", flaeche: "f", figur: "fig", schrift: "s" };

const S = { shapes: null, images: [], files: [], name: null, saveas: "", readOnly: false, d: null, wit: null, tool: "select", sel: null,
            view: { x: 0, y: 0, k: 1 }, draft: null, pick: null, target: null, chain: false, drag: null, space: false, hover: null,
            found: new Set(), multi: new Set(), dirty: false, clean: null, findings: [], hist: [], fut: [], img: { w: 1000, h: 800, url: null, ref: null }, tab: "mark", openSt: new Set() };

// ------------------------------------------------------------------------------------------------ model access

const canon = () => (S.d.zeichen = S.d.zeichen || {});
const W = () => S.d.zeugen[S.wit];
const wmarks = () => (W().zeichen = W().zeichen || {});
function marks() {                                    // effective marks of the witness: canonical fields + the witness entry
  const out = {}, c = S.d.zeichen || {};
  for (const [id, m] of Object.entries(wmarks())) out[id] = { ...(c[id] || {}), ...(m || {}) };
  return out;
}
function entry(id) { const z = wmarks(); if (!z[id]) z[id] = {}; return z[id]; }
const isCanon = (id) => !!S.d.zeichen && id in S.d.zeichen;
function broader(form) { const out = [form]; let f = form; while (S.shapes.formen[f] && S.shapes.formen[f].oberbegriff && !out.includes(S.shapes.formen[f].oberbegriff)) { f = S.shapes.formen[f].oberbegriff; out.push(f); } return out; }
function family(form) { const b = broader(form || ""); if (b.includes("schrift")) return "schrift"; if (b.includes("linie") || b.includes("bogen")) return "verbinder"; if (b.includes("flaeche")) return "flaeche"; if (b.includes("figur")) return "figur"; return "punkt"; }
const isContainer = (m) => ["flaeche", "figur"].includes(family(m.form));
const isImplied = (m) => !!(m && m.aus && m.aus.length);   // formed by other marks (aus), not drawn as one stroke
const isRing = (m) => broader(m.form || "").includes("ring");
function newId(prefix) { const all = new Set([...Object.keys(wmarks()), ...Object.keys(S.d.zeichen || {})]); let i = 1; while (all.has(\`\${prefix}\${i}\`)) i++; return \`\${prefix}\${i}\`; }
const prefixFor = (form) => PREFIX[form] || PREFIX[broader(form).find(f => PREFIX[f])] || "m";
function toolFor(form) { const b = broader(form || ""); if (b.includes("schrift")) return "schrift"; if (b.includes("bogen")) return "bogen"; if (b.includes("linie")) return "linie";
  if (b.includes("ring")) return "ring"; if (b.includes("kreis")) return "kreis"; if (b.includes("rechteck") || b.includes("tafel")) return "rechteck"; if (b.includes("flaeche") || b.includes("figur")) return "polygon"; return "punkt"; }
// set a field of a mark: shared fields of a canonical mark go to the canonical layer unless this witness overrides them
function set(id, key, value, render = true) {
  push();
  const w = wmarks()[id], shared = isCanon(id) && CANON_KEYS.includes(key) && !(w && key in w);
  const t = shared ? (S.d.zeichen[id] = S.d.zeichen[id] || {}) : entry(id);
  if (value === "" || value == null || value === false || (Array.isArray(value) && !value.length)) delete t[key]; else t[key] = value;
  if (render) renderAll();
}
const sharedField = (id, key) => isCanon(id) && CANON_KEYS.includes(key) && !(wmarks()[id] && key in wmarks()[id]);

// meanings, as the server derives them (kern.meanings): direct, by an attached label, by an 'ist' statement
function meanings(id, all = marks()) {
  const m = all[id], out = []; if (!m) return out;
  const add = (c, basis, via) => { if (!out.some(x => x.c === c && x.basis === basis && x.via === via)) out.push({ c, basis, via }); };
  for (const c of ids(m.bedeutet)) add(c, m.form === "schrift" ? "wording" : "editor");
  for (const [k, t] of Object.entries(all)) if (t.form === "schrift" && t.an === id) for (const c of ids(t.bedeutet)) add(c, "label", k);
  for (const a of S.d.aussagen || []) if (a.p === "ist" && a.args[0] === id && (!a.zeugen || a.zeugen.includes(S.wit))) add(a.args[1], "statement", a.id);
  return out;
}
function related(id, all = marks()) {                 // marks tied to this one by a graphic relation, either way
  const m = all[id], r = new Set(); if (!m) return r;
  ids(m.in).forEach(x => r.add(x)); if (m.an) r.add(m.an); ids(m.verbindet).forEach(x => r.add(x)); if (m.lage?.raum) r.add(m.lage.raum);
  for (const [k, o] of Object.entries(all)) if (o.an === id || ids(o.verbindet).includes(id)) r.add(k);
  r.delete(id); return r;
}
function containedIn(id, space, all = marks()) { let cur = ids(all[id]?.in); const seen = new Set(); while (cur.length) { if (cur.includes(space)) return true; const nxt = []; for (const c of cur) if (!seen.has(c) && all[c]) { seen.add(c); nxt.push(...ids(all[c].in)); } cur = nxt; } return false; }
function problemIds() {                               // marks of this witness with an error or warning
  const out = new Map();
  for (const f of S.findings) { if (f.level === "info") continue; const m = f.where.match(/^zeugen\\.([^.]+)\\.(.+)$/); if (m && m[1] === S.wit) out.set(m[2], f.level === "error" || out.get(m[2]) === "error" ? "error" : "warning"); }
  return out;
}

// ------------------------------------------------------------------------------------------------ geometry

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function arcPts(von, bis, h) {          // apex at distance h from the chord midpoint, on the normal (dy, -dx): + is above for a chord drawn left to right
  const dx = bis[0] - von[0], dy = bis[1] - von[1], L = Math.hypot(dx, dy) || 1, n = [dy / L, -dx / L], m = mid(von, bis);
  return { apex: [m[0] + n[0] * h, m[1] + n[1] * h], n, m };
}
// an arc is the circular arc from von to bis through the apex at height h on the normal of the chord. |h| above half the chord
// gives more than a half circle: the round loops of pendant diagrams, whose ends sit closer together than the loop is wide.
function arcSample(von, bis, h, n = 48) {
  const L = dist(von, bis); if (Math.abs(h) < 1e-6 || L < 1e-6) return [von, bis];
  const { apex, n: nv } = arcPts(von, bis, h), c = L / 2, r = (h * h + c * c) / (2 * Math.abs(h)), s = Math.sign(h);
  const ctr = [apex[0] - nv[0] * s * r, apex[1] - nv[1] * s * r], ang = (q) => Math.atan2(q[1] - ctr[1], q[0] - ctr[0]);
  const norm = (x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), a0 = ang(von), d1 = norm(ang(bis) - a0), dm = norm(ang(apex) - a0);
  const sweep = dm <= d1 ? d1 : d1 - 2 * Math.PI, out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + sweep * i / n; out.push([ctr[0] + r * Math.cos(a), ctr[1] + r * Math.sin(a)]); }
  out[0] = von; out[n] = bis; return out;
}
const arcPath = (von, bis, h) => "M" + arcSample(von, bis, h).map(p => \`\${R(p[0])},\${R(p[1])}\`).join(" L");
const bulge = (a, b, c) => { const { n, m } = arcPts(a, b, 0); return (c[0] - m[0]) * n[0] + (c[1] - m[1]) * n[1]; };
const box = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])];
const corners = (b) => [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0] + b[2], b[1] + b[3]], [b[0], b[1] + b[3]]];
function ends(m, all) {                  // end coordinates of a line or arc: its own geometry, else the marks it connects
  const g = m.geo || {};
  if (g.von && g.bis) return [g.von, g.bis];
  if (g.punkte && g.punkte.length >= 2) return [g.punkte[0], g.punkte[g.punkte.length - 1]];
  const v = ids(m.verbindet).map(i => all[i] && all[i] !== m && ref(all[i], all)).filter(Boolean);
  return v.length >= 2 ? [v[0], v[v.length - 1]] : null;
}
function ref(m, all = marks(), depth = 0) {          // one representative point of a mark
  const g = m.geo || {};
  if (g.punkt) return g.punkt;
  if (g.at) return g.at;
  if (g.mitte) return g.mitte;
  if (g.box) return [g.box[0] + g.box[2] / 2, g.box[1] + g.box[3] / 2];
  if (g.polygon) { const p = g.polygon; return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; }
  if (g.von && g.bis) return arcPts(g.von, g.bis, g.h || 0).apex;
  if (g.punkte && g.punkte.length) return family(m.form) === "punkt" ? g.punkte[0] : mid(g.punkte[0], g.punkte[g.punkte.length - 1]);
  if (depth > 2 || family(m.form) !== "verbinder") return null;
  const v = ids(m.verbindet).map(i => all[i] && ref(all[i], all, depth + 1)).filter(Boolean);
  return v.length >= 2 ? mid(v[0], v[v.length - 1]) : null;
}
const hasGeo = (m) => !!(m.geo && Object.keys(m.geo).length);
function bbox(m, all = marks()) {        // [x0, y0, x1, y1] of the drawn mark
  const g = m.geo || {}, pts = [];
  if (g.punkt) pts.push(g.punkt); if (g.at) pts.push(g.at); (g.punkte || []).forEach(p => pts.push(p)); (g.polygon || []).forEach(p => pts.push(p));
  if (g.von && g.bis) pts.push(...arcSample(g.von, g.bis, g.h || 0, 24));
  if (g.mitte && g.r) pts.push([g.mitte[0] - g.r[0], g.mitte[1] - g.r[1]], [g.mitte[0] + g.r[0], g.mitte[1] + g.r[1]]);
  if (g.box) corners(g.box).forEach(p => pts.push(p));
  if (!pts.length) { const e = family(m.form) === "verbinder" ? ends(m, all) : null; if (e) pts.push(...e); }
  if (!pts.length) return null;
  return [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
}
function inside(m, p) {
  const g = m.geo || {};
  if (g.mitte && g.r) { const dx = (p[0] - g.mitte[0]) / g.r[0], dy = (p[1] - g.mitte[1]) / g.r[1]; const o = dx * dx + dy * dy <= 1;
    if (!g.r_innen) return o; const ix = (p[0] - g.mitte[0]) / g.r_innen[0], iy = (p[1] - g.mitte[1]) / g.r_innen[1]; return o && ix * ix + iy * iy > 1; }
  if (g.box) return p[0] >= g.box[0] && p[0] <= g.box[0] + g.box[2] && p[1] >= g.box[1] && p[1] <= g.box[1] + g.box[3];
  if (g.polygon) { let c = false; const q = g.polygon; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > p[1]) !== (q[j][1] > p[1]) && p[0] < (q[j][0] - q[i][0]) * (p[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; }
  return false;
}
function area(m) { const g = m.geo || {}; if (g.mitte && g.r) return Math.PI * g.r[0] * g.r[1] - (g.r_innen ? Math.PI * g.r_innen[0] * g.r_innen[1] : 0); if (g.box) return g.box[2] * g.box[3];
  if (g.polygon) { let a = 0; const q = g.polygon; for (let i = 0, j = q.length - 1; i < q.length; j = i++) a += (q[j][0] + q[i][0]) * (q[j][1] - q[i][1]); return Math.abs(a / 2); } return 0; }
function samples(m, all) {               // points of a mark used to decide what it lies in: corners pulled 15 % towards the centre, and the centre
  const g = m.geo || {}, c = ref(m, all); if (!c) return [];
  const cs = g.polygon || (g.box ? corners(g.box) : null) || (g.von && g.bis ? [g.von, g.bis] : g.punkte || []);
  return [c, ...cs.map(q => [q[0] + (c[0] - q[0]) * .15, q[1] + (c[1] - q[1]) * .15])];
}
function container(id) {                 // the smallest area or figure that holds most of the mark
  const all = marks(), m = all[id], pts = samples(m, all); if (!pts.length) return null;
  const own = isContainer(m) ? area(m) : 0;
  let best = null;
  for (const [k, c] of Object.entries(all)) if (k !== id && isContainer(c) && area(c) > own && pts.filter(p => inside(c, p)).length >= pts.length * .6 && (!best || area(c) < area(all[best]))) best = k;
  return best;
}
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); const q = [a[0] + t * dx, a[1] + t * dy]; return { d: dist(p, q), q }; };
function outlines(m) {                   // the drawn strokes of a mark as polylines: the course of a line or arc, the edges of an area
  const g = m.geo || {}, out = [], ell = (c, r) => Array.from({ length: 65 }, (_, i) => [c[0] + r[0] * Math.cos(i / 32 * Math.PI), c[1] + r[1] * Math.sin(i / 32 * Math.PI)]);
  if (g.von && g.bis) out.push(arcSample(g.von, g.bis, g.h || 0));
  if (g.punkte && g.punkte.length > 1 && family(m.form) !== "punkt") out.push(g.punkte);
  if (g.mitte && g.r) { out.push(ell(g.mitte, g.r)); if (g.r_innen) out.push(ell(g.mitte, g.r_innen)); }
  if (g.box && m.form !== "schrift") { const c = corners(g.box); out.push([...c, c[0]]); }
  if (g.polygon) out.push([...g.polygon, g.polygon[0]]);
  return out;
}
function nearestOn(p, polys) { let best = null; for (const l of polys) for (let i = 1; i < l.length; i++) { const r = segDist(p, l[i - 1], l[i]); if (!best || r.d < best.d) best = r; } return best; }
// what an end drawn at p connects to: a point near p, else the text under p, else the stroke of a line, arc or area near p
// (the end then sits on that stroke). tol in image pixels; default: the magnet radius, 0 when the magnet is off.
function snap(p, exclude, tol = magnetTol()) {
  const all = marks(); let best = null, bd = tol;
  for (const [k, m] of Object.entries(all)) if (k !== exclude && family(m.form) === "punkt") for (const q of (m.geo?.punkte || (m.geo?.punkt ? [m.geo.punkt] : []))) { const dd = dist(q, p); if (dd < bd) { bd = dd; best = { id: k, p: q, kind: "point" }; } }
  if (best) return best;
  const pad = Math.min(tol, 4 / S.view.k);
  for (const [k, m] of Object.entries(all)) if (k !== exclude && m.form === "schrift" && m.geo?.box) { const b = m.geo.box; if (p[0] >= b[0] - pad && p[0] <= b[0] + b[2] + pad && p[1] >= b[1] - pad && p[1] <= b[1] + b[3] + pad) return { id: k, p, kind: "text" }; }
  bd = tol * .85;
  for (const [k, m] of Object.entries(all)) { if (k === exclude || isImplied(m)) continue; const r = nearestOn(p, outlines(m)); if (r && r.d < bd) { bd = r.d; best = { id: k, p: r.q, kind: "stroke" }; } }
  return best;
}
// the magnet (on by default, key M): ends of lines and arcs jump onto what comes within 22 screen pixels and are joined to it
const MAGNET_KEY = "diagcode-editor-magnet";
S.magnet = (() => { try { return localStorage.getItem(MAGNET_KEY) !== "off"; } catch { return true; } })();
const magnetTol = () => S.magnet ? 22 / S.view.k : 0;
const guessTol = () => Math.max(12 / S.view.k, .015 * Math.max(S.img.w, S.img.h));   // "very near" for guessing connections
function translateGeo(g, dx, dy) {
  const mv = (q) => [R(q[0] + dx), R(q[1] + dy)];
  for (const k of ["punkt", "von", "bis", "mitte", "at"]) if (g[k]) g[k] = mv(g[k]);
  for (const k of ["punkte", "polygon"]) if (g[k]) g[k] = g[k].map(mv);
  if (g.box) g.box = [R(g.box[0] + dx), R(g.box[1] + dy), g.box[2], g.box[3]];
}

// ------------------------------------------------------------------------------------------------ history and draft copy

const DRAFT_KEY = "diagcode-editor-draft";
let draftTimer = null;
function push() { S.hist.push(JSON.stringify(S.d)); if (S.hist.length > 200) S.hist.shift(); S.fut = []; S.dirty = true; clearTimeout(draftTimer); draftTimer = setTimeout(keepDraft, 600); }
function keepDraft() { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ name: S.name, saveas: S.saveas, wit: S.wit, d: S.d, t: Date.now() })); } catch {} }   // the browser's own storage on this machine
const dropDraft = () => { clearTimeout(draftTimer); try { localStorage.removeItem(DRAFT_KEY); } catch {} };
function restoreState(json) { S.d = JSON.parse(json); S.dirty = json !== S.clean; if (!S.d.zeugen[S.wit]) S.wit = Object.keys(S.d.zeugen)[0]; if (S.sel && !marks()[S.sel]) S.sel = null; renderAll(); if ((W().bild?.datei || null) !== S.img.ref) loadImage(); keepDraft(); }
function undo() { if (!S.hist.length) return toast("nothing to undo"); S.fut.push(JSON.stringify(S.d)); restoreState(S.hist.pop()); }
function redo() { if (!S.fut.length) return toast("nothing to redo"); S.hist.push(JSON.stringify(S.d)); restoreState(S.fut.pop()); }

// ------------------------------------------------------------------------------------------------ dialogs, messages, hints

// dialog({title, text, fields: [{key, label, value, type, options, list, placeholder, note, required}], buttons: [[value, label, class]]}) -> {action, values}
function dialog({ title, text, fields = [], buttons = [["ok", "OK", "primary"], ["", "Cancel"]], body }) {
  return new Promise((resolve) => {
    const dlg = $("#dlg"), inputs = {};
    const rows = fields.map(f => {
      let i;
      if (f.type === "select") i = el("select", {}, ...f.options.map(o => Array.isArray(o) ? el("option", { value: o[0], selected: o[0] === f.value }, o[1]) : el("optgroup", { label: o.group }, ...o.options.map(([v, t]) => el("option", { value: v, selected: v === f.value }, t)))));
      else if (f.type === "checkbox") i = el("input", { type: "checkbox", checked: !!f.value });
      else if (f.type === "textarea") { i = el("textarea", { rows: 3, placeholder: f.placeholder }); i.value = f.value ?? ""; }
      else i = el("input", { value: f.value ?? "", list: f.list, placeholder: f.placeholder, required: f.required });
      inputs[f.key] = i;
      return [el("span", {}, f.label), i, f.note ? el("div", { class: "note" }, f.note) : null];
    });
    const form = el("form", { method: "dialog" }, el("h3", {}, title), text ? el("p", {}, text) : null, body || null, fields.length ? el("div", { class: "f" }, ...rows.flat()) : null,
      el("div", { class: "row-btns" }, ...buttons.map(([v, label, cls], i) => el("button", { value: v, class: cls || "", type: i === 0 ? "submit" : "button", formnovalidate: v === "" ? true : undefined,
        onclick: i === 0 ? undefined : () => { done(v); } }, label))));
    let finished = false;
    const done = (action) => { if (finished) return; finished = true; const values = {}; for (const [k, i] of Object.entries(inputs)) values[k] = i.type === "checkbox" ? i.checked : i.value.trim(); dlg.close(); resolve({ action: action || null, values }); };
    form.addEventListener("submit", (e) => { e.preventDefault(); done(buttons[0][0]); });
    dlg.replaceChildren(form); dlg.oncancel = (e) => { e.preventDefault(); done(""); };
    dlg.showModal();
    const first = Object.values(inputs).find(i => i.type !== "checkbox"); if (first) { first.focus(); first.select?.(); }
  });
}
async function ask(title, fields, ok = "OK", text) { const r = await dialog({ title, text, fields, buttons: [["ok", ok, "primary"], ["", "Cancel"]] }); return r.action === "ok" ? r.values : null; }
async function confirmDlg(title, text, ok = "OK", cls = "primary") { return (await dialog({ title, text, buttons: [["ok", ok, cls], ["", "Cancel"]] })).action === "ok"; }
let toastTimer = null;
function toast(msg, err = false) { const t = $("#toast"); t.textContent = msg; t.className = err ? "err" : ""; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, err ? 5000 : 2600); }
const toolHint = () => S.target ? \`drawing \${S.target}: \${TOOLS.find(x => x[0] === S.tool)[3]} (Esc: stop)\` : TOOLS.find(x => x[0] === S.tool)[3];
function hint(s, pick = false) { const h = $("#hint"); h.textContent = s || ""; h.classList.toggle("pick", pick); }
`,n=`// Coding editor, part 3 of 4: the side panels (mark, concepts, statements, check, diagram, witness, list of marks).

function renderAll() {
  draw(); renderProps(); renderMarks(); renderConcepts(); renderStatements(); renderWitness(); docState(); lists(); scheduleCheck();
}
function switchTab(t) { S.tab = t; document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === t)); document.querySelectorAll(".tab").forEach(d => d.classList.toggle("on", d.id === "tab-" + t));
  if (window.matchMedia("(max-width: 1100px)").matches) document.body.classList.add("flip-right"); }
function docState() {
  const d = $("#docstate"); d.textContent = !S.d ? "" : S.name ? (S.readOnly ? \`\${S.name} · template, Save writes a copy\` : \`data folder/codings/\${S.name.split("/")[1]}.yaml\`) : \`new coding “\${S.saveas}”, not saved\`;
  d.classList.toggle("dirty", !!S.d && S.dirty); document.title = S.d ? (S.dirty ? "● " : "") + (S.saveas || "new coding") + " · Coding editor" : "Coding editor";
  $("#undo").disabled = !S.d || !S.hist.length; $("#redo").disabled = !S.d || !S.fut.length;
}
function lists() {
  if (!S.d) return;
  const b = S.d.begriffe || {}, all = marks();
  $("#concept-list").replaceChildren(...Object.entries(b).flatMap(([cid, c]) => [el("option", { value: cid }, c.label || ""), ...Object.values(c.bezeichnungen || {}).flat().map(n => el("option", { value: n }, cid))]));
  $("#mark-ids").replaceChildren(...Object.keys(all).map(k => el("option", { value: k }, all[k].form + (all[k].text ? " " + (all[k].norm || all[k].text) : ""))));
  $("#arg-list").replaceChildren(...Object.keys(all).map(k => el("option", { value: k }, "mark " + all[k].form)), ...Object.keys(b).map(c => el("option", { value: c }, "concept")));
  $("#n-concepts").textContent = Object.keys(b).length || ""; $("#n-statements").textContent = (S.d.aussagen || []).length || "";
}

// form helpers ---------------------------------------------------------------------------------------------
const field = (label, input, title) => [el("span", { title }, label), input];
function inp(value, onchange, attrs = {}) { const i = el("input", { ...attrs }); i.value = value ?? ""; i.addEventListener("change", () => onchange(i.value.trim())); return i; }
function sel(options, value, onchange) { const s = el("select", {}, ...options.map(([v, t]) => el("option", { value: v, selected: v === value }, t))); s.addEventListener("change", () => onchange(s.value)); return s; }
function idInput(value, onchange, placeholder = "mark id") {     // a mark id, typed (with suggestions) or picked on the image
  const i = el("input", { list: "mark-ids", placeholder }); i.value = value ?? "";
  i.addEventListener("change", () => { const v = i.value.trim(); if (v && !marks()[v]) { toast(\`no mark \${v} in \${S.wit}\`, true); i.value = value ?? ""; return; } onchange(v); });
  return i;
}
const pickBtn = (text, cb, suggest) => el("button", { class: "mini", title: "click a mark on the image", onclick: () => pick(text, cb, suggest) }, "pick");
const chip = (label, onx, onclick) => el("span", { class: "chip" + (onclick ? " link" : ""), onclick }, label, onx ? el("b", { title: "remove", onclick: (e) => { e.stopPropagation(); onx(); } }, "×") : null);
const shared = (id, key) => sharedField(id, key) ? el("span", { class: "shared", title: "stored in the canonical mark: a change applies to every witness that realises it" }, "shared") : null;

// mark ------------------------------------------------------------------------------------------------------
function renderProps() {
  const box = $("#prop-form");
  if (!S.d) { box.replaceChildren(); return; }
  if (S.multi.size > 1) { box.replaceChildren(multiPanel()); return; }
  if (!S.sel || !marks()[S.sel]) { box.replaceChildren(introPanel()); return; }
  const id = S.sel, all = marks(), m = all[id], fam = family(m.form);
  const formOpts = Object.keys(S.shapes.formen).map(f => [f, f + (S.shapes.formen[f].oberbegriff ? \` (a kind of \${S.shapes.formen[f].oberbegriff})\` : "")]);
  const out = [];

  out.push(el("div", { class: "grp-h" }, "Mark"));
  const f1 = el("div", { class: "f" },
    ...field("id", inp(id, (v) => { if (renameMark(id, v)) renderAll(); else renderProps(); })),
    ...field("shape", el("div", { class: "chips" }, sel(formOpts, m.form, (v) => set(id, "form", v)), shared(id, "form")), "what the mark looks like (formen.yaml); a narrower shape is found by a query for the broader one"));
  f1.append(...field("layer", isCanon(id) ? el("span", { class: "sm" }, "canonical: shared by all witnesses that use the id " + id)
    : el("div", { class: "chips" }, el("span", { class: "sm mute" }, \`only in \${S.wit}\`), el("button", { class: "mini", onclick: () => makeCanonical(id), title: "move shape, meaning and reading to the canonical layer so that other witnesses can realise this mark" }, "make canonical")),
    "a canonical mark is the same element in several witnesses; geometry and graphic relations stay with each witness"));
  if (fam === "schrift") f1.append(
    ...field("reading", el("div", { class: "chips" }, inp(m.text, (v) => set(id, "text", v)), shared(id, "text")), "diplomatic: as written"),
    ...field("normalised", inp(m.norm, (v) => set(id, "norm", v === m.text ? "" : v), { placeholder: "empty: the same" })),
    ...field("role", sel(ROLES, m.rolle || "", (v) => set(id, "rolle", v)), "a label is attached to one mark; a title or explanation stands for itself"));
  out.push(f1);

  out.push(el("div", { class: "grp-h" }, "Graphic relations"));
  out.push(el("details", { class: "explain" }, el("summary", {}, "hangs on (an) or connects (verbindet)?"),
    el("p", {}, el("b", {}, "connects"), " is for lines and arcs only: the line itself is the link between marks. It runs from a start mark, past any marks on the way, to an end mark, and a query can follow it (A is joined to D by this arc). A mark can be joined by any number of lines; its panel lists them under ", el("i", {}, "joined by"), "."),
    el("p", {}, el("b", {}, "hangs on"), " is for any mark: it belongs to one other mark and links nothing further. A label hangs on what it names (its concept passes to that mark), a stem hangs on its point, a line with one free end hangs on the mark at its other end."),
    el("p", {}, "With the magnet: both ends of a line on marks give connects, one end only gives hangs on.")));
  const f2 = el("div", { class: "f" });
  const cand = fam === "schrift" && !m.an ? labelCandidate(id) : null;
  f2.append(...field(fam === "schrift" ? "labels (an)" : "hangs on (an)", el("div", { class: "chips" }, idInput(m.an, (v) => set(id, "an", v)), pickBtn(\`click the mark that \${id} \${fam === "schrift" ? "labels" : "is attached to"}\`, (t) => t !== id && set(id, "an", t), cand),
    cand ? el("button", { class: "mini", title: \`suggested: the arc whose bow holds this text, or the line nearest to it\`, onclick: () => set(id, "an", cand), onmouseenter: () => { S.keepFound = S.found; S.found = new Set([cand]); draw(); }, onmouseleave: () => { S.found = S.keepFound || new Set(); draw(); } }, \`use \${cand}?\`) : null),
    fam === "schrift" ? "relation an: the mark this text labels; its concept becomes that mark's meaning" : "relation an (attached to): the one mark this one belongs to and hangs on, e.g. a stem on its point; it links nothing to anything else"));
  f2.append(...field("inside", el("div", { class: "chips" }, ...ids(m.in).map(c => chip(c, () => set(id, "in", one(ids(m.in).filter(x => x !== c))), () => { S.sel = c; renderAll(); })),
    pickBtn(\`click the area or figure that \${id} lies in\`, (t) => { if (!isContainer(marks()[t])) return toast(\`\${t} is not an area or figure\`, true); if (t !== id) set(id, "in", one([...new Set([...ids(m.in), t])])); }),
    el("button", { class: "mini", title: "the smallest area that holds most of the mark", onclick: () => { const c = container(id); set(id, "in", c || ""); toast(c ? \`\${id} lies in \${c}\` : "no area holds it"); } }, "guess")),
    "relation in: the areas or figures this mark lies inside"));
  if (fam === "verbinder" && !isImplied(m)) {             // an end set alone waits in S.pendEnds until the other end is set: verbindet needs both ends
    const v = ids(m.verbindet), pend = (S.pendEnds = S.pendEnds || {})[id] || ["", ""], cur = [v[0] || pend[0], v[v.length - 1] || pend[1]], via = v.slice(1, -1);
    const setEnd = (i, t) => { const n = [...cur]; n[i] = t; if (n[0] && n[1]) { delete S.pendEnds[id]; set(id, "verbindet", n[0] === n[1] ? "" : [n[0], ...via, n[1]]); } else { S.pendEnds[id] = n; if (!t) set(id, "verbindet", ""); else { toast("now the other end"); renderProps(); } } };
    const drop = (x) => { const n = v.filter(y => y !== x); set(id, "verbindet", n.length >= 2 ? n : ""); };
    const ok = v.length >= 2;
    f2.append(...field("connects (verbindet)", el("div", {},
      el("div", { class: "conn " + (ok || m.an ? "ok" : "open") }, ok ? \`● \${v.join(" → ")}\` : m.an ? \`◐ hangs on \${m.an} with one end; the other end is free\` : \`○ open: drag an end onto a mark, pick, or press “guess”\`),
      ok ? el("div", { class: "chips" }, ...v.map((x, i) => [i ? el("span", { class: "mute" }, "→") : null, chip(x, () => drop(x), () => { S.sel = x; renderAll(); })]).flat()) : null,
      el("div", { class: "chips" }, el("span", { class: "sm mute", style: "width:30px" }, "start"), idInput(cur[0], (t) => setEnd(0, t), "mark"), pickBtn("click the mark at the start", (t) => setEnd(0, t))),
      el("div", { class: "chips" }, el("span", { class: "sm mute", style: "width:30px" }, "end"), idInput(cur[1], (t) => setEnd(1, t), "mark"), pickBtn("click the mark at the end", (t) => setEnd(1, t))),
      el("div", { class: "chips" },
        ok ? el("button", { class: "mini", title: "a mark the line passes on its way (a point on it, a crossing); it is put in order along the line", onclick: () => pick(\`click a mark that \${id} passes on its way\`, (t) => { if (t !== id && !v.includes(t)) set(id, "verbindet", orderAlong(id, [v[0], ...via, t, v[v.length - 1]])); }) }, "+ via") : null,
        el("button", { class: "mini", title: "join each end to what lies very near it, and add the points the line passes (J)", onclick: () => guessConnections(id) }, "guess"),
        ok ? el("button", { class: "mini", onclick: () => set(id, "verbindet", [...v].reverse()) }, "reverse") : null, ok ? el("button", { class: "mini", onclick: () => set(id, "verbindet", "") }, "disconnect") : null)),
      "relation verbindet: this line or arc is itself the link between marks: from its start, past any marks on the way, to its end; a query follows it from one mark to the next"));
    const dir = el("input", { type: "checkbox", checked: !!m.gerichtet }); dir.addEventListener("change", () => set(id, "gerichtet", dir.checked));
    f2.append(...field("directed", el("div", { class: "chips" }, dir, el("span", { class: "sm mute" }, "start → end"))));
  }
  const joined = Object.entries(all).filter(([k, o]) => ids(o.verbindet).includes(id)).map(([k]) => k);
  if (joined.length) f2.append(...field("joined by", el("div", { class: "chips" }, ...joined.map(k => chip(\`\${k} → \${ids(all[k].verbindet).filter(x => x !== id).join(", ")}\`, null, () => { S.sel = k; renderAll(); }))),
    "the lines and arcs that join this mark to others (their verbindet names it), and where they lead"));
  const hung = Object.entries(all).filter(([k, o]) => o.an === id).map(([k]) => k);
  if (hung.length) f2.append(...field("hanging on it", el("div", { class: "chips" }, ...hung.map(k => chip(\`\${k}\${all[k].form === "schrift" ? " “" + (all[k].norm || all[k].text) + "”" : ""}\`, null, () => { S.sel = k; renderAll(); }))),
    "marks attached to this one (their an names it): labels, stems, marks hung on it"));
  f2.append(...field("formed by (aus)", el("div", {},
    isImplied(m) ? el("div", { class: "conn ok" }, \`◌ implied: formed by \${m.aus.join(", ")}, not drawn as one stroke\`) : null,
    el("div", { class: "chips" }, ...ids(m.aus).map(x => chip(x, () => set(id, "aus", m.aus.filter(y => y !== x)), () => { S.sel = x; renderAll(); })),
      el("button", { class: "mini", title: "click a drawn mark this one is formed by (an arc, a stem, a separator line, a frame)", onclick: () => pick(\`click a mark that \${id} is formed by\`, (t) => { if (t !== id && !ids(m.aus).includes(t)) set(id, "aus", [...ids(m.aus), t]); }) }, "+ part"))),
    "relation aus: the marks this one is made of when no single stroke draws it, e.g. a loop of an arc and its stems, a field bounded by separator lines; such a mark is implied"));
  const comps = Object.entries(all).filter(([k, o]) => ids(o.aus).includes(id)).map(([k]) => k);
  if (comps.length) f2.append(...field("part of", el("div", { class: "chips" }, ...comps.map(k => chip(\`\${k} \${all[k].form}\`, null, () => { S.sel = k; renderAll(); }))), "the implied marks this mark helps to form"));
  const lage = m.lage || {}, pos = el("div", {});
  pos.append(el("div", { class: "chips" }, idInput(lage.raum, (t) => set(id, "lage", t ? { ...lage, raum: t } : ""), "space (a mark)"), pickBtn(\`click the space (table, rota, figure) that orders \${id}\`, (t) => set(id, "lage", { ...lage, raum: t }))));
  if (lage.raum) {
    for (const [ax, ix] of Object.entries(lage)) if (ax !== "raum") pos.append(el("div", { class: "chips" }, el("span", { class: "chip" }, ax), inp(ix, (v) => set(id, "lage", { ...lage, [ax]: v === "" || isNaN(+v) ? v : +v }), { style: "width:60px" }),
      el("button", { class: "mini", onclick: () => { const n = { ...lage }; delete n[ax]; set(id, "lage", n); } }, "×")));
    pos.append(el("button", { class: "mini", onclick: async () => { const r = await ask("Position on an axis", [{ key: "ax", label: "axis", list: "axes", value: AXES.find(a => !(a in lage)) }, { key: "ix", label: "index", value: "1", note: "a number or a word such as oben" }], "Add");
      if (r && r.ax) set(id, "lage", { ...lage, [r.ax]: isNaN(+r.ix) || r.ix === "" ? r.ix : +r.ix }); } }, "+ axis"));
  }
  f2.append(...field("position", pos, "relation lage: place in an ordered space, for example row and column of a table, angle and ring of a rota"));
  out.push(f2);
  if (isContainer(m)) out.push(el("div", { class: "actions" },
    el("button", { class: "mini", onclick: () => numberGrid(id), title: "for a table: what lies directly inside gets row and column" }, "number inside by row/column"),
    el("button", { class: "mini", onclick: () => numberAngles(id), title: "for a rota: sectors get an angle clockwise from the top, rings a number from the inside" }, "number by angle and ring")));

  out.push(el("div", { class: "grp-h" }, "Meaning"));
  const conceptPicker = (key) => { const cur = ids(m[key]);
    const i = el("input", { list: "concept-list", placeholder: "any name; a new name makes a concept" });
    i.addEventListener("change", () => { const c = findConcept(i.value) || createConcept(i.value); if (c) set(id, key, one([...new Set([...cur, c])])); });
    return el("div", { class: "chips" }, ...cur.map(c => chip(c, () => set(id, key, one(cur.filter(x => x !== c))), () => openConcept(c))), i, shared(id, key)); };
  out.push(el("div", { class: "f" }, ...field("stands for", conceptPicker("bedeutet"), fam === "schrift" ? "the concept this text names" : "relation bedeutet: set it here only when no label or statement says it"),
    ...field("depicts", conceptPicker("zeigt"), "relation zeigt: what a figurative mark is a picture of")));
  const means = meanings(id, all);
  out.push(el("div", { class: "derived" }, means.length ? ["Stands for ", ...means.map((x, i) => el("span", {}, i ? "; " : "", el("b", {}, x.c), \` (\${x.basis}\${x.via ? " via " + x.via : ""})\`))]
    : fam === "schrift" ? "Names nothing yet: enter the concept under 'stands for'." : "Stands for nothing yet: attach a text that names a concept, add an 'ist' statement, or set 'stands for'."));
  const st = (S.d.aussagen || []).filter(a => a.args.includes(id));
  out.push(el("div", { class: "f" }, ...field("statements", el("div", { class: "chips" }, ...st.map(a => chip(\`\${a.id}: \${a.p}(\${a.args.join(", ")})\`, null, () => openStatement(a.id))),
    el("button", { class: "mini", onclick: () => addStatement(id) }, "+ statement")))));

  out.push(el("div", { class: "grp-h" }, "Geometry"));
  const b = bbox(m, all), g = m.geo || {};
  out.push(el("div", { class: "f" }, ...field("on the image", el("div", { class: "chips" },
    el("span", { class: "sm " + (b ? "" : "mute") }, !b ? "not drawn" : !hasGeo(m) ? "from the marks it connects" : Object.keys(g).filter(k => k !== "h").join(", ")),
    el("button", { class: "mini", onclick: () => placeMark(id), title: "draw the geometry of this mark with the matching tool" }, b && hasGeo(m) ? "redraw" : "draw"),
    b ? el("button", { class: "mini", onclick: () => zoomTo(id) }, "zoom to") : null))));
  out.push(el("div", { class: "actions" }, el("button", { onclick: () => duplicate(id), title: "Ctrl+D" }, "Duplicate"), el("button", { class: "danger", onclick: () => removeMark(id), title: "Delete" }, "Delete")));
  box.replaceChildren(...out);
}
function multiPanel() {
  const all = marks(), list = [...S.multi].filter(k => all[k]);
  return el("div", {},
    el("div", { class: "grp-h" }, \`\${list.length} marks selected\`),
    el("div", { class: "chips" }, ...list.map(k => chip(\`\${k} \${all[k].form}\`, () => toggleMulti(k), () => { S.multi.clear(); S.sel = k; renderAll(); }))),
    el("div", { class: "actions" }, el("button", { class: "primary", onclick: () => formMark(list), title: "a new mark formed by the selected ones (aus): it is implied, the selected marks stay as drawn" }, "Form a mark from these…"),
      el("button", { onclick: () => { S.multi.clear(); renderAll(); } }, "Clear selection")),
    el("div", { class: "intro" }, el("p", {}, "Two levels: the marks drawn on the page, and the marks they form together. Two half circles and the stems between them form a loop that stands for a semitone; lines that divide a band form fields with letters in them."),
      el("p", {}, "The formed mark is implied (drawn dashed). It has a shape and all relations like any mark: labels hang on it, letters lie in it, it can have a position. Its parts stay as drawn marks, and a query can tell the two apart (drawn: true or false).")));
}
function introPanel() {
  const u = undrawn();
  return el("div", { class: "intro" },
    el("p", {}, "Nothing selected. Choose a tool above and draw on the image, or click a mark."),
    el("ol", {}, el("li", {}, "Points first, then lines and arcs from point to point: they connect them."), el("li", {}, "Areas: box, circle, ring, or an area by its corners. New marks are put inside the smallest area around them."),
      el("li", {}, "Texts: drag over the writing, type it, then click the mark it labels."), el("li", {}, "Select a mark to set its shape, relations and meaning here.")),
    u.length ? el("p", {}, \`\${u.length} marks of this coding have no geometry on this image. \`, el("button", { class: "mini", onclick: drawNext }, "draw them one by one (N)")) : null,
    el("p", {}, "Keys: ", el("kbd", {}, "?"), " lists them all."));
}

// marks list -------------------------------------------------------------------------------------------------
function renderMarks() {
  if (!S.d) { $("#mark-list").replaceChildren(); return; }
  const q = $("#mark-filter").value.toLowerCase(), all = marks(), bad = problemIds();
  const rows = Object.entries(all).map(([k, m]) => [k, m, m.form === "schrift" ? (m.norm || m.text || "") : [...new Set(meanings(k, all).map(x => x.c))].join(", ")])
    .filter(([k, m, s]) => !q || (k + " " + (m.form || "") + " " + (m.text || "") + " " + s).toLowerCase().includes(q))
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  $("#mark-list").replaceChildren(...rows.map(([k, m, s]) => el("div", { class: "row" + (k === S.sel || S.multi.has(k) ? " on" : "") + (bbox(m, all) ? "" : " undrawn") + (S.found.has(k) ? " found" : ""), title: bbox(m, all) ? "click: select · double-click: zoom to it" : "not drawn on this image",
      onclick: (e) => { if (e.shiftKey) toggleMulti(k); else { S.multi.clear(); S.sel = k; renderAll(); } }, ondblclick: () => zoomTo(k) },
    el("i", { class: "sw", style: \`background:\${COLORS[family(m.form)]}\` }), el("span", { class: "nm" }, k), el("span", { class: "fm" }, (m.form || "?") + (isImplied(m) ? " ◌" : "")), bad.has(k) ? el("span", { class: "flag", title: "see the Check tab" }, "!") : null, el("span", { class: "mn" }, s))));
  $("#mark-count").textContent = Object.keys(all).length;
  const u = undrawn();
  const open = Object.values(all).filter(m => family(m.form) === "verbinder" && hasGeo(m) && !isImplied(m) && ids(m.verbindet).length < 2 && !m.an).length;
  $("#undrawn").replaceChildren(...(u.length ? [el("div", {}, \`\${u.length} not drawn here \`, el("button", { class: "mini", onclick: drawNext }, "draw next (N)"))] : []),
    ...(open ? [el("div", {}, \`\${open} lines or arcs with open ends \`, el("button", { class: "mini", title: "connect each open end to what lies very near it", onclick: () => guessConnections() }, "connect near ends (J)"))] : []));
  const on = $("#mark-list .row.on"); if (on) on.scrollIntoView({ block: "nearest" });
}

// concepts ---------------------------------------------------------------------------------------------------
function findConcept(name) {
  const n = name.trim().toLowerCase(), b = S.d.begriffe || {}; if (!n) return null;
  for (const [cid, c] of Object.entries(b)) if (cid.toLowerCase() === n || (c.label || "").toLowerCase() === n || Object.values(c.bezeichnungen || {}).flat().some(x => x.toLowerCase() === n)) return cid;
  return null;
}
function createConcept(name, extra = {}) {
  if (!name.trim()) return null;
  S.d.begriffe = S.d.begriffe || {}; let cid = slug(name), i = 2; while (S.d.begriffe[cid]) cid = \`\${slug(name)}_\${i++}\`;
  push(); S.d.begriffe[cid] = { art: "begriff", label: name.trim(), ...extra }; toast(\`new concept \${cid} (edit it under Concepts)\`); return cid;
}
function usage(cid) { const all = marks(); return Object.keys(all).filter(k => meanings(k, all).some(x => x.c === cid) || ids(all[k].zeigt).includes(cid)); }
function openConcept(cid) { S.openConcept = cid; switchTab("concepts"); renderConcepts(); document.querySelector(\`#concepts [data-cid="\${CSS.escape(cid)}"]\`)?.scrollIntoView({ block: "nearest" }); }
function renameConcept(old, nu) {
  if (!nu || nu === old) return; if (!ID_OK.test(nu)) return toast("An id may hold letters, digits, dot, dash and underscore.", true); if (S.d.begriffe[nu]) return toast(\`\${nu} is taken\`, true);
  push(); const b = {}; for (const [k, v] of Object.entries(S.d.begriffe)) b[k === old ? nu : k] = v; S.d.begriffe = b;
  for (const c of Object.values(b)) if (c.oberbegriff === old) c.oberbegriff = nu;
  for (const z of [S.d.zeichen, ...Object.values(S.d.zeugen).map(w => w.zeichen)]) for (const m of Object.values(z || {})) if (m) for (const key of ["bedeutet", "zeigt"]) if (m[key]) m[key] = Array.isArray(m[key]) ? m[key].map(x => x === old ? nu : x) : (m[key] === old ? nu : m[key]);
  for (const a of S.d.aussagen || []) a.args = a.args.map(x => x === old ? nu : x);
  S.openConcept = nu; renderAll();
}
function renderConcepts() {
  if (!S.d) return;
  const b = S.d.begriffe || {}, q = $("#concept-filter").value.toLowerCase();
  const kinds = [...new Set(Object.values(b).map(c => c.art).filter(Boolean))];
  $("#concepts").replaceChildren(el("datalist", { id: "kinds" }, ...kinds.map(k => el("option", { value: k }))), ...Object.entries(b).filter(([cid, c]) => !q || (cid + " " + (c.label || "") + " " + Object.values(c.bezeichnungen || {}).flat().join(" ")).toLowerCase().includes(q)).map(([cid, c]) => {
    const upd = (key, v) => { push(); if (v === "" || v == null) delete c[key]; else c[key] = v; renderAll(); };
    const names = (lang) => inp((c.bezeichnungen?.[lang] || []).join(", "), (v) => { push(); c.bezeichnungen = c.bezeichnungen || {}; const l = v.split(",").map(x => x.trim()).filter(Boolean); if (l.length) c.bezeichnungen[lang] = l; else delete c.bezeichnungen[lang]; if (!Object.keys(c.bezeichnungen).length) delete c.bezeichnungen; renderAll(); }, { placeholder: "comma-separated" });
    const used = usage(cid);
    const det = el("details", { class: "item", "data-cid": cid, open: S.openConcept === cid }, el("summary", {}, el("b", {}, cid), c.label && c.label !== cid ? " " + c.label : "", c.oberbegriff ? el("span", { class: "sm mute" }, \` ⊂ \${c.oberbegriff}\`) : "", el("span", { class: "mute" }, used.length ? \`\${used.length} marks\` : "unused")),
      el("div", {}, el("div", { class: "f" }, ...field("id", inp(cid, (v) => renameConcept(cid, v))), ...field("label", inp(c.label, (v) => upd("label", v))), ...field("kind", inp(c.art, (v) => upd("art", v || "begriff"), { list: "kinds" }), "for example intervall, ton, element, zahl"),
        ...field("broader", sel([["", "–"], ...Object.keys(b).filter(x => x !== cid).map(x => [x, x])], c.oberbegriff || "", (v) => upd("oberbegriff", v)), "a query for the broader concept also finds this one"),
        ...field("names de", names("de")), ...field("names en", names("en")), ...field("names la", names("la")),
        ...field("ratio", inp(c.verhaeltnis, (v) => upd("verhaeltnis", v), { placeholder: "for intervals, e.g. 9/8" })), ...field("note", inp(c.anmerkung, (v) => upd("anmerkung", v)))),
        el("div", { class: "actions" }, used.length ? el("button", { class: "mini", onclick: () => { S.found = new Set(used); renderAll(); } }, "outline its marks") : null,
          el("button", { class: "mini danger", onclick: async () => { if (await confirmDlg(\`Delete the concept \${cid}?\`, used.length ? \`It is used by \${used.join(", ")}; they will show an error until fixed.\` : "It is not used.", "Delete", "danger")) { push(); delete b[cid]; renderAll(); } } }, "delete"))));
    det.addEventListener("toggle", () => { if (det.open) S.openConcept = cid; else if (S.openConcept === cid) S.openConcept = null; });
    return det;
  }));
}
async function addConcept() {
  if (!S.d) return;
  const v = await ask("New concept", [{ key: "label", label: "name", required: true, placeholder: "e.g. semitonium" }, { key: "id", label: "id", placeholder: "empty: made from the name" }, { key: "art", label: "kind", list: "kinds", value: "begriff" },
    { key: "oberbegriff", label: "broader", type: "select", options: [["", "–"], ...Object.keys(S.d.begriffe || {}).map(x => [x, x])] }, { key: "de", label: "names de", placeholder: "comma-separated, e.g. Halbton" }, { key: "en", label: "names en" }, { key: "la", label: "names la" }], "Add");
  if (!v) return;
  if (findConcept(v.label) && !v.id) return toast(\`\${findConcept(v.label)} already has that name\`, true);
  const bz = {}; for (const l of ["de", "en", "la"]) { const n = v[l].split(",").map(x => x.trim()).filter(Boolean); if (n.length) bz[l] = n; }
  const extra = { art: v.art || "begriff" }; if (v.oberbegriff) extra.oberbegriff = v.oberbegriff; if (Object.keys(bz).length) extra.bezeichnungen = bz;
  let cid;
  if (v.id) { if (!ID_OK.test(v.id) || (S.d.begriffe || {})[v.id]) return toast("that id is invalid or taken", true); push(); S.d.begriffe = S.d.begriffe || {}; S.d.begriffe[v.id] = { label: v.label, ...extra }; cid = v.id; }
  else cid = createConcept(v.label, extra);
  openConcept(cid); renderAll();
}

// statements -------------------------------------------------------------------------------------------------
function addStatement(about) {
  push(); S.d.aussagen = S.d.aussagen || []; let i = 1; while (S.d.aussagen.some(a => a.id === \`a\${i}\`)) i++;
  const a = { id: \`a\${i}\`, p: "ist", args: [about || S.sel || ""], laut: ["hrsg"] }; if (Object.keys(S.d.zeugen).length > 1) a.zeugen = [S.wit];
  S.d.aussagen.push(a); openStatement(a.id); renderAll();
}
function openStatement(aid) { S.openSt.add(aid); switchTab("statements"); renderStatements(); document.querySelector(\`#statements [data-aid="\${CSS.escape(aid)}"]\`)?.scrollIntoView({ block: "nearest" }); }
function renderStatements() {
  if (!S.d) return;
  const list = S.d.aussagen || [], only = $("#st-only-sel").checked && S.sel, anchors = S.d.anker || {}, wits = Object.keys(S.d.zeugen);
  const evOpts = [...EVIDENCE.map(([v, t]) => [v, \`\${v}: \${t}\`]), ...Object.entries(anchors).map(([k, a]) => [k, \`\${k}: “\${(a.zitat || "").slice(0, 50)}”\`])];
  $("#statements").replaceChildren(...(list.length ? [] : [el("p", { class: "sm mute" }, "No statements yet.")]), ...list.filter(a => !only || a.args.includes(S.sel)).map(a => {
    const upd = (fn) => { push(); fn(); renderAll(); };
    const argRows = a.args.map((x, i) => el("div", { class: "chips" }, (() => { const ii = el("input", { list: "arg-list", placeholder: i === 0 ? "mark" : "mark, concept or value" }); ii.value = x; ii.addEventListener("change", () => upd(() => { a.args[i] = ii.value.trim(); })); return ii; })(),
      el("button", { class: "mini", title: "click a mark on the image", onclick: () => pick(\`click the mark for argument \${i + 1} of \${a.id}\`, (t) => upd(() => { a.args[i] = t; })) }, "pick"),
      a.args.length > 1 ? el("button", { class: "mini", onclick: () => upd(() => a.args.splice(i, 1)) }, "×") : null));
    const wit = el("div", { class: "chips" }, ...wits.map(w => { const c = el("input", { type: "checkbox", checked: !a.zeugen || a.zeugen.includes(w) });
      c.addEventListener("change", () => upd(() => { const cur = new Set(a.zeugen || wits); c.checked ? cur.add(w) : cur.delete(w); const l = wits.filter(x => cur.has(x)); if (l.length === wits.length || !l.length) delete a.zeugen; else a.zeugen = l; })); return el("label", { class: "sm" }, c, " " + w); }));
    const det = el("details", { class: "item" + (S.sel && a.args.includes(S.sel) ? " hit" : ""), "data-aid": a.id, open: S.openSt.has(a.id) },
      el("summary", {}, el("b", {}, a.id), \` \${a.p}(\${a.args.join(", ")})\`, el("span", { class: "mute" }, (a.zeugen ? a.zeugen.join(", ") + " · " : "") + a.laut.join(", "))),
      el("div", {}, el("div", { class: "f" },
        ...field("id", inp(a.id, (v) => { if (!v || list.some(o => o !== a && o.id === v)) return toast("empty or taken", true); upd(() => { S.openSt.delete(a.id); a.id = v; S.openSt.add(v); }); })),
        ...field("predicate", sel([...PREDICATES, ...(PREDICATES.some(p => p[0] === a.p) ? [] : [[a.p, a.p]])], a.p, (v) => upd(() => { a.p = v; })), "ist: the first argument (a mark) stands for the second (a concept)"),
        ...field("arguments", el("div", {}, ...argRows, el("button", { class: "mini", onclick: () => upd(() => a.args.push("")) }, "+ argument"))),
        ...field("evidence", el("div", { class: "chips" }, ...a.laut.map(x => chip(x, a.laut.length > 1 ? () => upd(() => { a.laut = a.laut.filter(y => y !== x); }) : null)),
          sel([["", "+ add"], ...evOpts.filter(([v]) => !a.laut.includes(v))], "", (v) => v && upd(() => a.laut.push(v)))), "laut: an anchor in the text, or the writing, the drawing, the editor, a convention"),
        ...field("witnesses", wit, "the statement holds for the checked witnesses; all checked: for every witness"),
        ...field("reading", inp(a.lesart, (v) => upd(() => { if (v) a.lesart = v; else delete a.lesart; }), { placeholder: "optional: the reading it rests on" }))),
        el("div", { class: "actions" }, el("button", { class: "mini danger", onclick: () => upd(() => { S.d.aussagen = list.filter(o => o !== a); if (!S.d.aussagen.length) delete S.d.aussagen; }) }, "delete statement"))));
    det.addEventListener("toggle", () => det.open ? S.openSt.add(a.id) : S.openSt.delete(a.id));
    return det;
  }));
}

// check ------------------------------------------------------------------------------------------------------
let checkTimer = null;
function scheduleCheck() { clearTimeout(checkTimer); if (!S.d) return; checkTimer = setTimeout(async () => { try { S.findings = (await api("api/coding/check", { coding: S.d })).findings; } catch (e) { S.findings = [{ level: "error", where: "", message: e.message }]; } renderFindings(); draw(); renderMarks(); }, 350); }
function renderFindings() {
  const f = S.findings.filter(x => x.level !== "info" || x.where.includes(\`.\${S.wit}.\`) || !x.where.startsWith("zeugen."));
  const nErr = S.findings.filter(x => x.level === "error").length, nWarn = S.findings.filter(x => x.level === "warning").length;
  const badge = $("#n-check"); badge.textContent = nErr || nWarn || ""; badge.className = "badge" + (nErr ? " err" : "");
  const order = { error: 0, warning: 1, info: 2 };
  $("#findings").replaceChildren(...(f.length ? [el("p", { class: "sm mute" }, \`\${nErr} errors, \${nWarn} warnings, \${f.length - nErr - nWarn} notes. Click one to go to it.\`)] : [el("div", { class: "ok" }, "✓ The coding passes the checks of the core model.")]),
    ...f.sort((a, b) => order[a.level] - order[b.level]).map(x => el("div", { class: "lv lv-" + x.level, onclick: () => goTo(x.where) }, x.message, el("span", { class: "where" }, \`\${x.level} · \${x.where || "format"}\`))));
  $("#status").textContent = \`\${Object.keys(marks()).length} marks · \${nErr ? nErr + " errors" : "no errors"}\`;
}
function goTo(where) {
  let m;
  if ((m = where.match(/^zeugen\\.([^.]+)\\.(.+)$/)) && S.d.zeugen[m[1]]) { if (m[1] !== S.wit) { S.wit = m[1]; loadImage(); } if (marks()[m[2]]) { S.sel = m[2]; switchTab("mark"); renderAll(); zoomTo(m[2]); } else renderAll(); }
  else if ((m = where.match(/^zeichen\\.(.+)$/)) && marks()[m[1]]) { S.sel = m[1]; switchTab("mark"); renderAll(); }
  else if ((m = where.match(/^aussagen\\.(.+)$/))) openStatement(m[1]);
  else if ((m = where.match(/^begriffe\\.(.+)$/))) openConcept(m[1]);
}

// diagram and witness ----------------------------------------------------------------------------------------
function renderDiagram() {
  const d = S.d.diagramm, upd = (k, v) => { push(); if (v === "" || v === false) delete d[k]; else d[k] = v; docState(); scheduleCheck(); };
  const kon = el("input", { type: "checkbox", checked: !!d.konstruiert }); kon.addEventListener("change", () => upd("konstruiert", kon.checked));
  $("#diagram-form").replaceChildren(el("div", { class: "f" }, ...field("id", inp(d.id, (v) => upd("id", v || "diagram")), "stable id, part of the IRI of the diagram"), ...field("title", inp(d.titel, (v) => upd("titel", v))),
    ...field("locus", inp(d.locus, (v) => upd("locus", v)), "place in the work"), ...field("work", inp(d.werk, (v) => upd("werk", v))),
    ...field("type", inp(d.typ, (v) => upd("typ", v), { list: "types" })), ...field("constructed", el("label", { class: "sm" }, kon, " built after a type, not from one witness"))));
}
function renderWitness() {
  if (!S.d) return;
  const wits = Object.keys(S.d.zeugen);
  $("#witness").replaceChildren(...wits.map(w => { const q = S.d.zeugen[w].quelle || {}; return el("option", { value: w, selected: w === S.wit }, w + (q.siglum ? \` · \${q.siglum}\` : "") + (q.folio ? \` f. \${q.folio}\` : "")); }));
  $("#wit-count").textContent = wits.length > 1 ? wits.length : "";
  const z = W(), upd = (part, k, v) => { push(); z[part] = z[part] || {}; if (v === "") delete z[part][k]; else z[part][k] = v; if (!Object.keys(z[part]).length) delete z[part]; docState(); scheduleCheck(); renderWitness(); };
  const q = z.quelle || {}, gs = z.gestalt || {};
  $("#witness-form").replaceChildren(el("div", { class: "f" }, ...field("siglum", inp(q.siglum, (v) => upd("quelle", "siglum", v))), ...field("shelfmark", inp(q.signatur, (v) => upd("quelle", "signatur", v))),
    ...field("folio", inp(q.folio, (v) => upd("quelle", "folio", v))), ...field("schema", inp(gs.schema, (v) => upd("gestalt", "schema", v)), "schema of the diagram synopsis"),
    ...field("level", inp(gs.stufe, (v) => upd("gestalt", "stufe", v)), "level of the synopsis"), ...field("convention", inp(gs.konvention, (v) => upd("gestalt", "konvention", v)), "drawing convention, e.g. pendant arcs")));
  const cur = z.bild?.datei || "", groups = {};
  for (const i of S.images) (groups[i.group] = groups[i.group] || []).push(i);
  if (cur && !S.images.some(i => i.ref === cur)) (groups["not found"] = []).push({ ref: cur });
  $("#image").replaceChildren(el("option", { value: "" }, "– no image –"), ...Object.entries(groups).map(([gname, l]) => el("optgroup", { label: gname }, ...l.map(i => el("option", { value: i.ref, selected: i.ref === cur }, i.ref.replace(/^synopsis:/, "") + (i.width ? \`  (\${i.width}×\${i.height})\` : ""))))));
}
async function addWitness() {
  if (!S.d) return;
  const wits = Object.keys(S.d.zeugen), nCanon = Object.keys(S.d.zeichen || {}).length;
  const v = await ask("New witness", [{ key: "name", label: "name", required: true, placeholder: "e.g. V3 or a siglum" },
    { key: "from", label: "start with", type: "select", value: nCanon ? "canon" : "", options: [["", "no marks"], ...(nCanon ? [["canon", \`the \${nCanon} canonical marks, not yet drawn\`]] : []), ...wits.map(w => ["copy:" + w, \`a copy of \${w}, with its geometry\`])],
      note: "Canonical marks keep their id, so the witnesses can be compared." }], "Add", "A witness is one copy of the diagram in a manuscript.");
  if (!v) return; if (!ID_OK.test(v.name) || S.d.zeugen[v.name]) return toast("that name is invalid or taken", true);
  push(); const z = { zeichen: {} };
  if (v.from === "canon") for (const id of Object.keys(S.d.zeichen)) z.zeichen[id] = {};
  if (v.from.startsWith("copy:")) { const src = S.d.zeugen[v.from.slice(5)]; z.zeichen = clone(src.zeichen || {}); if (src.gestalt) z.gestalt = clone(src.gestalt); }
  S.d.zeugen[v.name] = z; S.wit = v.name; S.sel = null; renderAll(); loadImage(); toast(\`witness \${v.name} added; choose its image\`);
}
async function witnessMenu() {
  if (!S.d) return;
  const wits = Object.keys(S.d.zeugen), own = Object.keys(wmarks()).filter(id => !isCanon(id));
  const r = await dialog({ title: \`Witness \${S.wit}\`, fields: [{ key: "name", label: "rename to", value: S.wit }],
    buttons: [["rename", "Rename", "primary"], ["canon", \`Make its \${own.length} own marks canonical\`], ...(wits.length > 1 ? [["delete", "Delete witness", "danger"]] : []), ["", "Cancel"]] });
  if (r.action === "rename" && r.values.name && r.values.name !== S.wit) {
    const nu = r.values.name; if (!ID_OK.test(nu) || S.d.zeugen[nu]) return toast("that name is invalid or taken", true);
    push(); const z = {}; for (const [k, w] of Object.entries(S.d.zeugen)) z[k === S.wit ? nu : k] = w; S.d.zeugen = z;
    for (const a of S.d.aussagen || []) if (a.zeugen) a.zeugen = a.zeugen.map(x => x === S.wit ? nu : x);
    S.wit = nu; renderAll();
  } else if (r.action === "canon") { push(); own.forEach(id => makeCanonical(id, false)); renderAll(); toast(\`\${own.length} marks are canonical\`); }
  else if (r.action === "delete" && await confirmDlg(\`Delete witness \${S.wit}?\`, \`Its \${Object.keys(wmarks()).length} marks and their geometry go; canonical marks stay.\`, "Delete", "danger")) {
    push(); const gone = S.wit; delete S.d.zeugen[gone];
    if (S.d.aussagen) { S.d.aussagen = S.d.aussagen.filter(a => !a.zeugen || a.zeugen.some(x => x !== gone)); for (const a of S.d.aussagen) if (a.zeugen) a.zeugen = a.zeugen.filter(x => x !== gone); if (!S.d.aussagen.length) delete S.d.aussagen; }   // statements about the deleted witness alone go with it
    S.wit = Object.keys(S.d.zeugen)[0]; S.sel = null; renderAll(); loadImage();
  }
}
`,r=`// Coding editor, part 4 of 4: images, files, the query box, and the start of the page.
// Talks to /api/coding/* (src/diagcode/editor_api.py). The model: docs/diagram-standard.md; the editor: its section 10.

// ------------------------------------------------------------------------------------------------ images

async function loadImage() {
  const ref = W().bild?.datei || null, im = S.images.find(i => i.ref === ref);
  if (!im) { S.img = { w: W().bild?.breite || 1000, h: W().bild?.hoehe || 800, url: null, ref }; if (ref) toast(\`image \${ref} is not on this machine\`, true); fit(); return; }
  const url = await imageUrl(im.url).catch(() => null), img = new Image(); if (url) { img.src = url; await img.decode().catch(() => {}); }
  S.img = { url, ref, w: im.width || W().bild?.breite || img.naturalWidth, h: im.height || W().bild?.hoehe || img.naturalHeight };
  fit();
}
async function chooseImage(refv) {
  const im = S.images.find(i => i.ref === refv); push();
  if (!im) delete W().bild;
  else { const img = new Image(); img.src = await imageUrl(im.url); await img.decode().catch(() => {}); W().bild = { datei: im.ref, breite: im.width || img.naturalWidth, hoehe: im.height || img.naturalHeight }; }
  renderAll(); loadImage();
}
async function upload(file) {
  if (!file || !S.d) return;
  const fd = new FormData(); fd.append("file", file);
  try { const j = host ? await host.upload(file) : await (async () => { const r = await fetch("api/coding/upload", { method: "POST", body: fd }); if (!r.ok) throw new Error(await r.text()); return r.json(); })(); S.images.push(j); await chooseImage(j.ref); toast(\`uploaded to data folder/codings/images/\${j.ref}\`); }
  catch (e) { toast("upload failed: " + e.message, true); }
}

// ------------------------------------------------------------------------------------------------ files

async function loadFiles() {
  S.files = await api("api/coding/files");
  const g = (folder, label) => el("optgroup", { label }, ...S.files.filter(f => f.name.startsWith(folder + "/")).map(f => el("option", { value: f.name, selected: f.name === S.name }, f.name.split("/")[1] + (f.format === "diag/0.2" ? " (diag/0.2, converted)" : ""))));
  $("#file").replaceChildren(el("option", { value: "" }, S.d && !S.name ? "– new coding –" : "– open a coding –"), g("work", "saved (data folder/codings)"), g("examples", "examples (read-only)"));
}
async function discardOk() { return !S.dirty || await confirmDlg("Discard the unsaved changes?", \`The changes to “\${S.saveas}” have not been saved.\`, "Discard", "danger"); }
async function openFile(name) {
  if (!await discardOk()) { $("#file").value = S.name || ""; return; }
  try {
    const r = await api(\`api/coding/file?name=\${encodeURIComponent(name)}\`);
    dropDraft(); start(r.coding, name, r.read_only); if (r.read_only) toast("example opened as a template: Save writes a copy to data folder/codings");
    history.replaceState(null, "", \`?file=\${encodeURIComponent(name)}\`);
  } catch (e) { toast("could not open: " + e.message, true); }
}
function start(d, name, readOnly, wit) {
  S.d = d; S.name = name; S.readOnly = readOnly; S.saveas = name ? name.split("/")[1] : (d.diagramm.id || "coding").replace(/[^A-Za-z0-9_.\\-]/g, "_");
  S.wit = wit && d.zeugen[wit] ? wit : Object.keys(d.zeugen)[0]; S.sel = null; S.hist = []; S.fut = []; S.dirty = false; S.clean = JSON.stringify(d); S.found = new Set(); S.openSt = new Set(); S.target = null; S.chain = false;
  renderDiagram(); setTool("select"); renderAll(); loadImage(); loadFiles();
}
async function newCoding() {
  if (!await discardOk()) return;
  const imgs = [["", "– none yet –"], ...S.images.map(i => [i.ref, \`\${i.group}: \${i.ref.replace(/^synopsis:/, "")}\`])];
  const v = await ask("New coding", [{ key: "id", label: "diagram id", required: true, placeholder: "e.g. C.3 or rota-isidor" }, { key: "titel", label: "title" },
    { key: "typ", label: "type", list: "types", placeholder: DIAGRAM_TYPES.join(", ") }, { key: "wit", label: "first witness", value: "V1", required: true }, { key: "img", label: "its image", type: "select", options: imgs }], "Create");
  if (!v) return; if (!ID_OK.test(v.wit)) return toast("the witness name may hold letters, digits, dot, dash and underscore", true);
  const d = { format: "diag/0.3", diagramm: { id: v.id }, begriffe: {}, zeugen: { [v.wit]: { zeichen: {} } } };
  if (v.titel) d.diagramm.titel = v.titel; if (v.typ) d.diagramm.typ = v.typ;
  dropDraft(); start(d, null, false); S.dirty = true; history.replaceState(null, "", location.pathname);
  if (v.img) await chooseImage(v.img); else renderAll();
}
async function save(asNew = false) {
  if (!S.d) return;
  let name = S.name && !S.readOnly && !asNew ? S.name.split("/")[1] : null;
  if (!name) {
    const v = await ask(asNew ? "Save as" : "Save", [{ key: "name", label: "name", value: S.saveas, required: true, note: "saved as data folder/codings/<name>.yaml; letters, digits, space, dot, dash, underscore" }], "Save");
    if (!v) return; name = v.name;
    if (S.files.some(f => f.name === "work/" + name) && "work/" + name !== S.name && !await confirmDlg(\`Overwrite \${name}?\`, \`data folder/codings/\${name}.yaml exists.\`, "Overwrite", "danger")) return;
  }
  try {
    const r = await api("api/coding/save", { name, coding: S.d });
    S.name = r.name; S.saveas = name; S.readOnly = false; S.dirty = false; S.clean = JSON.stringify(S.d); S.findings = r.findings; dropDraft();
    renderFindings(); docState(); await loadFiles(); history.replaceState(null, "", \`?file=\${encodeURIComponent(r.name)}\`);
    const n = r.findings.filter(x => x.level === "error").length; toast(\`saved to data folder/codings/\${name}.yaml\` + (n ? \` · \${n} errors, see Check\` : ""), n > 0);
  } catch (e) { toast("not saved: " + e.message, true); }
}
async function download() {
  if (!S.d) return;
  try { const r = await api("api/coding/yaml", { coding: S.d }); const a = el("a", { href: URL.createObjectURL(new Blob([r.text], { type: "text/yaml" })), download: \`\${S.saveas || "coding"}.yaml\` }); document.body.append(a); a.click(); a.remove(); }
  catch (e) { toast("export failed: " + e.message, true); }
}
async function offerDraft() {             // unsaved work of an earlier visit, kept in this browser
  let dr; try { dr = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch { dr = null; }
  if (!dr || !dr.d) return false;
  const when = new Date(dr.t).toLocaleString();
  const r = await dialog({ title: "Unsaved work found", text: \`“\${dr.saveas || dr.d.diagramm?.id}” was changed on \${when} and not saved. Restore it?\`, buttons: [["ok", "Restore", "primary"], ["drop", "Discard it"], ["", "Not now"]] });
  if (r.action === "drop") { dropDraft(); return false; }
  if (r.action !== "ok") return false;
  start(dr.d, dr.name, dr.name ? dr.name.startsWith("examples/") : false, dr.wit); S.saveas = dr.saveas || S.saveas; S.dirty = true; docState(); return true;
}

// ------------------------------------------------------------------------------------------------ query

const PRESETS = [
  ["Arcs and what they stand for", '{ marks(shape: "Bogen") { id witness { name } means { concept { id } basis via } labels { text } } }'],
  ["Marks that stand for a semitone (narrower concepts count)", '{ marks(means: "Halbton") { id shape witness { name } means { concept { id } basis via } } }'],
  ["Texts and the marks they label", '{ marks(shape: "Schrift") { id text norm attachedTo { id shape } } }'],
  ["Lines and arcs and what they connect", '{ marks(shape: "Linie") { id connects { id } directed } }'],
  ["What lies inside what", '{ marks { id shape inside { id } contains { id } } }'],
  ["Positions in ordered spaces", '{ marks { id position { space axis index } } }'],
  ["Roles derived from the relations", '{ marks { id shape roles } }'],
  ["Canonical marks a witness lacks", '{ witnesses { name siglum missing } }'],
];
async function runQuery() {
  if (!S.d) return;
  const box = $("#answer"); box.replaceChildren(el("span", { class: "mute" }, "running …"));
  try {
    const r = await api("api/coding/graphql", { coding: S.d, query: $("#query").value });
    if (r.errors && r.errors.length) { box.replaceChildren(el("div", { class: "err" }, ...r.errors.map(x => el("div", {}, typeof x === "string" ? x : x.message || JSON.stringify(x))))); return; }
    const found = [], walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === "object") { if (typeof v.id === "string" && (!v.witness || v.witness.name === S.wit)) found.push(v.id); Object.values(v).forEach(walk); } };
    const top = r.data?.marks; if (top) walk(top.map(m => ({ id: m.id, witness: m.witness })));
    const here = [...new Set(found)].filter(id => marks()[id]);
    S.found = new Set(here); draw(); renderMarks();
    box.replaceChildren(top ? el("div", {}, \`\${top.length} marks\`, here.length !== top.length ? el("span", { class: "mute" }, \` (\${here.length} in \${S.wit}, outlined)\`) : el("span", { class: "mute" }, " (outlined)")) : null,
      top ? el("div", { class: "chips" }, ...here.map(id => chip(id, null, () => { S.sel = id; switchTab("mark"); renderAll(); zoomTo(id); }))) : null,
      el("pre", {}, JSON.stringify(r.data, null, 1)));
  } catch (e) { box.replaceChildren(el("div", { class: "err" }, e.message)); }
}

// ------------------------------------------------------------------------------------------------ start

async function init() {
  [S.shapes, S.images] = await Promise.all([api("api/coding/shapes"), api("api/coding/images")]);
  await loadFiles();
  // toolbar
  const tools = $("#tools"), groups = [];
  for (const [t, label, key, h, gi] of TOOLS) { (groups[gi] = groups[gi] || el("div", { class: "tg" }));
    const b = el("button", { "data-tool": t, title: \`\${label} (\${key}): \${h}\`, onclick: () => S.d && setTool(t) }, el("span", { class: "lbl" }, label), el("kbd", {}, key));
    b.insertAdjacentHTML("afterbegin", \`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6">\${ICON[t]}</svg>\`); groups[gi].append(b); }
  tools.append(...groups, el("button", { id: "magnet", class: S.magnet ? "on" : "", onclick: toggleMagnet,
    title: "Magnet (M), on by default: when an end of a line or arc comes within 22 screen pixels of a point, text, line or edge, it jumps onto it and is joined; a new or moved point pulls near line ends onto itself" }, "Magnet"));
  $("#magnet").insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" style="vertical-align:-3px;margin-right:4px"><path d="M3.5 2v6a4.5 4.5 0 0 0 9 0V2"/><path d="M3.5 4.5h3M9.5 4.5h3"/><path d="M6.5 2v6a1.5 1.5 0 0 0 3 0V2"/></svg>');
  $("#bar").append(el("div", { class: "zoom" }, el("button", { class: "icon", title: "zoom out (−)", onclick: () => zoomAt(.8) }, "−"),
    el("button", { id: "zoom-pct", title: "100 %: one image pixel per screen pixel", onclick: () => zoomAt(1 / S.view.k) }, "100%"), el("button", { class: "icon", title: "zoom in (+)", onclick: () => zoomAt(1.25) }, "+"),
    el("button", { title: "fit the image (0)", onclick: fit }, "Fit")));
  $("#legend").replaceChildren(...Object.entries(FAMILY_NAME).map(([f, n]) => el("span", {}, el("i", { style: \`background:\${COLORS[f]}\` }), n)));
  document.body.append(el("datalist", { id: "axes" }, ...AXES.map(a => el("option", { value: a }))));
  $("#types").replaceChildren(...DIAGRAM_TYPES.map(t => el("option", { value: t })));
  $("#preset").replaceChildren(el("option", { value: "" }, "Example questions …"), ...PRESETS.map(([t], i) => el("option", { value: i }, t)));
  $("#query").value = PRESETS[0][1];
  // header
  $("#file").addEventListener("change", (e) => e.target.value && openFile(e.target.value));
  $("#new").addEventListener("click", newCoding); $("#empty-new").addEventListener("click", newCoding);
  $("#save").addEventListener("click", () => save()); $("#saveas-btn").addEventListener("click", () => save(true)); $("#download").addEventListener("click", download);
  $("#undo").addEventListener("click", undo); $("#redo").addEventListener("click", redo); $("#help").addEventListener("click", showHelp);
  $("#tog-left").addEventListener("click", () => { document.body.classList.toggle("flip-left"); requestAnimationFrame(() => S.d && draw()); });
  $("#tog-right").addEventListener("click", () => { document.body.classList.toggle("flip-right"); requestAnimationFrame(() => S.d && draw()); });
  // left panel
  $("#witness").addEventListener("change", (e) => { S.wit = e.target.value; S.sel = null; S.found = new Set(); renderAll(); loadImage(); });
  $("#add-witness").addEventListener("click", addWitness); $("#witness-menu").addEventListener("click", witnessMenu);
  $("#image").addEventListener("change", (e) => chooseImage(e.target.value));
  const drop = $("#drop"), file = $("#upfile");
  file.addEventListener("change", () => { upload(file.files[0]); file.value = ""; });
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); }); drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); upload(e.dataTransfer.files[0]); });
  $("#mark-filter").addEventListener("input", renderMarks);
  // right panel
  document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  $("#concept-filter").addEventListener("input", renderConcepts); $("#add-concept").addEventListener("click", addConcept);
  $("#add-statement").addEventListener("click", () => S.d && addStatement()); $("#st-only-sel").addEventListener("change", renderStatements);
  $("#preset").addEventListener("change", (e) => { if (e.target.value !== "") { $("#query").value = PRESETS[+e.target.value][1]; runQuery(); } e.target.value = ""; });
  $("#run").addEventListener("click", runQuery); $("#clear-found").addEventListener("click", () => { S.found = new Set(); renderAll(); });
  // stage and bar
  for (const id of ["show-img", "show-mean", "show-ids", "show-joints", "opacity"]) $("#" + id).addEventListener("input", draw);
  window.addEventListener("beforeunload", (e) => { if (S.dirty) { keepDraft(); e.preventDefault(); } });
  let rt = null; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => S.d && draw(), 100); });
  if (window.matchMedia("(max-width: 1100px)").matches) document.body.classList.remove("flip-left", "flip-right");
  setupStage(); setupKeys(); setTool("select"); draw(); docState();
  const want = new URLSearchParams(location.search).get("file");
  if (await offerDraft()) return;
  if (want) { $("#file").value = want; openFile(want); }
}
init().catch(e => toast("the editor could not start: " + e.message, true));
`;function i(e){let t=Object.assign(Error(e.error),{kind:e.kind});return e.name&&(t.name=e.name),t}var a=e=>({error:String(e?.message??e),name:e?.name,kind:e?.kind??e?.constructor?.name}),o=(e,t)=>Object.assign(Error(t),{name:e}),s=()=>new Promise(()=>{}),c=e=>new Promise(t=>setTimeout(t,e));function l(e){let t=e.tabId??Math.random().toString(36).slice(2)+Date.now().toString(36),n=e.ackMs??1e4,r=e.startTries??15,l=e.startPauseMs??300,u=`starting`,d=1,f=new Map;function p(){let t=e.makeWorker();return t.onmessage=e=>{let t=f.get(e.data.id);f.delete(e.data.id),t&&(e.data.error===void 0?t.resolve(e.data.result):t.reject(i(e.data)))},t.onerror=e=>{e?.preventDefault?.();let t=o(`WorkerError`,e?.message||`the worker could not be loaded`);for(let e of f.values())e.reject(t);f.clear()},t}let m=(e,t,n,r)=>new Promise((i,a)=>{let o=d++;f.set(o,{resolve:i,reject:a}),e.postMessage({id:o,op:t,args:n},r)}),h=null;async function g(){for(let e=1;;e++){let t=p();try{return await m(t,`start`,{},[]),t}catch(n){if(t.terminate(),n.name!==`NoModificationAllowedError`||e>=r)throw n;await c(l)}}}async function _(t,n,r){let i=await h,a=await m(i,t,n,r);return e.replacing?.includes(t)&&(e.channel?.postMessage({kind:`replaced`}),e.onReplaced?.()),a}let v=1,y=new Map,b=(r,i)=>new Promise((a,s)=>{let c=v++,l=setTimeout(()=>{y.get(c)?.acked===!1&&(y.delete(c),s(o(`LeaderSilent`,`Der Tab, der die Daten hält, antwortet nicht.`)))},n);y.set(c,{resolve:a,reject:s,acked:!1,op:r,args:i,timer:l}),e.channel.postMessage({kind:`call`,from:t,id:c,op:r,args:i,version:e.version})});function x(){u=`leader`,h=g(),h.catch(()=>{});for(let[e,t]of y)y.delete(e),clearTimeout(t.timer),t.acked?t.reject(o(`LeaderGone`,`Der andere Tab mit dem Programm wurde geschlossen, bevor er antwortete. Bitte prüfen, ob die letzte Änderung gespeichert ist, und sie sonst wiederholen.`)):_(t.op,t.args,[]).then(t.resolve,t.reject)}e.channel&&(e.channel.onmessage=n=>{let r=n.data;if(r?.kind===`call`&&u===`leader`){e.channel.postMessage({kind:`ack`,to:r.from,id:r.id});let t=t=>e.channel.postMessage({kind:`answer`,to:r.from,id:r.id,...t});if(r.version!==e.version){t({failure:a(o(`OtherVersion`,`Das Programm ist in einem anderen Tab in Version ${e.version} geöffnet, dieser Tab hat Version ${r.version}.`))});return}_(r.op,r.args,[]).then(e=>t({result:e}),e=>t({failure:a(e)}))}else if(r?.kind===`ack`&&r.to===t){let e=y.get(r.id);e&&(e.acked=!0,clearTimeout(e.timer))}else if(r?.kind===`answer`&&r.to===t){let e=y.get(r.id);y.delete(r.id),e&&(clearTimeout(e.timer),r.failure?e.reject(i(r.failure)):e.resolve(r.result))}else r?.kind===`replaced`&&e.onReplaced?.()});let S=!e.locks||!e.channel?Promise.resolve(x()):new Promise(t=>{e.locks.request(e.lockName,{ifAvailable:!0},async n=>{if(n)return x(),t(),s();u=`follower`,t(),e.locks.request(e.lockName,{},async()=>(x(),s()))})});return{async call(e,t={},n=[]){return await S,u===`leader`?_(e,t,n):b(e,t)},role:()=>u}}var u={name:`synopsis-browser`,private:!0,version:`0.4.2`,type:`module`,description:`Browser version of the diagram synopsis, the figure workbench and the coding editor (docs/archive/web-and-experiments-split-plan.md): TypeScript and WebAssembly, no server.`,scripts:{dev:`vite --port 5173`,build:`tsc --noEmit && vite build`,typecheck:`tsc --noEmit`,test:`vitest run`},dependencies:{"@sqlite.org/sqlite-wasm":`^3.54.1-build1`,ajv:`^8.20.0`,fflate:`^0.8.3`,graphql:`^17.1.0`,"pdfjs-dist":`^6.5.438`,yaml:`^2.9.1`},devDependencies:{"@types/node":`^26.6.10`,typescript:`^7.0.2`,vite:`^8.3.8`,vitest:`^5.1.2`}}.version,d=l({makeWorker:()=>new Worker(new URL(new URL(`worker-qHDEHYf2.js`,import.meta.url).href,``+import.meta.url),{type:`module`}),locks:navigator.locks,channel:typeof BroadcastChannel==`function`?new BroadcastChannel(`diagram-synopsis-calls`):void 0,lockName:`diagram-synopsis-data`,version:u,replacing:[`importBackup`,`wipe`,`createEmpty`],onReplaced:()=>{v(),window.dispatchEvent(new Event(`figures:data-replaced`))}}),f=d.call,p=d.role;async function m(e,t,n={}){let r=Array.isArray(n.query)?n.query:Object.entries(n.query??{}).flatMap(([e,t])=>(Array.isArray(t)?t:[t]).map(t=>[e,String(t)])),i;if(n.form){let e={},t=[];for(let[r,i]of n.form.entries())typeof i==`string`?e[r]=i:t.push({field:r,name:i.name,data:new Uint8Array(await i.arrayBuffer())});i={fields:e,files:t}}return f(`request`,{method:e,path:t,query:r,json:n.json,form:i})}async function h(e,t,n,r){let i=new URL(t,`http://local/`),a=await m(e,i.pathname,{query:[...i.searchParams.entries()],json:n,form:r});if(a.status>=400){let e=a.json?.detail;throw Error(typeof e==`string`?e:JSON.stringify(e??a.status))}return a}var g=new Map;function _(e,t={}){let n=[];t.max&&n.push([`max`,String(t.max)]),t.rot&&n.push([`rot`,String(t.rot)]),t.tilt&&n.push([`tilt`,String(t.tilt)]);let r=`${e}?${n.map(e=>e.join(`=`)).join(`&`)}`;return g.has(r)||g.set(r,m(`GET`,`/api/synopsis/images/${e}`,{query:n}).then(t=>{if(t.status!==200||!t.bytes)throw g.delete(r),Error(t.json?.detail??`image ${e}: ${t.status}`);return URL.createObjectURL(new Blob([t.bytes],{type:t.contentType}))})),g.get(r)}function v(){for(let e of g.values())e.then(e=>URL.revokeObjectURL(e),()=>{});g.clear()}var y=`https://timeipert.github.io/diagram-synopsis-web/`;function b(e){return/Edg\//.test(e)?`edge`:/Firefox\//.test(e)?`firefox`:/Chrome\/|Chromium\/|CriOS\//.test(e)?`chrome`:/Safari\//.test(e)?`safari`:`other`}function x(){return{browser:b(navigator.userAgent),secure:globalThis.isSecureContext!==!1,hasStorage:typeof navigator.storage?.getDirectory==`function`}}var S=e=>String(e?.name??``),C=e=>String(e?.message??e??``);function w(e){let t=typeof location<`u`&&location.host?location.host:`timeipert.github.io`;switch(e){case`firefox`:return[`Kein privates Fenster verwenden (erkennbar an der violetten Maske oben rechts): die Adresse in einem normalen Fenster öffnen.`,`In Firefox: Einstellungen → Datenschutz & Sicherheit → Chronik: „Firefox wird eine Chronik anlegen“ wählen. Bei „niemals anlegen“ ist jedes Fenster privat.`,`Ebenda unter „Cookies und Website-Daten“ → „Ausnahmen verwalten …“ die Adresse ${t} eintragen und „Erlauben“ wählen.`];case`safari`:return[`Kein privates Fenster verwenden (dunkle Adressleiste): die Adresse in einem normalen Fenster öffnen.`,`In Safari: Einstellungen → Datenschutz → „Alle Cookies blockieren“ ausschalten.`];case`chrome`:case`edge`:return[`Kein ${e===`edge`?`InPrivate`:`Inkognito`}-Fenster verwenden: die Adresse in einem normalen Fenster öffnen.`,`Auf das Symbol links neben der Adresse klicken → Website-Einstellungen → „Cookies und Websitedaten“ (bzw. „Cookies“) für ${t} zulassen.`];default:return[`Kein privates Fenster verwenden.`,`Cookies und Website-Daten für ${t} in den Einstellungen des Browsers erlauben.`]}}function T(e,t){let n=S(e),r=C(e),i=`Danach die Seite neu laden.`;return t.secure?!t.hasStorage||n===`TypeError`&&/getDirectory|storage/.test(r)||n===`WorkerError`?{title:`Dieser Browser kann das Programm nicht ausführen.`,cause:`Das Programm braucht einen aktuellen Browser, der Daten in seinem eigenen Speicher ablegen kann (Firefox ab Version 114, Chrome oder Edge ab Version 109, Safari ab Version 16.4).`,steps:[`Den Browser auf die neueste Version bringen, oder die Adresse in einem aktuellen Firefox, Chrome, Edge oder Safari öffnen.`,i],known:!0}:n===`SecurityError`||/security error|insecure|not allowed by the user agent/i.test(r)?{title:`Der Browser erlaubt dieser Seite nicht, Daten zu speichern.`,cause:`Das Programm legt seine Daten im Browser ab, nicht auf einem Server. Das verbietet der Browser in einem privaten Fenster, wenn Cookies und Website-Daten für diese Adresse blockiert sind, oder wenn der Link in der Vorschau eines Mail- oder Chatprogramms geöffnet wurde.`,steps:[...w(t.browser),`Den Link nicht in der Vorschau eines Mail- oder Chatprogramms öffnen, sondern die Adresse in den Browser kopieren.`,i],known:!0}:n===`OtherVersion`?{title:`Das Programm ist in einem anderen Tab in einer anderen Version geöffnet.`,cause:`Nach einer neuen Version des Programms können Tabs der alten und der neuen Version nicht zugleich mit den Daten arbeiten. `+r,steps:[`Alle anderen Tabs und Fenster mit dieser Adresse schließen.`,i],known:!0}:n===`LeaderSilent`?{title:`Ein anderer Tab mit dem Programm antwortet nicht.`,cause:`Alle Tabs arbeiten über den Tab, der das Programm zuerst geöffnet hat. Dieser Tab reagiert gerade nicht, zum Beispiel weil der Browser ihn ruhen lässt.`,steps:[`Den anderen Tab mit dieser Adresse in den Vordergrund holen oder schließen.`,i],known:!0}:n===`QuotaExceededError`||/quota/i.test(r)?{title:`Der Speicher ist voll.`,cause:`Der Browser gibt dieser Seite keinen weiteren Platz, meist weil auf dem Rechner kaum noch Speicher frei ist.`,steps:[`Auf dem Rechner Platz schaffen (Dateien löschen, Papierkorb leeren).`,i],known:!0}:n===`NoModificationAllowedError`||n===`InvalidStateError`||/access handle|locked|busy|in use/i.test(r)?{title:`Das Programm ist schon in einem anderen Tab oder Fenster geöffnet.`,cause:`In diesem Browser können die Daten nur von einem Tab zugleich benutzt werden (aktuelle Browser teilen sie zwischen den Tabs).`,steps:[`Die anderen Tabs und Fenster mit dieser Adresse schließen.`,i],known:!0}:{title:`Das Programm konnte nicht starten.`,cause:`Der Grund ist nicht bekannt.`,steps:[i,`Einen anderen Browser versuchen (Firefox, Chrome, Edge oder Safari in einem normalen Fenster).`,`Hilft das nicht, die technische Meldung unten kopieren und an die betreuende Person schicken.`],known:!1}:{title:`Die Seite wurde nicht über eine sichere Adresse geöffnet.`,cause:`Der Browser gibt den Speicher nur Seiten, die über https (oder auf dem eigenen Rechner über localhost) geöffnet werden, nicht einer gespeicherten Datei.`,steps:[`Die Adresse ${y} im Browser öffnen.`],known:!0}}var E=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]);function D(e){let t=S(e),n=C(e),r=typeof navigator<`u`?` · ${navigator.userAgent}`:``;return`${t&&!n.startsWith(t)?t+`: `:``}${n}${r}`}function O(e,t=x(),n=!0){let r=T(e,t);return`<div class="card start-error">
    <h1>${E(r.title)}</h1>
    <p>${E(r.cause)}</p>
    <p><strong>Was hilft:</strong></p>
    <ol>${r.steps.map(e=>`<li>${E(e)}</li>`).join(``)}</ol>
    ${n?`<p class="muted">Zur Backup-Datei (Zip): Sie wird nicht entpackt und nicht vorher geöffnet. Sobald das Programm startet, auf der Seite <em>Daten</em> unter „Backup laden“ die Zip-Datei auswählen.</p>`:``}
    <p><button type="button" class="primary" data-reload>Seite neu laden</button> <button type="button" data-copy>Technische Meldung kopieren</button></p>
    <p class="muted small">Technische Meldung: <code>${E(D(e))}</code></p>
  </div>`}function k(e,t){console.error(t),document.body.classList.add(`start-failed`),e.innerHTML=O(t),e.querySelector(`[data-reload]`)?.addEventListener(`click`,()=>location.reload()),e.querySelector(`[data-copy]`)?.addEventListener(`click`,async e=>{let n=e.currentTarget;try{await navigator.clipboard.writeText(D(t)),n.textContent=`Kopiert`}catch{n.textContent=`Kopieren nicht möglich: bitte die Zeile unten markieren`}})}function A(e,t=x()){let n=T(e,t);return n.known?`${n.title} ${n.steps.join(` `)}`:C(e)}export{v as a,p as c,t as d,e as f,f as i,r as l,k as n,_ as o,m as r,h as s,A as t,n as u};