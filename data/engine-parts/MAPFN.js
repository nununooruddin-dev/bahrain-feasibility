/* ================= MAP ================= */
function lensColor(score, min, max){
  const t = max > min ? (score - min) / (max - min) : 0.5;
  const step = Math.min(4, Math.floor(t * 5));
  return `var(--seq${step + 1})`;
}

/* Greedy label placement: first candidate offset that collides with nothing wins. */
function placeLabels(labelSet){
  AREAS.forEach(a => { delete a.lbl; });
  const placed = [];
  const est = n => n.length * 5.4 + 3;
  const CAND = [
    {anchor:"start", dx:8,  dy:3.5},
    {anchor:"end",   dx:-8, dy:3.5},
    {anchor:"start", dx:7,  dy:-6},
    {anchor:"end",   dx:-7, dy:-6},
    {anchor:"start", dx:7,  dy:12},
    {anchor:"end",   dx:-7, dy:12},
    {anchor:"middle",dx:0,  dy:-10},
    {anchor:"middle",dx:0,  dy:15},
    /* far offsets — rendered with a leader line back to the dot */
    {anchor:"start", dx:18, dy:-14, lead:true},
    {anchor:"end",   dx:-18, dy:-14, lead:true},
    {anchor:"start", dx:18, dy:20, lead:true},
    {anchor:"end",   dx:-18, dy:20, lead:true},
    {anchor:"middle",dx:0,  dy:-24, lead:true},
    {anchor:"middle",dx:0,  dy:28, lead:true},
    {anchor:"start", dx:30, dy:3.5, lead:true},
    {anchor:"end",   dx:-30, dy:3.5, lead:true},
    {anchor:"start", dx:34, dy:-24, lead:true},
    {anchor:"end",   dx:-34, dy:-24, lead:true},
    {anchor:"start", dx:34, dy:28, lead:true},
    {anchor:"end",   dx:-34, dy:28, lead:true},
    {anchor:"middle",dx:0,  dy:-38, lead:true},
    {anchor:"middle",dx:0,  dy:42, lead:true},
  ];
  const overlaps = (b, c) => !(b[2] < c[0] || b[0] > c[2] || b[3] < c[1] || b[1] > c[3]);
  labelSet.forEach(ar => {
    const w = est(ar.name);
    let pick = null, box = null;
    const cands = ar.lp ? [ar.lp, ...CAND] : CAND;
    for (const c of cands) {
      const tx = ar.x + c.dx, ty = ar.y + c.dy;
      const x1 = c.anchor === "start" ? tx : c.anchor === "end" ? tx - w : tx - w/2;
      const b = [x1, ty - 8.5, x1 + w, ty + 2];
      if (b[0] < 3 || b[2] > MAPW - 3 || b[1] < 3 || b[3] > MAPH - 3) continue;
      if (placed.some(p => overlaps(b, p))) continue;
      if (AREAS.some(o => o !== ar && overlaps(b, [o.x - 6, o.y - 6, o.x + 6, o.y + 6]))) continue;
      pick = {anchor: c.anchor, tx, ty, lead: !!c.lead}; box = b; break;
    }
    if (!pick) { const tx = ar.x + 8, ty = ar.y + 3.5; pick = {anchor:"start", tx, ty}; box = [tx, ty - 8.5, tx + w, ty + 2]; }
    placed.push(box);
    ar.lbl = pick;
  });
}

function buildMap(){
  placeLabels(AREAS.filter(a => !a.minor || a.id === state.areaId));
  let lensU = null, lensMin = 0, lensMax = 100;
  if (state.lens) {
    lensU = USES.find(u => u.id === state.lens);
    const ss = AREAS.map(a => useScore(a, lensU));
    lensMin = Math.min(...ss); lensMax = Math.max(...ss);
  }

  const land = COAST_POLYS.map(p =>
    `<path fill="var(--land)" stroke="var(--land-line)" stroke-width="1.1" stroke-linejoin="round" d="${polyPath(p)}"/>`).join("");

  const nodes = AREAS.map(a => {
    const isSel = a.id === state.areaId;
    const isMinor = a.minor && !isSel;
    let dotFill = "", r = isSel ? 5.5 : isMinor ? 2.7 : 3.8;
    if (lensU) {
      const s = useScore(a, lensU);
      dotFill = `style="fill:${lensColor(s, lensMin, lensMax)}"`;
      r = isSel ? 6.5 : isMinor ? 4 : 4.8;
    }
    const L = a.lbl;
    let leader = "";
    if (L && L.lead) {
      const ex = L.anchor === "start" ? L.tx - 2 : L.anchor === "end" ? L.tx + 2 : L.tx;
      const ey = L.ty - 3;
      const dx = ex - a.x, dy = ey - a.y, len = Math.hypot(dx, dy) || 1;
      const sx = a.x + dx/len * (r + 2), sy = a.y + dy/len * (r + 2);
      leader = `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex}" y2="${ey}" stroke="var(--muted)" stroke-width="0.8" opacity="0.75"/>`;
    }
    return `<g class="district ${isSel ? "sel" : ""}${isMinor ? " minor" : ""}" data-id="${a.id}" tabindex="0" role="button" aria-label="${a.name}">
      <circle cx="${a.x}" cy="${a.y}" r="13" fill="transparent"></circle>
      ${isSel ? `<circle class="ring" cx="${a.x}" cy="${a.y}" r="${r + 3.5}"></circle>` : ""}
      ${leader}
      <circle class="dot" cx="${a.x}" cy="${a.y}" r="${r}" ${dotFill}></circle>
      ${L ? `<text x="${L.tx}" y="${L.ty}" text-anchor="${L.anchor}">${a.name}</text>` : ""}
    </g>`;
  }).join("");

  const cwA = PX(50.449, 26.157), cwB = PX(50.412, 26.152), cwC = PX(50.373, 26.148);
  const scale5 = 5 * (PXLAT / 110.9);
  const sb = [64, MAPH - 22];
  const gulf = PX(50.40, 26.295), south = PX(50.55, 25.935);

  return `
  <svg viewBox="0 0 ${MAPW} ${MAPH}" aria-label="Map of Bahrain with selectable districts">
    <defs>
      <radialGradient id="seaGrad" cx="42%" cy="28%" r="85%">
        <stop offset="0%" stop-color="var(--sea)"/>
        <stop offset="100%" stop-color="var(--sea-deep)"/>
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="${MAPW}" height="${MAPH}" fill="url(#seaGrad)"/>
    <path fill="none" stroke="var(--land-line)" stroke-width="2.2" stroke-dasharray="6 4" stroke-linecap="round"
      d="M${cwA[0]},${cwA[1]} L${cwB[0]},${cwB[1]} L${cwC[0]},${cwC[1]} L0,${cwC[1] + 6}"/>
    ${land}
    <text class="geo-label" x="${gulf[0]}" y="${gulf[1]}">Gulf of Bahrain</text>
    <text class="geo-label" x="${south[0]}" y="${south[1]}" text-anchor="middle">Southern Governorate</text>
    <text class="geo-label" x="6" y="${cwC[1] + 46}">King Fahd Causeway</text>
    <text class="geo-label" x="6" y="${cwC[1] + 58}">to Saudi Arabia</text>
    <text class="geo-label" x="${MAPW - 8}" y="${MAPH - 12}" text-anchor="end">Hawar Islands ≈ 40 km SE (not shown)</text>
    <g stroke="var(--muted)" stroke-width="1.4" fill="none">
      <line x1="${sb[0]}" y1="${sb[1]}" x2="${sb[0] + scale5}" y2="${sb[1]}"/>
      <line x1="${sb[0]}" y1="${sb[1]-4}" x2="${sb[0]}" y2="${sb[1]+4}"/>
      <line x1="${sb[0] + scale5}" y1="${sb[1]-4}" x2="${sb[0] + scale5}" y2="${sb[1]+4}"/>
    </g>
    <text class="geo-label" x="${sb[0] + scale5/2}" y="${sb[1] - 7}" text-anchor="middle">5 km</text>
    <g transform="translate(${sb[0] - 28},${sb[1] - 18})" fill="var(--muted)">
      <path d="M0,14 L5,0 L10,14 L5,10 Z"/>
      <text class="geo-label" x="5" y="26" text-anchor="middle">N</text>
    </g>
    ${nodes}
  </svg>`;
}

function renderChips(){
  $("minorChips").innerHTML = AREAS.filter(a => a.minor).map(a =>
    `<button class="${a.id === state.areaId ? "on" : ""}" data-id="${a.id}">${a.name}</button>`).join("");
  $("minorChips").querySelectorAll("button").forEach(b =>
    b.addEventListener("click", () => { state.areaId = b.dataset.id; syncArea(); }));
}

function renderMap(){
  renderChips();
  $("mapholder").innerHTML = buildMap();
  const tip = $("mapTip"), card = document.querySelector(".mapcard");
  $("mapholder").querySelectorAll(".district").forEach(g => {
    const a = AREAS.find(x => x.id === g.dataset.id);
    const go = () => { state.areaId = a.id; syncArea(); };
    g.addEventListener("click", go);
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    g.addEventListener("mousemove", e => {
      const best = USES.map(u => ({u, s: useScore(a, u)})).sort((x,y) => y.s - x.s)[0];
      const lensU = state.lens ? USES.find(u => u.id === state.lens) : null;
      tip.innerHTML = `<span class="t">${a.name}</span><br><span class="s">${lensU
        ? lensU.label + " score: " + useScore(a, lensU)
        : "best fit: " + best.u.label + " · " + best.s}</span>`;
      const r = card.getBoundingClientRect();
      tip.style.left = Math.min(r.width - 150, e.clientX - r.left + 14) + "px";
      tip.style.top  = (e.clientY - r.top - 14) + "px";
      tip.style.opacity = 1;
    });
    g.addEventListener("mouseleave", () => tip.style.opacity = 0);
  });
}
