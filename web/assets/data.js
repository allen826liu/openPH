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
  // Wishes (意见) are only kept in each visitor's browser until the backend stores them.
  // Keep false so nobody posts a wish that only they can see.
  wishesBackend: false,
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

  studyResources: [
    {
      id: "res-ap-chem",
      curriculum: "AP",
      subject: "Chemistry",
      glyph: "Ch",
      tone: "green",
      sourceType: "internal",
      sourceLabel: { zh: "站内精编", en: "In-Site Guide" },
      cnDirect: true,
      updated: "2026-12",
      bookmarks: 0,
      zh: {
        title: "AP Chemistry 动力学与化学平衡考前精华手册",
        note: "学长推荐：覆盖 Rate Law、Le Chatelier 与滴定曲线 6 类必考实验题，附高频失分避坑清单。",
        curator: "管理员整理 · 校内验证",
        outline: [
          "一级 / 二级反应半衰期判定与图像斜率速记",
          "缓冲溶液 Henderson-Hasselbalch 推导与滴定等当点 pH 判断",
          "FRQ 实验设计题 4 步得分模板（误差方向判断专练）"
        ],
        formula: "k = A·e^(-Ea/RT)   |   pH = pKa + log([A⁻]/[HA])   |   ΔG° = −RT ln K"
      },
      en: {
        title: "AP Chemistry Kinetics & Equilibrium Pre-Exam Brief",
        note: "Curator note: Covers 6 high-frequency lab FRQ archetypes with error-analysis checklists.",
        curator: "Admin Curated · Verified",
        outline: [
          "First- vs second-order integrated rate law plots & half-life cues",
          "Buffer capacity, titration equivalence pH, and Henderson-Hasselbalch shortcuts",
          "4-step FRQ lab error propagation checklist"
        ],
        formula: "k = A·e^(-Ea/RT)   |   pH = pKa + log([A⁻]/[HA])   |   ΔG° = −RT ln K"
      }
    },

    {
      id: "res-ap-calc",
      curriculum: "AP",
      subject: "Math",
      glyph: "∫",
      tone: "indigo",
      sourceType: "external",
      sourceLabel: { zh: "外链 · Paul's Notes", en: "External · Paul's Notes" },
      url: "https://tutorial.math.lamar.edu/Classes/CalcII/CalcII.aspx",
      cnDirect: true,
      updated: "2026-11",
      bookmarks: 0,
      zh: {
        title: "Paul's Online Notes — AP Calc BC 级数与参数方程专题",
        note: "学长推荐：国内直连极快，Taylor/Maclaurin 级数收敛判别讲得比教材透彻，例题全带步骤。",
        curator: "AP Calc 课代表推荐"
      },
      en: {
        title: "Paul's Online Notes — Series & Parametric Equations",
        note: "Curator note: Fast direct access in mainland CN; crystal-clear Taylor series proofs.",
        curator: "Recommended by AP Calc Lead"
      }
    },
    {
      id: "res-ap-phys",
      curriculum: "AP",
      subject: "Physics",
      glyph: "Φ",
      tone: "slate",
      sourceType: "internal",
      sourceLabel: { zh: "站内精编", en: "In-Site Guide" },
      cnDirect: true,
      updated: "2026-12",
      bookmarks: 0,
      zh: {
        title: "AP Physics C: Mechanics 转动动力学与微积分推导一页通",
        note: "学长推荐：平动与转动公式逐行对照，整理了纯滚动摩擦方向判定的 3 秒口诀。",
        curator: "物理社整理 · 管理员审核",
        outline: [
          "常见几何体转动惯量积分推导与平行轴定理速用",
          "纯滚动 (Rolling without slipping) 能量法 vs 力矩法对比",
          "空气阻力指数衰减速度方程 v(t) 推导步骤"
        ],
        formula: "τ = Iα   |   I = Icm + Md²   |   L = r × p = Iω   |   K_tot = ½mv² + ½Iω²"
      },
      en: {
        title: "AP Physics C: Mechanics Rotational Dynamics Cheat Sheet",
        note: "Curator note: Side-by-side linear/rotational map plus 3-second rolling friction rule.",
        curator: "Physics Society · Admin Verified",
        outline: [
          "Moment of inertia derivations & parallel-axis shortcuts",
          "Rolling without slipping: energy vs torque approach",
          "Drag force exponential velocity derivation v(t)"
        ],
        formula: "τ = Iα   |   I = Icm + Md²   |   L = r × p = Iω   |   K_tot = ½mv² + ½Iω²"
      }
    },


    {
      id: "res-cs-algo",
      curriculum: "AP",
      subject: "CS",
      glyph: "CS",
      tone: "slate",
      sourceType: "external",
      sourceLabel: { zh: "外链 · VisuAlgo", en: "External · VisuAlgo" },
      url: "https://visualgo.net/zh",
      cnDirect: true,
      updated: "2026-11",
      bookmarks: 0,
      zh: {
        title: "VisuAlgo — 排序、递归与数据结构动态可视化",
        note: "学长推荐：支持中文界面、国内秒开，备考 AP CSA 排序复杂度与递归追踪的神器。",
        curator: "AI 社团技术组推荐"
      },
      en: {
        title: "VisuAlgo — Interactive Sorting & Recursion Visualizer",
        note: "Curator note: Fast in CN with bilingual UI; ideal for AP CSA tracing and recursion.",
        curator: "Recommended by AI Club"
      }
    }
  ],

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
