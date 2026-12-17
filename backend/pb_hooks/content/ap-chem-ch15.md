---
title: 【复习笔记】AP Chemistry Unit 7 · Ch15 化学平衡
summary: 动态平衡、Kc/Kp 表达式与方程变换、Q 判方向、ICE 表与有效数字规则、勒夏特列原理：30 秒速览 + 知识点 + 例题与自测。
curriculum: AP
subject: Chemistry
course: ap-chem
unit: 7
tags: Ch15, 笔记, 复习
---

# AP Chemistry · Ch15 化学平衡 复习笔记

> AI 辅助整理，经 ＿＿＿ 校对 · 按课上已学内容整理

## 30 秒速览

- 动态平衡（dynamic equilibrium）微观正逆速率相等、宏观浓度不变（level out），反应物不清零。
- $K_c, K_p$ 为产物比反应物、系数作次方、仅随温度变；纯固 $(s)$ 与纯液 $(l)$ 不写入。
- $Q < K$ 右移，$Q > K$ 左移；ICE 表必先除体积化为 $\mathrm{mol/L}$。
- 勒夏特列原理（Le Chatelier's principle）抵消扰动；恒容惰气、催化剂与 $\Delta n_{\text{gas}} = 0$ 改压均无影响。
- $K > 1$ 正向主导（$K > 10^{10}$ 近似完全反应画 $\to$）；升温使 $k_f, k_r$ 同增。

## 这个单元在解决什么问题

密闭可逆反应停留在动态平衡而非耗尽。本章以 $K$、$Q$、ICE 与勒夏特列原理求平衡并预测移动。

## 知识点

### 1. 动态平衡与图像

封闭体系正逆速率相等即达平衡；燃烧、敞口产气、沉淀及强酸强碱中和画 $\to$，含弱酸或弱碱画 $\rightleftharpoons$。图像中下降为反应物、上升为产物，曲线变平后均处平衡，仅变化量 $\lvert \Delta c \rvert$ 按系数比。

### 2. 平衡常数与方程变换

对 $a\mathrm{A} + b\mathrm{B} \rightleftharpoons c\mathrm{C} + d\mathrm{D}$（只写 $(g), (aq)$，省 $(s), (l)$）：

$$
\begin{gathered}
K_c = \frac{[\mathrm{C}]^c[\mathrm{D}]^d}{[\mathrm{A}]^a[\mathrm{B}]^b}, \qquad K_p = \frac{(P_{\mathrm{C}})^c(P_{\mathrm{D}})^d}{(P_{\mathrm{A}})^a(P_{\mathrm{B}})^b}
\end{gathered}
$$

逆写取 $1/K$，乘 $n$ 取 $K^n$，相加取 $K_1 K_2$。$K > 1$ 产物为主（$K > 10^{10}$ 单箭头），$K < 1$ 反应物为主（$K < 10^{-10}$ 极难正向进行）。

### 3. 反应商 $Q$、ICE 表与有效数字

$Q < K$ 右移，$Q > K$ 左移，$Q = K$ 平衡。ICE 填 $\mathrm{mol/L}$，未知数设 C 行，仅 E 行代 $K$。$K$ 属常数不限有效位数（无测量数据时才参考）；加减对齐小数位。

### 4. 勒夏特列原理与 $K_c = k_f / k_r$

平衡受扰时朝抵消干扰（counteract）方向移动；FRQ 须写扰动、方向与 consume/produce。

| 扰动 | 移动方向 | $K$ |
|---|---|---|
| 加/减物种 | 向消耗/生成侧（纯固液无影响） | 不变 |
| 恒温增压 | 向气少侧（$\Delta n_{\text{gas}} = 0$ 无影响） | 不变 |
| 恒容惰气 / 催化剂 | 不移（$Q_p=K_p$；同降 $E_a$） | 不变 |
| 升温 | 向吸热侧（仅温度改 $K$） | 吸增放减 |

由 $K_c=k_f/k_r$，升温使 $k_f, k_r$ 同增；放热因 $E_{a,r}>E_{a,f}$ 致 $k_r$ 增幅更大，$K_c$ 减小。

## 例题

### 例 1（ICE 表求 $K_c$）

$2.00\text{ L}$ 容器充入 $0.600\text{ mol}$ $\mathrm{SO_2}$ 与 $0.600\text{ mol}$ $\mathrm{NO_2}$，发生 $\mathrm{SO_2 + NO_2 \rightleftharpoons SO_3 + NO}$。平衡 $[\mathrm{NO}]=0.240\text{ M}$，求 $K_c$。

- 看题：已知体积、初量与一项平衡浓度求 $K_c$。
- 选方法和理由：先除 $2.00\text{ L}$ 得初浓 $0.300\text{ M}$，列 ICE 求 E 行。
- 计算：$[\mathrm{SO_3}]=[\mathrm{NO}]=0.240\text{ M}$，$[\mathrm{SO_2}]=[\mathrm{NO_2}]=0.300-0.240=0.060\text{ M}$（2 位）；$K_c = 0.240^2 / 0.060^2 = 16$。
- 答案：$K_c = 16$。
- 检查：$K_c > 1$ 符合产物占优，2 位有效无误。

### 例 2（FRQ · 勒夏特列与动力学）

$\mathrm{CO(g) + 2H_2(g) \rightleftharpoons CH_3OH(g)}$（$\Delta H^\circ=-90.7\text{ kJ}$）达平衡，判别并说明理由：(a) 恒温体积减半；(b) 恒容充 $\mathrm{He}$；(c) 升温对 $K_p$ 及 $k_f, k_r$ 的影响。

- 看题：比较增压、惰性气体与升温影响。
- 选方法和理由：左 $3\text{ mol}$ 气 vs 右 $1\text{ mol}$ 气，据勒夏特列与 $K_c=k_f/k_r$ 分析。
- 计算：(a) 增压向气少侧右移，$K_p$ 不变；(b) 分压不变，$Q_p=K_p$ 不移；(c) 放热升温左移、$K_p$ 减，但 $k_f, k_r$ 均增（$k_r$ 增幅更大）。
- 答案：(a) 右移，$K_p$ 不变；(b) 不移；(c) 左移，$K_p$ 减，$k_f, k_r$ 均增。
- 检查：仅温度改 $K_p$，未误称 $k_f$ 减小。

### 例 3（方程变换与求平衡浓度）

$\mathrm{PCl_5(g) \rightleftharpoons PCl_3(g) + Cl_2(g)}$，$K_c = 0.040$。(a) 求 $2\mathrm{PCl_3 + 2Cl_2 \rightleftharpoons 2PCl_5}$ 的 $K'_c$；(b) $1.0\text{ L}$ 容器仅充 $0.50\text{ mol}$ $\mathrm{PCl_5}$，求平衡 $[\mathrm{Cl_2}]$。

- 看题：(a) 逆写乘 2；(b) 求平衡浓度。
- 选方法和理由：(a) $K'_c=(1/K_c)^2$；(b) 列 ICE 解二次方程。
- 计算：(a) $(1/0.040)^2 = 625 \approx 6.3\times 10^2$。(b) $x^2/(0.50-x)=0.040$，正根 $x=0.123\approx 0.12\text{ M}$。
- 答案：(a) $6.3\times 10^2$；(b) $0.12\text{ M}$。
- 检查：$0.123^2/0.377=0.040$，吻合。

## 易错点

- ❌ 忘除体积直接用摩尔代 $K_c$ → ✅ 必先换算为 $\mathrm{mol/L}$。
- ❌ 恒容充惰性气体误判移动 → ✅ 分压不变，$Q_p=K_p$ 不移。
- ❌ 误以为单箭头反应 $K\approx 0$ → ✅ 完全反应 $K > 10^{10}$。
- ❌ 放热升温误称 $k_f$ 变小 → ✅ 升温 $k_f, k_r$ 同增，仅 $k_r$ 增幅更大。

## 自测

1. 【单选】$\mathrm{Fe_3O_4(s) + 4H_2(g) \rightleftharpoons 3Fe(s) + 4H_2O(g)}$ 的 $K_p$ 为（ ）。A. $(P_{\mathrm{H_2O}})^4/(P_{\mathrm{H_2}})^4$　B. $[\mathrm{H_2O}]^4/[\mathrm{H_2}]^4$　C. 全含固体　D. $(P_{\mathrm{H_2O}})^4$
2. 【单选】$2\mathrm{NOCl \rightleftharpoons 2NO + Cl_2}$（$K_c=1.6\times 10^{-5}$），现 $[\mathrm{NOCl}]=0.20$、$[\mathrm{NO}]=[\mathrm{Cl_2}]=0.010\text{ M}$，平衡将（ ）。A. 右移　B. 左移　C. 不移　D. 无法判
3. 【单选】恒温压缩 $\mathrm{H_2(g)+Br_2(g)\rightleftharpoons 2HBr(g)}$ 并加催化剂（ ）。A. 右移 $K$ 增　B. 左移 $K$ 不变　C. 不移且 $K$ 不变　D. 不移 $K$ 增
4. 【简答】$\mathrm{CaCO_3(s)\rightleftharpoons CaO(s)+CO_2(g)}$ 同温在 $1.0\text{ L}$ 与 $2.0\text{ L}$ 容器达平衡，比 $[\mathrm{CO_2}]$ 及消耗固体量。
5. 【简答】$2\mathrm{X\rightleftharpoons 3Y}$ 从纯 $\mathrm{X}$ 始，$[\mathrm{X}]$ 从 $0.80$ 降至 $0.50\text{ M}$ 达平衡，求 $[\mathrm{Y}]$ 与 $K_c$。

## 答案

1. **A**：省纯固体，且 $K_p$ 用分压 $P$。
2. **B**：$Q_c=2.5\times 10^{-5} > K_c$，左移。
3. **C**：$\Delta n_{\text{gas}}=0$ 且催化剂不移平衡，恒温 $K$ 不变。
4. **$[\mathrm{CO_2}]$ 相等，$2.0\text{ L}$ 消耗更多固体**：同温 $K_c=[\mathrm{CO_2}]$ 同，大容器需两倍摩尔 $\mathrm{CO_2}$。
5. **$[\mathrm{Y}]=0.45\text{ M}$，$K_c=0.36$**：按 $2:3$ 得 $[\mathrm{Y}]=0.45\text{ M}$，$K_c=0.45^3/0.50^2\approx 0.36$。

## 待校对

- 暂不考 $K_p=K_c(RT)^{\Delta n}$ 换算，总复习是否补入待确认。
- 校内相对原子量暂取 1 位小数，与 AP 两位小数差异待校对。
