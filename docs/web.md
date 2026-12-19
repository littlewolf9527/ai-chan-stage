# 网页舞台 · WebGL2

[回到合照](../README.md) · [English](web.en.md) · [VTS 和可编辑工程](models.md)

网页一次显示一位角色。下载 [`AI-Chan-Web.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/AI-Chan-Web.zip) 或使用源码仓库。轻量包只含六位的当前造型和运行文件，开发与测试需要完整仓库。

## 快速上手

在仓库根目录启动本地静态服务后，打开 [本地舞台首页](http://127.0.0.1:8772/) 即可互动。浏览器会拦截 `file://` 下的模块与贴图加载，请勿直接双击打开 `index.html`。

```bash
python3 -m http.server 8772 --bind 127.0.0.1
```

## 登场角色与动作

侧栏顶部的「角色」栏可随时切换六位角色，本地服务就绪后也能直接点下方角色名或造型链接进入。六人均支持 `1`–`8` 八种表情。白龙在「服装」栏切换白裙与 Astra 时保留当前动作、追踪和机位。GLM 按 `R` 播放「抱书偷瞄」会临时举书，结束后恢复先前手势。

| 角色与代号 | 造型与形态 | 全身动作（`Q` / `W` / `E` / `R`） | 面板与点按互动 |
| :--- | :--- | :--- | :--- |
| [奈奈](http://127.0.0.1:8772/?char=nainai) · `nainai`（Gemini 娘） | 紫粉灿金异瞳、猫耳猫尾，[短发](http://127.0.0.1:8772/?char=nainai&hair=short)（`G` 切换） | 害羞飞机耳 / 欢快摇尾 / 傲娇鼓腮 / 双子星辉 | 抖耳、飞机耳（`F` 锁定）、甩尾、摸头 |
| [鲸鱼](http://127.0.0.1:8772/?char=deepseek) · `deepseek`（DeepSeek 娘） | 鲸鱼鳍耳、女仆蕾丝发箍、大鲸尾 | 潜入深蓝 / 鲸尾拍浪 / 深度检索 / 吐泡泡 | 抖鳍、垂鳍（`F` 锁定）、摆尾、摸头 |
| [白龙](http://127.0.0.1:8772/?char=gpt) · `gpt`（GPT 娘） | 默认白裙与 [Astra 星空裙](http://127.0.0.1:8772/?char=gpt&outfit=astra)、双龙角、龙翼、银鳞尾 | 白龙展翼 / 回首卷尾 / 收翼守护 / 龙吟 | 展翼、抖耳、摆尾、摸头 |
| [千问](http://127.0.0.1:8772/?char=qwen) · `qwen`（通义千问娘） | 贝雷帽流苏、胸前麻花辫、烫金外披、白手套 | 揖礼迎客 / 双袖翻花（仅 `Q`、`W`） | 拂袖、拨辫、摇坠、摸头 |
| [GLM](http://127.0.0.1:8772/?char=glm) · `glm`（智谱 GLM 娘） | 阔耳狐、双银铃、腰坠、黑白蓬尾，[抱书手势](http://127.0.0.1:8772/?char=glm&book=1) | 循声听铃 / 蓬尾绕身 / 困倦垂耳 / 抱书偷瞄 | 抖耳、垂耳（`F` 锁定）、摆尾、摇铃、抱书 |
| [Kimi (WIP)](http://127.0.0.1:8772/?char=kimi) · `kimi` | 银白卷发、月牙棱镜、音符挂饰、K 字牌与长笛 | 无，隐藏「巡演」 | 音符轻摇、摸头 |

## 交互、追踪与口型

- **平移、缩放与点按** — 按住左键或单指拖动画面即可平移（Shift 拖动、中键与右键拖动也有效），滚轮在 `0.55×`–`2.8×` 间缩放，侧栏「机位」切换全身与半身。轻点角色头顶、脸颊、翅膀、尾巴、麻花辫、外披、银铃或音符挂饰会触发对应反馈（Kimi 仅保留音符挂饰与头顶两处热区）。
- **巡航与巡演** — 侧栏「追踪」里的「巡航」让视线、头部与上身按柔和轨迹持续漫游，适合不用鼠标也不开摄像头时挂机。开启「巡演」后，舞台会在鼠标或巡航模式下定时随机播放全身动作。切到 Kimi 时，这个开关会自动隐藏。
- **物理与身姿** — 「物理」滑条（`0%`–`180%`）调节头发、衣袖、流苏、耳朵、翅膀与尾巴的惯性摆幅，「身姿」滑条（`0%`–`180%`）调节上身 2.5D 侧倾转体、锁骨迟滞与重心反向摆胯幅度。
- **摄像头面捕** — 默认「鼠标」与「巡航」全程离线且免授权。仅点击「面捕」后才申请摄像头权限，并按需从 jsDelivr 与 Google Cloud Storage 加载 MediaPipe Face Landmarker，驱动头部转角与三维位移、上身跟随与摆胯、睁闭眼、视线、眉形、鼓腮与嘴部开合微笑，按 `C` 重新居中。
- **麦克风口型** — 点击「口型」仅在本机申请麦克风权限且不联网，通过 WebAudio 分析人声频段音量驱动嘴部开合与身体轻微起伏，呼吸保持为独立通道。舞台不含内置聊天或语音合成。摄像头与麦克风权限均需在 `http://127.0.0.1`、`http://localhost` 或 `https://` 下启用。

| 快捷键 | 效果 |
| :--- | :--- |
| `1`–`8` | 切换表情（微笑 `1`、平静 `2`、惊讶 `3`、害羞 `4`、鼓腮 `5`、轻笑 `6`、认真 `7`、委屈 `8`） |
| `Q` `W` `E` `R` | 按面板顺序触发当前角色全身动作（千问仅用 `Q` `W`，Kimi 不使用） |
| `F` | 锁定或解除常驻垂耳 / 垂鳍（奈奈飞机耳、鲸鱼垂鳍、GLM 垂耳） |
| `G` | 切换奈奈长发 / 短发 |
| `T` | 在透明底与暗场底间切换（默认亮场，三种背景均可在「背景」栏选择） |
| `H` / `M` / `C` | 收起或展开侧栏（`H`）、开关 WebGL2 三角网格（`M`）、面捕居中校准（`C`） |

## OBS 透明源与 JS 接口

在地址后追加 `transparent=1` 会启用透明 Alpha 画布并默认收起侧栏，可在 OBS Studio 中新建浏览器源直接叠加。例如白龙半身 Astra 星空裙可填入下方完整地址（换全身可改 `cam=full`，其余角色请搭配各自支持的参数，如奈奈的 `&hair=short` 或 GLM 的 `&book=1`），全身推荐 `1080 × 1920`，半身推荐 `1280 × 1080`。

```text
http://127.0.0.1:8772/?char=gpt&outfit=astra&cam=bust&transparent=1
```

页面就绪后会在 `window.__aichan`（旧别名 `window.__nainai`）挂载运行时接口，可在浏览器控制台逐行执行。

```js
const stage = window.__aichan

await stage.switchCharacter("gpt")
stage.selectExpression("shy")
stage.triggerMotion("dragon_wings")
```

其余常用入口包括 `stage.applyHairStyle("short")`（奈奈短发）、`stage.setPoseOverride(pose)`（传 `null` 解除固定朝向），以及读取当前角色动作列表的 `stage.motions.clips`。即时部位互动挂在 `stage.bio` 上，例如 `stage.bio.triggerHeadPat()` 触发摸头或 `stage.bio.triggerTailWag()` 触发摆尾。

## 开发与验证

舞台入口在根目录的 `index.html`、`style.css` 与 `app.js`，角色配置和分层 PNG 位于 `characters/`，渲染、物理、动作与追踪逻辑在 `engine/`，测试页与离线检查工具收纳在 `rig/`。

以下工具仅在完整源码中提供。启动 `8772` 本机服务后，可打开 [表情与视线回归](http://127.0.0.1:8772/rig/review.html)、[全动作边界检查](http://127.0.0.1:8772/rig/motion.html)（[竖屏机位](http://127.0.0.1:8772/rig/motion.html?portrait=1) 与 [Astra 服装检查](http://127.0.0.1:8772/rig/motion.html?outfit=astra)）以及 [白龙原画与实机对照](http://127.0.0.1:8772/rig/dragon.html)。自动校验需要 Node.js 22.12 或更高版本，仅跑测试无需下载原画，素材重建步骤见 [rig/README.md](../rig/README.md)。

```bash
npm --prefix rig ci
npm --prefix rig test
node rig/check-lips.cjs
```

## 署名、许可与声明

本项目为社区 AI 拟人同人形象的非商业二次创作，上游来源如下。

- **AI 娘设计与立绘** — **[ZipZipPipe（胖次狐）](https://space.bilibili.com/4168597)**（[Bilibili](https://space.bilibili.com/4168597) / [Pixiv](https://www.pixiv.net/users/18604994)），作品《[AI娘化](https://www.pixiv.net/artworks/148186519)》、《[大AI和小AI们](https://www.bilibili.com/video/BV1tE9XBbErS/)》与《[GPT-6 Astra](https://www.bilibili.com/opus/1244428286878023718)》。关于大肥鱼形象，见[作者非商用声明](https://www.bilibili.com/opus/1247156596114456581)。
- [上善无形](https://www.bilibili.com/opus/1231977657712771073) 创作了鲸鱼娘，ZipZipPipe（胖次狐）将她改编为 [DeepSeek 娘](https://www.bilibili.com/video/BV1tE9XBbErS/)。分享或改编这一角色时，请保留两位作者的署名。
- **三视图、表情与服饰设定板** — **[lmy414/ai-chan-sheets](https://github.com/lmy414/ai-chan-sheets)**（CC BY-NC-SA 4.0），六位角色对应条目为 [10 · Gemini 娘](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/10_Gemini%E5%A8%98)、[03 · DeepSeek 娘](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/03_DeepSeek%E5%A8%98_%E9%B2%B8%E9%B1%BC%E5%A8%98)、[02 · GPT 娘](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/02_GPT%E5%A8%98_%E7%99%BD%E9%BE%99%E5%A8%98)、[05 · 通义千问娘](https://github.com/lmy414/ai-chan-sheets/tree/main/%E8%AE%BE%E5%AE%9A%E5%9B%BE/05_%E9%80%9A%E4%B9%89%E5%8D%83%E9%97%AE%E5%A8%98_Qwen)、[01 · 智谱 GLM 娘](https://github.com/lmy414/ai-chan-sheets/tree/4a294d719f95c16ddb17a86fc8ec89d861864890/%E8%AE%BE%E5%AE%9A%E5%9B%BE/01_%E6%99%BA%E8%B0%B1GLM%E5%A8%98_%E9%98%94%E8%80%B3%E7%8B%90%E5%A8%98) 与 [06 · Kimi 娘](https://github.com/lmy414/ai-chan-sheets/tree/4a294d719f95c16ddb17a86fc8ec89d861864890/%E8%AE%BE%E5%AE%9A%E5%9B%BE/06_Kimi%E5%A8%98_Moonshot)。

本仓库代码、角色数据与分层贴图整体依据 **[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)** 国际许可协议发布（见 [LICENSE](../LICENSE) 与[法律条文全文](https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode)）。可自由共享与改编，须保留对上述原作者、lmy414/ai-chan-sheets 与本项目的署名、附带许可链接并注明改动（BY），不得用于商业目的（NC），且公开分发的衍生作品须采用相同协议（SA）。

原始角色设计权利归各自作者所有，本许可不取代原作者权利，也不授予任何第三方商标许可。全部角色均为非官方社区同人创作，与对应企业无关，未获其背书或赞助。Google、Gemini、DeepSeek、OpenAI、ChatGPT、Alibaba、通义千问（Qwen）、智谱 GLM、Moonshot Kimi 及相关商标归各自权利人所有。
