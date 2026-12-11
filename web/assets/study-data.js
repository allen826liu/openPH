/* ==========================================================================
   OpenPH — Study planning data (shared by tools.html, study.html, home)

   Rules for editing this file (see docs/roadmap-top10.md):
   - Only real, checkable content. No made-up dates, teachers, reviews or numbers.
   - Sections that need people (class reps, teachers, seniors) stay empty until
     someone actually provides the content; the UI shows an honest empty state.
   - Students' personal grades and timetables never go here — those stay in
     each visitor's own browser (localStorage).
   ========================================================================== */

window.OPENPH_STUDY = {
  /* ---------- GPA rules (#1) ----------
     isExample: true  → the UI shows a banner that these are NOT confirmed school rules.
     When the team confirms PH's real rules, edit the values and set isExample to false. */
  gpaRules: {
    isExample: true,
    name: { zh: "常见 4.0 制，Honors +0.5，AP +1.0", en: "common 4.0 scale, Honors +0.5, AP +1.0" },
    // Percentage → letter. Checked top-down; the first row whose min ≤ score wins.
    letters: [
      { letter: "A+", min: 97, points: 4.0 },
      { letter: "A", min: 93, points: 4.0 },
      { letter: "A-", min: 90, points: 3.7 },
      { letter: "B+", min: 87, points: 3.3 },
      { letter: "B", min: 83, points: 3.0 },
      { letter: "B-", min: 80, points: 2.7 },
      { letter: "C+", min: 77, points: 2.3 },
      { letter: "C", min: 73, points: 2.0 },
      { letter: "C-", min: 70, points: 1.7 },
      { letter: "D", min: 60, points: 1.0 },
      { letter: "F", min: 0, points: 0 }
    ],
    tierBonus: { regular: 0, honors: 0.5, ap: 1.0 },
    // Weighted bonus only applies to passing grades
    bonusMinPoints: 1.0
  },

  /* ---------- Public deadlines (#2 #3) ----------
     Filled by admins from the class-rep form. Shape:
     { id: "2027-01-final-apchem", date: "2027-01-08", time: "08:30",
       course: "ap-chem", type: "final",       // final | test | quiz | homework | ap | other
       title: { zh: "AP Chemistry 期末考", en: "AP Chemistry final" },
       scope: { zh: "G11 全体", en: "All G11" }, source: { zh: "课代表提交", en: "Class rep" },
       updated: "2026-12-11" } */
  deadlines: [],
  // Class-rep submission form (腾讯问卷 / 飞书). Empty → the "提交 DDL" button stays hidden.
  ddlFormUrl: "",

  /* ---------- Courses, units and resources (#4 #5 #8) ----------
     units: from the College Board Course and Exam Description (CED).
     term: "fall" | "spring" | null — null until a class rep confirms PH's pacing.
     resources[].cn: "direct" (works in mainland China without VPN), "vpn", or "unknown".
     resources[].units: list of unit numbers, or "all".
     resources[].teacherTag: null, or { teacher: "…", type: "recommended" | "preclass" } — only
       after that teacher actually recommended it.
     overview (#8): null until a senior fills it in:
       { workload: { zh, en }, difficulty: 1-5, prereq: { zh, en }, tips: [{ zh, en }, …], by: { zh, en }, updated } */
  courses: [
    {
      id: "ap-phys1",
      name: "AP Physics 1",
      subject: "Physics",
      ced: "https://apcentral.collegeboard.org/courses/ap-physics-1",
      units: [
        { n: 1, title: "Kinematics", term: null },
        { n: 2, title: "Force and Translational Dynamics", term: null },
        { n: 3, title: "Work, Energy, and Power", term: null },
        { n: 4, title: "Linear Momentum", term: null },
        { n: 5, title: "Torque and Rotational Dynamics", term: null },
        { n: 6, title: "Energy and Momentum of Rotating Systems", term: null },
        { n: 7, title: "Oscillations", term: null },
        { n: 8, title: "Fluids", term: null }
      ],
      resources: [
        { id: "fp-site", kind: "video", title: { zh: "Flipping Physics（官网，按课程整理的视频与笔记）", en: "Flipping Physics (videos & notes by course)" }, url: "https://www.flippingphysics.com/", cn: "unknown", units: "all", teacherTag: null },
        { id: "fp-bili", kind: "video", title: { zh: "B 站搜索：Flipping Physics 搬运", en: "Bilibili search: Flipping Physics reuploads" }, url: "https://search.bilibili.com/all?keyword=Flipping%20Physics%20AP%20Physics%201", cn: "direct", units: "all", teacherTag: null },
        { id: "ka-phys1", kind: "course", title: { zh: "Khan Academy · AP Physics 1", en: "Khan Academy · AP Physics 1" }, url: "https://www.khanacademy.org/science/ap-physics-1", cn: "unknown", units: "all", teacherTag: null }
      ],
      overview: null
    },
    {
      id: "ap-physc-mech",
      name: "AP Physics C: Mechanics",
      subject: "Physics",
      ced: "https://apcentral.collegeboard.org/courses/ap-physics-c-mechanics",
      units: [
        { n: 1, title: "Kinematics", term: null },
        { n: 2, title: "Force and Translational Dynamics", term: null },
        { n: 3, title: "Work, Energy, and Power", term: null },
        { n: 4, title: "Linear Momentum", term: null },
        { n: 5, title: "Torque and Rotational Dynamics", term: null },
        { n: 6, title: "Energy and Momentum of Rotating Systems", term: null },
        { n: 7, title: "Oscillations", term: null }
      ],
      resources: [
        { id: "fp-site-c", kind: "video", title: { zh: "Flipping Physics（含 AP Physics C 内容）", en: "Flipping Physics (includes AP Physics C)" }, url: "https://www.flippingphysics.com/", cn: "unknown", units: "all", teacherTag: null },
        { id: "fp-bili-c", kind: "video", title: { zh: "B 站搜索：AP Physics C Mechanics", en: "Bilibili search: AP Physics C Mechanics" }, url: "https://search.bilibili.com/all?keyword=AP%20Physics%20C%20Mechanics", cn: "direct", units: "all", teacherTag: null }
      ],
      overview: null
    },
    {
      id: "ap-micro",
      name: "AP Microeconomics",
      subject: "Economics",
      ced: "https://apcentral.collegeboard.org/courses/ap-microeconomics",
      units: [
        { n: 1, title: "Basic Economic Concepts", term: null },
        { n: 2, title: "Supply and Demand", term: null },
        { n: 3, title: "Production, Cost, and the Perfect Competition Model", term: null },
        { n: 4, title: "Imperfect Competition", term: null },
        { n: 5, title: "Factor Markets", term: null },
        { n: 6, title: "Market Failure and the Role of Government", term: null }
      ],
      resources: [
        { id: "jc-micro-yt", kind: "video", title: { zh: "YouTube 搜索：Jacob Clifford（ACDC Econ）AP Micro", en: "YouTube search: Jacob Clifford (ACDC Econ) AP Micro" }, url: "https://www.youtube.com/results?search_query=Jacob+Clifford+AP+Microeconomics", cn: "vpn", units: "all", teacherTag: null },
        { id: "jc-micro-bili", kind: "video", title: { zh: "B 站搜索：Jacob Clifford 微观经济搬运", en: "Bilibili search: Jacob Clifford micro reuploads" }, url: "https://search.bilibili.com/all?keyword=Jacob%20Clifford%20microeconomics", cn: "direct", units: "all", teacherTag: null },
        { id: "ka-micro", kind: "course", title: { zh: "Khan Academy · AP Microeconomics", en: "Khan Academy · AP Microeconomics" }, url: "https://www.khanacademy.org/economics-finance-domain/ap-microeconomics", cn: "unknown", units: "all", teacherTag: null }
      ],
      overview: null
    },
    {
      id: "ap-macro",
      name: "AP Macroeconomics",
      subject: "Economics",
      ced: "https://apcentral.collegeboard.org/courses/ap-macroeconomics",
      units: [
        { n: 1, title: "Basic Economic Concepts", term: null },
        { n: 2, title: "Economic Indicators and the Business Cycle", term: null },
        { n: 3, title: "National Income and Price Determination", term: null },
        { n: 4, title: "Financial Sector", term: null },
        { n: 5, title: "Long-Run Consequences of Stabilization Policies", term: null },
        { n: 6, title: "Open Economy—International Trade and Finance", term: null }
      ],
      resources: [
        { id: "jc-macro-yt", kind: "video", title: { zh: "YouTube 搜索：Jacob Clifford（ACDC Econ）AP Macro", en: "YouTube search: Jacob Clifford (ACDC Econ) AP Macro" }, url: "https://www.youtube.com/results?search_query=Jacob+Clifford+AP+Macroeconomics", cn: "vpn", units: "all", teacherTag: null },
        { id: "jc-macro-bili", kind: "video", title: { zh: "B 站搜索：Jacob Clifford 宏观经济搬运", en: "Bilibili search: Jacob Clifford macro reuploads" }, url: "https://search.bilibili.com/all?keyword=Jacob%20Clifford%20macroeconomics", cn: "direct", units: "all", teacherTag: null },
        { id: "ka-macro", kind: "course", title: { zh: "Khan Academy · AP Macroeconomics", en: "Khan Academy · AP Macroeconomics" }, url: "https://www.khanacademy.org/economics-finance-domain/ap-macroeconomics", cn: "unknown", units: "all", teacherTag: null }
      ],
      overview: null
    },
    {
      id: "ap-calc-bc",
      name: "AP Calculus BC",
      subject: "Math",
      ced: "https://apcentral.collegeboard.org/courses/ap-calculus-bc",
      units: [
        { n: 1, title: "Limits and Continuity", term: null },
        { n: 2, title: "Differentiation: Definition and Fundamental Properties", term: null },
        { n: 3, title: "Differentiation: Composite, Implicit, and Inverse Functions", term: null },
        { n: 4, title: "Contextual Applications of Differentiation", term: null },
        { n: 5, title: "Analytical Applications of Differentiation", term: null },
        { n: 6, title: "Integration and Accumulation of Change", term: null },
        { n: 7, title: "Differential Equations", term: null },
        { n: 8, title: "Applications of Integration", term: null },
        { n: 9, title: "Parametric Equations, Polar Coordinates, and Vector-Valued Functions", term: null },
        { n: 10, title: "Infinite Sequences and Series", term: null }
      ],
      resources: [
        { id: "ka-calcbc", kind: "course", title: { zh: "Khan Academy · AP Calculus BC", en: "Khan Academy · AP Calculus BC" }, url: "https://www.khanacademy.org/math/ap-calculus-bc", cn: "unknown", units: "all", teacherTag: null },
        { id: "pauls-calc", kind: "notes", title: { zh: "Paul's Online Math Notes（Calculus I / II 笔记与例题）", en: "Paul's Online Math Notes (Calculus I / II)" }, url: "https://tutorial.math.lamar.edu/", cn: "unknown", units: "all", teacherTag: null },
        { id: "calcbc-bili", kind: "video", title: { zh: "B 站搜索：AP Calculus BC", en: "Bilibili search: AP Calculus BC" }, url: "https://search.bilibili.com/all?keyword=AP%20Calculus%20BC", cn: "direct", units: "all", teacherTag: null }
      ],
      overview: null
    },
    {
      id: "ap-chem",
      name: "AP Chemistry",
      subject: "Chemistry",
      ced: "https://apcentral.collegeboard.org/courses/ap-chemistry",
      units: [
        { n: 1, title: "Atomic Structure and Properties", term: null },
        { n: 2, title: "Compound Structure and Properties", term: null },
        { n: 3, title: "Properties of Substances and Mixtures", term: null },
        { n: 4, title: "Chemical Reactions", term: null },
        { n: 5, title: "Kinetics", term: null },
        { n: 6, title: "Thermochemistry", term: null },
        { n: 7, title: "Equilibrium", term: null },
        { n: 8, title: "Acids and Bases", term: null },
        { n: 9, title: "Thermodynamics and Electrochemistry", term: null }
      ],
      resources: [
        { id: "ka-chem", kind: "course", title: { zh: "Khan Academy · AP Chemistry", en: "Khan Academy · AP Chemistry" }, url: "https://www.khanacademy.org/science/ap-chemistry-beta", cn: "unknown", units: "all", teacherTag: null },
        { id: "chem-bili", kind: "video", title: { zh: "B 站搜索：AP Chemistry", en: "Bilibili search: AP Chemistry" }, url: "https://search.bilibili.com/all?keyword=AP%20Chemistry", cn: "direct", units: "all", teacherTag: null }
      ],
      overview: null
    },
    {
      id: "ap-stats",
      name: "AP Statistics",
      subject: "Math",
      ced: "https://apcentral.collegeboard.org/courses/ap-statistics",
      units: [
        { n: 1, title: "Exploring One-Variable Data", term: null },
        { n: 2, title: "Exploring Two-Variable Data", term: null },
        { n: 3, title: "Collecting Data", term: null },
        { n: 4, title: "Probability, Random Variables, and Probability Distributions", term: null },
        { n: 5, title: "Sampling Distributions", term: null },
        { n: 6, title: "Inference for Categorical Data: Proportions", term: null },
        { n: 7, title: "Inference for Quantitative Data: Means", term: null },
        { n: 8, title: "Inference for Categorical Data: Chi-Square", term: null },
        { n: 9, title: "Inference for Quantitative Data: Slopes", term: null }
      ],
      resources: [
        { id: "ka-stats", kind: "course", title: { zh: "Khan Academy · AP Statistics", en: "Khan Academy · AP Statistics" }, url: "https://www.khanacademy.org/math/ap-statistics", cn: "unknown", units: "all", teacherTag: null },
        { id: "stats-bili", kind: "video", title: { zh: "B 站搜索：AP Statistics", en: "Bilibili search: AP Statistics" }, url: "https://search.bilibili.com/all?keyword=AP%20Statistics", cn: "direct", units: "all", teacherTag: null }
      ],
      overview: null
    }
  ],

  /* ---------- Cheat sheets (#6) ----------
     Standard formulas and well-known pitfalls only. Each item can be hidden for self-testing:
     q = prompt shown, a = answer revealed on tap. */
  cheatSheets: [
    {
      id: "phys1-u1",
      course: "ap-phys1",
      unit: 1,
      title: { zh: "AP Physics 1 · Unit 1 运动学", en: "AP Physics 1 · Unit 1 Kinematics" },
      items: [
        { q: { zh: "匀加速：v 与 t 的关系", en: "Constant a: v in terms of t" }, a: "v = v₀ + a·t" },
        { q: { zh: "匀加速：位移与 t 的关系", en: "Constant a: Δx in terms of t" }, a: "Δx = v₀·t + ½·a·t²" },
        { q: { zh: "匀加速：不含 t 的公式", en: "Constant a: equation without t" }, a: "v² = v₀² + 2a·Δx" },
        { q: { zh: "平均速度（匀加速时）", en: "Average velocity (constant a)" }, a: "v̄ = Δx / Δt = (v₀ + v) / 2" },
        { q: { zh: "抛体运动：水平方向加速度", en: "Projectile: horizontal acceleration" }, a: { zh: "aₓ = 0（忽略空气阻力）", en: "aₓ = 0 (ignoring air resistance)" } }
      ],
      pitfalls: [
        { zh: "位移（有方向）和路程（没有方向）不是一回事。", en: "Displacement has a direction; distance does not." },
        { zh: "v–t 图：斜率是加速度，图线下面积是位移。", en: "On a v–t graph, slope = acceleration and area = displacement." },
        { zh: "抛体到最高点时竖直速度为 0，但加速度仍是 g。", en: "At a projectile's peak, vertical velocity is 0 but acceleration is still g." },
        { zh: "先定正方向，再代入正负号。", en: "Pick a positive direction before plugging in signs." }
      ]
    },
    {
      id: "micro-u2",
      course: "ap-micro",
      unit: 2,
      title: { zh: "AP Micro · Unit 2 供给与需求", en: "AP Micro · Unit 2 Supply and Demand" },
      items: [
        { q: { zh: "需求价格弹性", en: "Price elasticity of demand" }, a: { zh: "Ed = %ΔQd / %ΔP（取绝对值）", en: "Ed = %ΔQd / %ΔP (absolute value)" } },
        { q: { zh: "|Ed| > 1 时降价，总收入怎么变？", en: "If |Ed| > 1 and price falls, total revenue…" }, a: { zh: "增加（富有弹性）", en: "Rises (elastic demand)" } },
        { q: { zh: "消费者剩余在图上的位置", en: "Where consumer surplus sits on the graph" }, a: { zh: "需求曲线以下、价格线以上的面积", en: "Area below the demand curve and above the price" } },
        { q: { zh: "有效的价格上限画在哪里？", en: "Where is a binding price ceiling drawn?" }, a: { zh: "均衡价格以下，造成短缺", en: "Below the equilibrium price, causing a shortage" } }
      ],
      pitfalls: [
        { zh: "价格变化只会沿曲线移动（需求量变化），不会让曲线平移。", en: "A price change moves along the curve (change in quantity demanded); it does not shift the curve." },
        { zh: "收入、偏好、相关商品价格、预期、买家数量变化才会让需求曲线平移。", en: "Income, tastes, related prices, expectations and number of buyers shift demand." },
        { zh: "FRQ 画图要标轴（P、Q）、曲线名和新旧均衡点。", en: "FRQ graphs need labeled axes (P, Q), labeled curves, and old/new equilibria." }
      ]
    },
    {
      id: "calcbc-u10",
      course: "ap-calc-bc",
      unit: 10,
      title: { zh: "AP Calc BC · Unit 10 级数判别法", en: "AP Calc BC · Unit 10 Series Tests" },
      items: [
        { q: { zh: "几何级数 Σ arⁿ 何时收敛？和是多少？", en: "When does Σ arⁿ converge, and to what?" }, a: { zh: "|r| < 1 时收敛，和为 a / (1 − r)", en: "Converges when |r| < 1; sum = a / (1 − r)" } },
        { q: { zh: "p 级数 Σ 1/nᵖ 何时收敛？", en: "When does Σ 1/nᵖ converge?" }, a: "p > 1" },
        { q: { zh: "第 n 项判别法能证明什么？", en: "What can the nth-term test prove?" }, a: { zh: "只能证明发散：若 lim aₙ ≠ 0 则发散", en: "Only divergence: if lim aₙ ≠ 0, the series diverges" } },
        { q: { zh: "比值判别法", en: "Ratio test" }, a: { zh: "L = lim |aₙ₊₁ / aₙ|：L < 1 收敛，L > 1 发散，L = 1 无法判断", en: "L = lim |aₙ₊₁ / aₙ|: L < 1 converges, L > 1 diverges, L = 1 inconclusive" } },
        { q: { zh: "交错级数误差界", en: "Alternating series error bound" }, a: { zh: "|误差| ≤ 第一项被舍去的项的绝对值", en: "|error| ≤ absolute value of the first omitted term" } }
      ],
      pitfalls: [
        { zh: "lim aₙ = 0 不代表级数收敛（例：调和级数 Σ 1/n 发散）。", en: "lim aₙ = 0 does not mean the series converges (the harmonic series diverges)." },
        { zh: "求收敛区间时，两个端点要单独检验。", en: "Check both endpoints separately when finding an interval of convergence." }
      ]
    },
    {
      id: "chem-u7",
      course: "ap-chem",
      unit: 7,
      title: { zh: "AP Chemistry · Unit 7 化学平衡", en: "AP Chemistry · Unit 7 Equilibrium" },
      items: [
        { q: { zh: "aA + bB ⇌ cC + dD 的 K 表达式", en: "K for aA + bB ⇌ cC + dD" }, a: "K = [C]ᶜ[D]ᵈ / ([A]ᵃ[B]ᵇ)" },
        { q: { zh: "Q < K 时反应往哪边进行？", en: "If Q < K, which way does the reaction shift?" }, a: { zh: "向正反应方向（生成物一侧）", en: "Forward, toward products" } },
        { q: { zh: "反应式反过来写，K 变成？", en: "Reverse the reaction: new K?" }, a: "1 / K" },
        { q: { zh: "反应式系数乘以 n，K 变成？", en: "Multiply coefficients by n: new K?" }, a: "Kⁿ" }
      ],
      pitfalls: [
        { zh: "纯固体和纯液体不写进 K 表达式。", en: "Pure solids and liquids are left out of K." },
        { zh: "只有温度变化会改变 K；浓度、压强变化只改变 Q。", en: "Only temperature changes K; concentration or pressure changes affect Q." },
        { zh: "催化剂不改变 K，也不移动平衡。", en: "A catalyst does not change K or shift equilibrium." }
      ]
    }
  ],

  /* ---------- Teacher office hours (#10) ----------
     Only add a teacher after they agreed to be listed. Empty → the block is hidden.
     { teacher: "…", subject: "Physics", day: 1-5 (Mon-Fri), from: "15:40", to: "16:20",
       room: "…", note: { zh, en }, updated: "2026-12-11" } */
  officeHours: [],

  // Form for seniors to fill in course overviews (#8). Empty → the button stays hidden.
  overviewFormUrl: ""
};
