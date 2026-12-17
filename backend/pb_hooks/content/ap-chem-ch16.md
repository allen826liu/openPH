---
title: 【复习笔记】AP Chemistry Unit 8 · Ch16 酸碱平衡
summary: pH 对数速算、水自偶电离 Kw、强弱酸碱与电离率、ICE 求解与 5% 近似、碱性盐水解 Kb 及 Brønsted-Lowry 质子传递：30 秒速览 + 知识点 + 例题与自测。
curriculum: AP
subject: Chemistry
course: ap-chem
unit: 8
tags: Ch16, 笔记, 复习
---

# AP Chemistry · Ch16 酸碱平衡 复习笔记

> AI 辅助整理，经 ＿＿＿ 校对 · 按课上已学内容整理

## 30 秒速览

- $\mathrm{pH}=-\log[\mathrm{H^+}]$，仅 $25^\circ\text{C}$ 时 $K_w=1.0\times 10^{-14}$ 且 $\mathrm{pH}+\mathrm{pOH}=14$；升温 $K_w$ 增大、中性 $\mathrm{pH}$ 降低。
- 强酸/强碱 100% 电离直接算；弱酸/弱碱/碱性盐列 ICE 表，FRQ 解二次方程，误差 $<5\%$ 可近似 $x\approx\sqrt{aK_a}$。
- 弱酸电离率 $=(x/a)\times 100\%\approx\sqrt{K_a/a}$，越稀电离率越高（但 $\mathrm{pH}$ 升高）。
- 碱性盐（共轭碱 $\mathrm{A^-}$）写水解标 $K_b=K_w/K_a$；算碱必经 $14-\mathrm{pOH}$ 得 $\mathrm{pH}$。
- Brønsted-Lowry 酸给质子、碱受质子，共轭对仅差 1 个 $\mathrm{H^+}$；质子传递偏向更弱酸碱（$K>1$）。

## 这个单元在解决什么问题

本章将化学平衡应用于水溶液酸碱体系，建立强弱酸碱与盐类水解的 $\mathrm{pH}$ 求解法，并用质子传递判别共轭对与反应方向。

## 知识点

### 1. $\mathrm{pH}$、对数速算与水的自偶电离

$-\log(A\times 10^{-B})=B-\log A$（口算 $\log 2\approx 0.3, \log 3\approx 0.5, \log 5\approx 0.7$）。$\mathrm{pH}$ 变 1 单位即浓度变 10 倍，高浓度强酸可使 $\mathrm{pH}\le 0$；$\mathrm{pH}$ 小数位数等于原浓度总有效位数。

水吸热自偶电离（$\Delta H>0$，纯液不写入 $K_w$）：

$$
\begin{gathered}
\mathrm{H_2O(l) \rightleftharpoons H^+(aq) + OH^-(aq)} \\
K_w = [\mathrm{H^+}][\mathrm{OH^-}] = 1.0\times 10^{-14}\;(25^\circ\text{C})
\end{gathered}
$$

升温平衡右移、$K_w$ 增大，中性纯水 $\mathrm{pH}<7$（但 $[\mathrm{H^+}]=[\mathrm{OH^-}]$ 仍中性）。

### 2. 强弱酸碱与电离百分率

| 类别 | 反应式与核心式 | 要点 |
|---|---|---|
| 强酸 / 强碱 | IA 族及 $\mathrm{Ca/Sr/Ba/Ra(OH)_2}$ | 100% 电离直算；难溶沉淀不算强碱 |
| 弱酸 $\mathrm{HA}$ | $\mathrm{HA\rightleftharpoons H^++A^-}$，$K_a=x^2/(a-x)$ | FRQ 解二次方程；MCQ 误差 $<5\%$ 近似 $\sqrt{aK_a}$ |
| 弱碱分子 | $\mathrm{B+H_2O\rightleftharpoons BH^++OH^-}$ | 含氮碱孤对电子受 $\mathrm{H^+}$；禁写 $\mathrm{NH_4OH}$ |

电离百分率（浓度 $a$ 越大电离率越低）：

$$
\%\text{ Ionization} = \frac{x}{a}\times 100\% \approx \sqrt{\frac{K_a}{a}}\times 100\%
$$

### 3. 碱性盐水解与 $K_a\cdot K_b=K_w$

共轭碱 $\mathrm{A^-}$（省旁观阳离子）写水解并须标 $K_b$：

$$
\begin{gathered}
\mathrm{A^-(aq) + H_2O(l) \rightleftharpoons HA(aq) + OH^-(aq)}, \qquad K_b = \frac{[\mathrm{HA}][\mathrm{OH^-}]}{[\mathrm{A^-}]} \\
K_a\cdot K_b = K_w = 1.0\times 10^{-14}, \qquad \mathrm{p}K_a + \mathrm{p}K_b = 14\;(25^\circ\text{C})
\end{gathered}
$$

换算必为同一共轭对（求 $\mathrm{HCO_3^-}$ 的 $K_b$ 须除 $\mathrm{H_2CO_3}$ 的 $K_a$）。

### 4. Brønsted-Lowry 酸碱、两性物质与质子传递

酸给质子（donor）、碱受质子（acceptor），共轭对差 **1 个 $\mathrm{H^+}$**。酸电离写 $\mathrm{H^+}$ 或 $\mathrm{H_3O^+}$ 等价、$K_a$ 同。两性物质（如 $\mathrm{HCO_3^-}$）既可电离作酸又能水解作碱。FRQ 判方向比左右两端酸强弱：强酸制弱酸正向占优（$K>1$，自发）。

## 例题

### 例 1（弱酸 $\mathrm{pH}$ 与二次方程）

$25^\circ\text{C}$ 求 $0.15\text{ M}$ 氯乙酸（$\mathrm{CH_2ClCOOH}$，$K_a=1.4\times 10^{-3}$）的 $\mathrm{pH}$ 与电离率，并判是否可近似。

- 看题：已知初浓与较大 $K_a$，检 $5\%$ 条件并求 $\mathrm{pH}$、电离率。
- 选方法和理由：先测 $\sqrt{aK_a}/a$，超 $5\%$ 则解二次方程。
- 计算：近似 $x_{\text{近}}=1.45\times 10^{-2}$（占 $9.7\%>5\%$，禁用）。解 $x^2/(0.15-x)=1.4\times 10^{-3}$ 得 $x=1.38\times 10^{-2}\text{ M}$，$\mathrm{pH}=1.86$，电离率 $9.2\%$。
- 答案：$\mathrm{pH}=1.86$，电离率 $9.2\%$，不可近似。
- 检查：高于同浓强酸 $\mathrm{pH}=0.82$；2 位有效配 2 位小数。

### 例 2（碱性盐水解求 $\mathrm{pH}$）

求 $25^\circ\text{C}$ 时 $0.20\text{ M}$ 苯甲酸钠（$\mathrm{C_6H_5COONa}$）的 $\mathrm{pH}$（苯甲酸 $K_a=6.3\times 10^{-5}$）。

- 看题：弱酸钠盐溶液求 $\mathrm{pH}$。
- 选方法和理由：省 $\mathrm{Na^+}$，写水解由 $K_b=K_w/K_a$ 求 $[\mathrm{OH^-}]$ 再转 $\mathrm{pH}$。
- 计算：$\mathrm{C_6H_5COO^-+H_2O\rightleftharpoons C_6H_5COOH+OH^-}$，$K_b=1.6\times 10^{-10}$，$x=5.6\times 10^{-6}\text{ M}$，$\mathrm{pOH}=5.25$，$\mathrm{pH}=8.75$。
- 答案：$\mathrm{pH}=8.75$。
- 检查：碱性盐 $\mathrm{pH}\in(7,12)$，合理。

### 例 3（FRQ · 质子传递与自发性）

写 $\mathrm{HSO_3^-}$ 与 $\mathrm{CN^-}$ 质子传递式，标四角色，并据 $K_a(\mathrm{HSO_3^-})=6.2\times 10^{-8}$、$K_a(\mathrm{HCN})=6.2\times 10^{-10}$ 判 $K>1$ 或 $K<1$。

- 看题：写方程、标角色并说明方向理由。
- 选方法和理由：$\mathrm{HSO_3^-}$ 给 $\mathrm{H^+}$ 作酸，比两端 $K_a$。
- 计算：$\mathrm{HSO_3^-+CN^-\rightleftharpoons SO_3^{2-}+HCN}$，角色依次为 acid、base、conjugate base、conjugate acid。因 $K_a(\mathrm{HSO_3^-})>K_a(\mathrm{HCN})$，强酸制弱酸，$K=100>1$。
- 答案：正向主导（$K>1$，自发）。
- 检查：电荷守恒（$-2$），每对差 1 个 $\mathrm{H^+}$。

## 易错点

- ❌ 算碱把 $\mathrm{pOH}$ 当答案 → ✅ 必算 $\mathrm{pH}=14-\mathrm{pOH}$ 且 $\mathrm{pH}>7$。
- ❌ 写 $\mathrm{H_2S}$ 共轭碱为 $\mathrm{S^{2-}}$ → ✅ 仅去 1 个 $\mathrm{H^+}$，应为 $\mathrm{HS^-}$。
- ❌ 不标 $K_a/K_b$ 或写 $\mathrm{NH_4OH}$ → ✅ 明确下标；氨水写 $\mathrm{NH_3}$。
- ❌ 误以为浓弱酸电离率更高 → ✅ 越浓电离率越低（但 $\mathrm{pH}$ 更低）。

## 自测

1. 【单选】$25^\circ\text{C}$ 时 $0.050\text{ M}$ 强碱 $\mathrm{Ba(OH)_2}$ 的 $\mathrm{pH}$ 为（ ）。A. $1.30$　B. $12.70$　C. $13.00$　D. $1.00$
2. 【单选】恒温将弱酸稀释至 $1/10$，$\mathrm{pH}$ 与电离率分别（ ）。A. 减、减　B. 增、减　C. 增、增　D. 减、增
3. 【单选】$\mathrm{H_2PO_4^-}$ 共轭酸与共轭碱是（ ）。A. $\mathrm{H_3PO_4}$ 与 $\mathrm{HPO_4^{2-}}$　B. $\mathrm{H_3PO_4}$ 与 $\mathrm{PO_4^{3-}}$　C. $\mathrm{HPO_4^{2-}}$ 与 $\mathrm{H_3PO_4}$　D. $\mathrm{H_3O^+}$ 与 $\mathrm{OH^-}$
4. 【简答】$25^\circ\text{C}$ 测得 $0.25\text{ M}$ 弱酸 $\mathrm{HX}$ 的 $\mathrm{pH}=3.00$，求 $K_a$。
5. 【简答】纯水 $60^\circ\text{C}$ 时 $\mathrm{pH}<7$ 为何仍中性？

## 答案

1. **C**：$[\mathrm{OH^-}]=0.10\text{ M}$，$\mathrm{pOH}=1.00$，$\mathrm{pH}=13.00$。
2. **C**：稀释使 $[\mathrm{H^+}]$ 降故 $\mathrm{pH}$ 升，电离率 $\approx\sqrt{K_a/a}$ 增。
3. **A**：加 1 个 $\mathrm{H^+}$ 得 $\mathrm{H_3PO_4}$，去 1 个得 $\mathrm{HPO_4^{2-}}$。
4. **$4.0\times 10^{-6}$**：$[\mathrm{H^+}]=1.0\times 10^{-3}\text{ M}$，$K_a=(1.0\times 10^{-3})^2/(0.25-0.001)\approx 4.0\times 10^{-6}$。
5. **吸热且两离子等量**：升温 $K_w$ 增大致 $\mathrm{pH}<7$，但 $[\mathrm{H^+}]=[\mathrm{OH^-}]$ 仍中性。

## 待校对

- 酸性盐（如 $\mathrm{NH_4Cl}$）与结构对酸性影响（16.9–16.10）是否入考待核实。
- 多元酸分步电离（16.14）与两性盐定量（16.19）校内不考，AP 复习按需补看。
