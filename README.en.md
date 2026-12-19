<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cast/cover-dark.webp">
  <img width="100%" alt="AI-Chan Live2D · Gemini, DeepSeek, GPT, Qwen, GLM, Kimi" src="docs/cast/cover-light.webp">
</picture>

<p align="center"><a href="README.md">简体中文</a>　·　<b>English</b></p>
<h1 align="center">Look at the lens, everyone.</h1>
<p align="center">Six characters to meet in your browser, perform with in VTube Studio or edit in Cubism.<br>
<sub>Unofficial fan project · AI-assisted artwork · Non-commercial use · <a href="LICENSE">CC BY-NC-SA 4.0</a></sub></p>

<div align="center">
<table width="100%">
<tr>
<td width="33%" align="center"><a href="docs/web.en.md"><b>Browser</b></a><br><sub>Tracking &amp; OBS</sub></td>
<td width="34%" align="center"><a href="docs/models.en.md"><b>VTube Studio</b></a><br><sub>Models &amp; hotkeys</sub></td>
<td width="33%" align="center"><a href="docs/models.en.md#cubism"><b>Cubism</b></a><br><sub>Editable .cmo3 files</sub></td>
</tr>
</table>
</div>

## Meet the cast

Select a portrait for that character’s VTS controls and tracking guide in Chinese. The clips come from the web stage. The cover combines six separate captures. The stage shows one character at a time.

<table>
<tr>
<td width="33%" align="center" valign="top">
<a href="docs/vts/Gemini.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/Gemini.webp">
  <img width="310" src="docs/cast/Gemini-motion.webp" alt="Gemini · Twin stars">
</picture><br><b>Gemini</b></a><br>
<kbd>R</kbd> Twin stars<br>
<sub>Try short hair and call up twin stars.</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/DeepSeek.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/DeepSeek.webp">
  <img width="310" src="docs/cast/DeepSeek-motion.webp" alt="DeepSeek · Bubbles">
</picture><br><b>Deep<wbr>Seek</b></a><br>
<kbd>R</kbd> Bubbles<br>
<sub>Watch the bubbles drift past her fins.</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/GPT.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/GPT.webp">
  <img width="310" src="docs/cast/GPT-motion.webp" alt="GPT · Wingspan">
</picture><br><b>GPT</b></a><br>
<kbd>Q</kbd> Wingspan<br>
<sub>Give her wings room, then try Astra.</sub>
</td>
</tr>
<tr>
<td width="33%" align="center" valign="top">
<a href="docs/vts/Qwen.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/Qwen.webp">
  <img width="310" src="docs/cast/Qwen-motion.webp" alt="Qwen · Silk sleeves">
</picture><br><b>Qwen</b></a><br>
<kbd>W</kbd> Silk sleeves<br>
<sub>Watch her silk sleeves unfurl.</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/GLM.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/GLM.webp">
  <img width="310" src="docs/cast/GLM-motion.webp" alt="GLM · A quick peek">
</picture><br><b>GLM</b></a><br>
<kbd>R</kbd> A quick peek<br>
<sub>A little peek over her book.</sub>
</td>
<td width="33%" align="center" valign="top">
<a href="docs/vts/Kimi.md"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/cast/Kimi.webp">
  <img width="310" src="docs/cast/Kimi-motion.webp" alt="Kimi (WIP) · Head pat">
</picture><br><b>Kimi (WIP)</b></a><br>
<kbd>VTS S</kbd> Head pat<br>
<sub>Pat her head or tap the music note.</sub>
</td>
</tr>
</table>

**Kimi is a work in progress.** Hair can cover the edge of her cheek when she turns toward screen right. Tap her note or the top of her head on the web stage for her two interactions.

## First steps

**Web**　Extract [`AI-Chan-Web.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/AI-Chan-Web.zip) from Releases or use this repository. In the folder containing `index.html`, run the following command.

```sh
python3 -m http.server 8772 --bind 127.0.0.1
```

Open the [local stage](http://127.0.0.1:8772/) and move your mouse to catch Gemini’s eye. Press `G` for short hair, then `R` for twin stars. On Windows, you can replace `python3` with `py -3`. Opening the HTML file directly can block modules and textures.

**VTube Studio**　Choose a [runtime package](docs/models.en.md). For example, extract [`GLM-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GLM-VTS.zip), move the entire `GLM` folder into `Live2DModels`, select GLM and click the stage. Press `F` for her book and `D` to ring the bells. Native hotkeys work without a camera or a plugin.

**Cubism**　Choose the matching `*-Cubism.zip`. Edit a copy and keep the runtime package for its expressions, motions and tracking settings. [Versions and compatibility](docs/models.en.md#cubism)

<details>
<summary><b>Expressions and shortcuts</b></summary>

Use the number row `1`–`8` for smile, calm, surprise, blush, pout, laugh, focus and sadness. Native VTS expressions can stack. Press the same key again to clear one, or use the supplied console to switch between expressions.

| Action | Browser | VTS |
| --- | --- | --- |
| Gemini’s hair | `G` | `F` |
| GPT’s white gown / Astra | Outfit selector | `F` |
| GLM’s book | Book button | `F` |
| Kimi’s music note / head pat | Tap note / head | `A` / `S` |

[All six guides and shortcut chart · PDF, Chinese](docs/AI-Chan-VTS-Guide.pdf)

</details>

<details>
<summary><b>OBS, tracking and privacy</b></summary>

Mouse and automatic tracking work offline. Camera mode requests permission and loads MediaPipe files from jsDelivr and Google on demand. The optional microphone input is processed locally. The VTS console connects to the local plugin API.

With the web server running, use this URL as an OBS browser source for GPT in Astra on a transparent background.

```text
http://127.0.0.1:8772/?char=gpt&outfit=astra&cam=bust&transparent=1
```

[Browser options and JavaScript API](docs/web.en.md) · [VTS setup](docs/models.en.md)

</details>

## Making the models

- **Character art.** [ZipZipPipe (胖次狐)](https://space.bilibili.com/4168597) created the [AI娘化 illustrations](https://www.pixiv.net/artworks/148186519) and the [GPT-6 Astra outfit](https://www.bilibili.com/opus/1244428286878023718).
- **DeepSeek.** [上善无形](https://www.bilibili.com/opus/1231977657712771073) created the original whale character. ZipZipPipe (胖次狐) adapted her into [DeepSeek](https://www.bilibili.com/video/BV1tE9XBbErS/). Please credit both artists when sharing or adapting this character.
- **Reference sheets.** [lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets) provided turnarounds, expressions and outfit details.
- AI-Chan Live2D adds layered art, rigs, expressions, physics, motions and controls. The browser uses its own WebGL2 renderer. [Rigging notes](rig/README.md) · [Renderer](engine/) · [Character data](characters/) · [Sheet credits](docs/web.en.md#credits-license--disclaimer)
- Unofficial community work with no corporate affiliation, sponsorship or endorsement. Credit the artists, sheet collection and this project, link the [license](https://creativecommons.org/licenses/by-nc-sa/4.0/) and note changes. Non-commercial use only. Share adaptations under the same terms. [Full notice](LICENSE)
