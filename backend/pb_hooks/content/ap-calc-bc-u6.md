---
title: AP Calculus BC Unit 6 积分与变化量累积 复习笔记
summary: 黎曼和、定积分与 FTC、不定积分与换元：30 秒速览 + 知识点 + FRQ 写法要点。
curriculum: AP
subject: Math
course: ap-calc-bc
unit: 6
tags: 笔记, 复习
---

# AP Calculus BC · Unit 6 积分与变化量累积 复习笔记

> AI 辅助整理，经 ＿＿＿ 校对 · 按课上已学内容整理

## 30 秒速览

- 定积分是黎曼和的极限，代表有向面积（上方减下方）；求总面积须在零点分段取正。
- 递增时 LRAM 低估、RRAM 高估（递减相反）；不等宽梯形和必逐块相加。
- FTC Part 1 管变限求导（复合限乘 $u'$，下限变号）；FTC Part 2 用原函数算定积分。
- 不定积分必写 $+C$ 与 $\ln\lvert x\rvert$ 绝对值；换元（$u$-substitution）必把 $dx$ 同步换成 $du$。

## 这个单元在解决什么问题

积分是微分的逆运算，由变化率累积求净变化量与面积。本单元建立定积分、微积分基本定理（FTC）与换元积分法。

## 知识点

### 1. 微分、黎曼和（Riemann Sum）与定积分

微分写为 $dy=f'(x)\,dx$。将 $[a,b]$ 等分 $n$ 段（$\Delta x=\dfrac{b-a}{n}$），用 LRAM、RRAM、MRAM 近似面积；递增时 LRAM 低估、RRAM 高估（递减相反）。取极限得定积分：

$$\int_a^b f(x)\,dx=\lim_{n\to\infty}\sum_{k=1}^{n}f(c_k)\,\Delta x$$

**可积性定理**：$f$ 在 $[a,b]$ 连续则定积分必存在。

### 2. 有向面积、性质与平均值

定积分等于有向面积 $A_{\text{上}}-A_{\text{下}}$，求总面积须对下方取反。五条性质：反序变号 $\int_a^b f=-\int_b^a f$、零宽为零、常数倍、和差及可加性 $\int_a^b f+\int_b^c f=\int_a^c f$（课上划去不等式性质）。

课上提前讲授平均值（Average Value）与积分中值定理：

$$f_{\text{avg}}=\frac{1}{b-a}\int_a^b f(x)\,dx$$

$f$ 在 $[a,b]$ 连续则至少存在 $c\in[a,b]$ 使 $f(c)=f_{\text{avg}}$（FRQ 必写闭区间连续）。

### 3. 微积分基本定理（FTC）与梯形法则

**FTC Part 1 & Part 2**（条件：$f$ 在 $[a,b]$ 连续，$F'=f$；复合限需 $u,v$ 可导）：

$$\frac{d}{dx}\int_a^x f(t)\,dt=f(x)$$

$$\frac{d}{dx}\int_{u(x)}^{v(x)} f(t)\,dt=f\big(v(x)\big)\,v'(x)-f\big(u(x)\big)\,u'(x)$$

$$\int_a^b f(x)\,dx=F(b)-F(a)$$

FRQ 分析累积函数 $h(x)=\int_a^x f(t)\,dt$ 先写「由 FTC 得 $h'=f$」，再借 $f$ 图像判极值与拐点。梯形法则（Trapezoidal Rule）等宽为 $\dfrac{h}{2}\left(y_0+2y_1+\cdots+2y_{n-1}+y_n\right)$；不等宽逐块算 $\dfrac{y_{k-1}+y_k}{2}\,\Delta x_k$。

### 4. 不定积分与换元积分法

核心公式（$n\ne-1$）：

$$\int x^n\,dx=\frac{x^{n+1}}{n+1}+C,\qquad \int\frac{1}{x}\,dx=\ln\lvert x\rvert+C$$

$$\int e^x\,dx=e^x+C,\qquad \int a^x\,dx=\frac{a^x}{\ln a}+C$$

$$\int\frac{1}{\sqrt{1-x^2}}\,dx=\arcsin x+C,\qquad \int\frac{1}{1+x^2}\,dx=\arctan x+C$$

换元法（$u$-substitution）：令 $u=g(x)$，$du=g'(x)\,dx$ 化为 $\int f(u)\,du$。已讲降幂 $\sin^2x=\dfrac{1-\cos 2x}{2}$、奇次三角凑微分及配方凑反三角。

## 例题

### 例 1（FRQ · 不等宽梯形和与平均值）
水以速率 $R(t)$（L/min）注入水箱见下表，用三段梯形和估算 $\int_0^6 R(t)\,dt$ 与 $[0,6]$ 平均速率。

| $t$（分） | 0 | 2 | 5 | 6 |
|---|---|---|---|---|
| $R(t)$（L/min） | 4 | 7 | 5 | 9 |

- 看题：间隔 2、3、1 不等宽，求总水量与平均值。
- 选方法和理由：逐块算 $\dfrac{R(t_{k-1})+R(t_k)}{2}\,\Delta t_k$ 求和，再除以区间长 6。
- 计算：$\dfrac{4+7}{2}\cdot2+\dfrac{7+5}{2}\cdot3+\dfrac{5+9}{2}\cdot1=11+18+7=36$ L；平均值 $\approx\dfrac{36}{6}=6$ L/min。
- 答案：总注水量约 36 L，平均速率约 6 L/min。
- 检查：宽之和为 6，均值 6 介于 $[4,9]$ 内，合理。

### 例 2（FTC Part 1 结合链式法则）
设 $F(x)=\int_2^{x^3}\dfrac{t}{t^2+1}\,dt$，求 $F'(x)$ 与 $F'(1)$。

- 看题：上限为复合函数 $x^3$，下限常数 2。
- 选方法：被积函数连续，用 FTC Part 1 乘 $(x^3)'$。
- 计算：$F'(x)=\dfrac{x^3}{x^6+1}\cdot3x^2=\dfrac{3x^5}{x^6+1}$；$F'(1)=\dfrac32$。
- 答案：$F'(x)=\dfrac{3x^5}{x^6+1}$，$F'(1)=\dfrac32$。
- 检查：先积得 $\frac12\ln(x^6+1)-\frac12\ln5$ 再求导结果一致。

### 例 3（换元积分与 FTC Part 2）
求：(a) $\displaystyle\int\frac{6x}{(3x^2+4)^2}\,dx$；(b) $\displaystyle\int_1^4\left(3\sqrt{x}-\frac{2}{x}\right)dx$。

- 看题：(a) 换元不定积分，(b) 用原函数与 FTC Part 2。
- 选方法：(a) 令 $u=3x^2+4$ 得 $du=6x\,dx$；(b) 改写 $\sqrt{x}=x^{1/2}$ 逐项积分。
- 计算：(a) $\int u^{-2}\,du=-u^{-1}+C=-\dfrac{1}{3x^2+4}+C$。(b) 原函数 $2x^{3/2}-2\ln\lvert x\rvert$，代上下限得 $(16-2\ln4)-2=14-4\ln2$。
- 答案：(a) $-\dfrac{1}{3x^2+4}+C$；(b) $14-4\ln2$。
- 检查：对两原函数求导分别还原被积函数，准确。

## 易错点

- ❌ 跨 $x$ 轴用单个定积分当总面积 → ✅ 零点分段，下方取负相加。
- ❌ FTC Part 1 忘下限添负号或复合限漏乘 $u'$ → ✅ 先调序添负，复合限必乘导数。
- ❌ 漏 $+C$ 或 $\ln\lvert x\rvert$ 漏绝对值 → ✅ 不定积分必写 $+C$，$n=-1$ 禁用幂公式。
- ❌ 换元未同步换 $dx$ 与 $du$ → ✅ 必须将全部 $x$ 与 $dx$ 彻底换成 $u$ 与 $du$。

## 自测

1. 【单选】$\displaystyle\lim_{n\to\infty}\sum_{k=1}^{n}\left(2+\frac{3k}{n}\right)^4\cdot\frac{3}{n}=$（ ）。A. $\int_0^3x^4\,dx$　B. $\int_2^5x^4\,dx$　C. $\int_2^3x^4\,dx$　D. $3\int_2^5x^4\,dx$
2. 【单选】$f(x)>0$ 在 $[a,b]$ 单调递减，则对 $\int_a^b f(x)\,dx$（ ）。A. LRAM 高估、RRAM 低估　B. LRAM 低估、RRAM 高估　C. 均高估　D. 均低估
3. 【单选】已知 $\int_1^5f(x)\,dx=8$ 且 $\int_3^5f(x)\,dx=-2$，则 $\int_3^1f(x)\,dx=$（ ）。A. 10　B. $-10$　C. 6　D. $-6$
4. 【简答】求 $\dfrac{d}{dx}\displaystyle\int_x^5\cos(t^2)\,dt$。
5. 【简答】用配方求 $\displaystyle\int\frac{1}{x^2+6x+10}\,dx$。

## 答案

1. **B**：$\Delta x=\frac3n$ 区间长 3，起点 2 终点 5，即 $\int_2^5x^4\,dx$。
2. **A**：递减时左端高于曲线、右端低于曲线，LRAM 高估、RRAM 低估。
3. **B**：$\int_1^3f=8-(-2)=10$，颠倒上下限得 $-10$。
4. **$-\cos(x^2)$**：改写为 $-\int_5^x\cos(t^2)\,dt$ 后由 FTC Part 1 求导。
5. **$\arctan(x+3)+C$**：配方得 $\int\dfrac{1}{(x+3)^2+1}\,dx$，令 $u=x+3$ 即得。

## 接下来要学

- 定积分换元与三角代换（末 5 页无板书）、多项式长除法、分部积分（BC only）、部分分式（BC only）、反常积分（BC only）。

## 待校对

- 末 5 页（定积分换元与三角代换）无板书，期末是否考待确认（三角代换不属 AP 考纲）。
- 梯形法则高估/低估与凹凸性关系课上留作思考题，期末是否考待确认。
- 计算器求定积分（menu → calc → integral）范围与小数位数待确认。
