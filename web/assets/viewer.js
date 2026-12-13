/* ==========================================================================
   openPH — centered reader window (PDF / image / link / interactive HTML / notes)
   One instance per page, created on first use. Global: window.OpenPHViewer

   OpenPHViewer.open({
     title, tags: [string], meta: html,          // header
     kind: "pdf" | "image" | "link" | "html" | "markdown" | "doc",
     src,                                         // pdf / image file URL
     url,                                         // link target
     loadHtml: () => Promise<string>,             // html: fetched text, shown in a sandbox
     loadText: () => Promise<string>,             // markdown: fetched text, rendered by OpenPHMarkdown
     docHTML,                                     // doc: trusted, already-escaped markup
     newTab,                                      // URL for "open in new tab" (omit to hide)
     actions: [{ label, cls, onClick }],          // buttons in the top bar
     onClose
   })
   OpenPHViewer.setActions(actions) · close() · isOpen()
   ========================================================================== */

(function () {
  "use strict";

  let root = null;
  let current = null;
  let lastFocus = null;
  let token = 0;

  const t = (zh, en) => (window.OpenPH ? window.OpenPH.t(zh, en) : zh);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeHref = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "#");

  const ICON_NEWTAB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M10 14L20 4"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>';
  const ICON_EXPAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h5v5"/><path d="M20 4l-6 6"/><path d="M9 20H4v-5"/><path d="M4 20l6-6"/></svg>';
  const ICON_SHRINK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10h-6V4"/><path d="M14 10l6-6"/><path d="M4 14h6v6"/><path d="M10 14l-6 6"/></svg>';
  const ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function ensure() {
    if (root && document.body.contains(root)) return root;
    root = document.createElement("div");
    root.className = "viewer-backdrop";
    root.id = "openph-viewer";
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = `
      <div class="viewer" role="dialog" aria-modal="true" aria-labelledby="viewer-title">
        <header class="viewer-bar">
          <div class="viewer-head">
            <div class="viewer-tags"></div>
            <h2 class="viewer-title" id="viewer-title"></h2>
            <div class="viewer-meta"></div>
          </div>
          <div class="viewer-actions">
            <div class="viewer-custom"></div>
            <a class="viewer-icon" data-viewer-newtab target="_blank" rel="noopener noreferrer"></a>
            <button type="button" class="viewer-icon" data-viewer-expand></button>
            <button type="button" class="viewer-icon" data-viewer-close></button>
          </div>
        </header>
        <div class="viewer-body"></div>
      </div>`;
    document.body.appendChild(root);

    root.addEventListener("click", (e) => { if (e.target === root) close(); });
    root.querySelector("[data-viewer-close]").addEventListener("click", close);
    root.querySelector("[data-viewer-expand]").addEventListener("click", () => {
      root.classList.toggle("is-max");
      syncIcons();
    });
    return root;
  }

  function syncIcons() {
    const max = root.classList.contains("is-max");
    const ex = root.querySelector("[data-viewer-expand]");
    ex.innerHTML = max ? ICON_SHRINK : ICON_EXPAND;
    ex.title = max ? t("还原", "Restore") : t("铺满", "Fill screen");
    ex.setAttribute("aria-label", ex.title);
    const nt = root.querySelector("[data-viewer-newtab]");
    nt.innerHTML = ICON_NEWTAB;
    nt.title = t("在新标签页打开", "Open in new tab");
    nt.setAttribute("aria-label", nt.title);
    const cl = root.querySelector("[data-viewer-close]");
    cl.innerHTML = ICON_CLOSE;
    cl.title = t("关闭（Esc）", "Close (Esc)");
    cl.setAttribute("aria-label", cl.title);
  }

  function bodyHTML(o) {
    switch (o.kind) {
      case "pdf":
        return `<iframe class="viewer-frame" title="${esc(o.title)}" src="${esc(o.src)}"></iframe>`;
      case "image":
        return `<div class="viewer-image"><img src="${esc(o.src)}" alt="${esc(o.title)}"></div>`;
      case "link":
        return `<div class="viewer-link">
            <p class="viewer-link-label">${esc(t("外部链接", "External link"))}</p>
            <p class="viewer-link-url">${esc(o.url)}</p>
            <a class="btn btn-primary" href="${esc(safeHref(o.url))}" target="_blank" rel="noopener noreferrer">${esc(t("打开链接 ↗", "Open link ↗"))}</a>
          </div>`;
      case "markdown":
        return `<article class="viewer-md" data-viewer-md><p class="viewer-loading">${esc(t("加载中…", "Loading…"))}</p></article>`;
      case "html":
        return `<div class="viewer-html" data-viewer-html><p class="viewer-loading">${esc(t("加载中…", "Loading…"))}</p></div>`;
      default:
        return `<article class="viewer-doc">${o.docHTML || ""}</article>`;
    }
  }

  // Uploaded HTML often pulls KaTeX / Marked from a public CDN. The site's CSP blocks outside
  // scripts (and jsdelivr is slow or blocked in mainland China), and the sandboxed preview has no
  // origin of its own, so it can't load files from openph.cn reliably either. So the copies in
  // web/vendor/ are pasted into the page inline: the preview makes no network requests for them.
  // Other outside scripts stay blocked by the CSP.
  const VENDOR_RULES = [
    // katex 0.16.x → our 0.16.11; only the files we ship
    [/^https?:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/katex@0\.16(?:\.\d+)?\/dist\/katex(?:\.min)?\.js(?:[?#].*)?$/, "katex@0.16.11/dist/katex.min.js"],
    [/^https?:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/katex@0\.16(?:\.\d+)?\/dist\/contrib\/auto-render(?:\.min)?\.js(?:[?#].*)?$/, "katex@0.16.11/dist/contrib/auto-render.min.js"],
    [/^https?:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/katex@0\.16(?:\.\d+)?\/dist\/katex(?:\.min)?\.css(?:[?#].*)?$/, "katex@0.16.11/dist/katex.inline.min.css"],
    // marked 4–15 or unversioned (same marked.parse API) → our 12.0.2
    [/^https?:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/marked(?:@(?:[4-9]|1[0-5])(?:\.\d+){0,2})?\/(?:lib\/)?marked(?:\.umd|\.min)?\.js(?:[?#].*)?$/, "marked@12.0.2/marked.min.js"]
  ];
  const vendorCache = new Map();
  function vendorPath(url) {
    const rule = VENDOR_RULES.find(([re]) => re.test(String(url).trim()));
    return rule ? rule[1] : null;
  }
  function vendorText(path) {
    if (!vendorCache.has(path)) {
      vendorCache.set(path, fetch("/vendor/" + path)
        .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
        .catch((err) => { vendorCache.delete(path); throw err; }));
    }
    return vendorCache.get(path);
  }
  const SCRIPT_TAG = /<script\b([^>]*)>\s*<\/script\s*>/gi;
  const LINK_TAG = /<link\b[^>]*>/gi;
  const attr = (tag, name) => {
    const m = new RegExp("\\s" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag);
    return m ? (m[1] ?? m[2] ?? m[3]) : null;
  };
  function inlineVendor(html) {
    html = String(html);
    const jobs = [];
    html.replace(SCRIPT_TAG, (tag, attrs) => {
      const type = (attr(" " + attrs, "type") || "").toLowerCase();
      const path = !/module/.test(type) && vendorPath(attr(" " + attrs, "src") || "");
      if (path) jobs.push(path);
      return tag;
    });
    html.replace(LINK_TAG, (tag) => {
      const path = /stylesheet/i.test(attr(tag, "rel") || "") && vendorPath(attr(tag, "href") || "");
      if (path) jobs.push(path);
      return tag;
    });
    if (!jobs.length) return Promise.resolve(html);
    const unique = Array.from(new Set(jobs));
    return Promise.all(unique.map((p) => vendorText(p).catch(() => null))).then((texts) => {
      const got = new Map(unique.map((p, i) => [p, texts[i]]));
      return html
        .replace(SCRIPT_TAG, (tag, attrs) => {
          const type = (attr(" " + attrs, "type") || "").toLowerCase();
          const path = !/module/.test(type) && vendorPath(attr(" " + attrs, "src") || "");
          const code = path && got.get(path);
          return code ? `<script>${code.replace(/<\/script/gi, "<\\/script")}\n</script>` : tag;
        })
        .replace(LINK_TAG, (tag) => {
          const path = /stylesheet/i.test(attr(tag, "rel") || "") && vendorPath(attr(tag, "href") || "");
          const css = path && got.get(path);
          return css ? `<style>${css.replace(/<\/style/gi, "<\\/style")}</style>` : tag;
        });
    });
  }

  // Interactive HTML: sandboxed srcdoc iframe — scripts run, but never with
  // allow-same-origin, and the uploaded file is never used as the iframe src.
  function mountHtml(o, myToken) {
    const host = root.querySelector("[data-viewer-html]");
    Promise.resolve()
      .then(() => o.loadHtml())
      .then(inlineVendor)
      .then((text) => {
        if (myToken !== token || !host.isConnected) return;
        const frame = document.createElement("iframe");
        frame.className = "viewer-frame";
        frame.setAttribute("sandbox", "allow-scripts");
        frame.setAttribute("title", o.title || "HTML");
        frame.srcdoc = text;
        host.replaceChildren(frame);
      })
      .catch(() => {
        if (myToken !== token || !host.isConnected) return;
        host.innerHTML = `<p class="viewer-loading">${esc(t("加载失败，请稍后再试。", "Couldn't load this file. Please try again later."))}</p>`;
      });
  }

  // Markdown notes: rendered by markdown.js, which escapes everything from the file
  function mountMarkdown(o, myToken) {
    const host = root.querySelector("[data-viewer-md]");
    Promise.resolve()
      .then(() => o.loadText())
      .then((text) => {
        if (myToken !== token || !host.isConnected) return;
        host.innerHTML = window.OpenPHMarkdown
          ? window.OpenPHMarkdown.render(text)
          : `<pre class="viewer-md-raw">${esc(text)}</pre>`;
        host.scrollTop = 0;
        if (window.OpenPHMarkdown && window.OpenPHMarkdown.typeset) window.OpenPHMarkdown.typeset(host);
      })
      .catch(() => {
        if (myToken !== token || !host.isConnected) return;
        host.innerHTML = `<p class="viewer-loading">${esc(t("加载失败，请稍后再试。", "Couldn't load this file. Please try again later."))}</p>`;
      });
  }

  function setActions(actions) {
    if (!root) return;
    const box = root.querySelector(".viewer-custom");
    box.replaceChildren();
    (actions || []).forEach((a) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = a.cls || "btn btn-ghost btn-sm";
      b.textContent = a.label;
      b.addEventListener("click", () => a.onClick && a.onClick());
      box.appendChild(b);
    });
  }

  function open(o) {
    ensure();
    token += 1;
    const myToken = token;
    const wasOpen = root.classList.contains("open");
    if (!wasOpen) lastFocus = document.activeElement;
    if (current && current.onClose && wasOpen) current.onClose();
    current = o;
    if (window.OpenPH && window.OpenPH.track) window.OpenPH.track("material:view." + (o.kind || "doc"));

    root.dataset.kind = o.kind || "doc";
    root.querySelector(".viewer-tags").innerHTML = (o.tags || []).filter(Boolean)
      .map((tg) => `<span class="viewer-tag">${esc(tg)}</span>`).join("");
    root.querySelector(".viewer-title").textContent = o.title || "";
    root.querySelector(".viewer-meta").innerHTML = o.meta || "";
    const nt = root.querySelector("[data-viewer-newtab]");
    nt.hidden = !o.newTab;
    if (o.newTab) nt.href = o.newTab; else nt.removeAttribute("href");
    syncIcons();
    setActions(o.actions);

    root.querySelector(".viewer-body").innerHTML = bodyHTML(o);
    if (o.kind === "html" && typeof o.loadHtml === "function") mountHtml(o, myToken);
    if (o.kind === "markdown" && typeof o.loadText === "function") mountMarkdown(o, myToken);

    root.classList.add("open");
    root.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("viewer-lock");
    if (!wasOpen) root.querySelector("[data-viewer-close]").focus({ preventScroll: true });
  }

  function close() {
    if (!root || !root.classList.contains("open")) return;
    token += 1;
    root.classList.remove("open", "is-max");
    root.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("viewer-lock");
    // Drop the frame so a PDF or HTML tool stops running in the background
    setTimeout(() => { if (!root.classList.contains("open")) root.querySelector(".viewer-body").replaceChildren(); }, 220);
    const done = current;
    current = null;
    if (done && done.onClose) done.onClose();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root && root.classList.contains("open")) {
      e.stopPropagation();
      close();
    }
  });

  window.OpenPHViewer = {
    open,
    close,
    setActions,
    isOpen: () => !!(root && root.classList.contains("open"))
  };
})();
