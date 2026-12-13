/* ==========================================================================
   openPH — small Markdown renderer for uploaded notes
   Global: window.OpenPHMarkdown.render(text) -> HTML string

   Everything from the file is escaped first; the renderer only ever emits its
   own tags. Raw HTML in the file is shown as text, links are limited to
   http(s)/mailto, images to http(s). Supports: headings (ATX + setext),
   paragraphs, bold/italic/strike, inline code, fenced code, block quotes,
   nested lists, task lists, GFM tables, horizontal rules, links, images,
   autolinks, TeX math ($…$ inline, $$…$$ display). YAML front matter
   (Obsidian) is dropped.

   Math is emitted as escaped TeX inside .md-math elements; typeset(root)
   loads the vendored KaTeX only when a page actually has math, and renders
   with trust off, so \href / \htmlClass and friends stay disabled.
   ========================================================================== */

(function () {
  "use strict";

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
  const MAX_DEPTH = 12;
  const MAX_EMPHASIS = 20000;
  const MAX_TEX = 2000; // longest TeX span we hand to KaTeX
  const mathHTML = (tex, display) =>
    `<span class="md-math${display ? " md-math-display" : ""}">${esc(tex.trim())}</span>`; // skip emphasis on giant paragraphs so a hostile file can't freeze the tab

  const LIST_RE = /^( {0,3})([-*+]|\d{1,9}[.)])( +|$)(.*)$/;
  const FENCE_RE = /^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
  const HEADING_RE = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
  const HR_RE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
  const QUOTE_RE = /^ {0,3}> ?/;
  const TABLE_SEP_RE = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

  const blank = (l) => /^\s*$/.test(l);
  const lead = (l) => l.match(/^ */)[0].length;

  function safeUrl(u, img) {
    u = String(u || "").trim();
    if (/^https?:\/\/\S+$/i.test(u)) return u;
    if (!img && /^mailto:\S+$/i.test(u)) return u;
    return "";
  }

  /* ---------- Inline ---------- */
  // ctx.slots holds finished HTML pieces; text carries \u0001N\u0002 placeholders until the end.
  function inline(src, ctx, depth) {
    const put = (html) => "\u0001" + (ctx.slots.push(html) - 1) + "\u0002";
    let s = src;

    s = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (m, ticks, code) =>
      put("<code>" + esc(code.replace(/^ ([\s\S]*) $/, "$1")) + "</code>"));
    // Math before line breaks, escapes and emphasis: TeX is full of \, _ and *.
    s = s.replace(/\\\$/g, () => put("$"));
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, (m, tex) => tex.length > MAX_TEX ? m : put(mathHTML(tex, true)));
    s = s.replace(/\$(?=[^\s$])((?:\\[\s\S]|[^\\$])+?)\$(?!\d)/g, (m, tex) =>
      /\s$/.test(tex) || tex.length > MAX_TEX ? m : put(mathHTML(tex, false)));
    s = s.replace(/(?: {2,}|\\)\n/g, () => put("<br>"));
    s = s.replace(/\\([\\`*_{}[\]()#+\-.!|~<>$])/g, (m, c) => put(esc(c)));

    s = s.replace(/!\[([^\]\n]*)\]\(\s*<?([^\s)>]*)>?(?:\s+["']([^"'\n]*)["'])?\s*\)/g, (m, alt, url, title) => {
      const u = safeUrl(url, true);
      if (!u) return put(esc(alt));
      return put(`<img src="${esc(u)}" alt="${esc(alt)}"${title ? ` title="${esc(title)}"` : ""} loading="lazy" referrerpolicy="no-referrer">`);
    });
    s = s.replace(/\[((?:[^[\]\n]|\[[^[\]\n]*\])*)\]\(\s*<?([^\s)>]*)>?(?:\s+["']([^"'\n]*)["'])?\s*\)/g, (m, text, url, title) => {
      const inner = depth < MAX_DEPTH ? inline(text, ctx, depth + 1) : esc(text);
      const u = safeUrl(url, false);
      if (!u) return put(inner);
      return put(`<a href="${esc(u)}"${title ? ` title="${esc(title)}"` : ""} target="_blank" rel="noopener noreferrer nofollow">${inner}</a>`);
    });
    const autolink = (u) => put(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(u)}</a>`);
    s = s.replace(/<(https?:\/\/[^\s<>\u0001\u0002]+)>/gi, (m, u) => autolink(u));
    s = s.replace(/(^|[^\w/"'=])(https?:\/\/[^\s<>\u0001\u0002]*[^\s<>\u0001\u0002.,;:!?)\]'"，。；：！？）】」])/gi,
      (m, pre, u) => pre + autolink(u));

    s = esc(s);
    if (s.length <= MAX_EMPHASIS) {
      s = s.replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/(^|[^\w])__(?=\S)([^\n]*?\S)__(?!\w)/g, "$1<strong>$2</strong>");
      s = s.replace(/~~(?=\S)([^\n]*?\S)~~/g, "<del>$1</del>");
      s = s.replace(/\*(?=[^\s*])([^\n*]*?[^\s*])\*/g, "<em>$1</em>");
      s = s.replace(/\*(?=[^\s*])([^\s*])\*/g, "<em>$1</em>");
      s = s.replace(/(^|[^\w])_(?=[^\s_])([^\n_]*?[^\s_]|[^\s_])_(?!\w)/g, "$1<em>$2</em>");
    }
    return s;
  }

  function restore(html, ctx) {
    let out = html;
    for (let n = 0; n < 50 && out.indexOf("\u0001") >= 0; n++) {
      out = out.replace(/\u0001(\d+)\u0002/g, (m, i) => ctx.slots[+i] || "");
    }
    return out.replace(/[\u0001\u0002]/g, "");
  }

  /* ---------- Blocks ---------- */
  function startsBlock(l) {
    return FENCE_RE.test(l) || HEADING_RE.test(l) || HR_RE.test(l) || QUOTE_RE.test(l);
  }

  function splitRow(line) {
    let s = line.trim().replace(/\\\|/g, "\u0003");
    if (s.startsWith("|")) s = s.slice(1);
    if (s.endsWith("|")) s = s.slice(0, -1);
    return s.split("|").map((c) => c.replace(/\u0003/g, "|").trim());
  }

  function table(lines, i, ctx, depth) {
    const head = splitRow(lines[i]);
    const align = splitRow(lines[i + 1]).map((c) => {
      const l = c.startsWith(":"), r = c.endsWith(":");
      return l && r ? "center" : r ? "right" : l ? "left" : "";
    });
    const cell = (tag, text, k) => `<${tag}${align[k] ? ` style="text-align:${align[k]}"` : ""}>${inline(text, ctx, depth)}</${tag}>`;
    let html = "<div class=\"md-table\"><table><thead><tr>" + head.map((c, k) => cell("th", c, k)).join("") + "</tr></thead><tbody>";
    i += 2;
    while (i < lines.length && !blank(lines[i]) && lines[i].indexOf("|") >= 0) {
      const row = splitRow(lines[i]);
      html += "<tr>" + head.map((_, k) => cell("td", row[k] || "", k)).join("") + "</tr>";
      i++;
    }
    return { html: html + "</tbody></table></div>", i };
  }

  function list(lines, i, ctx, depth) {
    const first = lines[i].match(LIST_RE);
    const ordered = /\d/.test(first[2]);
    const start = ordered ? parseInt(first[2], 10) : 1;
    const items = [];
    let loose = false;

    while (i < lines.length) {
      const m = lines[i].match(LIST_RE);
      if (!m || /\d/.test(m[2]) !== ordered) break;
      const markerIndent = m[1].length;
      const indent = markerIndent + m[2].length + Math.min(Math.max(m[3].length, 1), 4);
      const body = [m[4]];
      let gap = false;
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (blank(l)) {
          let j = i;
          while (j < lines.length && blank(lines[j])) j++;
          if (j < lines.length && lead(lines[j]) >= indent) {
            for (; i < j; i++) body.push("");
            gap = true;
            continue;
          }
          break;
        }
        const ld = lead(l);
        if (ld >= indent || (LIST_RE.test(l) && ld > markerIndent)) { body.push(l.slice(Math.min(ld, indent))); i++; continue; }
        if (LIST_RE.test(l) || gap || startsBlock(l)) break;
        body.push(l.trim()); // lazy continuation of the item's paragraph
        i++;
      }
      if (gap) loose = true;
      items.push(body);
      let j = i;
      while (j < lines.length && blank(lines[j])) j++;
      const next = j < lines.length ? lines[j].match(LIST_RE) : null;
      if (j > i && next && /\d/.test(next[2]) === ordered && next[1].length <= markerIndent) { loose = true; i = j; }
      else if (j > i) break;
    }

    const lis = items.map((body) => {
      let pre = "";
      const task = body[0].match(/^\[([ xX])\][ \t]+/);
      if (task) {
        body = [body[0].slice(task[0].length)].concat(body.slice(1));
        pre = `<input type="checkbox" disabled${task[1] === " " ? "" : " checked"}> `;
      }
      return `<li${task ? ' class="md-task"' : ""}>${pre}${blocks(body, ctx, depth + 1, !loose)}</li>`;
    }).join("");
    const html = ordered
      ? `<ol${start !== 1 ? ` start="${start}"` : ""}>${lis}</ol>`
      : `<ul>${lis}</ul>`;
    return { html, i };
  }

  function blocks(lines, ctx, depth, tight) {
    if (depth > MAX_DEPTH) return "<p>" + esc(lines.join("\n")) + "</p>";
    const out = [];
    let para = [];
    const flush = () => {
      if (!para.length) return;
      const body = inline(para.join("\n").trim(), ctx, depth);
      out.push(tight ? body : "<p>" + body + "</p>");
      para = [];
    };
    let i = 0;
    let m;
    while (i < lines.length) {
      const line = lines[i];
      if (blank(line)) { flush(); i++; continue; }

      if ((m = line.match(FENCE_RE))) {
        flush();
        const close = new RegExp("^ {0,3}" + (m[1][0] === "`" ? "`" : "~") + "{" + m[1].length + ",}\\s*$");
        const lang = m[2].replace(/[^\w+-]/g, "");
        const code = [];
        i++;
        while (i < lines.length && !close.test(lines[i])) code.push(lines[i++]);
        i++;
        out.push(`<pre><code${lang ? ` class="lang-${lang}"` : ""}>${esc(code.join("\n"))}</code></pre>`);
        continue;
      }
      if (/^ {0,3}\$\$/.test(line)) {
        // display math block: $$ … $$ over one or more lines
        let j = i, body = line.trim().slice(2);
        let closed = /\$\$\s*$/.test(body);
        while (!closed && j + 1 < lines.length && j - i < 60 && !blank(lines[j + 1])) {
          j++;
          body += "\n" + lines[j];
          closed = /\$\$\s*$/.test(lines[j]);
        }
        if (closed && body.length <= MAX_TEX + 4) {
          flush();
          out.push(`<div class="md-math-block">${mathHTML(body.replace(/\$\$\s*$/, ""), true)}</div>`);
          i = j + 1;
          continue;
        }
      }
      if (para.length && /^ {0,3}=+\s*$/.test(line)) {
        const text = para.join("\n").trim();
        para = [];
        out.push(`<h2>${inline(text, ctx, depth)}</h2>`);
        i++;
        continue;
      }
      if (para.length && /^ {0,3}-+\s*$/.test(line)) {
        const text = para.join("\n").trim();
        para = [];
        out.push(`<h3>${inline(text, ctx, depth)}</h3>`);
        i++;
        continue;
      }
      if ((m = line.match(HEADING_RE))) {
        flush();
        const level = Math.min(6, m[1].length + 1); // the reader's title is the page's h2
        out.push(`<h${level}>${inline(m[2] || "", ctx, depth)}</h${level}>`);
        i++;
        continue;
      }
      if (HR_RE.test(line)) { flush(); out.push("<hr>"); i++; continue; }
      if (QUOTE_RE.test(line)) {
        flush();
        const inner = [];
        while (i < lines.length && QUOTE_RE.test(lines[i])) inner.push(lines[i++].replace(QUOTE_RE, ""));
        out.push(`<blockquote>${blocks(inner, ctx, depth + 1, false)}</blockquote>`);
        continue;
      }
      if ((m = line.match(LIST_RE)) && (m[4].trim() || !para.length) &&
          (!para.length || !/\d/.test(m[2]) || parseInt(m[2], 10) === 1)) {
        flush();
        const r = list(lines, i, ctx, depth);
        out.push(r.html);
        i = r.i;
        continue;
      }
      if (!para.length && line.indexOf("|") >= 0 && i + 1 < lines.length &&
          TABLE_SEP_RE.test(lines[i + 1]) && lines[i + 1].indexOf("-") >= 0 &&
          (lines[i + 1].indexOf("|") >= 0 || splitRow(line).length > 1)) {
        const r = table(lines, i, ctx, depth);
        out.push(r.html);
        i = r.i;
        continue;
      }
      para.push(line);
      i++;
    }
    flush();
    return out.join("\n");
  }

  function render(text) {
    let src = String(text == null ? "" : text)
      .replace(/^﻿/, "")
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0003]/g, "")
      .replace(/\t/g, "    ");
    // YAML front matter
    const fm = src.match(/^---\n[\s\S]*?\n(?:---|\.\.\.)\n/);
    if (fm && fm[0].split("\n").length <= 60) src = src.slice(fm[0].length);
    const ctx = { slots: [] };
    return restore(blocks(src.split("\n"), ctx, 0, false), ctx);
  }

  /* ---------- Math typesetting (lazy KaTeX) ---------- */
  const KATEX = "/vendor/katex@0.16.11/dist/";
  let katexReady = null;
  function loadKatex() {
    if (window.katex) return Promise.resolve(window.katex);
    if (katexReady) return katexReady;
    katexReady = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = KATEX + "katex.inline.min.css";
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = KATEX + "katex.min.js";
      js.onload = () => (window.katex ? resolve(window.katex) : reject(new Error("katex")));
      js.onerror = () => { katexReady = null; reject(new Error("katex")); };
      document.head.appendChild(js);
    });
    return katexReady;
  }

  // Renders .md-math elements under root. Leaves the TeX as text if KaTeX can't load.
  function typeset(root) {
    const els = root ? Array.from(root.querySelectorAll(".md-math:not([data-typeset])")) : [];
    if (!els.length) return Promise.resolve(0);
    return loadKatex().then((katex) => {
      els.forEach((el) => {
        if (!el.isConnected) return;
        el.setAttribute("data-typeset", "");
        try {
          katex.render(el.textContent, el, {
            displayMode: el.classList.contains("md-math-display"),
            throwOnError: false, trust: false, strict: "ignore",
            maxSize: 20, maxExpand: 300, output: "htmlAndMathml"
          });
        } catch (e) { /* keep the raw TeX */ }
      });
      return els.length;
    }, () => 0);
  }

  window.OpenPHMarkdown = { render, typeset };
})();
