# PCB Art Reference

> 20 张原创 PCB 艺术样本、分层配方、PCB Stencil Studio 本地轮廓工具和工艺预筛。

[打开网页 / Live site](https://pcbart.wiki-power.com/) · [PCB Stencil Studio](public/stencilpro/index.html) · [设计指南](https://pcbart.wiki-power.com/guides/) · [MCP / CLI](https://pcbart.wiki-power.com/developers/) · [来源与许可](https://pcbart.wiki-power.com/sources/)

## 用途

- 20 个独立原创 PCB 艺术概念 SVG，5 种设计方向，每个含工艺图层、材料示意、构图方法、风险及来源。
- 搜索、分类、组合最多 5 个参考生成 Markdown brief。单例图层拆解。下载原始概念 SVG。
- 普通刚性 FR4 2 层 1 oz 的保守预筛模板：输入实际毫米数和工艺标志，逐项展示满足预筛、待复核、未知、不适用或人工声明。不会读取或验证 Gerber、不会批准制造。
- 8 条公开厂商、CAD 文档及真实艺术学习来源。第三方作品仅链接供学习，不分发原图、CAD 或商业授权未核实素材。
- 本地只读 CLI 与 stdio MCP（6 个工具），无 API key、无运行时依赖、无远程模型调用。适合让 Codex / Claude 等 Agent 查询参考、构造设计任务并找需要人工核实的工艺问题。

**所有图均为未打样的概念示意，不是 Gerber、生产文件、颜色保证或电气/机械验证。** 普通 FR4 筛查阈值是本项目的保守余量。厂商规则因材料、铜厚、阻焊、表面处理和加工选择而变。最终应以实际 PCB CAD DRC、逐层 Gerber 与钻孔复核、厂家 DFM 和实物样本为准。

## PCB Stencil Studio

在本地站点打开 `/stencilpro/`。选择静态 PNG、JPEG 或 WebP，调整灰度阈值与反相，用毫米设定包含留白的整张画布。锁定比例时修改宽或高会联动另一项。点击筛查项可定位抽样位置，白圈标出最小值，再点「放大」检查边界。导出的复合路径不含原图、标记或本地文件名。

* 在浏览器内解码，透明像素按白底合成。灰度小于阈值的像素入选，反相时取补集。文件上限 10 MiB、1600 万像素、单边 8192 px。长边超过 1200 px 时先等比缩小。请注意重采样和有损压缩可能丢失细节。
* 沿选中像素的外边走闭环，合并共线边，保留孔洞与阶梯边。SVG 使用物理宽高、像素 viewBox 与 evenodd 填充。超过 12 万条像素边或 2500 个闭环会停止。空图仅导出报告。
* 默认把低于 0.30 mm 的横纵前景段、两端有前景的空段，以及小于 0.25 mm² 的四连通前景区标出。计数以扫描段或区域为单位，横纵可能重复。对角点接触单独提醒。报告按扫描顺序分段抽取每项最多 40 个位置，包含全局最小值，坐标为左上角起算的采样像素。孤岛取首个像素中心。线宽与间距按轴向像素间距换算，面积按两轴乘积换算。
* 这些值供构图初筛。尖角、斜边、亚像素缝和对角接触需人工检查。导入 CAD 后复测比例、轮廓、孔洞与最小间距。图形内部的孔洞不自动变成钻孔或铣槽。

CLI 与 MCP 使用同一份 [轮廓代码](public/stencil.js)，直接接收按行排列的 8 位灰度矩阵。参见 [5 × 5 示例](examples/stencil.json)。`width`、`height` 为像素整数，`gray` 长度必须等于两者乘积。可选参数有 `threshold`（默认 128）、`invert`、`widthMm`（默认 60）、`heightMm`（默认按比例）、`minWidth`、`minGap`、`minArea`。毫米与面积输入范围为 0.001 至 1000。stdio MCP 单行请求最多 100 万字符，适合小矩阵。

## 本地使用

Node.js 18+，无需 npm install。

```sh
git clone https://github.com/linyuxuanlin/pcbart-reference.git
cd pcbart-reference
npm run build
npm test
npm run serve
# 浏览器打开 http://127.0.0.1:18766/
```

本地 Web 服务只绑定 127.0.0.1。静态网页也可通过自建静态服务器提供。

```sh
node cli.cjs search "ENIG 露铜"
node cli.cjs get aurora-rings
node cli.cjs brief aurora-rings,slot-bridge "黑金风格原创装饰板" > design-brief.md
node cli.cjs rules
node cli.cjs review examples/review-demo.json
node cli.cjs sources
node cli.cjs stencil examples/stencil.json
node cli.cjs stencil examples/stencil.json svg > contour.svg
```

`review` 接收 JSON 文件路径或 `-`（stdin）。测量值使用实际 mm，不清楚则省略或填 null。见完整 [示例](examples/review-demo.json)。仅对用户明确提供的测量值做数值预筛，未知不默认通过。不解析 CAD 或代替厂商。报告包含 `counts`、`checks`、每项来源与 disclaimer。

## MCP

[ai-tool.json](https://pcbart.wiki-power.com/ai-tool.json)（[本地副本](public/ai-tool.json)）列出服务器身份、版本、六个工具的完整输入 schema 和限制。构建时通过本地 `initialize` 和 `tools/list` 生成。MCP 服务器名为 `pcb-art-reference`，私有包名为 `pcbart-reference`。工具仅通过本地 stdio 只读运行，无远程 API，不上传文件或自动下单。

在 MCP stdio 客户端添加服务器（替换为本地实际克隆路径）。不自动改全局客户端配置。

Codex TOML:

```toml
[mcp_servers.pcbart]
command = "node"
args = ["/absolute/path/pcbart-reference/mcp.cjs"]
```

其他客户端 JSON 示例：

```json
{"mcpServers":{"pcbart":{"command":"node","args":["/absolute/path/pcbart-reference/mcp.cjs"]}}}
```

支持 2024-11-05 至 2025-11-25 stdio initialize / tools/list / tools/call。真实协议烟测覆盖所有工具。未声称为任何客户端认证或所有协议版本兼容。

| 工具 | 参数示例 | 输出 |
|---|---|---|
| search_cases | `{"query":"圆窗","category":"切割","limit":5}` | 原创概念 ID、标签与概要 |
| get_case | `{"id":"orbit-window"}` | 图层配方、风险、源链接、SVG 路径 |
| get_rules | `{}` | 预筛目标、限制及检查表 |
| review_spec | `{"spec":{"measurements":{"copperWidth":0.2}}}` | 数值预筛、未知项、人工声明 |
| build_brief | `{"ids":["aurora-rings","slot-bridge"],"goal":"原创装饰 PCB"}` | Markdown 设计 brief |
| trace_stencil | `{"width":2,"height":2,"gray":[0,255,255,0],"widthMm":6}` | SVG 复合路径和近似筛查报告 |

上述工具只读数据，不联系供应商或执行生产操作。建议提示词：「先 search_cases 找三种符合目标的原创参考，get_case 读取配方。用 build_brief 输出设计任务，实测几何后 review_spec，报告未知项，不把示意 SVG 当作生产图。」

## 结构与构建

- `catalog.json` 原始案例与来源数据。
- `scripts/build-gallery.cjs` 原创 SVG 几何生成器。
- `scripts/build-site.cjs` 生成静态 HTML、机器可读 JSON、sitemap.xml、robots.txt、llms.txt。
- `public/stencil-ui.js` 浏览器本地图像读取、示例、对照预览和导出。
- `public/core.js` 浏览器、CLI 与 MCP 共用的预筛、搜索与 brief 引擎。
- `public/` 可直接部署的 25 个静态内容页。
- `scripts/test.cjs` 数据、工具协议、规则和静态页检查。

部署：独立 Cloudflare Worker 静态资产，`npx wrangler deploy`（需自己的 Cloudflare 授权。已有域名配置请勿在其他账户直接重用）。用户无须安装 Cloudflare 或注册即可使用网站。

## 许可

代码 MIT（见 [LICENSE](LICENSE)）。本项目独立原创 SVG、原创参考配方与指南采用 CC BY 4.0（见 [CONTENT-LICENSE.md](CONTENT-LICENSE.md)）。外部链接及作品不纳入授权，不复制其图像、CAD 或原文。作者署名建议：PCB Art Reference, https://pcbart.wiki-power.com/。

## 反馈与使用验证

通过 GitHub Issues 提交实际使用体验、工艺规则差异或新案例建议。请不要提交个人联系方式、保密 PCB 设计或未经授权的图稿。现阶段网站无分析脚本、账户、付费、外部传输或销售结果。参考选择仅存在用户本机浏览器。

### Browser smoke checks

With the local server running, use Playwright installed in your own environment:
```sh
PW_PATH=/path/to/playwright node scripts/ui-smoke.cjs
TEST_URL=https://pcbart.wiki-power.com/ PW_PATH=/path/to/playwright node scripts/ui-smoke.cjs
```
Optional `CHROME_PATH`, `TEST_PROXY` and `SCREENSHOT_DIR`. Test four responsive sizes, library filters, generated brief/download, preflight report, case layer toggles, no-JS content, source metadata and PCB Stencil Studio. The browser suite encodes local PNG, JPEG and WebP fixtures, checks the downloaded SVG and report and asserts no requests during tracing.

Adoption can be evaluated with aggregate GitHub stars, issues, downloads/traffic (subject to GitHub's retention) and Cloudflare aggregate page requests if available. Bot traffic and internal smoke tests are not customers. No user identifiers or data collection are added by this site.
