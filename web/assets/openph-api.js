/* ==========================================================================
   openPH — thin wrapper around the PocketBase SDK (window.PocketBase).
   Exposes a single global: window.OpenPHApi
   Backend URL: same origin when the page is served by PocketBase; otherwise
   window.OPENPH_API_URL, defaulting to http://127.0.0.1:8090.
   ========================================================================== */

(function () {
  "use strict";

  if (typeof window.PocketBase !== "function") {
    // SDK failed to load: expose a stub so callers can degrade gracefully.
    window.OpenPHApi = null;
    return;
  }

  function resolveBase() {
    if (window.OPENPH_API_URL) return String(window.OPENPH_API_URL).replace(/\/+$/, "");
    const loc = window.location;
    const local = loc.hostname === "localhost" || loc.hostname === "127.0.0.1" || loc.hostname === "[::1]";
    // Hosted by PocketBase: dev server (port 8090) or any real domain.
    if ((loc.protocol === "http:" || loc.protocol === "https:") && (!local || loc.port === "8090")) {
      return loc.origin;
    }
    return "http://127.0.0.1:8090";
  }

  const BASE = resolveBase();
  const pb = new window.PocketBase(BASE);
  pb.autoCancellation(false);
  const users = () => pb.collection("users");
  const materials = () => pb.collection("materials");
  const OPTS = { requestKey: null };

  function currentUser() {
    return pb.authStore.isValid && pb.authStore.record ? pb.authStore.record : null;
  }

  function onAuthChange(cb) {
    return pb.authStore.onChange(() => cb(currentUser()), false);
  }

  function requestCode(email) {
    return users().requestOTP(String(email).trim(), OPTS).then((r) => r.otpId);
  }

  function verifyCode(otpId, code) {
    return users().authWithOTP(otpId, String(code).trim(), OPTS);
  }

  function logout() {
    pb.authStore.clear();
  }

  function updateProfile(data) {
    const me = currentUser();
    if (!me) return Promise.reject(new Error("not signed in"));
    return users().update(me.id, data, OPTS);
  }

  function getUser(id) {
    return users().getOne(id, OPTS);
  }

  // thumb: a size string such as "100x100"; falsy = original file
  function avatarUrl(user, thumb) {
    if (!user || !user.avatar) return "";
    return pb.files.getURL(user, user.avatar, thumb ? { thumb } : {});
  }

  function fileUrl(record) {
    if (!record || !record.file) return "";
    return pb.files.getURL(record, record.file);
  }

  function list(filter, extra) {
    return materials().getList(1, 200, Object.assign({ filter, sort: "-created", expand: "author", requestKey: null }, extra || {}))
      .then((res) => res.items);
  }

  function listApproved(filter) {
    const base = 'status = "approved"';
    return list(filter ? `${base} && (${filter})` : base);
  }

  // How many uploads are live (for counts like "9 份资料")
  function approvedCount() {
    return materials().getList(1, 1, { filter: 'status = "approved"', requestKey: null }).then((res) => res.totalItems);
  }

  function myMaterials() {
    const me = currentUser();
    if (!me) return Promise.resolve([]);
    return list(pb.filter('author = {:id} && status != "removed"', { id: me.id }));
  }

  function userMaterials(userId) {
    return list(pb.filter('author = {:id} && status = "approved"', { id: userId }));
  }

  // Uploads by me since 00:00 Asia/Shanghai today (removed ones count towards the daily limit)
  function todayUploadCount() {
    const me = currentUser();
    if (!me) return Promise.resolve(0);
    const shDay = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10).split("-").map(Number);
    const startUtc = new Date(Date.UTC(shDay[0], shDay[1] - 1, shDay[2]) - 8 * 3600 * 1000);
    const since = startUtc.toISOString().replace("T", " ");
    return materials()
      .getList(1, 1, { filter: pb.filter("author = {:id} && created >= {:since}", { id: me.id, since }), requestKey: null })
      .then((res) => res.totalItems);
  }

  function createMaterial(formData) {
    return materials().create(formData, OPTS);
  }

  function removeMaterial(id) {
    return materials().update(id, { status: "removed" }, OPTS);
  }

  /* ---------- Private materials (only the owner can list, open or download) ---------- */
  const privates = () => pb.collection("private_materials");

  function privateList() {
    if (!currentUser()) return Promise.resolve([]);
    return privates().getFullList({ sort: "-created", requestKey: null });
  }

  function createPrivate(formData) {
    return privates().create(formData, OPTS);
  }

  function deletePrivate(id) {
    return privates().delete(id, OPTS);
  }

  function privateUsage() {
    if (!currentUser()) return Promise.resolve(null);
    return fetch(`${BASE}/api/openph/private/usage`, { headers: { Authorization: pb.authStore.token } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }

  // Protected files need a short-lived token tied to the signed-in account
  function privateFetch(record) {
    if (!record || !record.file) return Promise.reject(new Error("no file"));
    return pb.files.getToken(OPTS).then((tok) => fetch(pb.files.getURL(record, record.file, { token: tok })))
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r; });
  }
  // pdf / image: a blob: URL the caller revokes when done
  function privateBlobUrl(record) {
    return privateFetch(record).then((r) => r.blob()).then((b) => URL.createObjectURL(b));
  }
  function privateText(record) {
    return privateFetch(record).then((r) => r.text());
  }

  /* ---------- Christmas tree notes (author is never returned; /tree/mine says which are yours) ---------- */
  const treeNotes = () => pb.collection("tree_notes");

  function treeList() {
    return treeNotes().getFullList({ sort: "-created", requestKey: null });
  }
  function treeCreate(data) {
    return treeNotes().create(data, OPTS);
  }
  function treeDelete(id) {
    return treeNotes().delete(id, OPTS);
  }
  function treeModerate(id, status) {
    return treeNotes().update(id, { status }, OPTS);
  }
  // { ids: [...], open } when signed in; { ids: [], open } otherwise
  function treeMine() {
    const signedIn = !!currentUser();
    const url = signedIn ? `${BASE}/api/openph/tree/mine` : `${BASE}/api/openph/tree/status`;
    return fetch(url, signedIn ? { headers: { Authorization: pb.authStore.token } } : undefined)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => ({ ids: (j && Array.isArray(j.ids)) ? j.ids : [], open: !!(j && j.open) }));
  }

  /* ---------- Personal trees: anyone can hang a letter with the link; only the owner reads them, from 25 Dec ---------- */
  function jsonFetch(path, opts) {
    const headers = Object.assign({ "Content-Type": "application/json" }, (opts && opts.headers) || {});
    if (pb.authStore.isValid && pb.authStore.token) headers.Authorization = pb.authStore.token;
    return fetch(`${BASE}${path}`, Object.assign({}, opts, { headers })).then(async (r) => {
      const text = await r.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = null; }
      if (!r.ok) {
        const err = new Error((data && data.message) || String(r.status));
        err.status = r.status;
        err.response = data || {};
        throw err;
      }
      return data;
    });
  }
  const hangLetter = (slug, data) => jsonFetch(`/api/openph/trees/${encodeURIComponent(slug)}/letters`, { method: "POST", body: JSON.stringify(data) });
  // A tree planted without signing in belongs to this browser: its key lives only here.
  const TREE_KEY = "openph_v2_tree_key";
  const treeKey = () => { try { return localStorage.getItem(TREE_KEY) || ""; } catch { return ""; } };
  const setTreeKey = (k) => { try { k ? localStorage.setItem(TREE_KEY, k) : localStorage.removeItem(TREE_KEY); } catch { /* private mode */ } };
  const withKey = (opts) => {
    const k = treeKey();
    return k ? Object.assign({}, opts, { headers: Object.assign({}, (opts && opts.headers) || {}, { "X-Tree-Key": k }) }) : opts;
  };
  const treeByLink = (slug) => jsonFetch(`/api/openph/trees/${encodeURIComponent(slug)}`, withKey());
  const myTree = () => jsonFetch("/api/openph/mytree", withKey());
  const plantTree = async (title) => {
    const r = await jsonFetch("/api/openph/mytree", withKey({ method: "POST", body: JSON.stringify({ title }) }));
    if (r && r.key) setTreeKey(r.key);
    return r;
  };
  const updateMyTree = (data) => jsonFetch("/api/openph/mytree", withKey({ method: "PATCH", body: JSON.stringify(data) }));
  // After signing in: move this browser's tree onto the account (unless the account already has one)
  const claimTree = async () => {
    if (!treeKey()) return null;
    const r = await jsonFetch("/api/openph/mytree/claim", withKey({ method: "POST" }));
    if (r && (r.claimed || r.reason === "gone")) setTreeKey("");
    return r;
  };
  const deleteLetter = (id) => jsonFetch(`/api/openph/mytree/letters/${encodeURIComponent(id)}`, withKey({ method: "DELETE" }));
  const reportLetter = (id) => jsonFetch(`/api/openph/mytree/letters/${encodeURIComponent(id)}/report`, withKey({ method: "POST" }));
  const reportedLetters = () => pb.collection("tree_letters").getFullList({ filter: "reported = true", sort: "-created", requestKey: null });
  const moderateLetter = (id, status) => pb.collection("tree_letters").update(id, { status }, OPTS);

  /* ---------- Wishes (意见): anyone reads, signed-in users post, anyone votes ---------- */
  const wishes = () => pb.collection("wishes");
  const wishList = () => wishes().getFullList({ sort: "-created", requestKey: null });
  const wishCreate = (data) => wishes().create(data, OPTS);
  const wishModerate = (id, data) => wishes().update(id, data, OPTS);
  // { voted, verified, verified_votes, anon_votes }
  const wishVote = (id, anon) => jsonFetch(`/api/openph/wishes/${encodeURIComponent(id)}/vote`, { method: "POST", body: JSON.stringify({ anon: anon || "" }) });
  const wishMyVotes = (anon) => jsonFetch(`/api/openph/wishes-votes?anon=${encodeURIComponent(anon || "")}`).then((j) => (j && Array.isArray(j.ids) ? j.ids : []));
  const wishClaim = (anon) => jsonFetch("/api/openph/wishes/claim", { method: "POST", body: JSON.stringify({ anon: anon || "" }) });

  /* ---------- Break Room guest identity (no sign-in required) ---------- */
  let memGuestId = "";
  function gameGuestId() {
    if (memGuestId) return memGuestId;
    try {
      let id = localStorage.getItem("openph_game_guest");
      if (!/^[A-Za-z0-9_-]{16,48}$/.test(id || "")) {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        id = "g_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        localStorage.setItem("openph_game_guest", id);
      }
      memGuestId = id;
      return id;
    } catch {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      memGuestId = "g_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      return memGuestId;
    }
  }
  function getGuestNick() {
    try { return (localStorage.getItem("openph_game_nick") || "").trim().slice(0, 20); } catch { return ""; }
  }
  function setGuestNick(nick) {
    try { localStorage.setItem("openph_game_nick", String(nick || "").replace(/\s+/g, " ").trim().slice(0, 20)); } catch {}
  }
  function gameFetch(path, opts) {
    const headers = Object.assign({ "X-OpenPH-Guest": gameGuestId() }, (opts && opts.headers) || {});
    return jsonFetch(path, Object.assign({}, opts, { headers }));
  }

  /* ---------- Gomoku (room-code multiplayer; no lobby; guest-friendly) ---------- */
  const gomokuCreate = (name) => gameFetch("/api/openph/gomoku/rooms", { method: "POST", body: JSON.stringify({ name: name || getGuestNick() }) });
  const gomokuGet = (code) => gameFetch(`/api/openph/gomoku/rooms/${encodeURIComponent(code)}`);
  const gomokuJoin = (code, name) => gameFetch(`/api/openph/gomoku/rooms/${encodeURIComponent(code)}/join`, { method: "POST", body: JSON.stringify({ name: name || getGuestNick() }) });
  const gomokuMove = (code, row, col) => gameFetch(`/api/openph/gomoku/rooms/${encodeURIComponent(code)}/move`, {
    method: "POST",
    body: JSON.stringify({ row, col })
  });
  const gomokuUndo = (code, action) => gameFetch(`/api/openph/gomoku/rooms/${encodeURIComponent(code)}/undo`, {
    method: "POST",
    body: JSON.stringify({ action })
  });
  const gomokuResign = (code) => gameFetch(`/api/openph/gomoku/rooms/${encodeURIComponent(code)}/resign`, { method: "POST" });
  const gomokuRematch = (code) => gameFetch(`/api/openph/gomoku/rooms/${encodeURIComponent(code)}/rematch`, { method: "POST" });
  const gomokuChat = (code, text) => gameFetch(`/api/openph/gomoku/rooms/${encodeURIComponent(code)}/chat`, {
    method: "POST",
    body: JSON.stringify({ text, name: getGuestNick() })
  });
  const gomokuStats = () => gameFetch("/api/openph/gomoku/stats");
  const gomokuSubscribe = (roomId, cb) => pb.collection("gomoku_rooms").subscribe(roomId, cb);
  const gomokuUnsubscribe = (roomId) => pb.collection("gomoku_rooms").unsubscribe(roomId);

  /* ---------- Connect Four (room-code multiplayer; no lobby; guest-friendly) ---------- */
  const connect4Create = (name) => gameFetch("/api/openph/connect4/rooms", { method: "POST", body: JSON.stringify({ name: name || getGuestNick() }) });
  const connect4Get = (code) => gameFetch(`/api/openph/connect4/rooms/${encodeURIComponent(code)}`);
  const connect4Join = (code, name) => gameFetch(`/api/openph/connect4/rooms/${encodeURIComponent(code)}/join`, { method: "POST", body: JSON.stringify({ name: name || getGuestNick() }) });
  const connect4Move = (code, col) => gameFetch(`/api/openph/connect4/rooms/${encodeURIComponent(code)}/move`, {
    method: "POST",
    body: JSON.stringify({ col })
  });
  const connect4Undo = (code, action) => gameFetch(`/api/openph/connect4/rooms/${encodeURIComponent(code)}/undo`, {
    method: "POST",
    body: JSON.stringify({ action })
  });
  const connect4Resign = (code) => gameFetch(`/api/openph/connect4/rooms/${encodeURIComponent(code)}/resign`, { method: "POST" });
  const connect4Rematch = (code) => gameFetch(`/api/openph/connect4/rooms/${encodeURIComponent(code)}/rematch`, { method: "POST" });
  const connect4Chat = (code, text) => gameFetch(`/api/openph/connect4/rooms/${encodeURIComponent(code)}/chat`, {
    method: "POST",
    body: JSON.stringify({ text, name: getGuestNick() })
  });
  const connect4Subscribe = (roomId, cb) => pb.collection("connect4_rooms").subscribe(roomId, cb);
  const connect4Unsubscribe = (roomId) => pb.collection("connect4_rooms").unsubscribe(roomId);

  /* ---------- Chess (room-code multiplayer; no lobby; guest-friendly) ---------- */
  const chessCreate = (name) => gameFetch("/api/openph/chess/rooms", { method: "POST", body: JSON.stringify({ name: name || getGuestNick() }) });
  const chessGet = (code) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}`);
  const chessJoin = (code, name) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}/join`, { method: "POST", body: JSON.stringify({ name: name || getGuestNick() }) });
  const chessMove = (code, from, to, promo) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}/move`, {
    method: "POST",
    body: JSON.stringify({ from, to, promo: promo || "" })
  });
  const chessUndo = (code, action) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}/undo`, {
    method: "POST",
    body: JSON.stringify({ action })
  });
  const chessDraw = (code, action) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}/draw`, {
    method: "POST",
    body: JSON.stringify({ action })
  });
  const chessResign = (code) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}/resign`, { method: "POST" });
  const chessRematch = (code) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}/rematch`, { method: "POST" });
  const chessChat = (code, text) => gameFetch(`/api/openph/chess/rooms/${encodeURIComponent(code)}/chat`, {
    method: "POST",
    body: JSON.stringify({ text, name: getGuestNick() })
  });
  const chessSubscribe = (roomId, cb) => pb.collection("chess_rooms").subscribe(roomId, cb);
  const chessUnsubscribe = (roomId) => pb.collection("chess_rooms").unsubscribe(roomId);

  /* ---------- Moderation (moderator accounts only; rules enforced server-side) ---------- */
  function isModerator() {
    const me = currentUser();
    return !!(me && me.role === "moderator");
  }

  function listPending() {
    return materials().getList(1, 200, { filter: 'status = "pending"', sort: "created", expand: "author", requestKey: null })
      .then((res) => res.items);
  }

  function pendingCount() {
    return materials().getList(1, 1, { filter: 'status = "pending"', requestKey: null }).then((res) => res.totalItems);
  }

  function listReviewed() {
    return materials().getList(1, 40, {
      filter: '(status = "approved" || status = "rejected") && reviewed_by != ""',
      sort: "-reviewed_at", expand: "author,reviewed_by", requestKey: null
    }).then((res) => res.items);
  }

  // status: "approved" | "rejected" | "pending" (undo)
  function reviewMaterial(id, status, reason) {
    return materials().update(id, { status, reject_reason: status === "rejected" ? String(reason || "").trim() : "" }, OPTS);
  }

  // School email domains that count as "verified PH" (public; cached for the visit)
  let campusPromise = null;
  function campusDomains() {
    if (!campusPromise) {
      campusPromise = fetch(`${BASE}/api/openph/campus-domains`)
        .then((r) => (r.ok ? r.json() : { domains: [] }))
        .then((d) => (Array.isArray(d.domains) ? d.domains.filter((x) => typeof x === "string") : []))
        .catch(() => { campusPromise = null; return []; });
    }
    return campusPromise;
  }

  function addView(id) {
    return fetch(`${BASE}/api/openph/materials/${encodeURIComponent(id)}/view`, { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  }

  /* ---------- Errors -> Chinese text ---------- */
  const FIELD_ZH = {
    title: "标题", summary: "简介", kind: "类型", file: "文件", url: "链接",
    curriculum: "课程体系", subject: "学科", tags: "标签", name: "昵称",
    bio: "简介", grade: "年级", avatar: "头像", email: "邮箱"
  };
  const hasCJK = (s) => /[㐀-鿿]/.test(s || "");

  function isOffline(err) {
    return !!err && (err.status === 0 || err.name === "TypeError") && !(err.isAbort);
  }

  function friendlyError(err) {
    if (!err) return "出错了，请稍后再试";
    if (isOffline(err)) return "暂时连不上服务器";
    const msg = (err.response && err.response.message) || err.message || "";
    if (hasCJK(msg)) return msg.replace(/([。！？」）])\.$/, "$1"); // PocketBase appends "." to custom messages
    if (err.status === 429) return "操作太频繁，请稍后再试";
    if (err.status === 401) return "登录已过期，请重新登录";
    if (err.status === 403) return "没有权限做这件事";
    if (err.status === 404) return "没找到这条内容，可能已被撤下";
    if (err.status === 413) return "文件太大了";
    if (err.status === 400) {
      const data = (err.response && err.response.data) || {};
      const key = Object.keys(data)[0];
      if (key) return `「${FIELD_ZH[key] || key}」填写有误，请检查后再试`;
      return "提交的内容有问题，请检查后再试";
    }
    return "出错了，请稍后再试";
  }

  // Keep a stale session from lingering: refresh once on load. Only a real
  // auth rejection clears it; a network failure keeps the cached session.
  if (pb.authStore.isValid) {
    users().authRefresh(OPTS).catch((err) => {
      if (err && (err.status === 401 || err.status === 403 || err.status === 404)) pb.authStore.clear();
    });
  }

  window.OpenPHApi = {
    base: BASE,
    pb,
    currentUser,
    onAuthChange,
    requestCode,
    verifyCode,
    logout,
    updateProfile,
    getUser,
    avatarUrl,
    fileUrl,
    listApproved,
    approvedCount,
    campusDomains,
    myMaterials,
    userMaterials,
    todayUploadCount,
    createMaterial,
    removeMaterial,
    addView,
    treeList,
    treeCreate,
    treeDelete,
    treeModerate,
    treeMine,
    treeByLink,
    hangLetter,
    myTree,
    plantTree,
    updateMyTree,
    claimTree,
    treeKey,
    deleteLetter,
    reportLetter,
    reportedLetters,
    moderateLetter,
    privateList,
    createPrivate,
    deletePrivate,
    privateUsage,
    privateBlobUrl,
    privateText,
    wishList,
    wishCreate,
    wishModerate,
    wishVote,
    wishMyVotes,
    wishClaim,
    gameGuestId,
    getGuestNick,
    setGuestNick,
    gomokuCreate,
    gomokuGet,
    gomokuJoin,
    gomokuMove,
    gomokuUndo,
    gomokuResign,
    gomokuRematch,
    gomokuChat,
    gomokuStats,
    gomokuSubscribe,
    gomokuUnsubscribe,
    connect4Create,
    connect4Get,
    connect4Join,
    connect4Move,
    connect4Undo,
    connect4Resign,
    connect4Rematch,
    connect4Chat,
    connect4Subscribe,
    connect4Unsubscribe,
    chessCreate,
    chessGet,
    chessJoin,
    chessMove,
    chessUndo,
    chessDraw,
    chessResign,
    chessRematch,
    chessChat,
    chessSubscribe,
    chessUnsubscribe,
    isModerator,
    listPending,
    pendingCount,
    listReviewed,
    reviewMaterial,
    friendlyError,
    isOffline
  };
})();
