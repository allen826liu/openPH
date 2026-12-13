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
        { n: 1, title: "Kinematics", term: "fall" },
        { n: 2, title: "Force and Translational Dynamics", term: "fall" },
        { n: 3, title: "Work, Energy, and Power", term: "fall" },
        { n: 4, title: "Linear Momentum", term: "fall" },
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
     q = prompt shown, a = answer revealed on tap.
     source (optional): { zh, en } — where the content came from, shown on the sheet. */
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
,
    {
      id: "physc-mech-u1",
      course: "ap-physc-mech",
      unit: 1,
      title: { zh: "AP Physics C: Mechanics · Unit 1 运动学", en: "AP Physics C: Mechanics · Unit 1 Kinematics" },
      source: { zh: "自测题和易错点整理自 G10 作业及订正，仅供参考", en: "Questions and traps compiled from G10 homework and corrections; for reference only" },
      items: [
        { q: { zh: "已知位置函数 x(t)，如何求瞬时速度 v(t) 与瞬时加速度 a(t)？", en: "Given position x(t), how do you find instantaneous velocity v(t) and acceleration a(t)?" }, a: "v(t) = dx/dt, a(t) = dv/dt = d²x/dt²" },
        { q: { zh: "已知速度函数 v(t) 与加速度函数 a(t)，如何用积分求位移 Δx 与速度变化量 Δv？", en: "Given v(t) and a(t), how do you find displacement Δx and change in velocity Δv by integration?" }, a: "Δx = ∫[t₁→t₂] v(t) dt, Δv = ∫[t₁→t₂] a(t) dt" },
        { q: { zh: "一维匀变速直线运动（constant acceleration）的三条核心方程是什么？", en: "What are the three core equations for 1D motion with constant acceleration?" }, a: "v = v₀ + at; Δx = v₀t + (1/2)at²; v² = v₀² + 2aΔx" },
        { q: { zh: "平地发射的斜抛物体（初速 v₀、仰角 θ），其最大高度与水平射程公式是什么？何时射程最大？", en: "For a level-ground projectile launched at speed v₀ and angle θ, what are the maximum height and horizontal range, and at what angle is range maximized?" }, a: { zh: "h_max = (v₀ sin θ)² / (2g)，R = v₀² sin(2θ) / g；当 θ = 45° 时水平射程最大。", en: "h_max = (v₀ sin θ)² / (2g), R = v₀² sin(2θ) / g; horizontal range is maximized at θ = 45°." } },
        { q: { zh: "速度与加速度满足什么条件时，物体的速率（speed）增大、减小或保持不变？", en: "Under what condition relating velocity and acceleration does an object's speed increase, decrease, or stay constant?" }, a: { zh: "一维中 v 与 a 同号时加速、异号时减速；二维中 v · a > 0 时速率增大、v · a < 0 时减小、v · a = 0（a ⊥ v）时速率恒定。", en: "In 1D, speed increases when v and a have the same sign and decreases when opposite; in 2D, speed increases if v · a > 0, decreases if v · a < 0, and stays constant if v · a = 0 (a ⊥ v)." } },
        { q: { zh: "在运动学中，物体 A 相对物体 B 的速度如何用矢量表示？", en: "How is the velocity of object A relative to object B expressed in vector form?" }, a: "v_(A/B) = v_A − v_B" }
      ],
      pitfalls: [
        { zh: "求速度变化量 |Δv| = |v₂ − v₁| 或二维相对速度时，容易直接拿两个速率做标量相减，忽略矢量方向与分量合成（如勾股定理）。", en: "When computing velocity change |Δv| = |v₂ − v₁| or 2D relative speed, it is easy to subtract scalar speeds directly instead of subtracting vector components (or applying the Pythagorean theorem)." },
        { zh: "画矢量差 B − A 容易把方向画反成 A − B，求相对位置易搞反减数顺序，用 arctan(V_y / V_x) 求方向角时也容易写反分量或漏判象限。", en: "Graphical vector subtraction B − A is easily reversed to A − B, relative-position subtraction order is easily flipped, and arctan(V_y / V_x) is prone to swapping components or missing the quadrant." },
        { zh: "对多项式速度函数求导画 a(t) 图时容易漏抄常数项负号；判断速率增减时不能只看加速度为正，而必须结合速度方向判断（v · a > 0）。", en: "Differentiating polynomial v(t) functions can lead to sign errors in the intercept of a(t); justifying increasing speed requires checking that acceleration aligns with velocity (v · a > 0), not merely that a is positive." },
        { zh: "匀变速平均速度公式易误写为 (v − v₀)/2，高台斜抛容易混乱 v₀y 与 g 的正负号约定；存在折返的运动中需在 v(t) = 0 处分段积分 ∫|v(t)| dt 来求路程而非直接用位移。", en: "Average velocity under constant acceleration can be miswritten as (v − v₀)/2, cliff launches easily mix up signs for v₀y and g, and motion with direction reversal requires splitting ∫|v(t)| dt at v = 0 for distance rather than using displacement." }
      ]
    },
    {
      id: "physc-mech-u2",
      course: "ap-physc-mech",
      unit: 2,
      title: { zh: "AP Physics C: Mechanics · Unit 2 力与平动动力学", en: "AP Physics C: Mechanics · Unit 2 Force and Translational Dynamics" },
      source: { zh: "自测题和易错点整理自 G10 作业及订正，仅供参考", en: "Questions and traps compiled from G10 homework and corrections; for reference only" },
      items: [
        { q: { zh: "牛顿第二定律的微分形式是什么？", en: "What is the differential form of Newton's second law for a constant-mass object?" }, a: "ΣF = ma = m(dv/dt)" },
        { q: { zh: "最大静摩擦力与滑动摩擦力的公式分别是什么？", en: "What are the formulas for maximum static friction and kinetic friction?" }, a: "f_s,max = μ_s N; f_k = μ_k N" },
        { q: { zh: "理想弹簧胡克定律及串联弹簧等效劲度系数公式是什么？", en: "What are Hooke's law for an ideal spring and the equivalent spring constant for springs in series?" }, a: "F_s = −kΔx; 1/k_eq = Σ(1/k_n)" },
        { q: { zh: "在线性阻力 F_r = −bv 下，水平初速 v₀ 减速与静止下落两种情况的 v(t) 解析解及时间常数 τ 是什么？", en: "Under linear drag F_r = −bv, what are v(t) and the time constant τ for horizontal slowing from v₀ and for falling from rest?" }, a: "τ = m/b; horizontal: v(t) = v₀ e^(−t/τ); falling: v(t) = v_T(1 − e^(−t/τ)), v_T = mg/b" },
        { q: { zh: "在二次阻力 F_r = −Dv² 下，下落物体的终末速度 v_T 是多少？", en: "What is the terminal speed v_T of a falling object subject to quadratic drag F_r = −Dv²?" }, a: "v_T = √(mg / D)" },
        { q: { zh: "存在空气阻力时，竖直上抛的上升时间与落回原处的下落时间哪个更长？为什么？", en: "With air resistance, is the time to rise or the time to fall back to the launch height longer, and why?" }, a: { zh: "下落时间更长；上升时阻力与重力同向（a_up = g + f/m），下落时阻力与重力反向（a_down = g − f/m），相同路程下下落平均加速度更小。", en: "Falling takes more time; drag acts with gravity while rising (larger average deceleration) and opposes gravity while falling (smaller average acceleration) over the same distance." } }
      ],
      pitfalls: [
        { zh: "当存在斜向拉力/推力或处于斜面时，支持力 N 不等于 mg；列垂直方向平衡方程时易写反 N 与 mg、F sin θ 的正负号，或在含摩擦受力图中漏画支持力 N。", en: "Under angled forces or on inclines, normal force N does not equal mg; perpendicular force balance easily flips signs among N, mg, and F sin θ, and FBDs with friction can omit N." },
        { zh: "多绳静平衡联立 ΣF_x = 0 与 ΣF_y = 0 求解时，代入消元容易把两根绳张力数值对调，也容易漏答题目同时要求求解的角度或忽略指定的 g 值。", en: "Solving simultaneous static-equilibrium equations for multiple cables can swap tension values during substitution, omit a requested angle, or use g = 10 when g = 9.80 m/s² is specified." },
        { zh: "容易混淆线性阻力的两个指数解——无重力水平减速是 v₀ e^(−t/τ)，静止下落才是 v_T(1 − e^(−t/τ))；求区间 [t₁, t₂] 速度变化量时也易漏减初时刻速度 v(t₁)。", en: "The two linear-drag solutions are easily confused—horizontal decay follows v₀ e^(−t/τ) while falling from rest follows v_T(1 − e^(−t/τ)); finding Δv over [t₁, t₂] also risks omitting v(t₁)." },
        { zh: "非线性实验图像线性化时（如横轴取 (Δx)³），坐标轴与斜率容易沿用原始单位（误写为 m 和 N/m 而非 m³ 和 N/m³）；验证公式应通过改变自变量作图求斜率而非仅靠单组数据代入。", en: "When linearizing nonlinear lab data (e.g., plotting vs. (Δx)³), axis and slope units are easily mislabeled as m and N/m instead of m³ and N/m³; verifying a law requires varying an independent variable and checking a linear slope rather than single-point substitution." }
      ]
    },
    {
      id: "physc-mech-u3",
      course: "ap-physc-mech",
      unit: 3,
      title: { zh: "AP Physics C: Mechanics · Unit 3 功、能量与功率", en: "AP Physics C: Mechanics · Unit 3 Work, Energy, and Power" },
      source: { zh: "自测题和易错点整理自 G10 作业及订正，仅供参考", en: "Questions and traps compiled from G10 homework and corrections; for reference only" },
      items: [
        { q: { zh: "平动动能与动能定理（work-energy theorem）的表达式是什么？", en: "What are the expressions for translational kinetic energy and the work-energy theorem?" }, a: "K = (1/2)mv²; W_net = ΔK = K_f − K_i" },
        { q: { zh: "恒力做功与一维/矢量变力做功的积分公式是什么？", en: "What are the formulas for work done by a constant force and by a varying force?" }, a: "W = F·d = Fd cos θ; W = ∫ F(x) dx = ∫ F · dr" },
        { q: { zh: "一维保守力 F_x 与势能函数 U(x) 之间的微分和积分关系是什么？", en: "What are the differential and integral relationships between a 1D conservative force F_x and potential energy U(x)?" }, a: "F_x = −dU/dx; ΔU = −∫[x₁→x₂] F_x(x) dx" },
        { q: { zh: "在势能曲线 U(x) 上，如何区分稳定平衡（stable）、不稳定平衡（unstable）与随遇平衡（neutral）？", en: "On a potential energy curve U(x), how do you distinguish stable, unstable, and neutral equilibrium?" }, a: { zh: "三者均满足 dU/dx = 0（F = 0）：极小值点（凹向上，d²U/dx² > 0）为稳定平衡，极大值点（凹向下，d²U/dx² < 0）为不稳定平衡，水平平台段为随遇平衡。", en: "All require dU/dx = 0 (F = 0): a local minimum (concave up, d²U/dx² > 0) is stable, a local maximum (concave down, d²U/dx² < 0) is unstable, and a flat region is neutral." } },
        { q: { zh: "滑块沿无摩擦斜面下滑并压缩弹簧，动能何时达到最大？", en: "When a block slides down a frictionless ramp and compresses a spring, at what point is its kinetic energy greatest?" }, a: { zh: "不是刚接触弹簧瞬间，而是压缩到合外力为零（kx = mg sin θ）的平衡位置时动能最大。", en: "Not at initial contact, but when the spring is compressed to the equilibrium point where net force is zero (kx = mg sin θ)." } }
      ],
      pitfalls: [
        { zh: "滑块沿斜面滑下撞击弹簧时，容易误以为刚接触弹簧动能立刻开始减小；实际上在弹力小于 mg sin θ 前滑块仍在加速，合外力为零处动能才最大。", en: "When a block slides down a ramp into a spring, it is easy to assume kinetic energy peaks at contact; in fact, the block keeps accelerating until the spring force balances mg sin θ (zero net force)." },
        { zh: "变力做功易误套恒力公式 W = F·d，或忽略 F · dr 点积（把沿 y 方向的位移直接代进只沿 î 方向的 F(x) dx 积分）；判定保守力时也容易漏掉闭合路径做功为零的核心依据。", en: "Varying-force work is easily miscalculated with W = F·d or by ignoring the dot product F · dr (integrating an x-directed force along a y-displacement); conservative-force justification must cite zero closed-path work / path independence." },
        { zh: "在 U(x) 势能曲线上，容易误以为无阻尼粒子最终会停在势能极小值点（实则在两折返点间往复振荡），或把斜率不为零的普通斜坡点误判为不稳定平衡点、遗漏极值点处受力为零。", en: "On U(x) curves, students can mistakenly say a conservative particle settles at a potential minimum (rather than oscillating between turning points), misclassify nonzero-slope points as unstable equilibrium, or miss that |F| = 0 at local extrema." },
        { zh: "求解摩擦力导致的初动能损失比例（fraction lost）时，审题容易混淆“剩余比例 K_f / K_i”与“损失比例 (K_i − K_f) / K_i”。", en: "When asked for the fraction of initial kinetic energy lost to friction, it is easy to report the remaining fraction K_f / K_i instead of the lost fraction (K_i − K_f) / K_i." }
      ]
    },
    {
      id: "physc-mech-u4",
      course: "ap-physc-mech",
      unit: 4,
      title: { zh: "AP Physics C: Mechanics · Unit 4 线性动量", en: "AP Physics C: Mechanics · Unit 4 Linear Momentum" },
      source: { zh: "自测题和易错点整理自 G10 作业及订正，仅供参考", en: "Questions and traps compiled from G10 homework and corrections; for reference only" },
      items: [
        { q: { zh: "线性动量 p 与平动动能 K 之间的直接关系式是什么？", en: "What is the direct relationship between linear momentum magnitude p and translational kinetic energy K?" }, a: "p = mv; K = p² / (2m)" },
        { q: { zh: "冲量-动量定理（impulse-momentum theorem）的积分形式与平均力形式是什么？", en: "What are the integral and average-force forms of the impulse-momentum theorem?" }, a: "J = Δp = ∫[t₁→t₂] F_net(t) dt = F_avg Δt" },
        { q: { zh: "牛顿第二定律的动量形式是什么？", en: "What is Newton's second law expressed in terms of linear momentum?" }, a: "F_net = dp/dt" },
        { q: { zh: "相同初速度撞向硬墙与软垫墙并完全粘住时，峰值力、碰撞时间及 F(t) 图像下面积如何变化？", en: "When identical clay hits a padded wall instead of a hard wall at the same speed and sticks, how do peak force, collision duration, and area under F(t) change?" }, a: { zh: "冲量（F(t) 图像下面积）不变，碰撞持续时间增大，最大作用力（峰值力）减小。", en: "Impulse (area under F(t)) stays the same, collision duration increases, and maximum force decreases." } },
        { q: { zh: "若物体沿一维直线以速率 v_i 撞击后以速率 v_f 反向弹回，其所受冲量大小是多少？", en: "If an object moving at speed v_i reverses direction upon collision and rebounds at speed v_f along the same line, what is the magnitude of the impulse it receives?" }, a: "|J| = |Δp| = m(v_f + v_i)" }
      ],
      pitfalls: [
        { zh: "题目给出碰撞前后速率（speeds）且物体发生反向弹回时，容易漏加负号而误算为 m|v_f − v_i|，实际动量变化大小应为 m(v_f + v_i)。", en: "When speeds are given for a rebounding object that reverses direction, ignoring the sign flip leads to m|v_f − v_i| instead of the correct impulse magnitude m(v_f + v_i)." },
        { zh: "运用 J = Δp 时容易混淆系统边界：若已知外部某物体对人-椅系统施加的冲量，动量变化对应的质量是人-椅系统质量，不能把施力物体本身的质量也错算进去。", en: "When applying J = Δp, system boundaries are easily confused: if a given impulse acts on a student-chair system from a caught object, that impulse changes the momentum of the student-chair mass alone, not the combined mass including the external agent." },
        { zh: "对持续喷出介质的变质量系统（如喷水小车），即使每个相同时间间隔 Δt 内获得的推力冲量相等，也会因剩余总质量减小而使加速度不断增大，容易误判为恒定加速度。", en: "In a variable-mass launcher ejecting water at a steady rate, equal impulse per Δt produces an increasing acceleration—not constant acceleration—because the remaining system mass decreases." }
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
