---
title: 【复习笔记】AP Chemistry Unit 8 · Ch17 同离子效应与缓冲溶液
summary: 同离子效应整体 ICE 建模、缓冲溶液组成判定、Henderson-Hasselbalch 方程与 5% 红线、缓冲抗酸抗碱单箭头中和式：30 秒速览 + 知识点 + 例题与自测。
curriculum: AP
subject: Chemistry
course: ap-chem
unit: 8
tags: Ch17, 笔记, 复习
---

# AP Chemistry · Ch17 同离子效应与缓冲溶液 复习笔记

> AI 辅助整理，经 ＿＿＿ 校对 · 按课上已学内容整理

## 30 秒速览

- 强酸 + 弱酸不反应但存在同离子效应（common-ion effect），ICE 初始行 $[\mathrm{H^+}]=C_{\text{强酸}}$，不可分开算再相加。
- 缓冲溶液（buffer）必含**弱酸 $\mathrm{HA}$ 与其自身共轭碱 $\mathrm{A^-}$**（强酸 + 共轭碱或非共轭酸碱均非 buffer）。
- Henderson-Hasselbalch（HH）方程：$\mathrm{pH}=\mathrm{p}K_a+\log([\mathrm{A^-}]/[\mathrm{HA}])$；仅限 MCQ 或题干指定用，误差 $\ge 5\%$ 必解二次方程。
- 缓冲抗酸抗碱写**单箭头完全中和式**：加酸 $\mathrm{A^-+H^+\to HA}$，加碱 $\mathrm{HA+OH^-\to A^-+H_2O}$。

## 这个单元在解决什么问题

同离子会抑制弱电解质电离。本章建立缓冲溶液的组成判定、$\mathrm{pH}$ 计算与抗酸抗碱机制，并为配制缓冲液及沉淀溶解平衡铺路。

## 知识点

### 1. 同离子效应

强酸（$c$）与弱酸 $\mathrm{HA}$（$a$）共存不反应，强酸提供的 $\mathrm{H^+}$ 使 $\mathrm{HA\rightleftharpoons H^++A^-}$ 左移并抑制电离。ICE 初始行填 $a, c, 0$，平衡行 $a-x, c+x, x$，最终 $[\mathrm{H^+}]=c+x$（禁分开求再相加）。强碱 + 弱碱同理。

### 2. 缓冲溶液的组成与建模

| 体系 | 是 Buffer？ | 原因 |
|---|---|---|
| 弱酸 $\mathrm{HA}$ + 共轭碱盐 $\mathrm{NaA}$ | ✅ 是 | 共存不中和，兼具抗酸 $\mathrm{A^-}$ 与抗碱 $\mathrm{HA}$ |
| 强酸（$\mathrm{HNO_3}$）+ $\mathrm{NaNO_3}$ | ❌ 否 | 强酸全电离，无未电离弱酸抗碱 |
| 弱酸 + 非共轭弱碱（$\mathrm{HAc+NH_3}$） | ❌ 否 | 非共轭对，先发生中和反应 |

以弱酸 $\mathrm{HA}$ 为主角写 $K_a$（忽略 $\mathrm{A^-}$ 水解）；改以 $\mathrm{A^-}$ 写 $K_b$ 借 $\mathrm{p}K_a+\mathrm{p}K_b=14$ 换算结果相同但更绕弯。

### 3. HH 方程与 $5\%$ 红线

当 $x\ll a,b$（相对误差 $<5\%$）时，由 $K_a\approx bx/a$ 取负对数得：

$$
\begin{gathered}
\mathrm{pH} = \mathrm{p}K_a + \log\frac{[\mathrm{A^-}]}{[\mathrm{HA}]} = \mathrm{p}K_a + \log\frac{[\text{碱}]}{[\text{酸}]}
\end{gathered}
$$

比值 $1:1$ 时 $\mathrm{pH}=\mathrm{p}K_a$，差 10 倍时 $\mathrm{pH}$ 才变 1 单位。FRQ 未指定 HH 时，极稀或 $K_a$ 较大体系必解二次方程。

### 4. 缓冲溶液抗酸抗碱原理

外加少量强酸/强碱由对应成员完全中和（画单箭头 $\to$，弱酸与水不拆）：

$$
\begin{gathered}
\text{加酸：}\mathrm{A^-(aq) + H^+(aq) \to HA(aq)} \\
\text{加碱：}\mathrm{HA(aq) + OH^-(aq) \to A^-(aq) + H_2O(l)}
\end{gathered}
$$

## 例题

### 例 1（同离子效应 · 强酸与弱酸混合）

求 $0.20\text{ M}$ 丙酸（$\mathrm{C_2H_5COOH}$，$K_a=1.3\times 10^{-5}$）与 $0.050\text{ M}$ $\mathrm{HNO_3}$ 混合液中 $[\mathrm{C_2H_5COO^-}]$ 与 $\mathrm{pH}$。

- 看题：强酸与弱酸共存，求共轭碱浓度与 $\mathrm{pH}$。
- 选方法和理由：用 $\mathrm{HA}$ 代丙酸列 ICE，初行 $[\mathrm{H^+}]=0.050\text{ M}$。
- 计算：$(0.050+x)x/(0.20-x)=1.3\times 10^{-5}\implies x=5.2\times 10^{-5}\text{ M}$；$[\mathrm{H^+}]\approx 0.050\text{ M}$，$\mathrm{pH}=1.30$。
- 答案：$[\mathrm{C_2H_5COO^-}]=5.2\times 10^{-5}\text{ M}$，$\mathrm{pH}=1.30$。
- 检查：较纯丙酸（$1.6\times 10^{-3}\text{ M}$）抑制约 31 倍，合理。

### 例 2（HH 近似 vs 精确二次方程）

求 $25^\circ\text{C}$ 缓冲液 $\mathrm{pH}$：(a) $0.40\text{ M}$ $\mathrm{HClO}$ + $0.20\text{ M}$ $\mathrm{NaClO}$（$\mathrm{p}K_a=7.52$）；(b) 极稀 $2.0\times 10^{-3}\text{ M}$ $\mathrm{HCOOH}$ + $2.0\times 10^{-4}\text{ M}$ $\mathrm{HCOONa}$（$K_a=1.8\times 10^{-4}$），比较 HH 与精确解。

- 看题：对比高浓度与极稀缓冲液的 HH 精度。
- 选方法和理由：(a) 用 HH；(b) 解二次方程检验误差。
- 计算：(a) $7.52+\log(0.20/0.40)=7.22$。(b) HH 得 $3.74-1=2.74$；精确方程 $x(2.0\times 10^{-4}+x)/(2.0\times 10^{-3}-x)=1.8\times 10^{-4}$ 得 $x=4.39\times 10^{-4}\text{ M}$（超 $b$ 的 $200\%$），$\mathrm{pH}=3.36$。
- 答案：(a) $7.22$；(b) 精确 $3.36$（HH 得 $2.74$ 失效）。
- 检查：极稀且 $K_a$ 较大时 $x$ 不可忽略，必解二次方程。

### 例 3（FRQ · 缓冲机制与加碱计算）

$1.00\text{ L}$ 含 $0.40\text{ mol}$ 丙酸（$\mathrm{HA}$，$\mathrm{p}K_a=4.89$）与 $0.40\text{ mol}$ 丙酸钠：(a) 写加 $\mathrm{NaOH}$ 与 $\mathrm{HCl}$ 的净离子式；(b) 加 $0.080\text{ mol}$ 固体 $\mathrm{NaOH}$（体积不变）求新 $\mathrm{pH}$ 并解释为何变化小。

- 看题：写抗酸抗碱式并算加碱后 $\mathrm{pH}$ 变化。
- 选方法和理由：$\mathrm{OH^-}$ 被 $\mathrm{HA}$ 按 $1:1$ 中和为 $\mathrm{A^-}$，再代 HH 求新 $\mathrm{pH}$。
- 计算：(a) 加碱 $\mathrm{HA+OH^-\to A^-+H_2O}$；加酸 $\mathrm{A^-+H^+\to HA}$。(b) $n(\mathrm{HA})=0.32$，$n(\mathrm{A^-})=0.48\text{ mol}$；$\mathrm{pH}=4.89+\log(0.48/0.32)=5.07$。强碱被中和、比值仅从 $1.0$ 变为 $1.5$，对数变化微小。
- 答案：(a) 见上；(b) $\mathrm{pH}=5.07$（仅升 $0.18$）。
- 检查：加碱后 $\mathrm{pH}$ 略升且缓冲对仍在，合理。

## 易错点

- ❌ 强酸 + 弱酸分开算 $[\mathrm{H^+}]$ 再相加 → ✅ 整体列 ICE，平衡 $[\mathrm{H^+}]=C_{\text{强酸}}+x$。
- ❌ HH 写成 $\log([\text{酸}]/[\text{碱}])$ 或滥用于极稀液 → ✅ 牢记 $+\log([\mathrm{A^-}]/[\mathrm{HA}])$，FRQ 须检 $5\%$。
- ❌ 向 $\mathrm{HA}$ 加 $\mathrm{KA}$ 误判最终 $[\mathrm{A^-}]$ 减小 → ✅ 外部加入量更大，净 $[\mathrm{A^-}]$ 仍升高。
- ❌ 缓冲中和式画双箭头或拆弱酸 → ✅ 画单箭头 $\to$，弱酸与水不拆。

## 自测

1. 【单选】可构成缓冲溶液的是（ ）。A. $\mathrm{HClO_4+NaClO_4}$　B. $\mathrm{HF+NH_3}$　C. $\mathrm{HNO_2+KNO_2}$　D. $\mathrm{NaOH+NaCl}$
2. 【单选】恒温向 $\mathrm{HNO_2\rightleftharpoons H^++NO_2^-}$ 加固体 $\mathrm{KNO_2}$，正确的是（ ）。A. $K_a$ 减　B. $[\mathrm{HNO_2}]$ 减　C. 净 $[\mathrm{NO_2^-}]$ 降　D. 左移且 $\mathrm{pH}$ 升
3. 【单选】弱酸 $\mathrm{p}K_a=4.20$，欲得 $\mathrm{pH}=5.20$ 缓冲液，需 $[\mathrm{A^-}]/[\mathrm{HA}]=$（ ）。A. $0.10$　B. $1.0$　C. $10$　D. $100$
4. 【简答】写 $\mathrm{H_2CO_3/HCO_3^-}$ 缓冲液抗外加 $\mathrm{H^+}$ 的净离子式并述两物种变化。
5. 【简答】FRQ 未指定 HH 时，为何极稀或大 $K_a$ 缓冲液不宜直接套用？

## 答案

1. **C**：弱酸 $\mathrm{HNO_2}$ 与其共轭碱 $\mathrm{NO_2^-}$；A 为强酸，B 非共轭，D 无弱酸碱。
2. **D**：同离子左移致 $[\mathrm{H^+}]$ 降、$\mathrm{pH}$ 升；$K_a$ 不变且净 $[\mathrm{NO_2^-}]$ 升。
3. **C**：$\log([\mathrm{A^-}]/[\mathrm{HA}])=1.00$，比值为 $10$。
4. **$\mathrm{HCO_3^-+H^+\to H_2CO_3}$**：$\mathrm{HCO_3^-}$ 减少、$\mathrm{H_2CO_3}$ 等摩尔增加。
5. **因 $5\%$ 近似失效**：极稀或大 $K_a$ 时 $x$ 不可忽略，HH 偏差显著。

## 接下来要学

- 配制指定 $\mathrm{pH}$ 缓冲溶液（Preparing a Buffer）及沉淀溶解平衡与溶度积常数 $K_{sp}$。

## 待校对

- 本章未讲完，补齐配制缓冲液与 $K_{sp}$ 后须更新知识点并删去「接下来要学」。
- 酸碱滴定曲线（17.3）是否纳入校内进度待确认。
