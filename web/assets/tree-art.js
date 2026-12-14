/* ==========================================================================
   OpenPH — the Christmas tree drawing, shared by tree.html (the public tree)
   and mytree.html (personal trees). Global: window.OpenPHTreeArt
     scenery            SVG markup for the tree, lights, pot and gifts (viewBox 0 -10 400 466)
     slots              up to 60 ornament positions [x, y], in a fixed shuffled order
     ornament(o)        one ornament: { id, color, x, y, label, mine, active, wrapped }
     paint(svg, html)   draw the scenery (and the garland above the tree) once, then (re)fill
                        only the ornament layer, so the snow and lights keep running
   ========================================================================== */

(function () {
  "use strict";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const COLOR_IDS = ["red", "gold", "blue", "coral", "cream"];

  /* ---------- Tree drawing ----------
     Four overlapping tiers (apex y, hem y, half-width at the hem), drawn bottom-up so each tier's
     scalloped hem lies over the one below. Everything is inked with the same stroke as the home covers. */
  const CX = 200;
  const TIERS = [
    [36, 138, 72],
    [82, 222, 114],
    [146, 312, 150],
    [222, 398, 182]
  ];

  const f1 = (n) => Math.round(n * 10) / 10;

  // Half-width of the foliage at height y (widest tier covering that height)
  function halfWidth(y) {
    let w = 0;
    for (const [top, hem, hw] of TIERS) {
      if (y >= top && y <= hem) w = Math.max(w, (hw * (y - top)) / (hem - top));
    }
    return w;
  }

  // A small, stable pseudo-random number in [0, 1) for a string
  function hash01(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return ((h >>> 0) % 1000) / 1000;
  }

  // Ornament slots inside the foliage, in a fixed shuffled order so new notes spread over the tree
  const SLOTS = (function () {
    const pts = [];
    let row = 0;
    for (let y = 104; y <= 384; y += 28, row++) {
      const hw = halfWidth(y) - 20;
      if (hw <= 0) continue;
      const off = row % 2 ? 16 : 0;
      for (let x = CX - Math.floor((hw + off) / 32) * 32 + off; x <= CX + hw; x += 32) {
        if (Math.abs(x - CX) <= hw) pts.push([x, y]);
      }
    }
    let seed = 20261225;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = pts.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pts[i], pts[j]] = [pts[j], pts[i]];
    }
    return pts.slice(0, 60);
  })();

  function tierPath([top, hem, hw]) {
    const n = Math.max(3, Math.round((2 * hw) / 34));
    const step = (2 * hw) / n;
    // sides bow inwards a little, like branches drooping under their own weight
    let d = `M${CX} ${top} C${f1(CX + hw * 0.28)} ${f1(top + (hem - top) * 0.42)} ${f1(CX + hw * 0.72)} ${f1(hem - (hem - top) * 0.22)} ${f1(CX + hw + 6)} ${f1(hem + 3)}`;
    for (let i = 0; i < n; i++) {
      const x0 = CX + hw - i * step + (i === 0 ? 6 : 0);
      const x1 = CX + hw - (i + 1) * step - (i === n - 1 ? 6 : 0);
      const dip = i === 0 || i === n - 1 ? 7 : 10;
      d += ` Q${f1((x0 + x1) / 2)} ${f1(hem + dip + 4)} ${f1(x1)} ${f1(hem + (i === n - 1 ? 3 : 0))}`;
    }
    d += ` C${f1(CX - hw * 0.72)} ${f1(hem - (hem - top) * 0.22)} ${f1(CX - hw * 0.28)} ${f1(top + (hem - top) * 0.42)} ${CX} ${top} Z`;
    // needle ticks just above each scallop
    let ticks = "";
    for (let i = 0; i < n; i++) {
      const mx = CX + hw - (i + 0.5) * step;
      ticks += ` M${f1(mx - 5)} ${f1(hem - 3)} q5 4 10 0`;
    }
    return { body: d, ticks };
  }

  // Points along a quadratic curve, for the string of lights
  function quadPoints(p0, c, p1, count) {
    const out = [];
    for (let i = 1; i < count; i++) {
      const u = i / count;
      const x = (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * c[0] + u * u * p1[0];
      const y = (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * c[1] + u * u * p1[1];
      out.push([f1(x), f1(y)]);
    }
    return out;
  }

  /* ---------- Snow ----------
     Two layers of flakes: small slow ones behind the tree, a few bigger, quicker ones in front of
     the branches (but under the ornaments, which are drawn after the scenery). Positions and
     timings come from a fixed seed, and negative delays start every flake mid-fall. */
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const SNOW_BACK = { cls: "snow-back", n: 44, r: [1.3, 2.4], dur: [10, 16], seed: 7 };
  const SNOW_FRONT = { cls: "snow-front", n: 14, r: [2.2, 3.4], dur: [7, 10.5], seed: 25 };
  function snow(o) {
    const rnd = seeded(o.seed);
    let flakes = "";
    for (let i = 0; i < o.n; i++) {
      const x = f1(8 + (384 * (i + rnd())) / o.n);           // spread evenly across the width
      const r = f1(o.r[0] + rnd() * (o.r[1] - o.r[0]));
      const dur = f1(o.dur[0] + rnd() * (o.dur[1] - o.dur[0]));
      const drift = f1((rnd() - 0.5) * 36);
      flakes += `<circle class="flake" cx="${x}" cy="-14" r="${r}" style="--dx:${drift}px;animation-duration:${dur}s;animation-delay:${f1(-rnd() * dur)}s"/>`;
    }
    return `<g class="tree-snow ${o.cls}" aria-hidden="true">${flakes}</g>`;
  }

  const SCENERY = (function () {
    const tiers = TIERS.slice().reverse().map((tier, i) => {
      const { body, ticks } = tierPath(tier);
      return `<path class="tree-tier tier-${TIERS.length - 1 - i}" d="${body}"/><path class="tree-ticks" d="${ticks}"/>`;
    }).join("");

    // Lights: one sagging string across each of the lower three tiers
    const LIGHT_COLORS = ["gold", "red", "cream", "blue"];
    let lights = "";
    let glows = "";
    let k = 0;
    [[1, 0.42, 0.78], [2, 0.38, 0.8], [3, 0.4, 0.82]].forEach(([ti, a, b]) => {
      const [top, hem, hw] = TIERS[ti];
      const yA = top + (hem - top) * a;
      const yB = top + (hem - top) * b;
      const p0 = [CX - halfWidth(yA) + 8, yA];
      const p1 = [CX + halfWidth(yB) - 8, yB];
      const c = [CX - hw * 0.05, Math.max(yA, yB) + 26];
      lights += `<path class="tree-wire" d="M${f1(p0[0])} ${f1(p0[1])} Q${f1(c[0])} ${f1(c[1])} ${f1(p1[0])} ${f1(p1[1])}"/>`;
      // A wave runs along each string: each bulb lags the one before it
      quadPoints(p0, c, p1, 9).forEach(([x, y], j) => {
        const col = LIGHT_COLORS[k % 4];
        const delay = `animation-delay:${f1(-(ti * 0.5 + j * 0.22))}s`;
        glows += `<circle class="tree-glow" cx="${x}" cy="${y}" r="13" fill="url(#xm-glow-${col})" style="${delay}"/>`;
        lights += `<circle class="tree-light light-${col}" cx="${x}" cy="${y}" r="3.4" style="${delay}"/>`;
        k++;
      });
    });

    const sparkle = (x, y, r, i) => `<path class="tree-sparkle" style="transform-origin:${x}px ${y}px;animation-delay:${-i * 0.9}s" d="M${x} ${y - r} L${x} ${y + r} M${x - r} ${y} L${x + r} ${y} M${f1(x - r * 0.55)} ${f1(y - r * 0.55)} L${f1(x + r * 0.55)} ${f1(y + r * 0.55)} M${f1(x - r * 0.55)} ${f1(y + r * 0.55)} L${f1(x + r * 0.55)} ${f1(y - r * 0.55)}"/>`;

    const glowDefs = LIGHT_COLORS.map((col) => `
      <radialGradient id="xm-glow-${col}"><stop offset="0.2" style="stop-color:var(--xm-${col});stop-opacity:0.95"/><stop offset="0.45" style="stop-color:var(--xm-${col});stop-opacity:0.45"/><stop offset="1" style="stop-color:var(--xm-${col});stop-opacity:0"/></radialGradient>`).join("");

    return `
      <defs>${glowDefs}</defs>
      ${snow(SNOW_BACK)}
      <g class="tree-sparkles">${sparkle(66, 92, 6, 0)}${sparkle(338, 70, 5, 1)}${sparkle(352, 196, 4, 2)}${sparkle(44, 236, 4, 3)}${sparkle(312, 128, 3, 4)}</g>
      <line class="tree-ground" x1="24" y1="446" x2="376" y2="446"/>
      <rect class="tree-trunk" x="186" y="396" width="28" height="18"/>
      <g class="tree-pot">
        <path class="pot-body" d="M168 420 L232 420 L225 446 L175 446 Z"/>
        <rect class="pot-rim" x="162" y="408" width="76" height="13" rx="2"/>
      </g>
      <g class="tree-gift gift-a">
        <rect x="58" y="406" width="54" height="40" rx="2"/><rect class="gift-lid" x="54" y="398" width="62" height="12" rx="2"/>
        <path class="gift-ribbon" d="M85 398 V446"/><path class="gift-bow" d="M85 398 C74 384 66 394 85 398 C104 394 96 384 85 398 Z"/>
      </g>
      <g class="tree-gift gift-b">
        <rect x="112" y="424" width="34" height="22" rx="2"/><path class="gift-ribbon" d="M112 434 H146 M129 424 V446"/>
      </g>
      <g class="tree-gift gift-c">
        <rect x="282" y="414" width="48" height="32" rx="2"/><rect class="gift-lid" x="278" y="407" width="56" height="10" rx="2"/>
        <path class="gift-ribbon" d="M306 407 V446"/><path class="gift-bow" d="M306 407 C297 395 290 403 306 407 C322 403 315 395 306 407 Z"/>
      </g>
      ${tiers}
      <g class="tree-lights"><g class="tree-glows">${glows}</g>${lights}</g>
      <g class="tree-top">
        <path class="star-rays" d="M200 4 V-2 M222 16 L228 12 M178 16 L172 12 M226 38 L232 40 M174 38 L168 40"/>
        <path class="tree-star" d="M200 9 L206.2 22.4 L220.8 24 L210 34 L213 48.4 L200 41.2 L187 48.4 L190 34 L179.2 24 L193.8 22.4 Z"/>
      </g>
      ${snow(SNOW_FRONT)}`;
  })();


  // wrapped: a sealed ornament (personal trees before 25 Dec) — a ribbon cross instead of a shine
  function ornament(o) {
    const { id, x, y } = o;
    const c = COLOR_IDS.indexOf(o.color) >= 0 ? o.color : "red";
    const h = hash01(id);
    const r = f1(9.5 + h * 2);           // a little size variety
    const drop = Math.round(8 + h * 8);   // hook length: some hang lower than others
    const by = y + drop - 8;              // ball centre
    const striped = !o.wrapped && h > 0.62;
    return `
      <g class="orn orn-${c}${o.mine ? " is-mine" : ""}${o.active ? " is-active" : ""}${o.wrapped ? " is-wrapped" : ""}" data-note="${esc(id)}"${o.label ? ` tabindex="0" role="button" aria-label="${esc(o.label)}"` : ""} style="transform-origin:${x}px ${y - 10}px">
        <path class="orn-string" d="M${x} ${y - 10} V${f1(by - r - 3)}"/>
        <rect class="orn-cap" x="${f1(x - 3.5)}" y="${f1(by - r - 4)}" width="7" height="5" rx="1"/>
        ${o.mine ? `<circle class="orn-ring" cx="${x}" cy="${by}" r="${f1(r + 4.5)}"/>` : ""}
        <circle class="orn-ball" cx="${x}" cy="${by}" r="${r}"/>
        ${striped ? `<path class="orn-band" d="M${f1(x - r + 1)} ${f1(by + 1)} Q${x} ${f1(by + 5)} ${f1(x + r - 1)} ${f1(by + 1)}"/>` : ""}
        ${o.wrapped
          ? `<path class="orn-tie" d="M${f1(x - r)} ${by} H${f1(x + r)} M${x} ${f1(by - r)} V${f1(by + r)}"/>`
          : `<path class="orn-shine" d="M${f1(x - r * 0.55)} ${f1(by - r * 0.1)} A${f1(r * 0.6)} ${f1(r * 0.6)} 0 0 1 ${f1(x - r * 0.05)} ${f1(by - r * 0.62)}"/>`}
      </g>`;
  }

  /* ---------- Garland of lights strung above the tree ----------
     Its own SVG (viewBox 0 -4 460 50) placed before the tree: four swags hung from five bows,
     the middle bow just above the star. Bulbs hang below the wire and pulse in a wave like the
     tree's lights; the glow gradients come from the tree's own <defs>. */
  const GARLAND = (function () {
    const HOOKS = [6, 118, 230, 342, 454];
    const HY = 8, SAG = 22;
    const COLS = ["red", "gold", "blue", "cream"];
    let wire = `M${HOOKS[0]} ${HY}`;
    let bulbs = "";
    let glows = "";
    let k = 0;
    for (let i = 0; i < HOOKS.length - 1; i++) {
      const a = HOOKS[i], b = HOOKS[i + 1], c = (a + b) / 2;
      wire += ` Q${c} ${HY + SAG * 2} ${b} ${HY}`;
      const n = 6;
      for (let j = 1; j < n; j++) {
        const u = j / n;
        const x = f1((1 - u) * (1 - u) * a + 2 * (1 - u) * u * c + u * u * b);
        const y = f1(HY + 2 * (1 - u) * u * SAG * 2);
        const col = COLS[k % 4];
        const delay = `animation-delay:${f1(-k * 0.2)}s`;
        glows += `<circle class="tree-glow" cx="${x}" cy="${f1(y + 7)}" r="12" fill="url(#xm-glow-${col})" style="${delay}"/>`;
        bulbs += `<rect class="garland-cap" x="${f1(x - 2.2)}" y="${f1(y - 0.5)}" width="4.4" height="4" rx="0.8"/>`
          + `<ellipse class="tree-light light-${col}" cx="${x}" cy="${f1(y + 7.5)}" rx="3.6" ry="4.8" style="${delay}"/>`;
        k++;
      }
    }
    const bow = (x) => `<path class="garland-bow" d="M${x} ${HY} C${x - 9} ${HY - 7} ${x - 11} ${HY + 4} ${x} ${HY} C${x + 11} ${HY + 4} ${x + 9} ${HY - 7} ${x} ${HY} Z M${x} ${HY} L${x - 4} ${HY + 9} M${x} ${HY} L${x + 4} ${HY + 9}"/>`;
    return `<svg class="tree-garland" viewBox="0 -4 460 50" aria-hidden="true">
      <path class="garland-wire" d="${wire}"/>
      <g class="tree-glows">${glows}</g>${bulbs}${HOOKS.map(bow).join("")}
    </svg>`;
  })();

  function paint(svg, html) {
    if (!svg.parentNode.querySelector(".tree-garland")) svg.insertAdjacentHTML("beforebegin", GARLAND);
    if (!svg.querySelector(".tree-ornaments")) svg.innerHTML = SCENERY + `<g class="tree-ornaments"></g>`;
    svg.querySelector(".tree-ornaments").innerHTML = html;
  }

  window.OpenPHTreeArt = { scenery: SCENERY, slots: SLOTS, ornament, paint };
})();
