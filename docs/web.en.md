# WebGL2 stage

[Back to the cast](../README.en.md) · [简体中文](web.md) · [Models](models.en.md)

The stage shows one character at a time. Choose [`AI-Chan-Web.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/AI-Chan-Web.zip) or the source repository. The smaller package contains the current cast and outfits. Development and tests use the full repository.

## Quick Start

Serve the repository root locally and open the [local stage homepage](http://127.0.0.1:8772/). Browsers block ES Modules and WebGL2 textures over `file://`, so avoid opening `index.html` by double-clicking it.

```bash
python3 -m http.server 8772 --bind 127.0.0.1
```

## Characters & Motions

Swap characters anytime under `角色` at the top of the sidebar, or jump straight in via the local links below once the server is running. All six share the `1`–`8` expressions. Toggling GPT-chan between `白裙` (white gown) and `Astra` under `服装` preserves active motion, tracking, and camera framing. GLM's `R` motion lifts her book briefly and returns to the previously chosen hand pose afterward.

| Character & ID | Looks & Variants | Motions (`Q` / `W` / `E` / `R`) | Panel Buttons & Taps |
| :--- | :--- | :--- | :--- |
| [Nainai](http://127.0.0.1:8772/?char=nainai) · `nainai` (Gemini-chan, `奈奈`) | Violet-pink & gold eyes, cat ears & tail, [short hair](http://127.0.0.1:8772/?char=nainai&hair=short) (`G` toggle) | Shy Airplane Ears / Tail Dance / Tsundere Pout / Twin Starlight | Ear Twitch (`抖耳`), Airplane Lock (`飞机耳`, `F`), Tail Wag (`甩尾`), Head Pat (`摸头`) |
| [DeepSeek-chan](http://127.0.0.1:8772/?char=deepseek) · `deepseek` (`鲸鱼`) | Whale fin-ears, ruffled maid headband, large whale tail | Deep Dive / Whale Splash / Deep Search / Blow Bubbles | Fin Twitch (`抖鳍`), Fin Droop (`垂鳍`, `F`), Tail Wag (`摆尾`), Head Pat (`摸头`) |
| [GPT-chan](http://127.0.0.1:8772/?char=gpt) · `gpt` (White Dragon, `白龙`) | White gown & [Astra dress](http://127.0.0.1:8772/?char=gpt&outfit=astra), dragon horns, wings & scaled tail | Dragon Wings / Tail Turn / Wing Shield / Dragon Song | Flap Wings (`展翼`), Ear Twitch (`抖耳`), Tail Wag (`摆尾`), Head Pat (`摸头`) |
| [Qwen-chan](http://127.0.0.1:8772/?char=qwen) · `qwen` (`千问`) | Beret tassel, chest braid, gold-trimmed shawl, short gloves | Curtsy Bow / Sleeve Flourish (`Q` and `W` only) | Sleeve Sweep (`拂袖`), Braid Sway (`拨辫`), Charm Jingle (`摇坠`), Head Pat (`摸头`) |
| [GLM](http://127.0.0.1:8772/?char=glm) · `glm` | Fennec fox ears, twin silver bells, waist charm, fluffy tail, [book pose](http://127.0.0.1:8772/?char=glm&book=1) | Listen to Bells / Fluffy Tail Curl / Sleepy Droop / Peek Over Book | Ear Twitch (`抖耳`), Ear Droop (`垂耳`, `F`), Tail Wag (`摆尾`), Ring Bells (`摇铃`), Hold Book (`抱书`) |
| [Kimi (WIP)](http://127.0.0.1:8772/?char=kimi) · `kimi` | Silver curls, crescent prism, music-note charm, K tag & flute | None (`巡演` hidden) | Sway Note (`音符轻摇`), Head Pat (`摸头`) |

## Controls, Tracking & Lip-Sync

- **Pan, Zoom & Tap** — Drag with the left mouse button or one finger to pan (Shift-drag, middle-drag, and right-drag also work), scroll to zoom (`0.55×`–`2.8×`), or switch `机位` between `全身` (full body) and `半身` (bust). Tap the crown, cheeks, wings, tail, braid, shawl, bells, or music note for direct reactions (Kimi responds only to her music note and crown).
- **Auto Cruise vs Auto-Motion** — Under `追踪` (Tracking), `巡航` (Auto) keeps gaze, head, and upper body drifting gently without mouse or camera input. The `巡演` (Auto-Motion) toggle periodically plays a random full-body motion in Mouse or Auto mode. The toggle is hidden for Kimi.
- **Physics vs Posture** — The `物理` (Physics, `0%`–`180%`) slider scales secondary inertia on hair, sleeves, charms, ears, wings, and tails. The `身姿` (Posture, `0%`–`180%`) slider scales 2.5D torso turn, shoulder roll lag, and hip counter-balance.
- **Webcam Tracking** — Default `鼠标` (Mouse) and `巡航` (Auto) modes stay completely offline with no permissions. Clicking `面捕` (Webcam) requests camera access and loads MediaPipe Face Landmarker on demand from jsDelivr and Google Cloud Storage, driving head rotation and 3D translation, torso lean and hip counter-balance, blinks, gaze, brows, cheek puff, and jaw open/smile. Press `C` to recenter.
- **Microphone Lip-Sync** — Clicking `口型` (Lip-Sync) requests local microphone access with no network traffic, using WebAudio vocal-band energy to drive mouth opening and subtle body bounce while breathing remains an independent channel. There is no built-in chat or speech synthesis. Camera and microphone permissions require `http://127.0.0.1`, `http://localhost`, or `https://`.

| Key | Action |
| :--- | :--- |
| `1`–`8` | Expressions (`表情`) — Smile `微笑` (`1`), Calm `平静` (`2`), Surprised `惊讶` (`3`), Shy `害羞` (`4`), Pout `鼓腮` (`5`), Laugh `轻笑` (`6`), Serious `认真` (`7`), Sad `委屈` (`8`) |
| `Q` `W` `E` `R` | Trigger motions (`动作`) in panel order (Qwen uses `Q` and `W` only, Kimi has none) |
| `F` | Toggle persistent ear/fin droop lock on Nainai (`飞机耳`), DeepSeek (`垂鳍`), and GLM (`垂耳`) |
| `G` | Toggle Nainai hairstyle (`发型`) between `长发` (long) and `短发` (short) |
| `T` | Toggle background (`背景`) between `透明` (transparent) and `暗场` (dark) — stage opens on `亮场` (light) |
| `H` / `M` / `C` | Toggle sidebar (`H` / `控制面板 (H)`), toggle WebGL2 wireframe (`M` / `网格`), recenter webcam (`C`) |

## OBS Overlay & JavaScript API

Adding `transparent=1` switches to a transparent alpha canvas and collapses the sidebar on startup for OBS Studio Browser Sources. For a transparent bust view of GPT-chan in her Astra dress, paste the URL below (use `cam=full` for full body, and pair character-specific params like `&hair=short` for Nainai or `&book=1` for GLM only with the matching character). Suggested dimensions are `1080 × 1920` (full body) and `1280 × 1080` (bust).

```text
http://127.0.0.1:8772/?char=gpt&outfit=astra&cam=bust&transparent=1
```

Once loaded, `window.__aichan` (legacy alias `window.__nainai`) exposes runtime controls directly in the browser console.

```js
const stage = window.__aichan

await stage.switchCharacter("gpt")
stage.selectExpression("shy")
stage.triggerMotion("dragon_wings")
```

Other handy exports include `stage.applyHairStyle("short")` for Nainai, `stage.setPoseOverride(pose)` to lock or release head orientation (`null` clears it), and `stage.motions.clips` to inspect the active character's motion IDs. Immediate part reactions live on `stage.bio`, such as `stage.bio.triggerHeadPat()` for a head pat or `stage.bio.triggerTailWag()` for a tail wag.

## Development & Verification

Stage entry files (`index.html`, `style.css`, `app.js`) sit at the repository root, character manifests and layered PNGs live in `characters/`, rendering, physics, motion, and tracking modules live in `engine/`, and browser test pages plus offline check scripts live in `rig/`.

These tools require the full source tree. With the local `8772` server running, open the [expression and gaze regression](http://127.0.0.1:8772/rig/review.html), the [motion framing check](http://127.0.0.1:8772/rig/motion.html) ([portrait view](http://127.0.0.1:8772/rig/motion.html?portrait=1) and [Astra outfit check](http://127.0.0.1:8772/rig/motion.html?outfit=astra)), or the [GPT-chan live reference comparison](http://127.0.0.1:8772/rig/dragon.html). Automated checks require Node.js 22.12 or newer and run without downloading upstream source artwork. Asset rebuild steps are documented in [rig/README.md](../rig/README.md).

```bash
npm --prefix rig ci
npm --prefix rig test
node rig/check-lips.cjs
```

## Credits, License & Disclaimer

This repository is a non-commercial fan derivative work based on the following upstream sources.

- **AI-Chan Designs & Illustrations** — **[ZipZipPipe (胖次狐)](https://space.bilibili.com/4168597)** ([Bilibili](https://space.bilibili.com/4168597) / [Pixiv](https://www.pixiv.net/users/18604994)), from *[AI娘化](https://www.pixiv.net/artworks/148186519)*, *[大AI和小AI们](https://www.bilibili.com/video/BV1tE9XBbErS/)*, and the *[GPT-6 Astra](https://www.bilibili.com/opus/1244428286878023718)* outfit variant. See the artist’s [DeepSeek notice](https://www.bilibili.com/opus/1247156596114456581).
- [上善无形](https://www.bilibili.com/opus/1231977657712771073) created the original whale character. ZipZipPipe (胖次狐) adapted her into [DeepSeek](https://www.bilibili.com/video/BV1tE9XBbErS/). Please credit both artists when sharing or adapting this character.
- **Turnaround, Expression & Outfit Reference Sheets** — **[lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets)** (CC BY-NC-SA 4.0), entries [10 · Gemini-chan](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/10_Gemini%E5%A8%98), [03 · DeepSeek-chan](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/03_DeepSeek%E5%A8%98_%E9%B2%B8%E9%B1%BC%E5%A8%98), [02 · GPT-chan](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/02_GPT%E5%A8%98_%E7%99%BD%E9%BE%99%E5%A8%98), [05 · Qwen-chan](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/05_%E9%80%9A%E4%B9%89%E5%8D%83%E9%97%AE%E5%A8%98_Qwen), [01 · GLM](https://github.com/lmy414/ai-chan-sheets/tree/4a294d719f95c16ddb17a86fc8ec89d861864890/%E8%AE%BE%E5%AE%9A%E5%9B%BE/01_%E6%99%BA%E8%B0%B1GLM%E5%A8%98_%E9%98%94%E8%80%B3%E7%8B%90%E5%A8%98), and [06 · Kimi](https://github.com/lmy414/ai-chan-sheets/tree/4a294d719f95c16ddb17a86fc8ec89d861864890/%E8%AE%BE%E5%AE%9A%E5%9B%BE/06_Kimi%E5%A8%98_Moonshot).

Code, character manifests, and layered textures in this repository are licensed under **[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)** (see [LICENSE](../LICENSE) and the [Full Legal Code](https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode)). Material may be shared and adapted under three conditions — credit the artists listed above, lmy414/ai-chan-sheets, and this repository with a license link and note of changes (BY), do not use the material for commercial purposes (NC), and distribute derivative contributions under CC BY-NC-SA 4.0 (SA).

Original character rights remain with their respective creators. This license does not supersede the original creator's rights or grant any third-party trademark rights. All characters are unofficial community fan works and are not affiliated with, endorsed by, or sponsored by any company. Google, Gemini, DeepSeek, OpenAI, ChatGPT, Alibaba, Tongyi Qianwen, Qwen, Zhipu GLM, and Moonshot Kimi are trademarks of their respective owners.
