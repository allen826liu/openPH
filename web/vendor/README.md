# 第三方库（交互 HTML 预览用）

上传的交互 HTML 常从 jsdelivr 加载 KaTeX / Marked。站点 CSP 不允许外部脚本，国内访问 jsdelivr 也不稳定，
所以 `web/assets/viewer.js` 在预览前把这些 `<script src>` / `<link>` 换成这里文件的**内联**内容（沙箱 iframe 不发任何网络请求）。

| 库 | 版本 | 来源 | 许可 |
| :-- | :-- | :-- | :-- |
| KaTeX | 0.16.11 | `npm pack katex@0.16.11`（sha512 与 npm registry 的 dist.integrity 一致） | MIT，见 `katex@0.16.11/LICENSE` |
| qrcode-generator | 1.4.4 | `npm pack qrcode-generator@1.4.4`（sha512 与 npm registry 的 dist.integrity 一致） | MIT（许可写在 `qrcode.js` 文件头）。个人圣诞树页面在浏览器里生成分享二维码，不请求外部服务 |
| Marked | 12.0.2 | `npm pack marked@12.0.2`（同上） | MIT，见 `marked@12.0.2/LICENSE.md` |

`katex.inline.min.css` 由 npm 包里的 `dist/katex.min.css` 生成：每个 `@font-face` 的 `src` 换成同一包里 `dist/fonts/*.woff2` 的 data: URI（只留 woff2），
因为沙箱里的预览加载不了外部字体文件。CSP 因此多放行了 `font-src data:`。原始 css 和字体文件不放进仓库。
