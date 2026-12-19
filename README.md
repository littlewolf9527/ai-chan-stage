<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cast/cover-dark.webp">
  <img width="100%" alt="AI-Chan Live2D · Gemini, DeepSeek, GPT, Qwen, GLM, Kimi" src="docs/cast/cover-light.webp">
</picture>

<p align="center"><b>简体中文</b>　·　<a href="README.en.md">English</a></p>
<h1 align="center">请看镜头，各位。</h1>
<p align="center">六位 AI 娘的互动舞台、VTube Studio 模型与可编辑工程。<br>
<sub>非官方社区二创 · 含 AI 辅助绘制素材 · 仅限非商业使用 · <a href="LICENSE">CC BY-NC-SA 4.0</a></sub></p>

<div align="center">
<table width="100%">
<tr>
<td width="33%" align="center"><a href="docs/web.md"><b>网页版</b></a><br><sub>鼠标跟随 · 面捕 · OBS</sub></td>
<td width="34%" align="center"><a href="docs/models.md"><b>VTube Studio</b></a><br><sub>模型 · 热键 · 控制台</sub></td>
<td width="33%" align="center"><a href="docs/models.md#cubism"><b>Cubism</b></a><br><sub>可编辑工程 · .cmo3</sub></td>
</tr>
</table>
</div>

## 谁先上场？

点头像查看她的 VTS 按键和面捕指南。动图录自网页版，舞台每次显示一位角色。封面由六张实机截图合成。

<table>
<tr>
<td width="33%" align="center" valign="top">
<a href="docs/vts/Gemini.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/Gemini.webp">
  <img width="310" src="docs/cast/Gemini-motion.webp" alt="奈奈 · Gemini · 双子星辉">
</picture><br><b>奈奈 · Gemini</b></a><br>
<kbd>R</kbd> 双子星辉<br>
<sub>先换短发，再点亮双子星。</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/DeepSeek.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/DeepSeek.webp">
  <img width="310" src="docs/cast/DeepSeek-motion.webp" alt="鲸鱼 · DeepSeek · 吐泡泡">
</picture><br><b>鲸鱼 · Deep<wbr>Seek</b></a><br>
<kbd>R</kbd> 吐泡泡<br>
<sub>从深蓝冒个头，吐一串泡泡。</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/GPT.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/GPT.webp">
  <img width="310" src="docs/cast/GPT-motion.webp" alt="白龙 · GPT · 白龙展翼">
</picture><br><b>白龙 · GPT</b></a><br>
<kbd>Q</kbd> 白龙展翼<br>
<sub>给翼尖留点空，再试试 Astra。</sub>
</td>
</tr>
<tr>
<td width="33%" align="center" valign="top">
<a href="docs/vts/Qwen.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/Qwen.webp">
  <img width="310" src="docs/cast/Qwen-motion.webp" alt="千问 · Qwen · 双袖翻花">
</picture><br><b>千问 · Qwen</b></a><br>
<kbd>W</kbd> 双袖翻花<br>
<sub>揖礼之后，看两袖翻花。</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/GLM.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/GLM.webp">
  <img width="310" src="docs/cast/GLM-motion.webp" alt="小狐狸 · GLM · 抱书偷瞄">
</picture><br><b>小狐狸 · GLM</b></a><br>
<kbd>R</kbd> 抱书偷瞄<br>
<sub>听见铃响，从书后偷看一眼。</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/Kimi.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/Kimi.webp">
  <img width="310" src="docs/cast/Kimi-motion.webp" alt="Kimi (WIP) · 摸头">
</picture><br><b>Kimi (WIP)</b></a><br>
<kbd>VTS S</kbd> 摸头<br>
<sub>摸摸头，再轻摇那枚音符。</sub>
</td>
</tr>
</table>

**Kimi 还在调试。** 向画面右转时，右脸边缘偶尔会被发丝遮住。她保留了音符轻摇和摸头，网页版点音符或头顶即可。

## 第一次见面

**网页**　从 Releases 下载 [`AI-Chan-Web.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/AI-Chan-Web.zip) 并解压，或直接使用本仓库。进入 `index.html` 所在目录，启动本地服务。

```sh
python3 -m http.server 8772 --bind 127.0.0.1
```

打开 [本地舞台](http://127.0.0.1:8772/)，移动鼠标让奈奈看向你。按 `G` 换短发，按 `R` 看双子星辉。Windows 使用 Python 启动器时可把 `python3` 换成 `py -3`。直接双击 HTML 会遇到浏览器的本地文件限制。

**VTube Studio**　从 [下载清单](docs/models.md) 选一位。例如解压 [`GLM-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GLM-VTS.zip)，将里面的 `GLM` 文件夹放进 VTS 的 `Live2DModels`。选中她，点一下舞台，按 `F` 抱书，再按 `D` 摇铃。原生按键无需摄像头或插件。

**Cubism**　想改绑定，选同名的 `*-Cubism.zip`。用工程副本编辑，保留 VTS 包里的表情、动作和追踪配置。[工程版本与兼容性](docs/models.md#cubism)

<details>
<summary><b>表情与快捷键</b> · 数字一样，造型键有区别</summary>

两端都用主键盘 `1`–`8`，依次为微笑、平静、惊讶、害羞、鼓腮、轻笑、认真、委屈。VTS 原生表情可以叠加，按原键可取消。想直接切到下一个表情，打开包内的单选控制台。

| 操作 | 网页 | VTS |
| --- | --- | --- |
| 奈奈换发型 | `G` | `F` |
| 白龙换白裙 / Astra | 服装栏 | `F` |
| 小狐狸持续抱书 | 抱书按钮 | `F` |
| Kimi 轻摇音符 / 摸头 | 点音符 / 头顶 | `A` / `S` |

[六人快捷键与使用说明 · PDF](docs/AI-Chan-VTS-Guide.pdf)

</details>

<details>
<summary><b>OBS、面捕与隐私</b></summary>

网页默认用鼠标，也能切换为巡航。两种模式都能离线运行。点击面捕才会请求摄像头并从 jsDelivr 和 Google 加载 MediaPipe 文件。麦克风口型单独开启，音量在本机分析。VTS 控制台只连接本机插件 API。

本地服务启动后，可把下面的地址粘贴到 OBS 浏览器源，得到透明背景的 Astra 白龙。

```text
http://127.0.0.1:8772/?char=gpt&outfit=astra&cam=bust&transparent=1
```

[网页参数与 JavaScript 接口](docs/web.md) · [VTS 安装与校准](docs/models.md)

</details>

## 制作与署名

- **AI 娘设计与立绘**　[ZipZipPipe（胖次狐）](https://space.bilibili.com/4168597) 创作了《[AI娘化](https://www.pixiv.net/artworks/148186519)》与 [GPT-6 Astra](https://www.bilibili.com/opus/1244428286878023718) 服装设计。
- **鲸鱼娘 · DeepSeek**　[上善无形](https://www.bilibili.com/opus/1231977657712771073) 创作了鲸鱼娘，ZipZipPipe（胖次狐）将她改编为 [DeepSeek 娘](https://www.bilibili.com/video/BV1tE9XBbErS/)。分享或改编这一角色时，请保留两位作者的署名。
- **设定图**　[lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets) 补全了三视图、表情和服装细节。
- AI-Chan Live2D 根据设定补绘并拆分图层，制作网格、表情、物理、动作和两端控制。网页使用独立的 WebGL2 渲染器。[分层与绑定](rig/README.md) · [渲染代码](engine/) · [角色数据](characters/) · [六套设定来源](docs/web.md#署名许可与声明)
- 非官方同人作品，与相关企业无隶属、赞助或背书关系。分享时请保留原作者、设定图集与本项目署名，附上[许可链接](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)并注明改动。仅限非商业使用，公开分享改编时须按相同方式共享。[完整声明](LICENSE)
