# Models and installation

[Back to the cast](../README.en.md) · [简体中文](models.md) · [Illustrated PDF in Chinese](AI-Chan-VTS-Guide.pdf) · [SHA-256 checksums](SHA256SUMS.txt)

## Downloads

Choose a file under **Releases → Assets** by name. For the browser alone, use [`AI-Chan-Web.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/AI-Chan-Web.zip) (290.5 MiB) and the [web instructions](web.en.md). The GitHub source archive contains the web code and layered art. VTS and Cubism downloads are separate.

| Character and Chinese manual | VTS runtime | Cubism project |
| --- | --- | --- |
| [Gemini](vts/Gemini.md) | v21 · [`Gemini-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Gemini-VTS.zip)<br>60.9 MiB | v20 · [`Gemini-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Gemini-Cubism.zip)<br>120.5 MiB |
| [DeepSeek](vts/DeepSeek.md) | v15 · [`DeepSeek-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/DeepSeek-VTS.zip)<br>77.1 MiB | v14 · [`DeepSeek-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/DeepSeek-Cubism.zip)<br>155.5 MiB |
| [GPT](vts/GPT.md) | v21 · [`GPT-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GPT-VTS.zip)<br>141.2 MiB | v20 · [`GPT-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GPT-Cubism.zip)<br>288.9 MiB |
| [Qwen](vts/Qwen.md) | v11 · [`Qwen-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Qwen-VTS.zip)<br>83.3 MiB | v10 · [`Qwen-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Qwen-Cubism.zip)<br>166.7 MiB |
| [GLM](vts/GLM.md) | v30 · [`GLM-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GLM-VTS.zip)<br>62.2 MiB | v29 · [`GLM-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/GLM-Cubism.zip)<br>120.5 MiB |
| [Kimi (WIP)](vts/Kimi.md) | v10 · [`Kimi-VTS.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Kimi-VTS.zip)<br>70.0 MiB | v9 · [`Kimi-Cubism.zip`](https://github.com/littlewolf9527/ai-chan-stage/releases/download/v1.0.0/Kimi-Cubism.zip)<br>150.4 MiB |

## VTS

1. Extract one `*-VTS.zip` and move the entire character folder into VTube Studio’s `Live2DModels` directory. For GPT, check for `Live2DModels/GPT/GPT.model3.json`. Keep the console, license and manuals in the extracted folder.
2. Select the model, click the stage and use the number row `1`–`8`. Native expressions can stack. Press the same key again to clear one. Let each motion finish before starting another.
3. To switch expressions directly, enable the plugin API and open the matching `*-controls.html` locally. Connect to `127.0.0.1:8001` and verify the name AI-Chan Local Console. Click buttons in the console if background hotkeys would fire twice.
4. For iPhone tracking, connect both VTS apps and calibrate facing the camera. Try shifting from side to side. Upper body motion follows face data. Arms and fingers use preset animation.
5. Before updating, quit VTS and back up your model and custom settings outside the scanned folder to avoid duplicate IDs.

| Character | Try these VTS keys |
| --- | --- |
| Gemini | `F` hair, `G` ears, `R` twin stars |
| DeepSeek | `F` fins, `W` tail splash, `R` bubbles |
| GPT | `F` outfit, `G` inertia, `Q` wings |
| Qwen | `Q` bow, `W` sleeves |
| GLM | `F` hold book, `D` bells, `R` peek |
| Kimi (WIP) | `A` music note, `S` head pat |

## Cubism

Extract the matching `*-Cubism.zip` from [Downloads](#downloads) and open a copy of the `.cmo3` in Live2D Cubism Editor. The latest VTS update changed tracking and shortcuts, retaining the earlier rig listed in the table. Keep the VTS download for motion clips, expression files, physics and tracking settings.

These models were exported and read back using [PSD2Live](https://github.com/tsunehimatoi/psd2live). Saving and reopening every model in Cubism Editor remains unverified. Check the atlas, eyelids, physics and animation on a copy. No editor, SDK, PSD2Live revision history or automatic conversion pipeline is included.

## Coverage

Each character has eight expressions. The six profiles include 99 hotkey entries covering 44 one-shot motions plus expressions and toggles. The last tracking pass used simulated inputs. Individual live camera retests are pending. Kimi’s hair can cover the edge of her cheek when she turns toward screen right.

Before unzipping, compare the published checksum with `shasum -a 256 GLM-VTS.zip` or `Get-FileHash GLM-VTS.zip` in PowerShell. See [credits and non-commercial terms](../LICENSE).
