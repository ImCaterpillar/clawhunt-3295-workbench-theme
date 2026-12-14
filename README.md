# 工作台明暗主题

`src/theme/tokens.json` 使用 Design Tokens Community Group 2025.10 的 `$type`、`$value`、sRGB 色值、维度和阴影格式。浅色和深色各有 10 级品牌色与 14 级中性色，含成功、警告、错误、信息色。字体族、字号阶梯、行高、圆角、阴影与间距均进入生成结果。

初始色阶来自实际 TDesign React 1.19.0。为满足正文与主按钮文字的对比度，深色正文链接和按钮状态选择该色阶中的合适档位。颜色角色与基础色阶分开，采用 `{light.brand.7}` 这样的 token 引用。 [DTCG 格式说明](https://www.designtokens.org/tr/2025.10/format/)

## 使用

使用 Node.js 24 和 pnpm 11。以下命令在工程根目录执行。开发预览单独运行 `pnpm dev`。浏览器验证前，安装 Chromium 或设置下文的 `CHROME_BIN`。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
pnpm theme:contrast
pnpm run test:browser
```

首次运行浏览器验证可执行 `pnpm exec playwright install chromium`，也可将 `CHROME_BIN` 指向已安装的 Chrome。访问 `/settings/appearance`，切换浅色、深色或跟随系统。`useThemeMode()` 提供 `mode`、`resolved` 与 `setMode`，跟随 `prefers-color-scheme` 并用 `workbench.theme-mode` 保存。实际生效值写入 `html` 的 `theme-mode`。设置仍在本地有效，宿主可直接复用这个 hook 和样式。

`pnpm theme:build` 同时生成 `src/theme/theme-light.css`、`theme-dark.css` 和 `theme-values.ts`。宿主先载入 TDesign 样式，再导入两份主题 CSS。非 CSS 场景可用 `themeValues[resolved]['--td-brand-color']` 读取同源品牌色。

同源标签页通过 storage 事件同步。浏览器限制本地存储时，选择在当前页面会话内生效，刷新后重新跟随系统。

主按钮普通和悬停态使用 TDesign 内置样式。宿主在主题 CSS 之后引入 `src/styles.css` 末尾的主按钮 `:active` 规则，即可在按下时使用 `--td-brand-color-active`。该规则跳过禁用与加载状态。

## 替换品牌色与验证

取得 S2-BRAND 色板后，把 `light.brand` 与 `dark.brand` 的值替换为该色板。以浅色主按钮为例，`light.button.default` 引用 `light.brand.7`，把第 7 级改成 RGB(7, 93, 85) 对应归一化 sRGB 后执行 `pnpm build` 与 `pnpm theme:contrast`。同时修改各状态在角色组中的引用可以使悬停、按下和焦点使用同一品牌色阶。

`pnpm theme:contrast` 按 WCAG 相对亮度计算，半透明文字先在背景上合成。浅色和深色各检查 8 种文字与 12 种背景，合计 192 组。四种正文色 primary、secondary、brand、link 在全部 9 种背景上须达标，另检查主按钮白字在普通、悬停、按下三态的对比度。共 78 项，任一低于 4.5:1 时命令返回非零。组件交互态从 TDesign 中性色阶选择满足该阈值的档位。其余用途的配色以 `INFO` 列出。 [文字对比度计算](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

在单独的工程副本完成上面的默认验证后，运行以下命令复现绿色样例。保留原工程用于正常开发。截图和读数分别写到 `evidence/01-brand-before.png`、`03-brand-after.png` 和对应的 JSON 文件。

```sh
node --input-type=module <<'JS'
import {readFileSync, writeFileSync} from 'node:fs';
const path = 'src/theme/tokens.json';
const tokens = JSON.parse(readFileSync(path, 'utf8'));
tokens.light.brand['7'].$value.components = [7, 93, 85].map(channel => channel / 255);
writeFileSync(path, JSON.stringify(tokens, null, 2) + '\n');
JS
pnpm build
pnpm test
pnpm theme:contrast
THEME_CHANGED=1 pnpm run test:browser
```

| 验收 | 本机复跑 |
| --- | --- |
| 显式深色 | `theme.spec.ts` 读取 `html[theme-mode=dark]`、页面 CSS 变量、实际背景色以及刷新恢复。 |
| 跟随系统 | Chrome 改用系统深色再回浅色，断言主题属性和计算背景都切换。Vitest 还断言显式选项保持。 |
| 对比度 | `theme:contrast` 输出完整矩阵。Vitest 将白字置于白底，检查报告给出失败条目。 |
| 重建变色 | 在独立目录修改 `tokens.json` 的主品牌值后重建。Playwright 比较真实 TDesign 主按钮的计算背景和两张截图。 |
