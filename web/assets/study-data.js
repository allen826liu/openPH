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
     units[].topics / problemTypes / beyondCED (optional): what PH actually covered in that unit.
       topics: [{ zh, en, type: "concept" | "method" | "calculus" | "theorem" }];
       problemTypes, beyondCED, emphasis (points stressed in class): [{ zh, en }].
       Course-level unitNotesSource: { zh, en } says where these came from.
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
      unitNotesSource: { zh: "知识点和题型整理自 G10 作业，仅供参考", en: "Topics and problem types compiled from G10 homework; for reference only" },
      units: [
        {
        n: 1,
        title: "Kinematics",
        term: "fall",
        topics: [
          { zh: "区分标量（scalar）与矢量（vector），并掌握单位矢量（unit vector）表示法 î、ĵ 及分量分解与合成。", en: "Distinguish scalars from vectors, and express vectors in unit-vector notation (î, ĵ) via component decomposition and recomposition.", type: "method" },
          { zh: "运用几何法与分量法进行矢量加减运算，正确判断合成矢量与矢量差（如 B − A）的大小和方向。", en: "Perform vector addition and subtraction graphically and by components, accurately determining the magnitude and direction of vector differences such as B − A.", type: "method" },
          { zh: "理解位移（displacement）与路程（distance）、平均速度（average velocity）与平均速率（average speed）及瞬时量之间的物理区别。", en: "Understand the physical distinctions between displacement and distance, average velocity and average speed, and instantaneous kinematic quantities.", type: "concept" },
          { zh: "应用一维匀变速直线运动方程（SUVAT equations）求解自由落体（free fall）、竖直上抛（upward projection）及分段运动问题。", en: "Apply 1D constant-acceleration kinematics equations (SUVAT) to solve free-fall, upward-projection, and multi-stage linear motion problems.", type: "method" },
          { zh: "在 x(t)、v(t)、a(t) 运动图像之间相互转换，利用斜率表示导数、有向面积表示积分来判断运动方向与折返点。", en: "Translate among x(t), v(t), and a(t) motion graphs using slopes as derivatives and signed areas as integrals to identify motion direction and turning points.", type: "concept" },
          { zh: "在一维与二维运动中，通过求导由位置函数 r(t) 得到 v(t) 和 a(t)，通过定积分由 a(t)、v(t) 反求速度、位移以及总路程 ∫|v(t)| dt。", en: "Use differentiation in 1D and 2D to obtain v(t) and a(t) from r(t), and definite integration with initial conditions to recover velocity, displacement, and total distance ∫|v(t)| dt.", type: "calculus" },
          { zh: "理解惯性参考系（reference frame）与一维/二维相对速度（relative velocity），能在不同参考系间平移 v(t) 图像并建立速度矢量三角形。", en: "Analyze inertial reference frames and 1D/2D relative velocity by shifting v(t) graphs between frames and constructing velocity vector triangles.", type: "concept" },
          { zh: "利用水平匀速与竖直匀变速的运动独立性，求解平抛（horizontal projectile）与斜抛（angled projectile）的飞行时间、最大高度、水平射程及落地速度矢量。", en: "Use the independence of horizontal and vertical motion to solve horizontal and angled projectile problems for flight time, maximum height, horizontal range, and impact velocity vector.", type: "method" }
        ],
        problemTypes: [
          { zh: "矢量分量分解、多矢量合成与单位矢量表示（含方向角与相对位置矢量）", en: "Vector component resolution, multi-vector resultant calculation, and unit-vector notation (including angles and relative position)" },
          { zh: "已知 x(t)、v(t) 或 a(t) 的解析式，通过求导与定积分互推运动量、求极值速度与总路程", en: "Differentiating and integrating analytic x(t), v(t), or a(t) functions to find kinematic quantities, extremum speeds, and total distance" },
          { zh: "运动图像（x-t、v-t、a-t）相互转换及不同参考系下的 v(t) 图像平移", en: "Translating among x-t, v-t, and a-t graphs and shifting v(t) graphs across inertial reference frames" },
          { zh: "自由落体与高台竖直上抛（求最高点、落地时间、总路程及平均速率/平均速度）", en: "Free fall and vertical upward projection from a height (max height, time of flight, total distance, and average speed vs. velocity)" },
          { zh: "平抛与斜抛运动（含高台/斜面起抛、落地速度矢量、射程最大化证明与轨迹方程）", en: "Horizontal and angled projectile motion (including cliff/incline launches, impact velocity vector, max-range proof, and trajectory equation)" },
          { zh: "二维相对速度矢量问题（渡河问题、地面与飞行器参考系速度合成）", en: "2D relative-velocity vector problems (river crossing and ground vs. moving-aircraft frames)" }
        ],
        beyondCED: [
          { zh: "系统性的纯微积分先修训练：涵盖多项式、指数 e^(ax)、对数 ln(ax)、三角函数求导，复合函数链式法则（chain rule），以及换元积分法（u-substitution）。", en: "Dedicated pure-calculus prerequisite drills  covering differentiation of polynomials, exponentials e^(ax), logarithms ln(ax), and trig functions, chain rule, and u-substitution integration." },
          { zh: "抛体运动轨迹方程 y(x) = x tan θ − g x² / (2 v₀² cos² θ) 的消参推导与直接应用。", en: "Eliminating time t to derive and apply the explicit parabolic trajectory equation y(x) = x tan θ − g x² / (2 v₀² cos² θ)." },
          { zh: "沿给定平面曲线 y = f(x) 运动的时间隐式求导（chain rule：dy/dt = (dy/dx)(dx/dt)）及恒定速率下加速度与速度正交（a · v = 0）的分析。", en: "Implicit time differentiation along an explicit curve y = f(x) using dy/dt = (dy/dx)(dx/dt), together with proving acceleration is perpendicular to velocity (a · v = 0) at constant speed." }
        ]
      },
        {
        n: 2,
        title: "Force and Translational Dynamics",
        term: "fall",
        topics: [
          { zh: "理解接触力（支持力、摩擦力、推力等）宏观上源于原子间电力（interatomic electric forces），并能根据所选系统（system）区分内力与外力。", en: "Recognize that macroscopic contact forces (normal, friction, applied push) originate from interatomic electric forces, and distinguish internal from external forces based on system choice.", type: "concept" },
          { zh: "在静平衡、斜面、阿特伍德机（Atwood machine）、滑轮平台、多木块接触及抛体等情境中规范绘制受力图（free-body diagram, FBD）。", en: "Construct accurate free-body diagrams (FBDs) for equilibrium, inclines, Atwood machines, pulley-platform systems, contacting blocks, and projectiles.", type: "method" },
          { zh: "理解牛顿第一定律（Newton's first law，合外力为零时保持静止或匀速直线运动）与牛顿第三定律（Newton's third law，相互作用力等大反向作用于不同物体）。", en: "Apply Newton's first law (translational equilibrium when net external force is zero) and Newton's third law (equal and opposite interaction force pairs acting on distinct objects).", type: "concept" },
          { zh: "运用牛顿第二定律 ΣF = ma = m(dv/dt) 列分量方程，求解电梯视重（apparent weight）、串联悬挂物张力、加速车厢摆角及无摩擦斜面加速度 a = g sin θ。", en: "Apply Newton's second law ΣF = ma = m(dv/dt) in component form to solve elevator apparent-weight, coupled hanging-mass tension, accelerating-frame pendulum angle, and frictionless incline (a = g sin θ) problems.", type: "method" },
          { zh: "区分静摩擦（f_s ≤ μ_s N）与动摩擦（f_k = μ_k N），在斜向施力与斜面问题中先由垂直方向平衡求支持力 N，再判断临界滑动条件或加速度。", en: "Distinguish static friction (f_s ≤ μ_s N) from kinetic friction (f_k = μ_k N), solving first for normal force N under angled forces or on inclines before determining sliding thresholds or acceleration.", type: "method" },
          { zh: "掌握理想弹簧胡克定律（Hooke's law, F_s = −kΔx）及串联弹簧等效劲度系数公式 1/k_eq = Σ(1/k_n)，并能设计实验通过图像线性化测定劲度系数。", en: "Apply Hooke's law (F_s = −kΔx) and the series equivalent spring-constant relation 1/k_eq = Σ(1/k_n), and design linearized graphical experiments to determine spring parameters.", type: "method" },
          { zh: "定性分析与速度相关的阻力（linear drag F_r = −kv 与 quadratic drag F_r = −bv²），理解终末速度（terminal velocity, a = 0）及有空气阻力时竖直上抛上升时间小于下落时间的物理原因。", en: "Qualitatively analyze velocity-dependent resistive forces (linear −kv and quadratic −bv²), terminal velocity (a = 0), and why rising time is shorter than falling time under air drag.", type: "concept" },
          { zh: "对线性阻力建立一阶微分方程（m dv/dt = −bv 或 mg − bv = m dv/dt），用分离变量法（separation of variables）推导速度 v(t)、加速度 a(t)、位移 x(t) 及时间常数 τ = m/b。", en: "Set up and solve separable first-order differential equations (m dv/dt = −bv and mg − bv = m dv/dt) to derive exponential v(t), a(t), x(t), and time constant τ = m/b for linear resistive motion.", type: "calculus" }
        ],
        problemTypes: [
          { zh: "多情境受力图（FBD）绘制与辨析（含斜面、阿特伍德机、多滑轮平台、多物体系统）", en: "Drawing and evaluating free-body diagrams across inclines, Atwood machines, multi-pulley platforms, and multi-block systems" },
          { zh: "共点力静态平衡求绳张力、弹簧秤读数、支持力与临界摩擦系数", en: "Static equilibrium problems solving for cable tensions, spring-scale readings, normal forces, and minimum static friction coefficients" },
          { zh: "牛顿第二定律综合计算（电梯视重、串联双物加速度与张力、加速参考系摆角）", en: "Newton's second law dynamics (elevator apparent weight, coupled masses, and hanging objects in accelerating frames)" },
          { zh: "含静摩擦/动摩擦的动力学问题（水平斜推拉、卡车防滑最大加减速度、斜面滑动判据）", en: "Dynamics with static and kinetic friction (angled push/pull, non-slip truck acceleration limits, and incline sliding criteria)" },
          { zh: "线性/二次阻力微分方程建立、分离变量积分、终末速度与 v(t)/a(t) 图像分析", en: "Resistive-force ODE setup, separation-of-variables integration, terminal velocity, and v(t)/a(t) graph analysis" },
          { zh: "实验设计与数据线性化（斜面测 g、串联弹簧验证及非线性弹簧斜率与单位分析）", en: "Experimental design and graph linearization (measuring g on an inclined air track, verifying series springs, and nonlinear spring slope/unit analysis)" }
        ],
        beyondCED: [
          { zh: "二次阻力 f = D v² 的解析积分推导：利用恒等式 d(arctanh x)/dx = 1/(1 − x²) 求解下落速度函数 v(t)。", en: "Analytical integration of quadratic drag f = D v² using d(arctanh x)/dx = 1/(1 − x²) to derive v(t) for a falling object." },
          { zh: "非理想三次弹簧力模型 F = k₁Δx + k₃(Δx)³ 的实验数据变换与线性化拟合（绘制 F − k₁Δx 对 (Δx)³ 图像求 k₃）。", en: "Linearizing experimental data for a non-ideal cubic spring force F = k₁Δx + k₃(Δx)³ by plotting F − k₁Δx versus (Δx)³ to extract k₃." },
          { zh: "完整实验报告写作规范：30 fps 手机视频逐帧计时、Desmos 线性回归、常数残余摩擦截距解释（a = g sin θ − c）及系统误差与改进分析。", en: "Full lab report methodology including 30 fps frame-by-frame video timing, Desmos linear regression, constant residual-friction intercept analysis (a = g sin θ − c), and systematic error evaluation." }
        ]
      },
        {
        n: 3,
        title: "Work, Energy, and Power",
        term: "fall",
        topics: [
          { zh: "理解平动动能（translational kinetic energy, K = (1/2)mv²）是与速度方向无关的标量，其数值依赖于所选惯性参考系。", en: "Understand translational kinetic energy (K = (1/2)mv²) as a direction-independent scalar whose value depends on the chosen inertial reference frame.", type: "concept" },
          { zh: "计算恒力及滑动摩擦力做的功（W = F · d = Fd cos θ），并运用动能定理（work-energy theorem, W_net = ΔK）求解末速度、刹车距离比例与往返摩擦能耗。", en: "Calculate work done by constant forces and kinetic friction (W = Fd cos θ), and apply the work-energy theorem (W_net = ΔK) to find final speeds, braking-distance scaling, and frictional energy loss.", type: "method" },
          { zh: "通过 F_x(x) 图像的有向面积或定积分 W = ∫ F · dr 计算变力做功，注意仅与位移平行的力分量做功（正交路径做功为零）。", en: "Compute work done by position-varying forces from the signed area under F_x(x) or by line integration W = ∫ F · dr, recognizing that perpendicular force components do zero work.", type: "calculus" },
          { zh: "理解保守力（conservative force，闭合路径做功为零、做功与路径无关）与势能（potential energy）的微积分互逆关系：F_x = −dU/dx 与 ΔU = −∫ F_x dx。", en: "Understand conservative forces (zero closed-path work, path independence) and their calculus relationship with potential energy: F_x = −dU/dx and ΔU = −∫ F_x dx.", type: "calculus" },
          { zh: "解读一维势能曲线 U(x)：通过 dU/dx = 0 定位稳定、不稳定与随遇平衡点，确定折返点（turning points）、有界振荡区间并由 −(1/m) dU/dx 画出 a(x) 图像。", en: "Interpret 1D potential energy curves U(x) to locate stable, unstable, and neutral equilibria (dU/dx = 0), identify turning points and bounded oscillations, and sketch a(x) = −(1/m) dU/dx.", type: "concept" },
          { zh: "在仅有保守力做功的系统中应用机械能守恒（E = K + U = 常量）由 U(x) 曲线求任意位置与最大速率，并判断物体动能取极大值的力学条件（合力为零）。", en: "Apply conservation of mechanical energy (E = K + U = constant) on U(x) curves to find speeds and maximum speed, and identify zero net force as the condition for maximum kinetic energy.", type: "method" }
        ],
        problemTypes: [
          { zh: "动能概念与图像/参考系辨析（x-t 与 v-t 图读动能、空气阻力下 K(t) 图、不同参考系下动能变化）", en: "Conceptual kinetic energy analysis (reading K from x-t and v-t graphs, K(t) under air drag, and reference-frame dependence)" },
          { zh: "恒力与摩擦力做功结合动能定理（斜拉木箱、汽车刹车距离、斜面往返滑行摩擦损耗）", en: "Constant-force and friction work with the work-energy theorem (angled pulling, braking distance, and up-and-down incline trips)" },
          { zh: "F(x) 图像求有向面积及多项式/分量变力定积分求功与末速度", en: "Finding work and final speed from signed areas under F(x) graphs and definite integrals of varying forces" },
          { zh: "闭合路径检验保守力并由 F_x(x) 推导势能函数 U(x)", en: "Testing whether a force is conservative via closed paths and integrating to obtain U(x)" },
          { zh: "势能曲线 U(x) 综合分析（平衡点分类、折返点与振荡、机械能守恒求速率、画 a(x) 图）", en: "Potential energy curve U(x) analysis (equilibrium classification, turning points and oscillation, speeds via E = K + U, and sketching a(x))" }
        ]
      },
        {
        n: 4,
        title: "Linear Momentum",
        term: "fall",
        topics: [
          { zh: "理解线性动量（linear momentum, p = mv）是与速度同向的矢量，掌握 K = p²/(2m) 的比例换算，并定性分析变质量开放系统（如漏水小车、喷水推车）的动量与加速度变化。", en: "Understand linear momentum (p = mv) as a vector parallel to velocity, relate it to kinetic energy via K = p²/(2m), and qualitatively analyze momentum and acceleration in variable-mass systems.", type: "concept" },
          { zh: "通过位置函数求导 p(t) = m(dx/dt) 及由 x(t) 图像斜率变化计算瞬时动量与动量变化量 Δp。", en: "Compute instantaneous momentum by differentiating position p(t) = m(dx/dt) and determine momentum changes Δp from slopes of x(t) graphs.", type: "calculus" },
          { zh: "应用冲量-动量定理（impulse-momentum theorem, J = Δp = F_avg Δt），利用 F_net(t) 图像有向面积分析冲量，解释软硬碰撞中峰值力与作用时间的权衡，并处理一维反弹与二维斜碰矢量冲量。", en: "Apply the impulse-momentum theorem (J = Δp = F_avg Δt), find impulse from signed areas under F_net(t), explain peak-force vs. collision-duration trade-offs, and solve 1D rebound and 2D oblique vector impulse problems.", type: "method" },
          { zh: "对随时间变化的力 F(t)（含一维多项式、二维矢量函数及指数衰减广义积分 ∫[0→∞] F₀ e^(−bt) dt）求定积分计算冲量与速度变化量。", en: "Integrate time-varying forces F(t)—including polynomials, 2D vector forces, and improper exponential integrals ∫[0→∞] F₀ e^(−bt) dt—to determine impulse and velocity change.", type: "calculus" }
        ],
        problemTypes: [
          { zh: "动量与动能比例换算（K = p²/(2m)）及由 x(t) 解析式或图像求动量与 Δp", en: "Momentum-kinetic energy scaling (K = p²/(2m)) and computing p or Δp from x(t) functions and graphs" },
          { zh: "变力 F(t) 求冲量积分（含多项式、二维矢量分量、斜面合力及指数衰减广义积分）", en: "Integrating time-varying forces F(t) for impulse (polynomials, 2D vectors, incline net force, and improper exponential integrals)" },
          { zh: "F(t) 图像有向面积比较冲量与功、硬墙 vs 软墙碰撞定性分析", en: "Comparing impulse and work via F(t) signed areas and analyzing hard vs. padded collisions" },
          { zh: "一维反弹与二维斜碰求动量变化矢量及平均冲击力 F_avg = Δp / Δt", en: "1D rebound and 2D oblique collision vector calculations for Δp and average impact force F_avg = Δp / Δt" },
          { zh: "开放/变质量系统（漏水小车、持续喷水装置）的动量与加速度定性分析", en: "Qualitative momentum and acceleration analysis for open/variable-mass systems (leaking cart, water launcher)" }
        ],
        beyondCED: [
          { zh: "结合材料压强/应力极限（force density）F = P·A 换算碰撞最大允许冲击力，再衔接冲量-动量定理求极限碰撞速率。", en: "Converting maximum material stress (force density) into force via F = P·A before applying the impulse-momentum theorem to find maximum safe impact speed." }
        ]
      },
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
      unitNotesSource: { zh: "知识点和题型整理自 PH 课件和作业，仅供参考", en: "Topics and problem types compiled from PH slides and homework; for reference only" },
      units: [
        {
        n: 1,
        title: "Limits and Continuity",
        term: "fall",
        topics: [
          { zh: "极限（limit）刻画自变量趋近某点时函数值的趋近趋势，与函数在该点本身是否有定义无关。", en: "A limit describes the value a function approaches near a point, independent of whether the function is defined at that point.", type: "concept" },
          { zh: "双侧极限存在的充要条件是左极限（left-sided limit）与右极限（right-sided limit）均存在且相等。", en: "A two-sided limit exists if and only if both the left-sided and right-sided limits exist and are equal.", type: "theorem" },
          { zh: "可利用极限的四则运算法则、幂法则及多项式、有理函数和三角函数的直接代入性质求极限。", en: "Limits can be evaluated using algebraic limit laws and direct substitution for polynomials, rational functions with nonzero denominators, and trigonometric functions in their domains.", type: "method" },
          { zh: "面对 0/0 型未定式（indeterminate form），可通过因式分解约分或根式有理化消去零因子后再代入。", en: "For 0/0 indeterminate forms, algebraically rewrite the expression by factoring and cancelling common factors or rationalizing radicals before substituting.", type: "method" },
          { zh: "除解析法外，还可通过函数图像（graphical approach）与数值表（numerical approach）估计极限值。", en: "Beyond analytical techniques, limits can be estimated from graphs and numerical tables of input-output values.", type: "method" },
          { zh: "夹逼定理（Squeeze Theorem / Sandwich Theorem）用上下界函数夹紧目标函数，并由此推出重要极限 lim[θ→0] (sin θ)/θ = 1。", en: "The Squeeze (Sandwich) Theorem bounds a target function between two functions sharing the same limit, establishing key trigonometric limits such as lim[θ→0] (sin θ)/θ = 1.", type: "theorem" },
          { zh: "当 x → ±∞ 时求极限（limits at infinity）可确定水平渐近线（horizontal asymptote），有理函数由分子分母最高次项主导。", en: "Evaluating limits as x → ±∞ identifies horizontal asymptotes, with rational functions governed by the leading terms of the numerator and denominator.", type: "method" },
          { zh: "若单侧极限趋于 +∞ 或 −∞，则对应直线 x = a 为垂直渐近线（vertical asymptote），且需排除可约去的零因子空心点。", en: "If a one-sided limit approaches +∞ or −∞ at x = a, then x = a is a vertical asymptote, provided the zero in the denominator does not cancel with the numerator.", type: "concept" },
          { zh: "函数在一点连续（continuity at a point）要求该点有定义、极限存在且极限值等于函数值；闭区间端点采用单侧连续定义。", en: "Continuity at an interior point c requires f(c) to be defined, lim[x→c] f(x) to exist, and lim[x→c] f(x) = f(c), with one-sided continuity used at closed-interval endpoints.", type: "concept" },
          { zh: "间断点（discontinuity）可分为可去间断（removable）、跳跃间断（jump）、无穷间断（infinite）等类型，可去间断可通过重新定义单点函数值消除。", en: "Discontinuities are classified as removable, jump, or infinite, and a removable discontinuity can be removed by redefining the function value at that point to equal the limit.", type: "concept" },
          { zh: "连续函数经四则运算（分母不为零）与复合运算后仍保持连续。", en: "Sums, differences, constant multiples, products, quotients with nonzero denominators, and compositions of continuous functions remain continuous.", type: "theorem" },
          { zh: "介值定理（Intermediate Value Theorem, IVT）保证在闭区间 [a, b] 上连续的函数必定取到 f(a) 与 f(b) 之间的每一个值。", en: "The Intermediate Value Theorem (IVT) guarantees that a function continuous on [a, b] attains every value between f(a) and f(b) at least once on [a, b].", type: "theorem" }
        ],
        problemTypes: [
          { zh: "由函数图像或数值表读取双侧极限、单侧极限并判断极限是否存在", en: "Reading two-sided and one-sided limits from graphs or tables and deciding whether a limit exists" },
          { zh: "用直接代入、因式分解、有理化或通分求含未定式的代数极限", en: "Evaluating algebraic limits using direct substitution, factoring, rationalizing, or combining fractions" },
          { zh: "用 Squeeze Theorem 证明振荡函数极限或利用 lim[θ→0] (sin θ)/θ = 1 计算三角极限", en: "Applying the Squeeze Theorem to oscillating limits or evaluating trigonometric limits using lim[θ→0] (sin θ)/θ = 1" },
          { zh: "求有理函数、含指数项函数在 x → ±∞ 时的极限，并找出全部 horizontal asymptote、vertical asymptote 与 hole", en: "Finding limits at ±∞ and identifying all horizontal asymptotes, vertical asymptotes, and holes for rational or exponential-rational functions" },
          { zh: "判断分段函数的连续性与间断点类型，并修改参数或函数值以消除可去间断", en: "Testing continuity of piecewise functions, classifying discontinuities, and removing removable discontinuities" },
          { zh: "利用 Intermediate Value Theorem 证明方程在指定闭区间内至少存在一个实根", en: "Using the Intermediate Value Theorem to justify the existence of at least one root on a closed interval" }
        ],
        beyondCED: [
          { zh: "将振荡间断（oscillating discontinuity，如 y = sin(1/x)）单独列为第四类间断点（CED Topic 1.10 仅重点划分 removable、jump、infinite 三类）。", en: "Explicitly classifying oscillating discontinuity (such as y = sin(1/x)) as a fourth named discontinuity category beyond CED Topic 1.10's three standard types." },
          { zh: "通过通分化简求解 ∞ − ∞ 型未定式极限（CED Topic 1.6 侧重 0/0 型，且 Topic 4.7 明确排除 ∞ − ∞ 型考核）。", en: "Algebraically evaluating ∞ − ∞ indeterminate limits via common denominators (CED focuses on 0/0 in Unit 1 and excludes ∞ − ∞ from AP exam assessment)." },
          { zh: "用单位圆三角形与扇形面积几何证明不等式 cos θ < (sin θ)/θ < 1（教材拓展证明，AP 考试不要求重现几何证明）。", en: "Proving cos θ < (sin θ)/θ < 1 geometrically via unit-circle areas (textbook enrichment proof not required on the AP exam)." }
        ]
      },
        {
        n: 2,
        title: "Differentiation: Definition and Fundamental Properties",
        term: "fall",
        topics: [
          { zh: "平均变化率（average rate of change）等于割线斜率 (f(b) − f(a))/(b − a)，令区间长度趋于 0 即得瞬时变化率与切线斜率。", en: "The average rate of change equals the secant slope (f(b) − f(a))/(b − a), whose limit as interval width approaches 0 yields the instantaneous rate of change and tangent slope.", type: "concept" },
          { zh: "导数（derivative）可通过差商极限定义为导函数 f′(x) = lim[h→0] (f(x+h) − f(x))/h，也可在定点写成 f′(a) = lim[x→a] (f(x) − f(a))/(x − a)。", en: "The derivative is defined via the limit of the difference quotient either as a function f′(x) = lim[h→0] (f(x+h) − f(x))/h or at a point f′(a) = lim[x→a] (f(x) − f(a))/(x − a).", type: "concept" },
          { zh: "根据函数图像各处切线斜率的正负与大小可画出 f′(x) 的草图，反之结合初始点与连续性也可由 f′(x) 推断 f(x) 的形状。", en: "The graph of f′ can be sketched from the slopes of f, and conversely a continuous function f can be sketched from f′ together with an initial condition.", type: "method" },
          { zh: "函数在 x₀ 处可导当且仅当左导数与右导数均有限存在且相等；尖角（corner）、尖点（cusp）、垂直切线（vertical tangent）与间断点均不可导。", en: "A function is differentiable at x₀ if and only if its one-sided derivatives are finite and equal; corners, cusps, vertical tangents, and discontinuities all cause differentiability to fail.", type: "concept" },
          { zh: "可导必连续定理：若 f 在 x = a 处可导，则 f 必在 x = a 处连续，但逆命题不成立。", en: "Differentiability implies continuity: if f is differentiable at x = a, then f is continuous at x = a, though the converse is false.", type: "theorem" },
          { zh: "掌握基本线性与幂函数求导法则：常数法则、power rule、常数倍法则与和差法则。", en: "Basic differentiation rules include the constant rule, power rule, constant multiple rule, and sum/difference rule.", type: "method" },
          { zh: "掌握积法则（product rule）与商法则（quotient rule），用于计算函数乘积与商的导数。", en: "The product rule and quotient rule differentiate products and quotients of differentiable functions.", type: "method" },
          { zh: "掌握六种基本三角函数（sin x, cos x, tan x, cot x, sec x, csc x）的求导公式。", en: "Standard trigonometric differentiation formulas cover all six functions: sin x, cos x, tan x, cot x, sec x, and csc x.", type: "method" },
          { zh: "掌握自然指数、一般指数、自然对数与一般对数函数（e^x, a^x, ln x, log_a x）的求导公式。", en: "Exponential and logarithmic differentiation rules cover e^x, a^x, ln x, and log_a x.", type: "method" }
        ],
        problemTypes: [
          { zh: "计算区间上的平均变化率，并用导数极限定义求导函数、某点导数值或反推原函数", en: "Computing average rates of change and using the limit definition of the derivative to find derivatives or recognize limits as derivatives" },
          { zh: "求曲线在指定点或指定斜率处的切线（tangent line）与法线（normal line）方程", en: "Finding equations of tangent lines and normal lines at a given point or for a prescribed slope" },
          { zh: "利用左右导数与图像特征判断分段函数或绝对值、分数幂函数的可导性与连续性", en: "Determining differentiability and continuity of piecewise, absolute-value, or fractional-power functions using one-sided derivatives" },
          { zh: "由 f 图像绘出 f′ 图像，或由 f′ 图像与初值条件还原连续函数 f", en: "Sketching f′ from the graph of f, or reconstructing a continuous function f from f′ and an initial value" },
          { zh: "综合运用 power、product、quotient 法则及三角、指对数求导公式对初等函数求导（含先化简再求导）", en: "Differentiating algebraic, trigonometric, exponential, and logarithmic functions using power, product, and quotient rules" },
          { zh: "根据给定点处 u, v 及其导数的数值，运用积商与线性法则求组合函数在该点的导数值", en: "Evaluating derivatives of combinations of abstract functions u and v at a point from given numerical values" }
        ],
        beyondCED: [
          { zh: "将对称差商 lim[h→0] (f(x₀+h) − f(x₀−h))/(2h) 列为导数定义形式之一（该极限在尖角处可能存在而导数并不存在，不属于 CED 正式导数定义）。", en: "Listing the symmetric difference quotient lim[h→0] (f(x₀+h) − f(x₀−h))/(2h) as a derivative definition (it can exist at non-differentiable corners and is outside standard CED definitions)." },
          { zh: "使用二项式展开及极限定义正式证明 power rule、product rule、quotient rule 与三角函数求导公式（属于教材理论拓展，AP 考试不要求默写证明）。", en: "Formally proving the power, product, quotient, and trigonometric rules from the limit definition and Binomial Theorem (textbook enrichment beyond AP assessment)." },
          { zh: "配套布置了两份 Precalculus 阶段的对数运算性质与指数对数方程求解练习，作为指对数求导的前置代数复习（不属于微积分 CED 考点）。", en: "Precalculus review worksheets on logarithm properties and solving exponential/logarithmic equations assigned as algebraic prerequisites outside the AP Calculus CED." }
        ]
      },
        {
        n: 3,
        title: "Differentiation: Composite, Implicit, and Inverse Functions",
        term: "fall",
        topics: [
          { zh: "链式法则（chain rule）用于求复合函数导数：先对外层函数求导保持内层不变，再乘以内层函数的导数，可多层嵌套使用。", en: "The chain rule differentiates composite functions via d/dx[f(g(x))] = f′(g(x))·g′(x) and applies repeatedly to multi-layer compositions.", type: "method" },
          { zh: "隐函数求导（implicit differentiation）适用于难以将 y 显式解出的方程：两边同时对 x 求导，对含 y 的项结合 chain rule 乘以 dy/dx 后解出 dy/dx。", en: "Implicit differentiation handles equations where y cannot be isolated: differentiate both sides with respect to x, attaching dy/dx to every y-term via the chain rule, then solve for dy/dx.", type: "method" },
          { zh: "反函数求导法则（derivative of an inverse function）指出若 f(b) = a 且 f′(b) ≠ 0，则 (f⁻¹)′(a) = 1 / f′(b)，即对应点处切线斜率互为倒数。", en: "If f(b) = a and f′(b) ≠ 0, then (f⁻¹)′(a) = 1 / f′(b), meaning slopes of f and f⁻¹ at swapped coordinates (b, a) and (a, b) are reciprocals.", type: "theorem" },
          { zh: "反三角函数（inverse trigonometric functions）的导数可借助限制后的定义域/值域与隐函数求导推出，核心涵盖 arcsin x、arccos x 与 arctan x。", en: "Derivatives of inverse trigonometric functions (core CED focus: arcsin x, arccos x, arctan x) are derived via implicit differentiation using their restricted ranges.", type: "method" },
          { zh: "计算高阶导数（higher-order derivatives）需对导函数连续求导；隐函数二阶导数 d²y/dx² 在二次求导后还须将 dy/dx 代回化简。", en: "Higher-order derivatives are obtained by repeated differentiation; for implicit d²y/dx², substitute the expression for dy/dx back into the result.", type: "method" },
          { zh: "面对混合结构函数时，需合理选择并组合对数性质化简、product/quotient rule、chain rule 与隐函数求导等策略。", en: "Differentiating complex functions requires selecting and combining algebraic/logarithmic rewriting with product, quotient, chain, and implicit differentiation rules.", type: "method" }
        ],
        problemTypes: [
          { zh: "多层嵌套复合函数求导（含根式、三角函数幂次、指对数复合），以及基于数值表或图像的抽象复合函数求导", en: "Differentiating multi-layer composite functions (radicals, trig powers, exp/log) and abstract compositions given by tables or graphs" },
          { zh: "对隐式方程求 dy/dx、某点切线斜率，以及隐曲线（圆、椭圆、三角混合方程）在给定点处的切线与法线方程", en: "Finding dy/dx, tangent slopes, and tangent/normal line equations for implicitly defined curves" },
          { zh: "求隐式方程的二阶导数 d²y/dx²（含符号表达式与定点数值计算）", en: "Computing second derivatives d²y/dx² implicitly, both symbolically and at specific points" },
          { zh: "已知函数表达式或函数与导数数值表，求反函数在指定点处的导数值 (f⁻¹)′(a)", en: "Evaluating the derivative of an inverse function at a point from an equation or a table of values" },
          { zh: "利用反三角函数求导公式结合 chain rule、product rule 求导及求切线方程", en: "Differentiating inverse trigonometric compositions and finding tangent lines to inverse trig curves" },
          { zh: "求多项式与三角复合函数的二阶、三阶及更高阶导数", en: "Computing second, third, and higher-order derivatives of polynomial and trigonometric functions" }
        ],
        beyondCED: [
          { zh: "利用指数改写 f(x)^g(x) = e^(g(x)·ln f(x)) 对幂指函数（如 x^x、x^(sin x)、x^(ln x)）求导（对数求导法变体，超出 AP CED 核心范围）。", en: "Differentiating variable-base, variable-exponent functions f(x)^g(x) (such as x^x, x^(sin x), x^(ln x)) via e^(g(x)·ln f(x)) rewriting / logarithmic differentiation, beyond core CED scope." },
          { zh: "讲授了 arccot x、arcsec x、arccsc x 的求导公式及应用例题（CED Topic 3.4 重点考核 arcsin、arccos、arctan 三种）。", en: "Covering derivatives of arccot x, arcsec x, and arccsc x alongside arcsin, arccos, and arctan (CED Topic 3.4 focuses on arcsin, arccos, and arctan)." }
        ]
      },
        {
        n: 4,
        title: "Contextual Applications of Differentiation",
        term: "fall",
        topics: [
          { zh: "在具体语境中，导数 dy/dx 表示输出量关于输入量的瞬时变化率，其单位为「输出单位 / 输入单位」。", en: "In context, dy/dx represents the instantaneous rate of change of the output with respect to the input, with units of (output units)/(input units).", type: "concept" },
          { zh: "直线运动（straight-line motion）中，速度 v(t) = s′(t) 的符号决定运动方向，速率为 |v(t)|，加速度为 a(t) = v′(t) = s″(t)。", en: "In straight-line motion, velocity v(t) = s′(t) gives direction via its sign, speed is |v(t)|, and acceleration is a(t) = v′(t) = s″(t).", type: "concept" },
          { zh: "质点加速（speed increasing）当且仅当 v(t) 与 a(t) 同号，减速（speed decreasing）当且仅当两者异号；运动方向改变当且仅当 v(t) 变号。", en: "A particle speeds up when v(t) and a(t) have the same sign, slows down when they have opposite signs, and changes direction when v(t) changes sign.", type: "method" },
          { zh: "非运动语境中的变化率问题（如几何量随半径变化、传染病或谣言传播速率）同样通过求导并结合单位解释含义。", en: "Rates of change outside motion—such as geometric quantities with respect to dimensions or population spread over time—are analyzed by differentiating and interpreting units.", type: "concept" },
          { zh: "相关变化率（related rates）通过建立变量间几何或物理关系式，两边关于时间 t 隐式求导，再代入该瞬间的已知量求解未知变化率。", en: "Related rates problems link quantities with a geometric or physical equation, differentiate implicitly with respect to time t, and substitute instantaneous values afterward.", type: "method" },
          { zh: "线性近似（linearization）利用可微函数在 x = a 处的切线 L(x) = f(a) + f′(a)(x − a) 近似计算 a 附近的函数值。", en: "Linearization uses the tangent line L(x) = f(a) + f′(a)(x − a) of a differentiable function at x = a to approximate f(x) near a.", type: "method" },
          { zh: "洛必达法则（L'Hôpital's Rule）用于在确认 0/0 或 ∞/∞ 型未定式后，将原极限转化为分子分母分别求导后的极限，必要时可重复验证后再次应用。", en: "L'Hôpital's Rule evaluates 0/0 or ∞/∞ indeterminate limits by differentiating numerator and denominator separately, repeating only after re-verifying the indeterminate condition.", type: "theorem" }
        ],
        problemTypes: [
          { zh: "分析一维直线运动：求位移、平均速度、瞬时速度、速率、加速度，判断运动方向、折返时刻与加减速状态（含解析式与 v(t) 图像题）", en: "Analyzing 1D motion from formulas or velocity graphs: displacement, velocity, speed, acceleration, direction changes, and speeding up/slowing down" },
          { zh: "解释具体场景下导数的意义与单位，如几何面积变化率或传播模型在特定时刻的增长速度", en: "Interpreting derivatives and their units in non-motion contexts such as geometry or spread models" },
          { zh: "求解经典 Related Rates 问题：膨胀的圆与球、仰角变化、直角路口追击（勾股定理）以及圆锥容器注水（相似三角形消元）", en: "Solving related rates problems involving circles/spheres, elevation angles, right-triangle motion, and conical tanks using similar triangles" },
          { zh: "构造给定点处的线性近似函数 L(x)，并用其无计算器估算根式或三角函数值", en: "Constructing a linearization L(x) at a convenient point to approximate radical or trigonometric values without a calculator" },
          { zh: "验证条件后用 L'Hôpital's Rule 计算 0/0 与 ∞/∞ 型极限（含多次应用及结合对数转化处理的拓展未定式）", en: "Verifying conditions and applying L'Hôpital's Rule (single or repeated) to 0/0, ∞/∞, and transformed indeterminate limits" }
        ],
        beyondCED: [
          { zh: "将 L'Hôpital's Rule 拓展到 0·∞、∞ − ∞、1^∞、0^0、∞^0 等未定式（CED Topic 4.7 明确声明 AP AB/BC 考试仅考核 0/0 与 ∞/∞ 型）。", en: "Extending L'Hôpital's Rule to 0·∞, ∞ − ∞, 1^∞, 0^0, and ∞^0 indeterminate forms (CED Topic 4.7 explicitly restricts AP assessment to 0/0 and ∞/∞)." },
          { zh: "独立讲授微分符号代数运算 dy = f′(x) dx（如直接计算 d(tan 2x)、d(x/(x+1)) 等；CED 仅在 linear approximation 与 u-substitution 中隐含使用，不单考微分运算）。", en: "Standalone differential algebra exercises computing dy = f′(x) dx (CED uses linearization and u-substitution differentials rather than standalone differential computations)." }
        ]
      },
        {
        n: 5,
        title: "Analytical Applications of Differentiation",
        term: "fall",
        topics: [
          { zh: "中值定理（Mean Value Theorem, MVT）：若 f 在 [a, b] 上连续且在 (a, b) 上可导，则至少存在 c ∈ (a, b) 使得 f′(c) = (f(b) − f(a))/(b − a)。", en: "The Mean Value Theorem (MVT) states that if f is continuous on [a, b] and differentiable on (a, b), then there exists c in (a, b) with f′(c) = (f(b) − f(a))/(b − a).", type: "theorem" },
          { zh: "由 MVT 推论可得单调性判别法：在区间内 f′ > 0（或 ≥ 0 且不恒为零）推出 f 单调递增，f′ < 0 推出 f 单调递减，常结合符号图（sign diagram）分析。", en: "As a corollary of MVT, f′ > 0 on an interval implies f is increasing and f′ < 0 implies f is decreasing, typically organized with a sign diagram.", type: "theorem" },
          { zh: "极值定理（Extreme Value Theorem, EVT）保证在闭区间 [a, b] 上连续的函数必定同时存在绝对最大值与绝对最小值。", en: "The Extreme Value Theorem (EVT) guarantees that a function continuous on a closed interval [a, b] attains both an absolute maximum and an absolute minimum on [a, b].", type: "theorem" },
          { zh: "临界点（critical point）是定义域内满足 f′(c) = 0 或 f′(c) 不存在的内点；极值只能出现在临界点或闭区间端点，但临界点未必是极值点。", en: "A critical point is an interior point where f′(c) = 0 or f′(c) does not exist; extrema can occur only at critical points or endpoints, though not every critical point is an extremum.", type: "concept" },
          { zh: "一阶导数判别法（First Derivative Test）：在临界点 c 处，f′ 由正变负为局部极大，由负变正为局部极小，不变号则无局部极值。", en: "By the First Derivative Test, at a critical point c, f has a local max if f′ changes from + to −, a local min if f′ changes from − to +, and neither if f′ does not change sign.", type: "method" },
          { zh: "候选点法（Candidates Test）通过比较闭区间内全部临界点及两端点的函数值确定绝对极值；开区间上若仅有唯一临界点且单调性仅变号一次，该局部极值即为绝对极值。", en: "The Candidates Test finds absolute extrema on [a, b] by comparing f values at all critical points and both endpoints; on an open interval with a single critical point where f′ changes sign once, that local extremum is global.", type: "method" },
          { zh: "凹凸性（concavity）由 f′ 的单调性或 f″ 的符号刻画：f″ > 0（f′ 递增）为凹向上（concave up），f″ < 0（f′ 递减）为凹向下（concave down）。", en: "A graph is concave up where f′ is increasing (f″ > 0) and concave down where f′ is decreasing (f″ < 0).", type: "concept" },
          { zh: "拐点（point of inflection）是图像存在切线且凹凸性发生改变（即 f″ 变号或 f′ 由增转减/由减转增）的点。", en: "A point of inflection is a point where the graph has a tangent line and changes concavity (f″ changes sign, or f′ changes between increasing and decreasing).", type: "concept" },
          { zh: "二阶导数判别法（Second Derivative Test）：若 f′(c) = 0 且 f″(c) < 0 则为局部极大，若 f′(c) = 0 且 f″(c) > 0 则为局部极小。", en: "Under the Second Derivative Test, if f′(c) = 0 and f″(c) < 0 then f has a local maximum at c; if f′(c) = 0 and f″(c) > 0 then f has a local minimum at c.", type: "method" },
          { zh: "可由 f′ 的解析式或图像（含分段/不连续 f′）综合推断原函数 f 的单调区间、局部极值、凹凸区间与拐点并绘制草图。", en: "From the formula or graph of f′ (even if f′ has discontinuities), one can determine the monotonicity, local extrema, concavity, and inflection points of f and sketch its graph.", type: "method" },
          { zh: "最优化（optimization）问题先建立单变量目标函数并明确定义域，再找临界点与端点并检验绝对最大/最小值后回到语境作答。", en: "Optimization problems express the objective as a single-variable function with its realistic domain, locate critical points and endpoints, verify the global extremum, and interpret the answer.", type: "method" }
        ],
        problemTypes: [
          { zh: "验证 MVT 条件、求满足 MVT 的 c 值、解释为何函数不满足 MVT，或由表格数据求 MVT 保证的最少解个数", en: "Verifying MVT hypotheses, solving for c, explaining why MVT fails, or finding the minimum guaranteed count of c from a data table" },
          { zh: "用符号图（sign diagram）求多项式、有理函数或指对数函数的单调区间、临界点与局部/绝对极值并规范书写 AP 理由", en: "Using sign diagrams to find increasing/decreasing intervals, critical points, and local/absolute extrema with formal AP justifications" },
          { zh: "求函数的凹凸区间与拐点坐标，或应用 Second Derivative Test 判定局部极值", en: "Determining intervals of concavity and inflection points, or classifying local extrema via the Second Derivative Test" },
          { zh: "给定导函数 f′ 的图像或解析式，识别原函数 f 的单调性、极值点、凹凸性与拐点并绘制 f 的可能图像", en: "Analyzing and sketching f from the graph or formula of f′ (including identifying extrema and inflection points)" },
          { zh: "求解几何与实际背景的最优化问题（数对最大积、曲线下内接矩形、无盖折盒体积、圆柱罐最小表面积及经济利润/成本模型）", en: "Solving geometric and applied optimization problems (inscribed rectangles, open-top boxes, cylinders, and profit/average-cost models)" }
        ],
        beyondCED: [
          { zh: "在闭区间左/右端点处套用「端点局部极值判别法」（沿用微积分教材定义；College Board AP CED 规定局部极值仅定义在内点，端点只能作为绝对极值候选点）。", en: "Defining local extrema at closed-interval endpoints using one-sided First Derivative rules (textbook convention; the AP Calculus CED restricts local/relative extrema to interior points only)." },
          { zh: "经济学最优化专题公式：边际收益等于边际成本 r′(x) = c′(x) 使利润最大、边际成本等于平均成本 c′(x) = c(x)/x 使平均成本最小（超出 AP CED 特定考点）。", en: "Economics optimization criteria—maximum profit when marginal revenue equals marginal cost r′(x) = c′(x) and minimum average cost when c′(x) = c(x)/x—beyond standard AP CED scope." },
          { zh: "区分驻点（stationary point，f′(c) = 0）与临界点（critical point，f′(c) = 0 或不存在）的术语体系（AP CED 统一使用 critical point）。", en: "Separately emphasizing the term stationary point (f′(c) = 0) alongside critical point (AP CED uses critical point rather than stationary point)." }
        ]
      },
        {
        n: 6,
        title: "Integration and Accumulation of Change",
        term: "fall",
        topics: [
          { zh: "黎曼和（Riemann sum）利用有限个矩形（LRAM、RRAM、MRAM）或梯形（Trapezoidal Rule，含等宽与不等宽子区间）近似曲线下的累积量。", en: "Riemann sums (LRAM, RRAM, MRAM) and the Trapezoidal Rule (for uniform or non-uniform partitions) approximate accumulated area under a curve.", type: "method" },
          { zh: "对单调递增函数，LRAM 低估、RRAM 高估；对单调递减函数，LRAM 高估、RRAM 低估；梯形法则的高估与低估取决于凹凸性。", en: "For an increasing function, LRAM underestimates and RRAM overestimates (reversed for decreasing functions), while trapezoidal overestimate/underestimate depends on concavity.", type: "concept" },
          { zh: "定积分（definite integral）定义为黎曼和在划分趋于无穷细时的极限 lim[n→∞] Σ[k=1→n] f(c_k)Δx；在闭区间 [a, b] 上连续的函数必可积。", en: "The definite integral is defined as the limit of Riemann sums lim[n→∞] Σ[k=1→n] f(c_k)Δx; every function continuous on [a, b] is integrable there.", type: "theorem" },
          { zh: "定积分表示净有向面积 ∫[a→b] f(x) dx = A_above − A_below，而几何总面积需对 x 轴下方部分取反号再相加。", en: "A definite integral measures net signed area ∫[a→b] f(x) dx = A_above − A_below, whereas total geometric area sums positive areas by negating regions below the x-axis.", type: "concept" },
          { zh: "定积分满足交换上下限变号、零宽度积分为零、常数倍、和差线性性以及区间可加性等基本性质。", en: "Definite integrals obey reversal of limits, zero-width interval, constant multiple, sum/difference, and interval additivity properties.", type: "method" },
          { zh: "微积分基本定理第一部分（FTC Part 1）：若 f 在 [a, b] 上连续，则累积函数 F(x) = ∫[a→x] f(t) dt 可导且 F′(x) = f(x)；含复合上下限时结合 chain rule 与拆分区间求解。", en: "FTC Part 1 states that if f is continuous on [a, b], then d/dx[∫[a→x] f(t) dt] = f(x); variable-function limits combine FTC Part 1 with the chain rule and interval splitting.", type: "theorem" },
          { zh: "对于累积函数 h(x) = ∫[a→x] f(t) dt，可直接用被积函数 f 的图像作为 h′ 的图像，结合面积符号分析 h 的函数值、单调性、极值与拐点。", en: "For an accumulation function h(x) = ∫[a→x] f(t) dt, the graph of f serves as h′, allowing graphical analysis of h's values, monotonicity, extrema, and inflection points.", type: "method" },
          { zh: "微积分基本定理第二部分（FTC Part 2）：若 f 在 [a, b] 上连续且 F 为任意原函数（antiderivative），则 ∫[a→b] f(x) dx = F(b) − F(a)。", en: "FTC Part 2 (Integral Evaluation Theorem) states that if f is continuous on [a, b] and F is any antiderivative of f, then ∫[a→b] f(x) dx = F(b) − F(a).", type: "theorem" },
          { zh: "不定积分（indefinite integral）∫ f(x) dx = F(x) + C 表示全部原函数构成的函数族，需熟记幂函数（n ≠ −1）、1/x（ln|x|）、基本三角、反三角与指对数基本积分公式。", en: "An indefinite integral ∫ f(x) dx = F(x) + C represents the family of all antiderivatives; basic rules cover power (n ≠ −1), 1/x (ln|x|), trigonometric, inverse trig, and exponential integrands.", type: "method" },
          { zh: "换元积分法（integration by substitution / u-substitution）是 chain rule 的逆过程，令 u = g(x)、du = g′(x) dx 将被积式转化为基本积分形式（含配方凑反三角结构）。", en: "Integration by substitution (u-substitution) reverses the chain rule by setting u = g(x) and du = g′(x) dx, and pairs with completing the square for inverse trigonometric forms.", type: "method" },
          { zh: "【提前讲授，按 CED 属 Unit 8 Topic 8.1】可积函数在 [a, b] 上的平均值（average value）为 (1/(b − a)) ∫[a→b] f(x) dx；若 f 在 [a, b] 连续，积分中值定理保证区间内至少有一点取到该平均值。", en: "[Previewed early; CED Unit 8 Topic 8.1] The average value of an integrable function on [a, b] is (1/(b − a)) ∫[a→b] f(x) dx; if f is continuous on [a, b], the MVT for Definite Integrals guarantees f(c) equals this average for some c in [a, b].", type: "theorem" }
        ],
        problemTypes: [
          { zh: "用 LRAM、RRAM、MRAM 及 Trapezoidal Rule（含等宽与表格不等宽子区间）近似定积分，并判断高估或低估", en: "Approximating definite integrals using LRAM, RRAM, MRAM, and Trapezoidal Rule (uniform or tabular non-uniform widths) and determining over/underestimates" },
          { zh: "在黎曼和极限式与等价定积分表达式之间相互转换（含识别多种等价上下限写法）", en: "Converting between limits of Riemann sums in sigma notation and equivalent definite integral representations" },
          { zh: "利用几何图形面积（如半圆、直线）和定积分线性/可加/对称性质计算定积分，区分净积分与总面积", en: "Evaluating definite integrals via geometry and integral properties while distinguishing net signed integral from total area" },
          { zh: "对累积函数应用 FTC Part 1 求导（含下限为变量、上限为 u(x) 及上下限均为变量），以及由被积函数图像分析累积函数性质", en: "Differentiating accumulation functions via FTC Part 1 (flipped, composite, or two variable limits) and analyzing accumulation functions graphically" },
          { zh: "利用 FTC Part 2 计算定积分、求函数在闭区间上的平均值（Average Value）并验证取到平均值的点", en: "Evaluating definite integrals via FTC Part 2 and computing average values of functions over closed intervals" },
          { zh: "运用基本积分公式、u-substitution 与配方（completing the square）求解不定积分（含三角幂次与反三角型积分）", en: "Finding indefinite integrals via basic rules, u-substitution, and completing the square (including trigonometric and inverse-trig forms)" }
        ],
        beyondCED: [
          { zh: "三角代换（trigonometric substitution：令 x = a sin θ, a tan θ, a sec θ 消去 √(a²−x²)、x²+a²、√(x²−a²) 结构），在最新课件末尾与作业中出现，完全超出 AP Calculus AB/BC 考试大纲。", en: "Trigonometric substitution (x = a sin θ, a tan θ, a sec θ for radicals √(a²−x²), x²+a², √(x²−a²)), completely outside the AP Calculus AB and BC CED." },
          { zh: "利用降幂公式求 sin²x、cos²x 积分、奇次幂三角积分以及乘以 (sec x + tan x)/(sec x + tan x) 求 ∫ sec x dx、∫ csc x dx 等教材拓展技巧。", en: "Power-reduction integrals of sin²x and cos²x, odd trigonometric powers, and multiplying by (sec x + tan x)/(sec x + tan x) for ∫ sec x dx and ∫ csc x dx (textbook enrichment techniques)." },
          { zh: "在基本积分公式表中直接给出 ∫ 1/(x√(x²−1)) dx = arcsec(x) + C 以及 ∫ ln x dx = x ln x − x + C、∫ log_a x dx（通常后者由 BC 分部积分导出，前者不属 AP 必背公式）。", en: "Listing arcsec antiderivative and ∫ ln x dx = x ln x − x + C as memorized basic formulas prior to integration by parts." },
          { zh: "积分中值定理（Mean Value Theorem for Definite Integrals）作为独立定理陈述，以及课件中曾列出但课堂划掉的定积分最大最小不等式与控制不等式。", en: "Presenting the Mean Value Theorem for Definite Integrals as a standalone theorem, and listing (though crossing out in class) the Max-Min and Domination integral inequalities." }
        ]
      },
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
      textbook: {
        zh: "校内教材：Chemistry: The Central Science (in SI Units, 15th ed.)，各 Unit 右侧已标注对应章节",
        en: "School textbook: Chemistry: The Central Science (in SI Units, 15th ed.); matching chapters are shown next to each unit"
      },
      unitNotesSource: { zh: "知识点、题型和课上重点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Topics, problem types and class emphasis compiled from PH homework, tests and class recordings; for reference only" },
      units: [
        {
        n: 1,
        title: "Atomic Structure and Properties",
        chapters: "Ch 1–2, 6–7",
        term: "fall",
        topics: [
          { zh: "原子由原子核（质子、中子）与核外电子构成，质子数（atomic number）唯一决定元素种类，质子数相同而中子数不同的原子互为同位素（isotopes）。", en: "Atoms consist of protons, neutrons, and electrons; atomic number uniquely identifies an element, while isotopes share proton count but differ in neutron count.", type: "concept" },
          { zh: "利用摩尔（mole）、阿伏伽德罗常数和摩尔质量（molar mass）在质量、物质的量与微粒数之间进行换算。", en: "Convert between mass, moles, and particle counts using molar mass and Avogadro's number.", type: "method" },
          { zh: "根据质谱（mass spectrum）峰位与相对丰度识别元素同位素并加权计算平均原子质量（average atomic mass）。", en: "Interpret mass spectrum peaks and relative abundances to identify isotopes and calculate average atomic mass.", type: "method" },
          { zh: "由元素质量分数或结晶水合物失重数据求经验式（empirical formula），并结合摩尔质量进一步确定分子式（molecular formula）。", en: "Determine empirical formulas from percent composition or hydrate mass loss, and find molecular formulas using molar mass.", type: "method" },
          { zh: "依据 Aufbau principle、Pauli exclusion principle 与 Hund's rule 书写中性原子及离子的完整/简写电子排布（electron configuration）与轨道盒图，并数出未成对电子数。", en: "Write full and noble-gas electron configurations and orbital box diagrams for atoms and ions using Aufbau, Pauli, and Hund rules, and count unpaired electrons.", type: "method" },
          { zh: "过渡金属形成阳离子时，优先失去最高主能层的 ns 电子，再失去 (n−1)d 电子。", en: "When transition metals form cations, electrons are removed from the highest-n s subshell before the (n−1)d subshell.", type: "concept" },
          { zh: "运用有效核电荷（effective nuclear charge, Zeff）、内层屏蔽（shielding）、能层数与电子间排斥解释原子半径、离子半径、等电子体（isoelectronic series）、电离能（ionization energy）、电子亲和能与电负性的周期规律及 Mg/Al、N/O 反常。", en: "Explain periodic trends in atomic/ionic radii, isoelectronic series, ionization energy (including Mg/Al and N/O anomalies), electron affinity, and electronegativity using Zeff, shielding, shell count, and electron-electron repulsion.", type: "concept" },
          { zh: "由逐级电离能（successive ionization energies）的剧烈跃升定位内层电子起始位置，从而推断主族元素价电子数与常见离子电荷，并结合周期表预测离子化合物化学式。", en: "Identify valence electron counts and common ionic charges from large jumps in successive ionization energies, and predict ionic compound formulas from periodic table groups.", type: "concept" }
        ],
        problemTypes: [
          { zh: "填表确定原子/离子的质子数、中子数、电子数与质量数，及由同位素丰度算平均原子质量", en: "Determining protons, neutrons, electrons, and mass numbers for atoms/ions, and computing average atomic mass from isotope abundances" },
          { zh: "书写中性原子与过渡金属离子的电子排布、轨道盒图及判断未成对电子数", en: "Writing ground-state and transition-metal ion electron configurations, orbital diagrams, and counting unpaired electrons" },
          { zh: "等电子体半径排序、逐级电离能跃升分析及用 Zeff/屏蔽/排斥完整解释周期趋势（含 Mg vs Al、N vs O）", en: "Ranking atomic and isoelectronic ionic radii, interpreting successive ionization energy jumps, and writing causal explanations for periodic trends (including Mg vs Al and N vs O)" },
          { zh: "常见无机化合物（离子、分子、含氧酸与多原子离子盐）的名称与化学式互写", en: "Interconverting chemical formulas and names for ionic compounds, binary molecular compounds, polyatomic ions, and oxyacids" },
          { zh: "由质量百分比或结晶水合物加热失重计算经验式与分子式", en: "Calculating empirical and molecular formulas from mass percent composition or hydrate dehydration data" }
        ],
        beyondCED: [
          { zh: "四个量子数（n, l, m_l, m_s）赋值、节点数计算与原子轨道（p、d 轨道）三维轮廓绘制（CED 1.5 明确不考量子数赋值）", en: "Assigning quantum numbers (n, l, m_l, m_s), counting orbital nodes, and sketching 3D p/d orbital shapes (explicitly excluded by CED 1.5)" },
          { zh: "记忆 Aufbau 原则反常排布（如 Cr、Cu 等）及大比例默写填充元素周期表（CED 1.7 明确不考 Aufbau 例外电子排布）", en: "Memorizing Aufbau exception configurations (e.g., Cr, Cu) and bulk fill-in-the-blank Periodic Table recall (Aufbau exceptions are excluded by CED 1.7)" },
          { zh: "双原子分子（如 H₂）质谱峰分析与精细无机命名体系（过氧化物、超氧化物如 KO₂、系统含氧酸前后缀；CED 1.2 仅考单电荷单原子离子质谱）", en: "Diatomic molecular mass spectra (e.g., H₂ peaks) and extended inorganic nomenclature such as superoxides (KO₂) and exhaustive oxyacid prefixes (CED 1.2 restricts mass spectra to singly charged monatomic ions)" }
        ]
      },
        {
        n: 2,
        title: "Compound Structure and Properties",
        chapters: "Ch 8–9",
        term: "fall",
        topics: [
          { zh: "根据成键原子的电负性差值与元素类型（金属/非金属）区分离子键（ionic）、极性共价键（polar covalent）与非极性共价键（nonpolar covalent），电负性更大的原子带部分负电荷 δ⁻。", en: "Classify bonds as ionic, polar covalent, or nonpolar covalent using electronegativity differences and element types, with the more electronegative atom bearing δ⁻.", type: "concept" },
          { zh: "共价键键长对应势能曲线最低点，键级越高（三键 > 双键 > 单键），键长越短、键能越大。", en: "Covalent bond length lies at the minimum of the potential energy curve; higher bond order yields shorter, stronger bonds.", type: "concept" },
          { zh: "离子固体由阴阳离子按三维周期阵列排布以最大化静电吸引、最小化排斥，晶格能（lattice energy）随离子电荷增大、核间距减小而增大。", en: "Ionic solids form 3D crystal lattices maximizing attraction and minimizing repulsion; lattice energy increases with higher ion charges and smaller ionic radii.", type: "concept" },
          { zh: "按统计总价电子数、确定骨架、补全端基八隅体、分配剩余电子与必要时成多重键的步骤规范绘制分子与多原子离子的 Lewis diagram（含不完全八隅体、奇数电子与第三周期及以后扩展八隅体）。", en: "Draw valid Lewis diagrams for molecules and polyatomic ions—including incomplete octets, odd-electron species, and expanded octets—by counting valence electrons, building skeletons, and placing bonds/lone pairs.", type: "method" },
          { zh: "用形式电荷（formal charge）筛选最优 Lewis 结构（绝对值最小、负形式电荷优先落在电负性更大原子上），并理解等价共振结构（resonance structures）实际以键长等同的共振杂化体存在。", en: "Use formal charge to select preferred Lewis structures (minimal magnitudes, negative charge on more electronegative atoms) and recognize that equivalent resonance forms represent a single hybrid with equal bond lengths.", type: "method" },
          { zh: "运用 VSEPR 理论由中心原子电子域数与孤对电子数判定电子域构型、分子构型（molecular geometry）及近似键角（孤对斥力大于成键对，压缩键角）。", en: "Apply VSEPR theory to predict electron-domain geometry, molecular geometry, and approximate bond angles, accounting for stronger lone-pair repulsion.", type: "method" },
          { zh: "结合分子构型对称性与键偶极矢量判断分子整体极性（polar vs. nonpolar），区分 σ 键与 π 键并判断中心原子的 sp、sp²、sp³ 杂化类型。", en: "Determine overall molecular polarity from bond dipoles and geometric symmetry, distinguish σ and π bonds, and assign sp, sp², or sp³ hybridization.", type: "concept" }
        ],
        problemTypes: [
          { zh: "根据离子电荷与半径比较离子化合物晶格能大小，以及根据电负性比较共价键极性与部分电荷方向", en: "Comparing lattice energies using ion charge and size, and ranking bond polarity and partial charges via electronegativity" },
          { zh: "绘制分子、含氧酸与多原子离子的 Lewis 结构（含括号与电荷）、计算各原子形式电荷并判断等价共振结构数", en: "Drawing Lewis structures for molecules, oxyacids, and polyatomic ions (with brackets/charges), calculating formal charges, and identifying equivalent resonance structures" },
          { zh: "比较同一元素不同微粒（如 CO₂ vs HCO₂⁻、SO₂ vs SO₃ vs SO₃²⁻）的键长与键强", en: "Comparing bond lengths and strengths across related species using bond order and resonance" },
          { zh: "由分子式或球棍模型填写电子域数、杂化方式、键角、电子域构型、分子构型、极性与 σ/π 键计数表", en: "Completing VSEPR tables with electron domains, hybridization, bond angles, electron/molecular geometries, polarity, and σ/π bond counts" }
        ],
        beyondCED: [
          { zh: "含 d 轨道参与的扩展八隅体杂化标签（sp³d、sp³d²；CED 2.7 明确不考含 d 轨道杂化，超过 4 个电子域仅要求掌握分子构型）", en: "d-orbital hybridization labels (sp³d, sp³d²) for expanded octets (CED 2.7 explicitly excludes hybridization involving d orbitals; only molecular geometry is assessed)" },
          { zh: "多原子离域大 π 键（delocalized π electrons）的电子数专项计数（见 Ch09 测验与球棍模型实验）", en: "Counting delocalized π electrons across conjugated/resonant systems (assessed in Ch09 quiz and ball-and-stick lab)" },
          { zh: "Born–Haber 循环分步计算晶格能（教材习题涉及；CED 2.3 仅要求定性库仑比较）", en: "Stepwise Born–Haber cycle lattice energy calculations (CED 2.3 assesses qualitative Coulomb's law comparisons only)" }
        ]
      },
        {
        n: 3,
        title: "Properties of Substances and Mixtures",
        chapters: "Ch 4.5, 10–13",
        term: "spring",
        topics: [
          { zh: "【仅已学部分 3.7】摩尔浓度（molarity, M = n / V）表示每升溶液中溶质的物质的量，可用于在溶质质量、摩尔数与溶液体积之间换算。", en: "[Taught portion: 3.7] Molarity (M = n / V) expresses moles of solute per liter of solution and interconverts mass, moles, and solution volume.", type: "method" },
          { zh: "【仅已学部分 3.7】强电解质盐溶液中单离子摩尔浓度等于盐的摩尔浓度乘以化学式下标，与溶液取用体积无关。", en: "[Taught portion: 3.7] The molarity of an individual ion in a strong-electrolyte solution equals the salt molarity times its stoichiometric subscript, independent of volume.", type: "concept" },
          { zh: "【仅已学部分 3.7】稀释浓溶液配制稀溶液时溶质总物质的量守恒，满足稀释公式 M₁V₁ = M₂V₂。", en: "[Taught portion: 3.7] Diluting a stock solution conserves moles of solute according to M₁V₁ = M₂V₂.", type: "method" },
          { zh: "【仅已学部分 3.4 穿插回顾】理想气体状态方程 PV = nRT（温度须用 K）描述气体压强、体积、摩尔数与温度关系，STP（1 atm、0 °C / 273 K）下气体摩尔体积为 22.4 L/mol。", en: "[Taught preview: 3.4] The ideal gas law PV = nRT (T in Kelvin) links pressure, volume, moles, and temperature; at STP (1 atm, 0 °C / 273 K) molar volume is 22.4 L/mol.", type: "method" },
          { zh: "【仅已学部分 3.4 穿插回顾】混合气体中各组分共同充满整个容器，其分压（partial pressure）由摩尔分数决定（Pᵢ = Xᵢ·P_total = nᵢRT/V），并掌握 atm、kPa、Pa、mmHg/torr 压强单位换算。", en: "[Taught preview: 3.4] Each gas in a mixture occupies the full container volume, exerting partial pressure proportional to its mole fraction (Pᵢ = Xᵢ·P_total = nᵢRT/V), with standard conversions among atm, kPa, Pa, and mmHg/torr.", type: "concept" }
        ],
        problemTypes: [
          { zh: "由溶质质量与体积求摩尔浓度、求强电解质溶液中特定离子的摩尔浓度或物质的量", en: "Calculating molarity from solute mass and volume, and finding individual ion concentrations or moles in electrolyte solutions" },
          { zh: "用 M₁V₁ = M₂V₂ 计算溶液稀释后的浓度或所需浓溶液体积", en: "Using M₁V₁ = M₂V₂ to determine diluted concentration or required stock solution volume" },
          { zh: "结合 PV = nRT 与分压概念在气体平衡问题中换算压强单位与分析体积变化对分压的影响（Ch10–13 主体题型尚未开始）", en: "Converting pressure units and using PV = nRT / partial pressure relationships in gas-equilibrium analysis (core Ch10–13 gas/IMF/solid/solubility problems not yet started)" }
        ],
        emphasis: [
          { zh: "区分 STP（1 atm、0 °C / 273 K，仅用于理想气体方程 PV = nRT）与热力学 Standard Conditions（1 atm、25 °C / 298 K），计算气体问题时温度必须换算为开尔文（K）。", en: "Distinguish STP (1 atm, 0 °C / 273 K, used only with PV = nRT) from thermodynamic Standard Conditions (1 atm, 25 °C / 298 K), and always use Kelvin for gas calculations." },
          { zh: "混合气体各组分均匀充满同一容器，计算分压时应按数量比/摩尔分数（mole fraction）而非“体积比”，单个组分满足 Pᵢ = nᵢRT/V。", en: "Because every gas fills the entire container, express mixture composition by mole fraction rather than volume ratio when finding partial pressure via Pᵢ = nᵢRT/V." }
        ]
      },
        {
        n: 4,
        title: "Chemical Reactions",
        chapters: "Ch 3–4, 20.1–20.2",
        term: "fall",
        topics: [
          { zh: "区分物理变化（如溶解、电离成离子而无新化学键形成）与化学变化（旧键断裂并生成新物质），并识别化合（combination）、分解（decomposition）与燃烧（combustion）反应。", en: "Distinguish physical changes (including ionic dissolution) from chemical changes, and classify combination, decomposition, and combustion reactions.", type: "concept" },
          { zh: "依据质量守恒配平化学方程式并标明物态，并能用粒子图（particulate representation）定量表示反应前后限量反应物、过量反应物与生成物的分子数目关系。", en: "Balance chemical equations with state symbols by mass conservation and interpret particulate diagrams showing limiting reactants, excess reactants, and products.", type: "method" },
          { zh: "书写净离子方程式（net ionic equation）时，仅同时满足可溶（aq）且强电解质（离子化合物或强酸）的物种才拆成离子，消去旁观离子（spectator ions），固体沉淀、液体、气体及弱酸/弱碱保留整体。", en: "Write net ionic equations by splitting only soluble (aq) strong electrolytes into ions and canceling spectator ions, leaving solids, liquids, gases, weak acids, and weak bases intact.", type: "method" },
          { zh: "利用燃烧分析（combustion analysis）由 CO₂ 和 H₂O 质量算 C、H 质量，并用样品总质量减去 m_C 与 m_H 反推样品含氧量以求最简式。", en: "Perform combustion analysis by finding C from CO₂ and H from H₂O (n_H = 2·n_H₂O), then subtracting m_C and m_H from sample mass to obtain oxygen content.", type: "method" },
          { zh: "对于非 1:1 化学计量反应，使用三行表（BCA table，表内仅填 mol/微粒数/同温同压气体体积或压强，严禁填质量）判定限量反应物（limiting reactant）、剩余量、理论产量与百分产率（percent yield）。", en: "Use BCA stoichiometry tables (in moles, particle counts, or proportional gas volume/pressure—never grams) to identify limiting reactants, excess amounts, theoretical yield, and percent yield.", type: "method" },
          { zh: "酸碱滴定（titration）到达终点时，无论酸碱强弱均满足 n(H⁺) = n(OH⁻)，据此由标准溶液体积与浓度反推未知酸/碱浓度或未知金属摩尔质量。", en: "Apply the equivalence-point condition n(H⁺) = n(OH⁻)—valid regardless of acid/base strength—to determine unknown concentrations or molar masses from titration data.", type: "method" },
          { zh: "按复分解（precipitation）、酸碱中和（acid-base neutralization，注意排查沉淀碱与弱酸/弱碱）及氧化还原（redox）三大类识别水溶液反应。", en: "Classify aqueous chemical reactions as precipitation, acid-base neutralization (checking for insoluble bases or weak acids/bases), or oxidation-reduction.", type: "concept" },
          { zh: "通过标注氧化数识别氧化与还原半反应，并按原子守恒、得失电子守恒及酸性补 H⁺/H₂O、碱性两边补 OH⁻ 约水的步骤配平复杂离子型氧化还原方程式。", en: "Assign oxidation numbers to identify redox half-reactions and balance redox equations in acidic (using H⁺ and H₂O) or basic (adding OH⁻ to both sides and canceling H₂O) solutions.", type: "method" }
        ],
        problemTypes: [
          { zh: "有机物燃烧配平及由 CO₂、H₂O 与样品质量做燃烧分析求经验式/分子式", en: "Balancing combustion equations and solving combustion-analysis problems for empirical/molecular formulas" },
          { zh: "用三行表（BCA table）结合有效数字规则求解限量反应物、过量剩余量、理论/实际产量与产率", en: "Solving limiting reactant, excess reactant, theoretical/actual yield, and percent yield problems using BCA tables and significant figures" },
          { zh: "由英文反应描述写出配平分子方程式、离子方程式、净离子方程式并识别旁观离子（含沉淀、沉淀碱中和、弱酸/氨水中和）", en: "Writing balanced molecular, complete ionic, and net ionic equations from word descriptions and identifying spectator ions (precipitation and strong/weak/insoluble neutralizations)" },
          { zh: "由滴定终点数据计算未知一元或多元酸/碱的摩尔浓度或鉴定未知金属氢氧化物", en: "Calculating unknown monoprotic/polyprotic acid or base molarity or identifying unknown metal hydroxides from titration endpoints" },
          { zh: "在酸性或碱性介质中配平离子型氧化还原方程式并确定每摩尔反应转移电子数", en: "Balancing ionic redox equations in acidic or basic media and determining moles of electrons transferred per mole of reaction" }
        ],
        beyondCED: [
          { zh: "记忆完整溶解度表（Table 4.1）及各类沉淀颜色（如 AgCl/AgBr/AgI、PbCl₂、Cu(OH)₂、Fe(OH)₂/Fe(OH)₃、黑色硫化物；CED 4.7 明确仅要求记忆 Na⁺、K⁺、NH₄⁺、NO₃⁻ 盐可溶）", en: "Rote memorization of full solubility tables and precipitate colors (CED 4.7 explicitly excludes memorizing solubility rules beyond Na⁺, K⁺, NH₄⁺, and NO₃⁻ salts)" },
          { zh: "氧化剂（oxidizing agent）与还原剂（reducing agent）术语定义及“双线桥”草稿法（CED 4.7 明确不考查 oxidizing/reducing agent 术语含义）", en: "Testing definitions of 'oxidizing agent' and 'reducing agent' and the double-line-bridge scratch diagram (explicitly excluded by CED 4.7)" }
        ],
        emphasis: [
          { zh: "写净离子方程式牢记唯一拆写双条件：必须同时是水溶液（aq）且强电解质才能拆成离子，沉淀、弱酸、弱碱与纯水一律不拆；中和题绝不可条件反射写 H⁺ + OH⁻ → H₂O。", en: "Split species in net ionic equations only when both aqueous (aq) and a strong electrolyte; never split precipitates, weak acids, weak bases, or water, and never blindly write H⁺ + OH⁻ → H₂O for every neutralization." },
          { zh: "非 1:1 限量反应物大题强制画 BCA 三行表（不用三行表即使算对也不得分），表内只填 mol/个数/气体体积或压强而绝不填质量，且大题缺过程、单位或有效数字（尤其不可乱删末尾零）直接扣一半。", en: "Non-1:1 limiting reactant free-response problems strictly require a BCA table in moles (never grams)—omitting the table yields zero credit—and missing work, units, or sig figs (including trailing zeros) forfeits half credit." },
          { zh: "中和滴定永远抓住 n(H⁺) = n(OH⁻) 这一本质，与酸碱强弱无关，遇二元酸（如 H₂SO₄）须将酸的摩尔数乘 2；燃烧分析务必用样品总质量减 C 和 H 反推 O，严禁用产物总质量减样品质量。", en: "Base every titration on n(H⁺) = n(OH⁻) regardless of acid/base strength (multiplying diprotic acids like H₂SO₄ by 2), and find oxygen in combustion analysis by subtracting C and H from sample mass rather than subtracting sample mass from products." },
          { zh: "氧化还原配平必须按“标化合价 → 先配变价原子数 → 再配得失电子数 → 酸性加 H⁺ 离子与 H₂O 抵消多余 O → 碱性两边同时加等量 OH⁻ 约水”执行，转移电子数是得等于失，切勿相加。", en: "Balance redox equations systematically: assign oxidation numbers, balance changing atoms first, balance electrons lost/gained, balance O with H⁺ and H₂O (adding equal OH⁻ to both sides in basic medium), and never sum lost and gained electrons." }
        ]
      },
        { n: 5, title: "Kinetics", chapters: "Ch 14", term: null },
        {
        n: 6,
        title: "Thermochemistry",
        chapters: "Ch 5",
        term: "fall",
        topics: [
          { zh: "区分系统（system）与环境（surroundings）：放热过程（exothermic, ΔH < 0）向环境释热使环境升温，吸热过程（endothermic, ΔH > 0）从环境吸热使环境降温。", en: "Distinguish system from surroundings: exothermic processes (ΔH < 0) release heat and warm the surroundings, whereas endothermic processes (ΔH > 0) absorb heat and cool them.", type: "concept" },
          { zh: "绘制和解读反应焓变图（enthalpy diagram），在上下横线上完整标注具体反应物与生成物的化学式、系数和物态，以箭头方向体现吸/放热及 ΔH 符号。", en: "Draw and interpret enthalpy diagrams with explicit reactant/product formulas, coefficients, and states on energy levels to represent endothermic or exothermic enthalpy changes.", type: "concept" },
          { zh: "理解热传递方向（高温物体向低温物体传热直至热平衡）及六大相变（melting/fusion、freezing、vaporization、condensation、sublimation、deposition）的吸放热方向与焓变符号。", en: "Understand heat flow toward thermal equilibrium and the signs/terminology of the six phase changes (fusion, freezing, vaporization, condensation, sublimation, deposition).", type: "concept" },
          { zh: "利用量热法（coffee-cup 与 bomb calorimeter），根据给定参数单位选用 q = cₛ·m·ΔT、q = C·ΔT 或 q = Cₘ·n·ΔT 测算环境吸放热，再经 q_rxn = −q_surr 与除以限制反应物摩尔数求标准摩尔焓变。", en: "Use coffee-cup or bomb calorimetry—matching q = cₛ·m·ΔT, C·ΔT, or Cₘ·n·ΔT to given units—together with q_rxn = −q_surr and dividing by limiting-reactant moles to calculate molar ΔH.", type: "method" },
          { zh: "理解热化学方程式中 ΔH 与配平系数（1 mol rxn）及物态（如 H₂O(l) vs H₂O(g)）严格对应，并按化学计量比例缩放热量。", en: "Recognize that ΔH in a thermochemical equation corresponds to the balanced stoichiometric mole ratio (1 mol rxn) and specific physical states (e.g., H₂O(l) vs. H₂O(g)), scaling proportionally with moles reacted.", type: "method" },
          { zh: "利用平均键焓（bond enthalpies）按“断键减成键（左减右）”估算共价分子气相反应的 ΔH。", en: "Estimate gas-phase covalent reaction enthalpies using average bond enthalpies via Σ BE(bonds broken) − Σ BE(bonds formed).", type: "method" },
          { zh: "掌握标准态（1 atm, 298 K）及常见单质标准态（ΔH°f = 0），利用标准生成焓按“产物减反应物（右减左）”精确计算 ΔH°rxn。", en: "Identify standard states (1 atm, 298 K; ΔH°f = 0 for reference elements) and compute exact ΔH°rxn using Σ n·ΔH°f(products) − Σ m·ΔH°f(reactants).", type: "method" },
          { zh: "运用 Hess's law（通过跟踪目标物种逆写、倍乘并相加分步热化学方程式）间接求算未知反应的 ΔH。", en: "Apply Hess's law by reversing, scaling, and summing known thermochemical steps to calculate an overall reaction enthalpy.", type: "method" }
        ],
        problemTypes: [
          { zh: "弹式量热计燃烧热与咖啡杯量热计溶解热/中和热计算（两步法：先求实验 q，再换算每克或每摩尔 ΔH）", en: "Bomb calorimetry combustion and coffee-cup calorimetry dissolution/neutralization problems (finding experimental q, then converting to kJ/g or kJ/mol)" },
          { zh: "依据给定平均键焓表和分子结构式估算正反应或逆反应的 ΔH", en: "Estimating ΔH for forward or reversed gas-phase reactions from Lewis structures and average bond enthalpy tables" },
          { zh: "判断单质标准态与标准生成反应方程式，及查标准生成焓表计算 ΔH°rxn 或反求某物质 ΔH°f", en: "Identifying standard elemental states and standard formation equations, and computing ΔH°rxn or an unknown ΔH°f from standard formation tables" },
          { zh: "利用 Hess's law 组合两到三个已知反应求目标反应 ΔH", en: "Combining two or three thermochemical equations via Hess's law to find a target ΔH" },
          { zh: "书写含物态与 ΔH 的热化学方程式（注意 1 mol rxn）、绘制具体标注的焓变图及写出指定相变方程式（如 ΔH°vap）", en: "Writing complete thermochemical equations (with states and ΔH per mol rxn), drawing labeled enthalpy diagrams, and writing phase-change equations (e.g., vaporization)" }
        ],
        beyondCED: [
          { zh: "严格区分焓变 ΔH 与内能变化 ΔE、计算压强体积功 w = −PΔV 及辨析状态函数（state function；CED 6.6 与 6.9 明确不考 ΔH 与 ΔE 的技术性区分及状态函数概念）", en: "Distinguishing enthalpy ΔH from internal energy ΔE, computing pressure-volume work w = −PΔV, and defining state functions (explicitly excluded by CED 6.6 and 6.9)" },
          { zh: "校内考试不提供公式表、要求背诵水的比热容 4.18 J/(g·°C) 以及特殊规定硫的标准态写作 S(s)（不带下标 8）", en: "Memorizing water's specific heat (4.18 J/(g·°C)) without an equation sheet on school exams, and specific school convention writing elemental sulfur as S(s) without subscript 8" }
        ],
        emphasis: [
          { zh: "严格区分两种查表求 ΔH 的方向：键焓（bond enthalpy）是“左减右（断键减成键）”，仅限共价分子；标准生成焓（ΔH°f）是“右减左（产物减反应物）”，且须乘配平系数。", en: "Keep the two enthalpy-table sign conventions distinct: bond enthalpies are reactants minus products (broken − formed, covalent only), whereas standard enthalpies of formation are products minus reactants scaled by coefficients." },
          { zh: "温度计测量的是环境（溶液/量热计）而非反应分子本身，因此环境升温代表反应放热（q_rxn = −q_surr）；算前先靠常识（燃烧、强碱溶解、强酸碱中和均放热）预判 ΔH 符号，防漏负号。", en: "The thermometer measures the surroundings, not the reacting molecules, so a temperature rise indicates an exothermic reaction (q_rxn = −q_surr); predict the sign of ΔH from chemical intuition upfront so the minus sign is never dropped." },
          { zh: "三种算热公式不必死背，应按题目所给热容参数的单位反推（给总热容 C 绝不可再乘质量）；稀水溶液反应一律近似为纯水，cₛ = 4.18 J/(g·°C) 必背，质量 m 取溶质加水的溶液总质量。", en: "Choose among q = CΔT, cₛmΔT, and CₘnΔT by matching units (never multiply heat capacity C by sample mass); treat dilute aqueous mixtures as water with memorized cₛ = 4.18 J/(g·°C) and total solution mass." },
          { zh: "Hess 定律优先用“跟踪法”逐项对位而非设未知数联立；牢记 C(s, graphite)、S(s)（不写 S₈）、P₄(s, white) 标准态，分清 1 mol rxn 与 1 mol 物质，焓变图必须抄全具体化学式与状态而非写 reactants/products。", en: "Solve Hess's law by tracking unique target species rather than algebraic substitution; memorize C(s, graphite), S(s), and P₄(s, white) standard states, distinguish 1 mol rxn from 1 mol substance, and label enthalpy diagrams with explicit formulas and states." }
        ]
      },
        {
        n: 7,
        title: "Equilibrium",
        chapters: "Ch 15, 17.4–17.6",
        term: "fall",
        topics: [
          { zh: "封闭系统中的可逆反应达到动态平衡（dynamic equilibrium）时，微观上正逆反应速率相等，宏观上各物质浓度不再变化（图像曲线同时 level out），反应并未停止且反应物不归零。", en: "At dynamic equilibrium in a closed system, forward and reverse reaction rates are equal while macroscopic concentrations stay constant (curves level out simultaneously); the reaction continues without reactants dropping to zero.", type: "concept" },
          { zh: "浓度–时间图像中各物种变化量（高度差）之比严格等于化学方程式配平系数比，可由图像反推反应方程式；但初值之间和平衡终值之间无固定比例。", en: "In concentration-versus-time graphs, the magnitudes of concentration changes follow stoichiometric ratios (allowing reconstruction of the equation), whereas initial or equilibrium values need not.", type: "concept" },
          { zh: "依据质量作用定律正确书写均相与非均相平衡的 Kc（浓度 mol/L）和 Kp（气体分压）表达式：生成物在分子、反应物在分母、系数作幂次，无单位，且省略纯固体 (s) 和纯液体 (l)。", en: "Write dimensionless Kc (molarity) and Kp (partial pressure) expressions as products over reactants raised to stoichiometric powers, omitting pure solids (s) and pure liquids (l).", type: "method" },
          { zh: "平衡常数 K 仅随温度 T 变化且与反应式一一对应：K >> 1 平衡偏向产物，K << 1 平衡偏向反应物；逆写方程 K 取倒数，乘以 n 取 n 次方，方程相加则 K 相乘。", en: "K depends solely on temperature and equation form: K >> 1 favors products and K << 1 favors reactants; reversing inverts K, scaling by n raises K to the nth power, and adding reactions multiplies K.", type: "method" },
          { zh: "通过任意时刻反应商 Q 与 K 的比较判断体系净移动方向：Q < K 向右移动，Q = K 达平衡，Q > K 向左移动。", en: "Compare the reaction quotient Q at any instant to K to predict shift direction: Q < K shifts right, Q = K is at equilibrium, and Q > K shifts left.", type: "method" },
          { zh: "使用 ICE 三行表（单位为 mol/L，在 Change 行按系数设未知数，仅将 Equilibrium 第三行代入 K）由实验数据求 Kc，或已知初始浓度与 Kc 求解平衡浓度及打破平衡后的二次平衡浓度。", en: "Use ICE tables (in mol/L, placing stoichiometric x-terms in the Change row and substituting only the Equilibrium row into K) to calculate Kc or solve for equilibrium and re-established equilibrium concentrations.", type: "method" },
          { zh: "运用 Le Châtelier's principle 定性预测浓度增减、改变容器体积（仅影响 Δn_gas ≠ 0 的气体体系）与温度升降（吸/放热方向不同，且改变 K 值）对平衡移动的影响，并区分恒容充入惰性气体（不改分压，平衡不移动）。", en: "Apply Le Châtelier's principle to predict shifts from concentration changes, volume/pressure changes (only when Δn_gas ≠ 0), and temperature changes (which also alter K), distinguishing constant-volume inert-gas addition (no shift).", type: "concept" }
        ],
        problemTypes: [
          { zh: "书写均相与非均相平衡的 Kc、Kp 表达式，以及判断密闭容器中给定混合物能否建立非均相平衡", en: "Writing homogeneous and heterogeneous Kc/Kp expressions and determining whether given mixtures can attain heterogeneous equilibrium" },
          { zh: "结合微观粒子图或浓度–时间曲线计算 Q/K、判定平衡达成时刻及反推配平化学方程式", en: "Interpreting particulate snapshots and concentration-time graphs to compute Q/K, identify equilibrium time, and deduce balanced equations" },
          { zh: "通过逆写、倍乘与加合分步反应计算总反应的平衡常数 K", en: "Calculating overall K values by reversing, scaling, and combining known equilibrium steps" },
          { zh: "用 ICE 三行表计算 Kc，或已知 Kc 解二次/高次方程求初始平衡及扰动后二次平衡浓度并绘制变化图像", en: "Using ICE tables to calculate Kc or solve equations for initial and re-established equilibrium concentrations and sketch concentration profiles" },
          { zh: "用 Le Châtelier's principle（或 Qp 证明）预测浓度、体积/压强、恒容惰性气体、温度与催化剂对平衡位置及产率的影响", en: "Predicting shifts and yield changes from concentration, volume/pressure, inert gas, temperature, and catalysts using Le Châtelier's principle or Qp" }
        ],
        beyondCED: [
          { zh: "用计算器求解一元三次方程以求二次平衡浓度（如 2A ⇌ 3B；AP 官考平衡计算通常简化为一次或二次方程，且 CED 7.3 明确不考 Kc 与 Kp 之间的公式换算）", en: "Solving cubic equations numerically on a calculator for re-established equilibrium concentrations (AP exam problems avoid cubic solves; CED 7.3 also excludes quantitative Kc–Kp conversion)" }
        ],
        emphasis: [
          { zh: "平衡计算一律先列 ICE 三行表，务必将物质的量换算成 mol/L（区别于第 3 章的 mol），在第二行 Change 按系数比设未知数，先用 Q 与 K 判方向再设正负号，且只有第三行数据能代入 K。", en: "Always set up an ICE table in mol/L (unlike Ch03 moles), place stoichiometric x-terms in the Change row after determining shift direction via Q vs. K, and substitute only the Equilibrium row into K." },
          { zh: "AP 必考正确书写非均相平衡与气体平衡的 Kp 表达式：纯固体和纯液体严禁写入 K，且务必审清题目问的是 Kp（分压）还是 Kc（浓度），切勿惯性全写成中括号。", en: "Omit pure solids and liquids from heterogeneous equilibrium expressions, and read carefully whether the prompt asks for Kp (partial pressures) or Kc (concentrations) rather than defaulting to brackets." },
          { zh: "FRQ 若要求依据 Le Châtelier's principle 解释平衡移动，不可改用算 Q 替代，须使用规范英文术语（disturbance、counteract、shift to the right/left、consume、produce），不要用口语词代替 consume。", en: "When an FRQ asks for a Le Châtelier's principle explanation, do not substitute Q math; use precise terminology (disturbance, counteract, shift right/left, consume/produce) rather than casual wording like 'decreasing'." },
          { zh: "遇到“总压升高”先分清原因：缩小体积改变各气体分压且仅对 Δn_gas ≠ 0 的反应有效；恒容充入惰性气体不改变各组分分压（Qp = Kp），平衡完全不移动（no effect）；温度移动可在草稿纸把 heat 放吸热左/放热右辅助判断。", en: "Distinguish causes of higher total pressure: compressing volume alters partial pressures and shifts equilibria only if Δn_gas ≠ 0, whereas adding inert gas at constant volume leaves partial pressures unchanged (no shift); use heat as a scratch-paper reactant/product for temperature shifts." }
        ]
      },
        {
        n: 8,
        title: "Acids and Bases",
        chapters: "Ch 16, 17.1–17.3",
        term: "fall",
        topics: [
          { zh: "【仅已学定性部分 8.1】水是两性物质，发生微弱自偶电离（H₂O(l) ⇌ H⁺(aq) + OH⁻(aq)），25 °C 时纯水中 [H⁺] = [OH⁻] = 10⁻⁷ mol/L，对应中性 pH = 7。", en: "[Taught qualitative portion: 8.1] Water is amphiprotic and undergoes autoionization (H₂O(l) ⇌ H⁺(aq) + OH⁻(aq)), with [H⁺] = [OH⁻] = 10⁻⁷ M and neutral pH = 7 at 25 °C.", type: "concept" },
          { zh: "【仅已学定性部分 8.2/8.3】区分强电解质（所有离子化合物与强酸，完全电离用 →）、弱电解质（弱酸与氨水 NH₃·H₂O，部分电离用双半箭头 ⇌）与非电解质（水、醇、糖、稀有气体等）。", en: "[Taught qualitative portion: 8.2/8.3] Classify strong electrolytes (all ionic compounds and strong acids, →), weak electrolytes (weak acids and aqueous NH₃, ⇌), and nonelectrolytes (water, alcohols, sugars, noble gases).", type: "concept" },
          { zh: "【仅已学定性部分 8.2/8.3】多元酸电离须分步书写、每步仅电离 1 mol H⁺（如 H₂SO₄ 仅第一步强电离用 →，第二步 HSO₄⁻ 用 ⇌；H₃PO₃ 为二元弱酸），而可溶强碱一步拆出全部 OH⁻，难溶氢氧化物沉淀电离用 ⇌。", en: "[Taught qualitative portion: 8.2/8.3] Polyprotic acids dissociate stepwise losing 1 mol H⁺ per step (H₂SO₄ is strong only in step 1 →, weak in step 2 HSO₄⁻ ⇌; H₃PO₃ is diprotic), whereas soluble strong bases dissociate completely in one step and insoluble hydroxides use ⇌.", type: "method" },
          { zh: "【仅已学定性部分 8.6】定性比较酸性强弱：含氧酸受中心原子电负性与氧原子数影响（高氯酸强于次氯酸），无氧卤化氢酸受键能影响（HF 为弱酸，HCl < HBr < HI 依次增强）。", en: "[Taught qualitative portion: 8.6] Qualitatively compare acid strength: oxyacids strengthen with more oxygens/higher central electronegativity, while hydrohalic acids follow bond strength (HF is weak; HCl < HBr < HI).", type: "concept" },
          { zh: "【仅已学定性部分 8.4/8.7】通过书写盐类水解（salt hydrolysis）的分子式与离子式定性判断盐溶液酸碱性：弱碱/沉淀金属阳离子水解产 H⁺（pH < 7），弱酸阴离子水解产 OH⁻（pH > 7），强酸强碱盐不水解（pH = 7）。", en: "[Taught qualitative portion: 8.4/8.7] Predict whether aqueous salt solutions are acidic (pH < 7, cation hydrolysis), basic (pH > 7, anion hydrolysis), or neutral (pH = 7, strong-acid/strong-base salt) by writing hydrolysis equations.", type: "method" }
        ],
        problemTypes: [
          { zh: "将给定酸、碱、盐与分子化合物分类为强电解质（SE）、弱电解质（WE）或非电解质（NE）", en: "Classifying acids, bases, salts, and molecular compounds as strong electrolytes (SE), weak electrolytes (WE), or nonelectrolytes (NE)" },
          { zh: "书写常见强酸、弱酸、多元酸（如 H₂SO₄、H₃PO₄）、强碱、氨水与难溶氢氧化物的规范电离方程式（区分 → 与 ⇌）", en: "Writing stepwise dissociation equations for strong/weak/polyprotic acids, strong bases, aqueous ammonia, and insoluble hydroxides with correct → vs. ⇌ arrows" },
          { zh: "写出给定盐（如 FeCl₂、AlCl₃、K₂S、CH₃COONa、NH₄Cl）的分子水解式与离子水解式并证明溶液 pH < 7、= 7 或 > 7（定量 pH/Ka/Kb/滴定曲线/缓冲溶液题型尚未开始）", en: "Writing molecular and ionic hydrolysis equations for salts (e.g., FeCl₂, AlCl₃, K₂S, CH₃COONa, NH₄Cl) to prove pH < 7, = 7, or > 7 (quantitative pH, Ka/Kb, titration curve, and buffer problems not yet started)" }
        ],
        beyondCED: [
          { zh: "扩展强酸白名单（含 HBrO₄、HBrO₃、HIO₄、HIO₃、HAt 等，超出 AP 通行 6–7 种强酸范围）及要求按分子复分解形式书写金属盐水解生成沉淀（如 AlCl₃ + 3H₂O → Al(OH)₃(s) + 3HCl）", en: "Extended strong-acid whitelist (including HBrO₄, HBrO₃, HIO₄, HIO₃, HAt beyond the standard 6–7 AP strong acids) and writing full molecular double-displacement salt hydrolysis equations" }
        ],
        emphasis: [
          { zh: "证明酸、碱、盐的酸碱性必须直接写 dissociation 或 hydrolysis 方程式，不要只写英文文字说明；弱酸、弱碱与难溶氢氧化物电离必须画双半箭头 ⇌（half arrows），严禁画双向箭头 ↔。", en: "Justify acidity or basicity of acids, bases, and salts by writing dissociation or hydrolysis equations rather than prose essays; use equilibrium half-arrows (⇌), never double-headed arrows (↔), for weak species and insoluble hydroxides." },
          { zh: "所有酸电离每步只能拆出 1 mol H⁺（H₂SO₄ 第一步强用 → 生成 HSO₄⁻，第二步弱用 ⇌）；高中唯一无机弱碱是氨水（写作 NH₃·H₂O 或 NH₃ + H₂O），严禁出现 NH₄OH 写法。", en: "Dissociate acids strictly one H⁺ per step (H₂SO₄ step 1 is strong → forming HSO₄⁻, step 2 is weak ⇌); treat aqueous ammonia (NH₃·H₂O or NH₃ + H₂O) as the sole inorganic weak base and never write NH₄OH." },
          { zh: "注意 Mg(OH)₂ 的三重身份：电解质分类归 SE（因为是离子化合物），写固体电离用 ⇌（微溶），写净离子方程式不拆（因为是固体）。", en: "Distinguish the three roles of Mg(OH)₂: classified as a strong electrolyte (ionic compound), written with ⇌ for solid dissociation (sparingly soluble), and kept unsplit in net ionic equations (solid)." },
          { zh: "多元弱酸阴离子（如 S²⁻）水解分步进行，当前考试主要考查第一步（S²⁻ + H₂O → HS⁻ + OH⁻）以证明显碱性；Ch04 的电离与水解总表后续进入化学平衡单元会继续复用，不可丢弃。", en: "Write only the first hydrolysis step for polyprotic anions like S²⁻ (producing HS⁻ + OH⁻) to prove basicity; keep the Ch04 dissociation/hydrolysis summary table for reuse during upcoming equilibrium units." }
        ]
      },
        {
        n: 9,
        title: "Thermodynamics and Electrochemistry",
        chapters: "Ch 19–20",
        term: "spring",
        topics: [
          { zh: "熵（entropy, S，单位 J/K）衡量体系微观状态数（microstates）与混乱度；定性比较熵值按“物态（气 > 液 > 固）> 气体摩尔数变化 Δn_gas > 分子原子数/复杂度 > 摩尔质量 > 对称性”逐级判断。", en: "Entropy (S, in J/K) measures the number of microstates and dispersal of matter/energy; compare entropy qualitatively by phase (gas > liquid > solid), Δn_gas, molecular complexity, molar mass, and symmetry.", type: "concept" },
          { zh: "利用热力学第三定律理解任何物质（含单质）标准摩尔熵 S° 均大于 0，按 ΔS°rxn = Σ n·S°(products) − Σ m·S°(reactants) 计算反应熵变，并用 ΔS = q/T（T 用 K）计算恒温相变与环境熵变。", en: "Apply the third law (S° > 0 for all substances including elements), compute ΔS°rxn = Σ n·S°(products) − Σ m·S°(reactants), and use ΔS = q/T (T in K) for isothermal phase changes and surroundings.", type: "method" },
          { zh: "由热力学第二定律（ΔS_univ = ΔS_sys + ΔS_surr > 0）推导出恒温恒压吉布斯自由能方程 ΔG = ΔH − TΔS（ΔG < 0 为热力学自发），并通过直线 ΔG = (−ΔS)T + ΔH 分析四种 ΔH/ΔS 符号组合在不同温度下的自发性、临界温度 T = ΔH/ΔS 及焓驱动/熵驱动。", en: "Derive ΔG = ΔH − TΔS from the second law (ΔS_univ > 0 ↔ ΔG < 0 at constant T, P) and analyze all four ΔH/ΔS sign combinations, crossover temperature T = ΔH/ΔS, and enthalpy- vs. entropy-driven favorability using the linear ΔG-versus-T plot.", type: "method" },
          { zh: "识别原电池（voltaic/galvanic cell，自发将化学能转电能，双烧杯+盐桥）与电解池（electrolytic cell，外接电源驱动非自发反应，单槽）；两类电池中均恒满足阳极（anode）发生氧化失电子、阴极（cathode）发生还原得电子。", en: "Distinguish galvanic cells (spontaneous, two half-cells with salt bridge) from electrolytic cells (nonspontaneous, external voltage source); in both, oxidation always occurs at the anode and reduction always occurs at the cathode.", type: "concept" },
          { zh: "分析原电池工作时的外电路电子流向（anode → cathode）、盐桥离子迁移方向（阴离子移向 anode、阳离子移向 cathode）、电极质量增减（惰性电极如 Pt 质量不变）及熔融盐（如 molten NaCl、MgCl₂）电解半反应。", en: "Track electron flow (anode to cathode), salt-bridge ion migration (anions to anode, cations to cathode), electrode mass changes (inert Pt retains mass), and molten-salt electrolysis half-reactions.", type: "concept" },
          { zh: "使用标准还原电势表（以 SHE = 0 V 为基准）计算标准电池电动势 E°cell = E°cathode − E°anode（强度量，不乘系数），并读表比较物种氧化性（左侧电势越高越强）与还原性（右侧电势越低越强）。", en: "Compute standard cell potential E°cell = E°cathode − E°anode (intensive, never scaled by coefficients) using standard reduction potentials referenced to SHE (0 V), and rank oxidizing/reducing strengths from the table.", type: "method" },
          { zh: "运用法拉第定律（Faraday's law）Q = I·t（t 换算为秒）与 n(e⁻) = Q / F（F = 96485 C/mol）结合半反应电子比，计算电解产物质量、电镀所需时间或原电池续航时间。", en: "Apply Faraday's law—Q = I·t (t in seconds) and n(e⁻) = Q / F (F = 96485 C/mol)—with half-reaction stoichiometry to calculate deposited mass, electrolysis time, or galvanic cell operating time.", type: "method" }
        ],
        problemTypes: [
          { zh: "判断原电池正负极（anode/cathode）、画电池装置图、分析电极质量变化、溶液颜色与盐桥离子迁移方向", en: "Identifying anode/cathode, designing galvanic cells, and predicting electrode mass changes, solution colors, and salt-bridge ion migration" },
          { zh: "查标准还原电势表计算 E°cell、比较氧化剂/还原剂强弱及判断氧化还原反应能否自发（E°cell > 0）", en: "Calculating E°cell from standard reduction potentials, ranking oxidizing/reducing agents, and predicting spontaneity (E°cell > 0)" },
          { zh: "识别熔融盐电解池两极与产物半反应，并用 Q = It 与 F = 96485 C/mol 做电流–时间–质量定量计算", en: "Writing molten-salt electrolytic cell half-reactions and solving quantitative Faraday calculations linking current, time, and mass" },
          { zh: "定性比较物质熵值及判断反应 ΔS 符号，利用 ΔS = q/T 与查表右减左计算系统及环境熵变", en: "Qualitatively comparing entropies and ΔS signs, and quantitatively computing ΔS via q/T (phase changes/surroundings) and standard molar entropy tables" },
          { zh: "根据 ΔH 与 ΔS 符号用 ΔG = ΔH − TΔS（及 ΔG–T 直线图像）判断反应在不同温度下的自发性与驱动力（尚未涉及 ΔG°–K–E°cell 换算与 Nernst 方程）", en: "Using ΔG = ΔH − TΔS and ΔG-vs-T lines to predict temperature-dependent spontaneity and enthalpy vs. entropy driving forces (ΔG°–K–E°cell links and Nernst equation not yet taught)" }
        ],
        beyondCED: [
          { zh: "对电极标定正极/负极、阴极/阳极符号对照（CED 9.8 明确不考查将电极标为 positive/negative，仅考查 anode 氧化、cathode 还原）", en: "Labeling electrodes as positive/negative in galvanic vs. electrolytic cells (CED 9.8 explicitly excludes positive/negative electrode labeling)" },
          { zh: "玻尔兹曼公式 S = k ln W、分子运动自由度细分（平动/振动/转动）以及环境熵变 ΔS_surr = −ΔH_sys/T_surr 定量计算（CED 9.1–9.3 聚焦定性微态、查表算 ΔS° 与 ΔG° = ΔH° − TΔS°）", en: "Boltzmann's S = k ln W, detailed translational/vibrational/rotational degrees of freedom, and quantitative ΔS_surr calculations (beyond CED 9.1–9.3 core scope)" }
        ],
        emphasis: [
          { zh: "原电池中活泼金属作负极（anode），铜棒等正极金属仅作导电骨架、析出金属镀在其表面而非沉底；无论原电池还是电解池，永远按“得电子 = cathode、失电子 = anode”定极，不受中文正负阴阳极反转干扰。", en: "In galvanic cells, the more active metal is the anode and deposited metal plates onto the cathode surface; in both galvanic and electrolytic cells, rely strictly on reduction = cathode and oxidation = anode rather than +/- polarity labels." },
          { zh: "计算 E°cell = E°cathode − E°anode 时绝不乘以反应系数（电压是类似密度的强度量，不遵循 Hess 定律）；读标准还原电势表时看左侧找最高为强氧化剂，看右侧找最低为强还原剂。", en: "Never multiply reduction potentials by stoichiometric coefficients in E°cell = E°cathode − E°anode (potential is intensive and does not follow Hess's law); read the left side top-down for stronger oxidizers and the right side bottom-up for stronger reducers." },
          { zh: "电解计算必须区分熔融盐 (l) 与水溶液 (aq)，时间务必换算成秒（s）再代入 Q = It 与 F = 96485 C/mol（物理化学综合计算是当前 AP 考试重点趋势）。", en: "Distinguish molten salts (l) from aqueous solutions (aq) in electrolysis, and always convert time to seconds before applying Q = It and F = 96485 C/mol." },
          { zh: "任何物质（包括单质）的标准熵 S° 都不为 0，相变熵变用定义式 ΔS = q/T，计算 ΔG = ΔH − TΔS 务必统一 kJ 与 J/K 单位，并学会把 ΔG = (−ΔS)T + ΔH 当直线方程徒手画出四类温度自发性曲线。", en: "No substance (even elements) has S° = 0; use ΔS = q/T for phase changes, match kJ and J/K units in ΔG = ΔH − TΔS, and sketch ΔG = (−ΔS)T + ΔH as a straight line to diagnose all four spontaneity regimes." }
        ]
      }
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
    },
    {
      id: "chem-u1",
      course: "ap-chem",
      unit: 1,
      title: { zh: "AP Chemistry · Unit 1（Ch 1–2, 6–7）原子结构与性质", en: "AP Chemistry · Unit 1 (Ch 1–2, 6–7) Atomic Structure and Properties" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "已知各同位素质量与相对丰度，如何计算平均原子质量？", en: "How is average atomic mass calculated from isotopic masses and abundances?" }, a: "Average atomic mass = Σ(isotope mass × fractional abundance)" },
        { q: { zh: "过渡金属形成阳离子（如 Fe²⁺）时，先失去哪一层电子？", en: "Which electrons are removed first when a transition metal forms a cation (e.g., Fe²⁺)?" }, a: { zh: "先失去最高主能层的 ns 电子，再失去 (n−1)d 电子（如 Fe²⁺ 为 [Ar] 3d⁶）。", en: "Remove the highest-principal-quantum-number ns electrons before (n−1)d electrons (e.g., Fe²⁺ is [Ar] 3d⁶)." } },
        { q: { zh: "等电子体（如 K⁺、Cl⁻、S²⁻）的离子半径如何比较？", en: "How do you rank the radii of an isoelectronic series (e.g., K⁺, Cl⁻, S²⁻)?" }, a: { zh: "电子数相同时，质子数（核电荷）越多吸引力越强、半径越小：K⁺ < Cl⁻ < S²⁻。", en: "With equal electron counts, greater nuclear charge (more protons) pulls electrons closer, giving a smaller radius: K⁺ < Cl⁻ < S²⁻." } },
        { q: { zh: "为何第一电离能出现 Mg > Al 与 N > O 两个典型反常？", en: "Why are first ionization energies anomalous for Mg > Al and N > O?" }, a: { zh: "Al 失去的是能量更高的 3p 电子（较 Mg 的 3s 易失）；O 的 2p⁴ 存在成对电子排斥（较 N 半满 2p³ 易失）。", en: "Al loses a higher-energy 3p electron (easier than Mg's 3s); O has paired electrons in 2p⁴ experiencing electron-electron repulsion (easier to remove than N's half-filled 2p³)." } },
        { q: { zh: "如何从逐级电离能数据判断主族元素的价电子数？", en: "How do successive ionization energies reveal the number of valence electrons?" }, a: { zh: "剧烈跃升发生在开始电离内层核心电子（core electron）之时，跃升前已移去的电子数即为价电子数。", en: "The sharp jump occurs when removing a core electron; the number of electrons removed prior to the jump equals the valence electron count." } },
        { q: { zh: "有效核电荷 Zeff 的近似关系是什么？", en: "What is the approximate expression for effective nuclear charge Zeff?" }, a: "Zeff ≈ Z − S" }
      ],
      pitfalls: [
        { zh: "元素辨识或离子排序时漏标电荷，或误把重主族金属/类金属（如 Po、Sb）当成单原子阴离子、误把电子数当作决定元素种类的依据。", en: "Omitting ion charges when ranking ionic radii, predicting monatomic anions for heavy p-block metals/metalloids (e.g., Po, Sb), or treating electron count rather than proton count as defining an element." },
        { zh: "写重元素或过渡金属离子电子排布时遗漏 d 轨道（如 Lu 漏写 5d¹ 致未成对电子数错误），或写阳离子排布时忘记先移去最外层 ns 电子（如 6s²）。", en: "Omitting occupied d electrons in heavy-element configurations (e.g., missing 5d¹ in Lu and miscounting unpaired electrons) or failing to remove outer ns electrons before (n−1)d electrons in transition-metal cations." },
        { zh: "解释周期趋势时因果链不完整，只写能层数或电子排斥却未衔接到有效核电荷 Zeff 与核吸引力变化，或忽略 Mg/Al 亚层能级反常。", en: "Writing incomplete periodic-trend justifications that omit nuclear attraction or Zeff links (only stating shell count or repulsion), or overlooking the Mg/Al subshell anomaly." },
        { zh: "无机命名时把单原子阴离子错写成元素名（如把 sulfide 写成 sulfur）、漏写变价金属罗马数字或混淆相近元素名称（如 Mg 与 Mn）。", en: "Using element names instead of -ide anion names, omitting Roman numerals for variable-charge metals, or confusing similar element names (e.g., magnesium vs. manganese)." }
      ]
    },
    {
      id: "chem-u2",
      course: "ap-chem",
      unit: 2,
      title: { zh: "AP Chemistry · Unit 2（Ch 8–9）化合物结构与性质", en: "AP Chemistry · Unit 2 (Ch 8–9) Compound Structure and Properties" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "原子的形式电荷（formal charge）如何计算？", en: "How is the formal charge of an atom in a Lewis structure calculated?" }, a: "FC = valence e⁻ − nonbonding e⁻ − (bonding e⁻ / 2)" },
        { q: { zh: "离子电荷与离子半径如何影响晶格能（lattice energy）？", en: "How do ion charge magnitude and ionic radius affect lattice energy?" }, a: { zh: "离子电荷越大、离子半径越小（核间距越小），静电引力越强，晶格能越大。", en: "Larger ion charge magnitudes and smaller ionic radii (shorter interionic distance) strengthen electrostatic attraction and increase lattice energy." } },
        { q: { zh: "不同共振结构（resonance structures）之间有什么区别，真实分子是什么样的？", en: "How do resonance structures differ, and what does the real molecule look like?" }, a: { zh: "共振结构只改变电子排布、不改变原子位置；真实分子是各共振结构的杂化体（hybrid），等价键的键长与键强完全相同。", en: "Resonance structures differ only in electron placement (never atom positions); the actual species is a single resonance hybrid with identical equivalent bond lengths and strengths." } },
        { q: { zh: "如何由中心原子的电子域数直接对应 CED 要求的杂化类型？", en: "How do steric numbers (electron domains) map to CED-assessed hybridizations?" }, a: { zh: "2 个电子域 → sp（180°）；3 个 → sp²（120°）；4 个 → sp³（109.5°）；5 或 6 个电子域 AP 不考杂化名，只判分子构型。", en: "2 domains → sp (180°); 3 → sp² (120°); 4 → sp³ (109.5°); for 5 or 6 domains, AP assesses geometry only, not d-orbital hybridization." } },
        { q: { zh: "单键、双键、三键分别包含几根 σ 键和几根 π 键？", en: "How many σ and π bonds are in single, double, and triple covalent bonds?" }, a: "Single = 1σ; Double = 1σ + 1π; Triple = 1σ + 2π" },
        { q: { zh: "判断分子是否具有整体极性需要同时看哪两个条件？", en: "What two factors determine whether a molecule is polar overall?" }, a: { zh: "① 是否存在极性共价键；② 按三维分子构型叠加后键偶极是否无法完全对称抵消。", en: "Whether polar bonds are present and whether the 3D molecular geometry prevents bond dipoles from canceling symmetrically." } }
      ],
      pitfalls: [
        { zh: "绘制单原子离子或多原子离子的 Lewis 结构时忘记加方括号 [ ] 并在右上角标明整体电荷。", en: "Forgetting to enclose monatomic or polyatomic ion Lewis structures in square brackets with the overall ionic charge outside." },
        { zh: "画含氧酸（如 HClO₃）时误将氢原子直接连在中心非金属而非氧原子上，或误以为 BeCl₂ 不画双键是因为电子数不够（实际原因是会给高电负性 Cl 带来正形式电荷）。", en: "Attaching acidic H directly to the central atom instead of oxygen in oxyacids (e.g., HClO₃), or attributing single bonds in BeCl₂ to insufficient electrons rather than unfavorable formal charges." },
        { zh: "判断极性键中部分负电荷 δ⁻ 最大原子或非极性键定义时把电负性大小与原子半径方向搞反（如在 CFClBrI 中误选 I 而非 F）。", en: "Reversing electronegativity and atomic size when identifying the atom with the largest δ⁻ (e.g., picking I instead of F in CFClBrI) or misstating the condition for a nonpolar bond." }
      ]
    },
    {
      id: "chem-u3",
      course: "ap-chem",
      unit: 3,
      title: { zh: "AP Chemistry · Unit 3（Ch 4.5, 10–13）物质与混合物的性质", en: "AP Chemistry · Unit 3 (Ch 4.5, 10–13) Properties of Substances and Mixtures" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "摩尔浓度（molarity）的定义公式是什么？", en: "What is the formula for molarity?" }, a: "M = n / V (mol/L)" },
        { q: { zh: "溶液稀释公式是什么？体积单位有何要求？", en: "What is the dilution formula, and what is required of the volume units?" }, a: { zh: "M₁V₁ = M₂V₂；只需两侧体积单位一致（同为 L 或同为 mL）即可。", en: "M₁V₁ = M₂V₂; volume units simply need to match on both sides (both L or both mL)." } },
        { q: { zh: "已知盐溶液浓度求其中某种离子的浓度时，溶液体积是否影响结果？", en: "Does solution volume affect the concentration of an individual ion in a salt solution of known molarity?" }, a: { zh: "不影响；单离子浓度 = 盐的摩尔浓度 × 该离子下标（溶液体积是干扰项）。", en: "No; individual ion molarity equals the salt molarity times the ion's subscript (solution volume is irrelevant)." } },
        { q: { zh: "理想气体状态方程是什么？", en: "What is the ideal gas law?" }, a: "PV = nRT" },
        { q: { zh: "STP 与热力学 Standard Conditions 的温度有什么区别？", en: "How does temperature differ between STP and thermodynamic Standard Conditions?" }, a: { zh: "STP 为 1 atm、0 °C（273 K），仅用于理想气体；Standard Conditions 为 1 atm、25 °C（298 K），用于热力学标准态。", en: "STP is 1 atm, 0 °C (273 K) for ideal gases; Standard Conditions are 1 atm, 25 °C (298 K) for thermodynamics." } }
      ],
      pitfalls: [
        { zh: "混用 STP（0 °C）与 Standard Conditions（25 °C），或在代入气体常数 R = 8.314 时将 kPa 与 m³ 混配导致数量级差 1000 倍（正确配对为 kPa·L 或 Pa·m³）。", en: "Confusing STP (0 °C) with Standard Conditions (25 °C), or pairing kPa with m³ when using R = 8.314 (off by 10³; R = 8.314 pairs with kPa·L or Pa·m³)." },
        { zh: "求强电解质溶液中单离子浓度时误把溶液体积代入运算，或将混合气体分压比例误称为“体积比”而非摩尔分数（mole fraction）。", en: "Letting solution volume distract from ion molarity calculations (salt molarity × subscript), or calling gas mole fractions volume ratios when explaining partial pressure." }
      ]
    },
    {
      id: "chem-u4",
      course: "ap-chem",
      unit: 4,
      title: { zh: "AP Chemistry · Unit 4（Ch 3–4）化学反应", en: "AP Chemistry · Unit 4 (Ch 3–4) Chemical Reactions" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "写净离子方程式（net ionic equation）时，哪些物质才能拆成离子？", en: "Which species should be split into ions when writing a net ionic equation?" }, a: { zh: "仅同时满足可溶（aq）且强电解质（可溶离子化合物或强酸）的物质才拆；固体、液体、气体、弱酸、弱碱一律不拆。", en: "Only substances that are both aqueous (aq) and strong electrolytes (soluble ionic compounds or strong acids); leave solids, liquids, gases, weak acids, and weak bases intact." } },
        { q: { zh: "AP CED 要求必须牢记的“无例外可溶盐”四类离子是什么？", en: "Which four ions form salts that are always soluble in water per the AP CED?" }, a: "Na⁺, K⁺, NH₄⁺, NO₃⁻" },
        { q: { zh: "燃烧分析中如何由样品质量及测得的 CO₂、H₂O 求样品中氧元素质量？", en: "How is the mass of oxygen in a sample determined during combustion analysis?" }, a: "m_O = m_sample − m_C − m_H (with n_H = 2·n_H₂O)" },
        { q: { zh: "百分产率（percent yield）的计算公式是什么？", en: "What is the formula for percent yield?" }, a: "% yield = (actual yield / theoretical yield) × 100%" },
        { q: { zh: "无论酸碱强弱，酸碱中和滴定到达终点时满足什么核心等式？", en: "What fundamental molar relationship holds at the equivalence point of any acid-base titration?" }, a: "n(H⁺) = n(OH⁻)" },
        { q: { zh: "在碱性溶液中配平氧化还原方程式，相比酸性溶液多哪一步？", en: "What extra step converts an acidic-medium balanced redox equation to basic medium?" }, a: { zh: "先按酸性配平，再在方程式两边同时加上与 H⁺ 等量的 OH⁻，将同侧 H⁺ + OH⁻ 合并为 H₂O 后约去两边多余的水。", en: "Add the same number of OH⁻ ions as H⁺ to both sides, combine H⁺ + OH⁻ into H₂O, and cancel excess H₂O from both sides." } }
      ],
      pitfalls: [
        { zh: "拆分离子化合物时把多原子酸根拆成单个原子（如将 K₂SO₄ 拆成 K、S、O）或漏配系数，写净离子方程式时错拆沉淀碱（如 Cu(OH)₂(s)）或盲目套写 H⁺ + OH⁻ → H₂O。", en: "Splitting polyatomic ions into individual atoms during dissociation, omitting stoichiometric coefficients, splitting insoluble hydroxides (e.g., Cu(OH)₂(s)), or blindly writing H⁺ + OH⁻ → H₂O for weak/insoluble neutralizations." },
        { zh: "燃烧分析求氧质量时误用 m(CO₂) + m(H₂O) − m(sample)（算出的是外界通入的 O₂ 质量），或由 H₂O 算 H 摩尔数时漏乘 2。", en: "Computing m(CO₂) + m(H₂O) − m(sample) in combustion analysis (which gives reacted O₂ rather than sample O), or forgetting to multiply moles of H₂O by 2 to get moles of H." },
        { zh: "限量反应物计算不画三行表、把质量（g）直接填进表、算出理论产量后忘记乘产率，或违背有效数字规则（擅自删去末尾零如 0.500→0.5、加减法未对齐小数位）。", en: "Omitting the BCA table, putting grams instead of moles into the table, stopping at theoretical yield when percent yield is given, or dropping trailing significant zeros and misapplying addition/subtraction decimal alignment." },
        { zh: "氧化还原配平将得电子数与失电子数相加（如误算为 12 mol 而非 6 mol），在碱性介质中只在一侧加 OH⁻，或二元酸滴定忘乘 2。", en: "Summing electrons lost and gained instead of reporting their equal transfer count, adding OH⁻ to only one side in basic redox balancing, or forgetting the factor of 2 for diprotic acids in titrations." }
      ]
    },
    {
      id: "chem-u6",
      course: "ap-chem",
      unit: 6,
      title: { zh: "AP Chemistry · Unit 6（Ch 5）热化学", en: "AP Chemistry · Unit 6 (Ch 5) Thermochemistry" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "用标准生成焓（ΔH°f）计算标准反应焓变的公式是什么？", en: "What is the formula for ΔH°rxn using standard enthalpies of formation?" }, a: "ΔH°rxn = Σ n·ΔH°f(products) − Σ m·ΔH°f(reactants)" },
        { q: { zh: "用平均键焓（bond enthalpies）估算反应焓变的公式是什么？", en: "What is the formula for estimating ΔH using average bond enthalpies?" }, a: "ΔH ≈ Σ BE(bonds broken) − Σ BE(bonds formed)" },
        { q: { zh: "量热法中比热容、总热容、摩尔热容对应的三个算热公式及系统与环境热量的关系是什么？", en: "What are the three calorimetry heat equations and the relation between q_rxn and q_surr?" }, a: "q = cₛ·m·ΔT; q = C·ΔT; q = Cₘ·n·ΔT; q_rxn = −q_surr" },
        { q: { zh: "标准生成反应（standard formation reaction）必须满足哪两个条件？", en: "What two conditions define a standard formation reaction?" }, a: { zh: "① 反应物全部是处于标准态（1 atm, 298 K）的参考单质；② 生成物恰好为 1 mol 目标化合物。", en: "All reactants must be elements in their standard reference states (1 atm, 298 K), and exactly 1 mol of the compound is formed." } },
        { q: { zh: "卤素与金属中常温常压（标准态）为液态的单质分别是哪两种？", en: "Which halogen and which metal are liquids in their standard states at 1 atm and 298 K?" }, a: "Br₂(l) and Hg(l)" },
        { q: { zh: "同一燃烧反应生成液态水 H₂O(l) 与生成气态水 H₂O(g) 相比，哪个放热更多？为什么？", en: "Does combustion producing H₂O(l) or H₂O(g) release more heat, and why?" }, a: { zh: "生成 H₂O(l) 放热更多（|ΔH| 更大），因为水蒸气冷凝为液态水会额外放出冷凝热。", en: "Forming H₂O(l) releases more heat (more negative ΔH) because condensing gaseous water to liquid water releases additional heat." } }
      ],
      pitfalls: [
        { zh: "混淆键焓法（左减右）与生成焓法（右减左），漏看题干中的“reverse reaction”致符号相反，或在键焓计算题中只写结果不写公式步骤。", en: "Reversing the subtraction order between bond enthalpies and formation enthalpies, missing the word 'reverse' in ΔH questions, or omitting calculation steps in bond-enthalpy problems." },
        { zh: "量热计算中给热容 C（kJ/°C）时仍惯性多乘样品质量 m，咖啡杯实验漏算溶质质量只代水质量，或因溶液温度升高而误漏 ΔH 负号、忘记 J 转 kJ 除以 1000。", en: "Multiplying calorimeter heat capacity C by mass m, using only water mass instead of total solution mass in coffee-cup calorimetry, dropping the negative sign when solution warms, or forgetting to convert J to kJ." },
        { zh: "单质标准态与标准生成反应判定错误（如误判气态金属 Sc(g) 与液态 Br₂(l) 的 ΔH°f 是否为零、误把含化合物反应物 C₂H₂ 的方程当生成反应、写错 C/S/P 标准态或漏标状态）。", en: "Misidentifying whether ΔH°f = 0 (e.g., gaseous metal Sc(g) vs. liquid Br₂(l)), mistaking a reaction with a compound reactant (C₂H₂) for a formation reaction, or miswriting C/S/P standard states." },
        { zh: "混淆 1 mol reaction 与 1 mol 物质（最小整数配平后漏乘系数），或画焓变图时只写泛称 reactants/products 而未抄写具体化学式与物态。", en: "Confusing ΔH per mole of reaction with per mole of a single reactant (missing stoichiometric multipliers), or labeling enthalpy diagrams generically as 'reactants/products' instead of specific formulas and states." }
      ]
    },
    {
      id: "chem-u7",
      course: "ap-chem",
      unit: 7,
      title: { zh: "AP Chemistry · Unit 7（Ch 15）化学平衡", en: "AP Chemistry · Unit 7 (Ch 15) Equilibrium" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "可逆反应 aA(g) + bB(g) ⇌ cC(g) + dD(g) 的 Kc 与 Kp 表达式是什么？哪些物态不写入？", en: "What are the Kc and Kp expressions for aA(g) + bB(g) ⇌ cC(g) + dD(g), and which phases are excluded?" }, a: "Kc = ([C]ᶜ·[D]ᵈ)/([A]ᵃ·[B]ᵇ); Kp = ((P_C)ᶜ·(P_D)ᵈ)/((P_A)ᵃ·(P_B)ᵇ); omit (s) and (l)" },
        { q: { zh: "比较反应商 Q 与平衡常数 K，如何判断平衡移动方向？", en: "How does comparing Q to K predict the direction of reaction shift?" }, a: { zh: "Q < K 时 Q 须增大，向右移动（shift right）；Q = K 已达平衡；Q > K 时 Q 须减小，向左移动（shift left）。", en: "Q < K shifts right (products increase); Q = K is at equilibrium; Q > K shifts left (reactants increase)." } },
        { q: { zh: "逆写方程式、整体乘以 n 或将两式相加时，平衡常数 K 如何变化？", en: "How does K change when a reaction is reversed, multiplied by n, or summed with another reaction?" }, a: "Reverse → 1/K; Multiply by n → Kⁿ; Add → K₁·K₂" },
        { q: { zh: "恒容条件下向气体平衡体系充入惰性气体（noble gas），平衡如何移动？为什么？", en: "How does adding an inert gas at constant volume affect a gaseous equilibrium, and why?" }, a: { zh: "不移动（no effect）；虽总压升高，但各反应气体的 n、V、T 不变，分压与 Qp 均不变（Qp = Kp）。", en: "No shift; although total pressure rises, each reacting gas's n, V, and T stay constant, so all partial pressures and Qp remain equal to Kp." } },
        { q: { zh: "温度、浓度、压强、催化剂四种外界因素中，哪一种会改变平衡常数 K 的数值？", en: "Among temperature, concentration, pressure, and a catalyst, which changes the numerical value of K?" }, a: { zh: "只有温度（temperature）会改变平衡常数 K；浓度、压强只改变 Q，催化剂只同等加快正逆速率而不移动平衡。", en: "Only temperature changes K; concentration and pressure alter Q only, and a catalyst speeds forward and reverse rates equally without shifting equilibrium." } },
        { q: { zh: "放大或缩小容器体积时，平衡向气体摩尔数多还是少的一侧移动？", en: "Which direction does a gas equilibrium shift when container volume is decreased or increased?" }, a: { zh: "缩小体积（增压）向气体总摩尔数减少的一侧移动；扩大体积（减压）向气体总摩尔数增多的一侧移动；若 Δn_gas = 0 则无影响。", en: "Decreasing volume (increasing pressure) shifts toward fewer moles of gas; increasing volume shifts toward more moles of gas; if Δn_gas = 0, there is no shift." } }
      ],
      pitfalls: [
        { zh: "审题粗心将气体反应的 Kp 错写成中括号浓度 Kc，把纯固体 (s) 或纯液体 (l) 写入平衡常数，或把未除以体积的 mol 直接代入 ICE 表算 Kc。", en: "Writing bracketed Kc when asked for Kp, including pure solids or liquids in K expressions, or entering moles directly into ICE tables without dividing by container volume." },
        { zh: "扰动后求二次平衡时未先算 Q 判方向导致正负号设反、直接在第三行设未知数增加计算难度，或把方程式组合求 K 的乘除/幂次与 Hess 定律加减混淆。", en: "Guessing +/- signs in re-established equilibrium ICE tables without checking Q vs. K, placing x directly in the Equilibrium row instead of Change, or adding/subtracting K values like Hess's law." },
        { zh: "见到“总压升高”就条件反射判断平衡移动，未区分缩小体积增压与恒容充入惰性气体（分压不变、不移动），或忘记核对反应两侧气体总摩尔数是否相等（含水蒸气）。", en: "Assuming any total pressure increase shifts equilibrium without distinguishing volume compression from constant-volume inert-gas addition, or failing to sum all gaseous moles (including water vapor) to check if Δn_gas = 0." },
        { zh: "FRQ 用 Le Châtelier 原理解释时使用口语词（如 decreasing）代替 consume/produce，或将草稿纸辅助判向的 heat 项直接写入正式化学方程式。", en: "Using informal wording (e.g., 'decreasing') instead of 'consume/produce' in Le Châtelier FRQs, or writing 'heat' as a formal species inside official chemical equations." }
      ]
    },
    {
      id: "chem-u8",
      course: "ap-chem",
      unit: 8,
      title: { zh: "AP Chemistry · Unit 8（Ch 16–17）酸和碱", en: "AP Chemistry · Unit 8 (Ch 16–17) Acids and Bases" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "AP 化学常见的强酸（strong acids）和可溶强碱（strong bases）分别有哪些？", en: "What are the standard strong acids and soluble strong bases in AP Chemistry?" }, a: { zh: "强酸：HCl、HBr、HI、HNO₃、H₂SO₄（仅第一步）、HClO₄、HClO₃（校内列表还含 Br/I 同类含氧酸）；强碱：第 1 主族氢氧化物及 Ca(OH)₂、Sr(OH)₂、Ba(OH)₂。", en: "Strong acids: HCl, HBr, HI, HNO₃, H₂SO₄ (first proton only), HClO₄, HClO₃ (plus Br/I analogs in school list); strong bases: Group 1 hydroxides plus Ca(OH)₂, Sr(OH)₂, Ba(OH)₂." } },
        { q: { zh: "硫酸（H₂SO₄）在水溶液中的两步电离方程式如何正确书写？", en: "How should the two dissociation steps of sulfuric acid (H₂SO₄) be written?" }, a: "Step 1: H₂SO₄(aq) → H⁺(aq) + HSO₄⁻(aq); Step 2: HSO₄⁻(aq) ⇌ H⁺(aq) + SO₄²⁻(aq)" },
        { q: { zh: "水的自偶电离方程式是什么？25 °C 时纯水中的 [H⁺]、[OH⁻] 与 pH 为多少？", en: "What is the autoionization equation of water, and what are [H⁺], [OH⁻], and pH at 25 °C?" }, a: "H₂O(l) ⇌ H⁺(aq) + OH⁻(aq); [H⁺] = [OH⁻] = 10⁻⁷ M; pH = 7" },
        { q: { zh: "如何由组成离子快速判断一种正盐水溶液的 pH 是大于 7、等于 7 还是小于 7？", en: "How do you qualitatively predict whether an aqueous salt solution has pH < 7, = 7, or > 7?" }, a: { zh: "强酸+强碱盐（如 NaCl）不水解，pH = 7；弱碱/沉淀阳离子+强酸阴离子盐（如 NH₄Cl、AlCl₃）阳离子水解，pH < 7；强碱阳离子+弱酸阴离子盐（如 CH₃COONa、K₂S）阴离子水解，pH > 7。", en: "Strong-acid/strong-base salt → pH = 7; weak-base/insoluble cation + strong-acid anion (e.g., NH₄Cl, AlCl₃) → pH < 7; strong-base cation + weak-acid anion (e.g., CH₃COONa, K₂S) → pH > 7." } },
        { q: { zh: "氨水作为弱碱电离时应如何规范书写？为什么禁止写 NH₄OH？", en: "How should the dissociation of aqueous ammonia be written, and what formula is forbidden?" }, a: "NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq) (or NH₃·H₂O); never write NH₄OH" }
      ],
      pitfalls: [
        { zh: "误把弱酸（如 H₂S、HF）归为强酸，或因 Mg(OH)₂ 难溶而错把它判为弱/非电解质（忽略所有离子化合物在电解质分类中均属 SE）。", en: "Misclassifying weak acids (e.g., H₂S, HF) as strong acids, or misclassifying insoluble ionic compounds like Mg(OH)₂ as weak/nonelectrolytes." },
        { zh: "将多元酸一步拆出多个 H⁺（如把 H₂SO₄ 错写成 2H⁺ + SO₄²⁻）、把 HSO₄⁻ 第二步错标单箭头 →，或把弱酸/弱碱/沉淀碱电离错画成双向箭头 ↔ 而非双半箭头 ⇌。", en: "Dissociating diprotic H₂SO₄ in one step into 2H⁺ + SO₄²⁻, using → for HSO₄⁻, or drawing double-headed arrows (↔) instead of equilibrium half-arrows (⇌)." },
        { zh: "将氨水或 NH₄⁺ 水解产物错写为 NH₄OH，或误以为金属盐水解生成的氢氧化物沉淀（如 Al(OH)₃、Fe(OH)₂）会使溶液显碱性。", en: "Writing NH₄OH for aqueous ammonia or NH₄⁺ hydrolysis, or thinking insoluble hydroxide precipitates (e.g., Al(OH)₃) make salt solutions basic." }
      ]
    },
    {
      id: "chem-u9",
      course: "ap-chem",
      unit: 9,
      title: { zh: "AP Chemistry · Unit 9（Ch 19–20）热力学与电化学", en: "AP Chemistry · Unit 9 (Ch 19–20) Thermodynamics and Electrochemistry" },
      source: { zh: "自测题和易错点整理自 PH 作业、试卷和课堂录音，仅供参考", en: "Questions and traps compiled from PH homework, tests and class recordings; for reference only" },
      items: [
        { q: { zh: "标准电池电动势 E°cell 的计算公式是什么？半反应倍乘时电势是否翻倍？", en: "What is the formula for E°cell, and does scaling a half-reaction scale E°?" }, a: { zh: "E°cell = E°cathode − E°anode（均查标准还原电势）；电势是强度量，绝不乘配平系数。", en: "E°cell = E°cathode − E°anode (using standard reduction potentials); E° is intensive and is never multiplied by stoichiometric coefficients." } },
        { q: { zh: "在原电池与电解池中，anode 和 cathode 分别发生什么反应？盐桥中离子流向哪里？", en: "Which reactions occur at the anode and cathode in all cells, and how do salt-bridge ions migrate in a galvanic cell?" }, a: { zh: "两类电池恒为 anode 氧化（失电子）、cathode 还原（得电子）；原电池盐桥中阴离子移向 anode，阳离子移向 cathode。", en: "Oxidation always occurs at the anode and reduction at the cathode; in a galvanic cell's salt bridge, anions migrate to the anode and cations to the cathode." } },
        { q: { zh: "法拉第电解定量计算中，电量 Q、电流 I、时间 t 与转移电子摩尔数 n(e⁻) 的关系是什么？", en: "What formulas relate charge Q, current I, time t, and moles of electrons in electrolysis?" }, a: "Q = I·t (t in s); n(e⁻) = Q / F (F = 96485 C/mol)" },
        { q: { zh: "标准反应熵变 ΔS°rxn 如何由标准摩尔熵表计算？单质的 S° 是否等于 0？", en: "How is ΔS°rxn calculated from standard molar entropies, and is S° equal to 0 for elements?" }, a: { zh: "ΔS°rxn = Σ n·S°(products) − Σ m·S°(reactants)；受热力学第三定律限制，单质的 S° 均大于 0（不为 0）。", en: "ΔS°rxn = Σ n·S°(products) − Σ m·S°(reactants); by the third law, S° > 0 for all substances, including elements." } },
        { q: { zh: "吉布斯自由能变 ΔG 与 ΔH、T、ΔS 的关系公式及临界温度公式是什么？", en: "What are the Gibbs free energy equation and the spontaneity crossover temperature formula?" }, a: "ΔG = ΔH − TΔS; T_crit = ΔH / ΔS" },
        { q: { zh: "四种 ΔH 与 ΔS 符号组合对应的热力学自发性（ΔG < 0）规律是什么？", en: "What are the spontaneity conditions for the four sign combinations of ΔH and ΔS?" }, a: { zh: "ΔH < 0 且 ΔS > 0：任何温度自发；ΔH > 0 且 ΔS < 0：任何温度不自发；ΔH < 0 且 ΔS < 0：低温自发；ΔH > 0 且 ΔS > 0：高温自发。", en: "ΔH < 0, ΔS > 0: spontaneous at all T; ΔH > 0, ΔS < 0: never spontaneous; ΔH < 0, ΔS < 0: spontaneous at low T; ΔH > 0, ΔS > 0: spontaneous at high T." } }
      ],
      pitfalls: [
        { zh: "计算 E°cell 时套用 Hess 定律给标准还原电势乘配平系数，或查还原电势表时把强氧化剂（左侧最高）与强还原剂（右侧最低）方向看反。", en: "Multiplying standard reduction potentials by stoichiometric coefficients when computing E°cell, or reversing the table trends for oxidizing agents (left, highest) and reducing agents (right, lowest)." },
        { zh: "混淆原电池与电解池的电极正负极名称、将熔融盐 (l) 误作水溶液 (aq)，或做电解计算时忘记把小时/分钟换算成秒（s）。", en: "Confusing +/- electrode polarity between galvanic and electrolytic cells, treating molten salts (l) as aqueous (aq), or forgetting to convert hours/minutes to seconds in Q = It." },
        { zh: "误以为单质的标准摩尔熵 S° 像 ΔH°f 一样等于 0，或把元素原子序数误作摩尔质量代入计算（如 Hg 摩尔质量应为 200.59 g/mol 而非原子序数 80）。", en: "Assuming S° = 0 for elements as with ΔH°f, or substituting atomic number for molar mass (e.g., Hg molar mass is 200.59 g/mol, not atomic number 80)." },
        { zh: "代入 ΔG = ΔH − TΔS 或临界温度 T = ΔH/ΔS 时忘记统一 ΔH（kJ）与 ΔS（J/K）的单位，导致结果差 1000 倍。", en: "Mixing kJ (for ΔH) with J/K (for ΔS) in ΔG = ΔH − TΔS or T = ΔH/ΔS without converting by a factor of 1000." }
      ]
    },
    {
      id: "calcbc-u1",
      course: "ap-calc-bc",
      unit: 1,
      title: { zh: "AP Calc BC · Unit 1 极限与连续", en: "AP Calc BC · Unit 1 Limits and Continuity" },
      source: { zh: "自测题和易错点整理自 PH 课件提醒，仅供参考", en: "Questions and traps compiled from reminders in PH slides; for reference only" },
      items: [
        { q: { zh: "双侧极限 lim[x→c] f(x) = L 存在的充要条件是什么？", en: "What is the necessary and sufficient condition for lim[x→c] f(x) = L to exist?" }, a: "lim[x→c⁻] f(x) = L and lim[x→c⁺] f(x) = L" },
        { q: { zh: "写出 Squeeze Theorem（夹逼定理）的使用条件与结论。", en: "State the hypotheses and conclusion of the Squeeze Theorem." }, a: { zh: "条件：在含 c 的开区间内（x ≠ c）满足 f(x) ≤ g(x) ≤ h(x)，且 lim[x→c] f(x) = lim[x→c] h(x) = L；结论：lim[x→c] g(x) = L。", en: "Hypotheses: f(x) ≤ g(x) ≤ h(x) for all x ≠ c in an open interval around c, and lim[x→c] f(x) = lim[x→c] h(x) = L. Conclusion: lim[x→c] g(x) = L." } },
        { q: { zh: "写出两条必须熟记的三角重要极限公式（当 θ → 0 时）。", en: "Write the two fundamental trigonometric limits as θ → 0." }, a: "lim[θ→0] (sin θ)/θ = 1; lim[θ→0] (1 − cos θ)/θ = 0" },
        { q: { zh: "函数 f 在内点 x = c 处连续必须同时满足哪三个条件？", en: "What three conditions must hold for f to be continuous at an interior point x = c?" }, a: { zh: "1. f(c) 有定义；2. lim[x→c] f(x) 存在；3. lim[x→c] f(x) = f(c)。", en: "1. f(c) is defined; 2. lim[x→c] f(x) exists; 3. lim[x→c] f(x) = f(c)." } },
        { q: { zh: "如何用极限定义水平渐近线（HA）与垂直渐近线（VA）？", en: "How are horizontal asymptotes (HA) and vertical asymptotes (VA) defined using limits?" }, a: { zh: "HA：y = b 满足 lim[x→∞] f(x) = b 或 lim[x→−∞] f(x) = b；VA：x = a 满足 lim[x→a⁺] f(x) = ±∞ 或 lim[x→a⁻] f(x) = ±∞。", en: "HA: y = b if lim[x→∞] f(x) = b or lim[x→−∞] f(x) = b. VA: x = a if lim[x→a⁺] f(x) = ±∞ or lim[x→a⁻] f(x) = ±∞." } },
        { q: { zh: "使用 Intermediate Value Theorem (IVT) 需要满足什么前提？能得到什么结论？", en: "What hypothesis is required for the Intermediate Value Theorem (IVT), and what does it guarantee?" }, a: { zh: "前提：f 在闭区间 [a, b] 上连续，且目标值 y₀ 介于 f(a) 与 f(b) 之间；结论：至少存在一个 c ∈ [a, b] 使得 f(c) = y₀。", en: "Hypothesis: f is continuous on the closed interval [a, b] and y₀ lies between f(a) and f(b). Conclusion: there exists at least one c in [a, b] such that f(c) = y₀." } }
      ],
      pitfalls: [
        { zh: "误以为某点处的极限值必须等于函数值或要求该点有定义；极限只取决于该点邻域内的趋近行为。", en: "Assuming a limit at c requires f(c) to be defined or equal to the limit; the limit depends only on behavior near c." },
        { zh: "把 0/0、∞/∞、∞ − ∞ 等未定式当成定值（如误认为 0/0 = 1），或混淆 1/0（趋于 ±∞、极限不存在）与 1/∞（趋于 0）。", en: "Treating indeterminate forms like 0/0, ∞/∞, or ∞ − ∞ as fixed values (such as 1), or confusing 1/0 (limit DNE, ±∞) with 1/∞ (approaches 0)." },
        { zh: "求有理函数的 vertical asymptote 时只令分母为零而未先约去公因式，容易把可去间断点（hole）误判成垂直渐近线。", en: "Setting the denominator to zero without cancelling common factors first, mistakenly labeling a removable discontinuity (hole) as a vertical asymptote." },
        { zh: "使用 Intermediate Value Theorem 时遗漏「在闭区间 [a, b] 上连续」的验证条件，或在含指数项函数求水平渐近线时只检验 x → +∞ 而漏掉 x → −∞。", en: "Applying the Intermediate Value Theorem without verifying continuity on a closed interval [a, b], or checking only x → +∞ while missing a second horizontal asymptote as x → −∞." }
      ]
    },
    {
      id: "calcbc-u2",
      course: "ap-calc-bc",
      unit: 2,
      title: { zh: "AP Calc BC · Unit 2 导数：定义与基本性质", en: "AP Calc BC · Unit 2 Differentiation: Definition and Fundamental Properties" },
      source: { zh: "自测题和易错点整理自 PH 课件提醒，仅供参考", en: "Questions and traps compiled from reminders in PH slides; for reference only" },
      items: [
        { q: { zh: "写出导数在定点 x = a 处的两种标准极限定义。", en: "Write both standard limit definitions of the derivative at x = a." }, a: "f′(a) = lim[h→0] (f(a+h) − f(a))/h = lim[x→a] (f(x) − f(a))/(x − a)" },
        { q: { zh: "可导、连续与极限存在三者之间的蕴含关系是什么？举一个连续但不可导的例子。", en: "What is the implication chain among differentiability, continuity, and limit existence? Give one counterexample to the converse." }, a: { zh: "可导 ⇒ 连续 ⇒ 极限存在（反之皆不必然成立）；反例：f(x) = |x| 在 x = 0 处连续但有尖角（corner），不可导。", en: "Differentiable ⇒ Continuous ⇒ Limit exists (converses fail). Counterexample: f(x) = |x| is continuous at x = 0 but not differentiable due to a corner." } },
        { q: { zh: "写出导数不存在的四种典型几何或分析情形。", en: "List the four standard situations in which f′(a) fails to exist." }, a: { zh: "尖角（corner）、尖点（cusp）、垂直切线（vertical tangent）与间断点（discontinuity）。", en: "Corner, cusp, vertical tangent, and discontinuity." } },
        { q: { zh: "写出 Product Rule 与 Quotient Rule 的标准公式。", en: "State the Product Rule and Quotient Rule." }, a: "(uv)′ = u′v + uv′; (u/v)′ = (u′v − uv′)/v² (v ≠ 0)" },
        { q: { zh: "写出 tan x, cot x, sec x, csc x 的求导公式。", en: "Give the derivatives of tan x, cot x, sec x, and csc x." }, a: "(tan x)′ = sec²x; (cot x)′ = −csc²x; (sec x)′ = sec x tan x; (csc x)′ = −csc x cot x" },
        { q: { zh: "写出一般底数指数函数 a^x 与对数函数 log_a x 的求导公式（a > 0, a ≠ 1）。", en: "Give the derivatives of a^x and log_a x (a > 0, a ≠ 1)." }, a: "d/dx[a^x] = a^x ln a; d/dx[log_a x] = 1/(x ln a)" }
      ],
      pitfalls: [
        { zh: "混淆「导函数 f′(x)」与「某点导数值 f′(a)」的极限写法，误把定点导数结果写成含变量的表达式或反之。", en: "Confusing the derivative function f′(x) with the numerical derivative value f′(a) when setting up limit definitions." },
        { zh: "误将「连续」当成「可导」的充分条件，忽略尖角（|x|）、尖点（x^(2/3)）、垂直切线（x^(1/3)）等连续但不可导的情形。", en: "Mistaking continuity as sufficient for differentiability while overlooking corners (|x|), cusps (x^(2/3)), and vertical tangents (x^(1/3))." },
        { zh: "对可拆项分式或复杂对数表达式直接套用繁琐的商法则或链式法则，未先利用代数拆项或对数展开化简，导致计算易错。", en: "Applying quotient or chain rules blindly to splittable fractions or complicated logarithms instead of simplifying algebraically or using log laws first." }
      ]
    },
    {
      id: "calcbc-u3",
      course: "ap-calc-bc",
      unit: 3,
      title: { zh: "AP Calc BC · Unit 3 导数：复合、隐函数与反函数", en: "AP Calc BC · Unit 3 Differentiation: Composite, Implicit, and Inverse Functions" },
      source: { zh: "自测题和易错点整理自 PH 课件提醒，仅供参考", en: "Questions and traps compiled from reminders in PH slides; for reference only" },
      items: [
        { q: { zh: "写出 Chain Rule 的两种等价记法（Leibniz 记法与撇号记法）。", en: "Write the Chain Rule in both Leibniz notation and prime notation." }, a: "dy/dx = (dy/du)·(du/dx); d/dx[f(g(x))] = f′(g(x))·g′(x)" },
        { q: { zh: "在隐函数求导中，对含 y 的表达式 g(y) 关于 x 求导的规则是什么？", en: "In implicit differentiation, what is the rule for differentiating g(y) with respect to x?" }, a: "d/dx[g(y)] = g′(y)·(dy/dx)" },
        { q: { zh: "写出反函数求导公式及其使用条件（已知 f(b) = a）。", en: "State the inverse function derivative formula and its condition given f(b) = a." }, a: { zh: "条件：f 一一对应（可逆）、在 b 处可导且 f′(b) ≠ 0；公式：(f⁻¹)′(a) = 1 / f′(f⁻¹(a)) = 1 / f′(b)。", en: "Conditions: f is invertible, differentiable at b = f⁻¹(a), and f′(b) ≠ 0. Formula: (f⁻¹)′(a) = 1 / f′(f⁻¹(a)) = 1 / f′(b)." } },
        { q: { zh: "写出 AP 核心必背的三个反三角函数导数公式：arcsin x, arccos x, arctan x。", en: "Give the derivatives of the three core AP inverse trig functions: arcsin x, arccos x, and arctan x." }, a: "(arcsin x)′ = 1/√(1 − x²); (arccos x)′ = −1/√(1 − x²); (arctan x)′ = 1/(1 + x²)" },
        { q: { zh: "用隐函数求导求二阶导数 d²y/dx² 时，最后一步通常必须做什么？", en: "When computing d²y/dx² implicitly, what final substitution step is required?" }, a: { zh: "将已求出的 dy/dx 表达式代回 d²y/dx² 中，使结果仅用 x 和 y（或给定点坐标）表示。", en: "Substitute the expression for dy/dx back into d²y/dx² so the answer is expressed purely in terms of x and y (or evaluated at the given point)." } }
      ],
      pitfalls: [
        { zh: "在链式法则中混淆外层与内层复合结构（如把 f(x²) 与 (f(x))² 的求导混为一谈），或在多层复合时漏乘最内层导数。", en: "Confusing outer vs inner composition structures (such as f(x²) vs (f(x))²) or dropping an inner derivative factor in nested chain-rule problems." },
        { zh: "隐函数对 x 求导时忘记给含 y 的项补乘 dy/dx，或对乘积项 xy 遗漏 product rule。", en: "Forgetting to multiply by dy/dx when differentiating terms involving y with respect to x, or omitting the product rule on mixed terms like xy." },
        { zh: "计算隐函数二阶导数 d²y/dx² 后直接停留在含 dy/dx 的式子，忘记把 dy/dx 代回化简。", en: "Stopping an implicit second derivative with dy/dx still un-substituted instead of substituting dy/dx back in terms of x and y." },
        { zh: "求反函数导数 (f⁻¹)′(a) 时误用 1/f′(a)，忘记先交换坐标找到使 f(b) = a 的原函数自变量 b 再计算 1/f′(b)。", en: "Evaluating 1/f′(a) instead of swapping coordinates first to find b = f⁻¹(a) and computing 1/f′(b)." }
      ]
    },
    {
      id: "calcbc-u4",
      course: "ap-calc-bc",
      unit: 4,
      title: { zh: "AP Calc BC · Unit 4 导数的情境应用", en: "AP Calc BC · Unit 4 Contextual Applications of Differentiation" },
      source: { zh: "自测题和易错点整理自 PH 课件提醒，仅供参考", en: "Questions and traps compiled from reminders in PH slides; for reference only" },
      items: [
        { q: { zh: "如何根据 v(t) 和 a(t) 判断质点是在加速（speeding up）还是减速（slowing down）？", en: "How do v(t) and a(t) determine whether a particle is speeding up or slowing down?" }, a: { zh: "v(t) 与 a(t) 同号时加速（speed increasing）；v(t) 与 a(t) 异号时减速（speed decreasing）。", en: "Speed increases when v(t) and a(t) have the same sign; speed decreases when v(t) and a(t) have opposite signs." } },
        { q: { zh: "直线运动中质点改变运动方向（changes direction）的判定条件是什么？", en: "What is the exact condition for a particle in 1D motion to change direction?" }, a: { zh: "速度 v(t) 改变符号（由正变负或由负变正），仅有 v(t) = 0 并不足够。", en: "Velocity v(t) must change sign (from positive to negative or negative to positive); v(t) = 0 alone is not sufficient." } },
        { q: { zh: "解 Related Rates 问题时，代入「特定瞬间数值」应该在求导之前还是之后？", en: "In related rates problems, should instantaneous values of changing quantities be substituted before or after differentiating?" }, a: { zh: "必须在对时间 t 隐式求导之后再代入；只有整个过程中保持不变的常量才能在求导前代入。", en: "Always substitute changing instantaneous values after differentiating with respect to t; only quantities that remain constant throughout may be plugged in beforehand." } },
        { q: { zh: "写出函数 f 在可导点 x = a 处的线性近似（linearization）公式。", en: "Write the linearization formula for a differentiable function f at x = a." }, a: "L(x) = f(a) + f′(a)(x − a), with f(x) ≈ L(x) for x near a" },
        { q: { zh: "使用 L'Hôpital's Rule 求 lim[x→c] f(x)/g(x) 前必须满足哪些条件？", en: "What conditions must be satisfied before applying L'Hôpital's Rule to lim[x→c] f(x)/g(x)?" }, a: { zh: "1. lim[x→c] f(x) 与 lim[x→c] g(x) 同时为 0 或同时为 ±∞；2. f、g 在含 c 的开区间内（除 c 外）可导且 g′(x) ≠ 0；3. lim[x→c] f′(x)/g′(x) 存在或为 ±∞。", en: "1. Both lim[x→c] f(x) and lim[x→c] g(x) equal 0 (or both equal ±∞); 2. f and g are differentiable on an open interval around c (except possibly at c) with g′(x) ≠ 0; 3. lim[x→c] f′(x)/g′(x) exists or is ±∞." } }
      ],
      pitfalls: [
        { zh: "把加速度为正（a > 0）误当成加速，忽略当 v < 0 且 a < 0 时速度绝对值变大同样是在加速，并忘记速度符号决定方向。", en: "Equating a > 0 with speeding up instead of checking whether v(t) and a(t) share the same sign (e.g., v < 0 and a < 0 means speeding up)." },
        { zh: "未分别验证分子、分母极限是否满足 0/0 或 ∞/∞ 就直接套用 L'Hôpital's Rule，或连续求导时在已经不再是未定式后仍继续使用。", en: "Applying L'Hôpital's Rule without separately verifying 0/0 or ∞/∞ limits, or applying it again after the expression is no longer indeterminate." },
        { zh: "在 Related Rates 中当距离或尺寸正在缩小时忘记给对应变化率加负号（如车辆驶向路口时 dy/dt 为负）。", en: "Omitting the negative sign on a rate of change when a distance or dimension is decreasing (such as a vehicle approaching an intersection)." },
        { zh: "在圆锥容器等含多变量的 Related Rates 题中直接对双变量公式求导导致未知变化率过多，未先利用相似三角形将多余变量消元。", en: "Differentiating a multi-variable volume formula before using similar triangles to express it in terms of a single variable." }
      ]
    },
    {
      id: "calcbc-u5",
      course: "ap-calc-bc",
      unit: 5,
      title: { zh: "AP Calc BC · Unit 5 导数的分析应用", en: "AP Calc BC · Unit 5 Analytical Applications of Differentiation" },
      source: { zh: "自测题和易错点整理自 PH 课件提醒，仅供参考", en: "Questions and traps compiled from reminders in PH slides; for reference only" },
      items: [
        { q: { zh: "写出 Mean Value Theorem (MVT) 的全部使用条件与结论。", en: "State all hypotheses and the conclusion of the Mean Value Theorem (MVT)." }, a: { zh: "条件：f 在闭区间 [a, b] 上连续，且在开区间 (a, b) 上可导；结论：至少存在 c ∈ (a, b) 使得 f′(c) = (f(b) − f(a))/(b − a)。", en: "Hypotheses: f is continuous on [a, b] and differentiable on (a, b). Conclusion: there exists c in (a, b) such that f′(c) = (f(b) − f(a))/(b − a)." } },
        { q: { zh: "Extreme Value Theorem (EVT) 的前提是什么？寻找闭区间绝对极值应检查哪些点？", en: "What is the hypothesis of the Extreme Value Theorem (EVT), and which candidates must be checked for absolute extrema on [a, b]?" }, a: { zh: "前提：f 在闭区间 [a, b] 上连续；候选点：区间内全部临界点（f′ = 0 或 f′ 不存在）以及两个端点 x = a 和 x = b。", en: "Hypothesis: f is continuous on [a, b]. Candidates: all interior critical points (where f′ = 0 or f′ DNE) and both endpoints x = a and x = b." } },
        { q: { zh: "用 First Derivative Test 证明 f 在 x = c 处取局部极大或极小时，必须写出什么核心依据？", en: "What exact justification is required when using the First Derivative Test for a local max or min at x = c?" }, a: { zh: "必须指明 f′(x) 在 x = c 处变号：由正变负推出局部极大，由负变正推出局部极小。", en: "State that f′(x) changes sign at x = c: from positive to negative for a local maximum, or from negative to positive for a local minimum." } },
        { q: { zh: "Second Derivative Test 的判定规则是什么？当 f″(c) = 0 时结论如何？", en: "State the Second Derivative Test. What if f″(c) = 0?" }, a: { zh: "若 f′(c) = 0 且 f″(c) < 0 则为局部极大；若 f′(c) = 0 且 f″(c) > 0 则为局部极小；若 f″(c) = 0 则该判别法失效（inconclusive），须改用一阶导数判别法。", en: "If f′(c) = 0 and f″(c) < 0, local max; if f′(c) = 0 and f″(c) > 0, local min. If f″(c) = 0, the test is inconclusive and you must use the First Derivative Test." } },
        { q: { zh: "如何仅从导函数 f′ 的图像直接识别原函数 f 的拐点（point of inflection）？", en: "How do you identify a point of inflection of f directly from the graph of f′?" }, a: { zh: "寻找 f′ 图像由递增变为递减或由递减变为递增的点（即 f′ 的局部极值点），对应 f″ 变号。", en: "Locate points where the graph of f′ changes from increasing to decreasing or from decreasing to increasing (the local extrema of f′), where f″ changes sign." } }
      ],
      pitfalls: [
        { zh: "误认为 f′(c) = 0 必定是局部极值点，或误认为 f″(c) = 0 必定是拐点（反例：y = x³ 在 0 处无极值，y = x⁴ 在 0 处 f″ 不变号无拐点）。", en: "Assuming f′(c) = 0 guarantees a local extremum or f″(c) = 0 guarantees an inflection point (counterexamples: y = x³ has no extremum at 0; y = x⁴ has no sign change in f″ at 0)." },
        { zh: "套用 Mean Value Theorem 前漏检「闭区间连续」与「开区间可导」两条前提，在含尖角或跳跃间断的区间上误用定理。", en: "Applying the Mean Value Theorem without verifying both continuity on [a, b] and differentiability on (a, b), failing to spot corners or jumps." },
        { zh: "求闭区间上的绝对极值时只看临界点而漏算端点，或混淆「极值在哪取到（x 值）」与「极值是多少（y 值）」。", en: "Checking only critical points while forgetting endpoints for absolute extrema on [a, b], or confusing where an extremum occurs (x-value) with what the extremum is (y-value)." },
        { zh: "看 f′ 图像分析 f 时混淆函数与导函数：把 f′ 的极值点误当成 f 的极值点，而非 f 的拐点。", en: "Misreading a graph of f′ as f—treating local extrema of f′ as extrema of f instead of inflection points of f." }
      ]
    },
    {
      id: "calcbc-u6",
      course: "ap-calc-bc",
      unit: 6,
      title: { zh: "AP Calc BC · Unit 6 积分与变化量的累积", en: "AP Calc BC · Unit 6 Integration and Accumulation of Change" },
      source: { zh: "自测题和易错点整理自 PH 课件提醒，仅供参考", en: "Questions and traps compiled from reminders in PH slides; for reference only" },
      items: [
        { q: { zh: "如何把右端点等宽黎曼和极限 lim[n→∞] Σ[k=1→n] f(a + k(b−a)/n)·((b−a)/n) 改写成定积分？", en: "How does the uniform right-endpoint Riemann sum limit lim[n→∞] Σ[k=1→n] f(a + k(b−a)/n)·((b−a)/n) convert to a definite integral?" }, a: "lim[n→∞] Σ[k=1→n] f(a + k(b−a)/n)·((b−a)/n) = ∫[a→b] f(x) dx" },
        { q: { zh: "写出 FTC Part 1 的一般形式（当上下限均为可导函数 u(x) 和 v(x) 时）及其前提条件。", en: "State the generalized FTC Part 1 when both limits are differentiable functions u(x) and v(x), along with its continuity condition." }, a: { zh: "前提：f 连续且 u, v 可导；公式：d/dx[∫[u(x)→v(x)] f(t) dt] = f(v(x))·v′(x) − f(u(x))·u′(x)。", en: "Condition: f is continuous and u, v are differentiable. Formula: d/dx[∫[u(x)→v(x)] f(t) dt] = f(v(x))·v′(x) − f(u(x))·u′(x)." } },
        { q: { zh: "写出 FTC Part 2 的条件与公式。", en: "State the conditions and formula of FTC Part 2." }, a: { zh: "条件：f 在 [a, b] 上连续且 F′(x) = f(x)；公式：∫[a→b] f(x) dx = F(b) − F(a)。", en: "Conditions: f is continuous on [a, b] and F′(x) = f(x). Formula: ∫[a→b] f(x) dx = F(b) − F(a)." } },
        { q: { zh: "写出幂函数不定积分公式（含例外情形）以及 1/x 的不定积分公式。", en: "Write the power rule for indefinite integrals (including its exception) and the antiderivative of 1/x." }, a: "∫ x^n dx = x^(n+1)/(n+1) + C (n ≠ −1); ∫ (1/x) dx = ln|x| + C" },
        { q: { zh: "对于单调递增函数，LRAM 与 RRAM 哪个高估、哪个低估？", en: "For an increasing function, which of LRAM and RRAM is an overestimate and which is an underestimate?" }, a: { zh: "单调递增时：LRAM 低估（underestimate），RRAM 高估（overestimate）；单调递减时则相反。", en: "When f is increasing: LRAM underestimates and RRAM overestimates (reversed when f is decreasing)." } },
        { q: { zh: "写出函数 f 在 [a, b] 上的平均值（Average Value）公式，并指出它与平均变化率（Average Rate of Change）的区别。", en: "Write the Average Value formula on [a, b] and contrast it with the Average Rate of Change." }, a: { zh: "平均值 av(f) = (1/(b − a)) ∫[a→b] f(x) dx（积分除以区间长度）；平均变化率 = (f(b) − f(a))/(b − a)（函数增量除以区间长度）。", en: "Average Value = (1/(b − a)) ∫[a→b] f(x) dx (integral over length), whereas Average Rate of Change = (f(b) − f(a))/(b − a) (change in f over length)." } }
      ],
      pitfalls: [
        { zh: "把净有向定积分直接当成几何总面积：当函数在区间内穿过 x 轴时，直接算 ∫[a→c] f(x) dx 会发生正负抵消，必须分段并对下方区域取反号。", en: "Treating a single definite integral as total geometric area when f(x) crosses the x-axis; regions below the axis cancel positive area and must be split and negated." },
        { zh: "使用 FTC Part 1 求导时，变量在下限忘记添负号、上限为复合函数 u(x) 忘记乘以 u′(x)，或上下限均含变量时忘记从常数处拆分为两个积分。", en: "In FTC Part 1, forgetting to negate when the variable is in the lower limit, omitting u′(x) by the chain rule for a composite upper limit, or failing to split when neither limit is constant." },
        { zh: "混淆定积分（数值）与不定积分（含 +C 的函数族），或遗漏幂积分 n ≠ −1 的限制以及 ∫ (1/x) dx = ln|x| + C 中的绝对值符号。", en: "Confusing definite integrals (a number) with indefinite integrals (a family of functions + C), or omitting n ≠ −1 and the absolute value in ln|x| + C." },
        { zh: "在 u-substitution 中混淆 ∫ f(u) du 与 ∫ f(u) dx，未将微分 dx 正确换算为 du，或选用了无法与剩余因子配对成 du 的不兼容 u。", en: "Confusing ∫ f(u) du with ∫ f(u) dx in u-substitution, failing to convert dx to du properly, or choosing a u whose differential cannot match the remaining factor." }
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
