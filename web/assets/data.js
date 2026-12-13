/* ==========================================================================
   OpenPH v2 — Structured Preview Dataset (CN & EN)
   Clearly marked as sample preview data; zero internal/private information.
   ========================================================================== */

/* Launch switches — flip these when each piece is real, not a local mock. */
window.OPENPH_CONFIG = {
  // Accounts / uploads use the PocketBase backend at /api (see DEPLOY.md「后端」).
  // Set to false to hide login again; ?auth_preview=1 then re-enables it for one browser.
  authEnabled: true,
  // Clubs page shows a "coming soon" empty state until club data arrives.
  clubsEnabled: true,
  // Wishes (意见) live in the PocketBase backend (collections wishes / wish_votes).
  // false = old local-only mock: then the submit button stays hidden unless submitWishUrl is set.
  wishesBackend: true,
  // External form links (腾讯问卷 / 飞书表单). Empty = the submit button stays hidden.
  submitResourceUrl: "",
  submitWishUrl: ""
};
try {
  const flag = new URLSearchParams(window.location.search).get("auth_preview");
  if (flag === "1") localStorage.setItem("openph_auth_preview", "1");
  if (flag === "0") localStorage.removeItem("openph_auth_preview");
  if (localStorage.getItem("openph_auth_preview") === "1") window.OPENPH_CONFIG.authEnabled = true;
} catch (e) { /* storage blocked */ }

window.OPENPH_DATA = {
  tools: [
    {
      id: "gpa-planner",
      glyph: "GPA",
      tone: "green",
      live: true,
      featured: true,
      workbenchTab: "gpa",
      tags: ["AP", "GPA", "算分"],
      verifiedUsers: 0,
      nudges: 0,
      zh: { name: "GPA 计算和目标反推", desc: "算本学期和累计 GPA，看想到目标还要提高哪几门，只存在自己的浏览器里", badge: "已上线 · 直用", cta: "打开" },
      en: { name: "GPA Calculator & Target Planner", desc: "Term and cumulative GPA, plus which courses to raise to hit a target — saved only in your browser", badge: "Live · Ready", cta: "Open" }
    },
    {
      id: "final-target",
      glyph: "%",
      tone: "indigo",
      live: true,
      workbenchTab: "final",
      tags: ["算分"],
      verifiedUsers: 0,
      nudges: 0,
      zh: { name: "期末保分", desc: "期末至少要考多少，才能保住想要的等级", badge: "已上线 · 直用", cta: "打开" },
      en: { name: "Final Exam Target", desc: "The minimum final-exam score to keep the letter you want", badge: "Live · Ready", cta: "Open" }
    },
    {
      id: "ap-estimator",
      glyph: "5",
      tone: "signal",
      live: true,
      workbenchTab: "ap",
      tags: ["AP", "算分"],
      verifiedUsers: 0,
      nudges: 0,
      zh: { name: "AP 估分", desc: "输入 MCQ 和 FRQ 得分，按往年分数线估算 1–5 分", badge: "已上线 · 直用", cta: "打开" },
      en: { name: "AP Score Estimator", desc: "Enter MCQ and FRQ points to estimate a 1–5 from past cutoffs", badge: "Live · Ready", cta: "Open" }
    },
    {
      id: "ddl-board",
      glyph: "DL",
      tone: "signal",
      live: true,
      workbenchTab: "ddl",
      tags: ["复习", "校园生活"],
      verifiedUsers: 0,
      nudges: 0,
      zh: {
        name: "DDL 看板",
        desc: "期末倒计时 + 自己的作业和考试清单，按课程订阅公共 DDL，可导出到手机日历",
        badge: "已上线 · 直用",
        cta: "打开"
      },
      en: {
        name: "Deadline Board",
        desc: "Exam countdown plus your own list; follow shared deadlines by course and export to your calendar",
        badge: "Live · Ready",
        cta: "Open"
      }
    },
    {
      id: "mistake-log",
      glyph: "✎",
      tone: "indigo",
      live: true,
      workbenchTab: "mistakes",
      tags: ["AP", "复习"],
      verifiedUsers: 0,
      nudges: 0,
      zh: {
        name: "错题本",
        desc: "每道错题记一句话，第 1、3、7 天提醒复习，只存在自己的浏览器里",
        badge: "已上线 · 直用",
        cta: "打开"
      },
      en: {
        name: "Mistake Log",
        desc: "One line per mistake, reviewed on day 1, 3 and 7 — saved only in your browser",
        badge: "Live · Ready",
        cta: "Open"
      }
    }
  ],

  // Real uploads come from the backend (approved materials). Nothing is hard-coded here: the four sample
  // entries that used to live here had made-up curators and recommendations, so they were removed.
  studyResources: [],

  wishes: [],

  apCurves: {
    calc_bc: {
      name: "AP Calculus BC",
      mcqMax: 45,
      frqMax: 54,
      mcqWeight: 0.5, // share of the composite from MCQ; FRQ gets the rest
      cuts: [0, 28, 41, 53, 62] // % for 1,2,3,4,5
    },
    phys_c: {
      name: "AP Physics C: Mechanics",
      mcqMax: 35,
      frqMax: 45,
      mcqWeight: 0.5,
      cuts: [0, 26, 39, 50, 61]
    },
    chem: {
      name: "AP Chemistry",
      mcqMax: 60,
      frqMax: 46,
      mcqWeight: 0.5,
      cuts: [0, 32, 46, 61, 74]
    },
    econ: {
      name: "AP Microeconomics",
      mcqMax: 60,
      frqMax: 30,
      mcqWeight: 2 / 3,
      cuts: [0, 36, 51, 66, 78]
    },
    // Exam structure only (question counts and section weights from the current College Board
    // exam descriptions). cuts: null → cutoffs not checked yet, so the tool shows the weighted %
    // only. frqMax: null → FRQ is entered as a percentage.
    macro: {
      name: "AP Macroeconomics",
      mcqMax: 60,
      frqMax: null,
      mcqWeight: 2 / 3,
      cuts: null
    },
    phys1: {
      name: "AP Physics 1",
      mcqMax: 40,
      frqMax: null,
      mcqWeight: 0.5,
      cuts: null
    },
    stats: {
      name: "AP Statistics",
      mcqMax: 40,
      frqMax: null,
      mcqWeight: 0.5,
      cuts: null
    },
    bio: {
      name: "AP Biology",
      mcqMax: 60,
      frqMax: null,
      mcqWeight: 0.5,
      cuts: null
    },
    psych: {
      name: "AP Psychology",
      mcqMax: 75,
      frqMax: null,
      mcqWeight: 2 / 3,
      cuts: null
    },
    csa: {
      name: "AP Computer Science A",
      mcqMax: 40,
      frqMax: 36,
      mcqWeight: 0.5,
      cuts: [0, 35, 49, 64, 76]
    }
  }
};
