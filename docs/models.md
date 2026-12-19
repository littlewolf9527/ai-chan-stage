# 模型下载与安装

[返回合照](../README.md) · [English](models.en.md) · [六人使用说明 PDF](AI-Chan-VTS-Guide.pdf) · [SHA-256 清单](SHA256SUMS.txt)

## 下载清单

在仓库的 **Releases → Assets** 按下表文件名选包。只想在浏览器里玩，选 [`AI-Chan-Web.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/AI-Chan-Web.zip)（290.5 MiB），见[网页版说明](web.md)。GitHub 自动生成的源码压缩包包含网页源码和美术分层。VTS 和 Cubism 分开下载。

| 角色与按键说明 | VTS 运行包 | Cubism 工程 |
| --- | --- | --- |
| [奈奈 Gemini](vts/Gemini.md) | v21 · [`Gemini-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Gemini-VTS.zip)<br>60.9 MiB | v20 · [`Gemini-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Gemini-Cubism.zip)<br>120.5 MiB |
| [鲸鱼 DeepSeek](vts/DeepSeek.md) | v15 · [`DeepSeek-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/DeepSeek-VTS.zip)<br>77.1 MiB | v14 · [`DeepSeek-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/DeepSeek-Cubism.zip)<br>155.5 MiB |
| [白龙 GPT](vts/GPT.md) | v21 · [`GPT-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GPT-VTS.zip)<br>141.2 MiB | v20 · [`GPT-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GPT-Cubism.zip)<br>288.9 MiB |
| [千问 Qwen](vts/Qwen.md) | v11 · [`Qwen-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Qwen-VTS.zip)<br>83.3 MiB | v10 · [`Qwen-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Qwen-Cubism.zip)<br>166.7 MiB |
| [小狐狸 GLM](vts/GLM.md) | v30 · [`GLM-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GLM-VTS.zip)<br>62.2 MiB | v29 · [`GLM-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GLM-Cubism.zip)<br>120.5 MiB |
| [Kimi (WIP)](vts/Kimi.md) | v10 · [`Kimi-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Kimi-VTS.zip)<br>70.0 MiB | v9 · [`Kimi-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Kimi-Cubism.zip)<br>150.4 MiB |

## VTS

1. 解压一个 `*-VTS.zip`。在 VTube Studio 打开模型文件夹，把里面与角色同名的**完整文件夹**放入 `Live2DModels`。以白龙为例，检查 `Live2DModels/GPT/GPT.model3.json`。控制台、说明与许可留在解压目录。
2. 选择模型，点舞台。按 `1`–`8` 切换表情。原生表情可叠加，再按一次取消。切换动作前等上一段收尾，连续触发可能中断或跳过动作。
3. 想要单选表情时，开启 VTS 插件 API，用浏览器打开同包内的 `角色名-controls.html`，连接本机 `127.0.0.1:8001`。核对授权名称为 AI-Chan Local Console。开启后台热键时，建议直接点控制台按钮，避免按键触发两次。
4. iPhone 面捕先让手机与电脑两端的 VTS 建立连接，再面向镜头校准。轻轻横移，观察肩线与重心。上身跟随脸部数据，手指和手臂由预设动作驱动。各角色说明中有 USB 配对和校准步骤。
5. 更新前退出 VTS，将旧角色文件夹移出扫描目录并备份，避免同时加载两个相同 ID。自定义的键位和参数也请先保存。

## Cubism

在[下载清单](#下载清单)中选择并解压对应的 `*-Cubism.zip`，用 Live2D Cubism Editor 打开 `.cmo3` 副本。最新一轮只改了 VTS 跟随与按键，继续沿用表中上一版的绑定。要保留原有演出，还需要 VTS 包中的 `.motion3.json`、`.exp3.json`、物理与追踪配置。

工程由 [PSD2Live](https://github.com/tsunehimatoi/psd2live) 导出，已用该工具回读。尚未逐个验证官方编辑器的打开、保存、再打开流程。修改后请在副本上检查贴图图集、眼睑边缘、物理与动作。包内不含编辑器、SDK、PSD2Live 历史工程或自动转换工具。

## 当前范围

六位各有八种表情。VTS 共 99 个热键入口，包含 44 个单次动作。上一轮使用模拟输入检查跟随，没有逐位做真人面捕复测。Kimi 仍为 WIP，朝画面右转时右脸边缘的发丝遮挡有待微调。

下载后可在解压前用 `shasum -a 256 GLM-VTS.zip` 或 PowerShell 的 `Get-FileHash GLM-VTS.zip` 核对下载文件。请参阅[署名与非商业许可](../LICENSE)。
