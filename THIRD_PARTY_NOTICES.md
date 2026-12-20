# Third-party notices / 第三方许可见

Ren'Py StageLab 的**原创代码与原创演示素材**以 [LICENSE](LICENSE)（MIT）发布。
本仓库的 Web 编辑器在运行时使用以下第三方开源组件；它们仍适用各自的许可证。
构建产物（`dist/` / GitHub Pages）中的版本与传递依赖由 `package-lock.json` 固定。
版本号以 `package-lock.json` 为准；下表列出直接依赖及其许可证。

## 运行时依赖（浏览器端打包）

| 组件 | 许可证 | 版权 / 维护者 |
|---|---|---|
| `react` | MIT | Copyright (c) Facebook, Inc. and its affiliates. |
| `react-dom` | MIT | Copyright (c) Facebook, Inc. and its affiliates. |
| `zustand` | MIT | Copyright (c) 2019 Paul Henschel |
| `clsx` | MIT | Copyright (c) Luke Edwards |
| `jszip` | MIT（双许可 MIT / GPL-3.0-or-later，本项目按 MIT 使用） | Copyright (c) 2009-2016 Stuart Knightley, David Duponchel, Franz Buchinger, António Afonso |
| `lucide-react` | ISC | Lucide Contributors 2022；部分图标来自 Feather（Cole Bemis，MIT） |
| `@codemirror/commands`、`@codemirror/language`、`@codemirror/search`、`@codemirror/state`、`@codemirror/view` | MIT | Copyright (C) 2018-2021 Marijn Haverbeke and others |
| `@lezer/highlight` | MIT | Copyright (C) 2018 Marijn Haverbeke and others |
| `idb-keyval` | Apache-2.0 | Copyright 2016, Jake Archibald |

上述组件自身的传递依赖同样以 MIT / ISC / BSD / Apache-2.0 等宽松许可证发布；完整列表可用 `npm ls --all` 查看，打包后的许可证信息以其各自的 `LICENSE` 文件为准。构建产物如向第三方分发，请同时保留本文件与 `LICENSE`。

## 开发 / 构建依赖（不进入浏览器运行时产品）

| 组件 | 许可证 |
|---|---|
| `typescript`、`playwright-core` | Apache-2.0 |
| `vite`、`vitest`、`@vitejs/plugin-react` | MIT |
| `@types/react`、`@types/react-dom` | MIT |

这些工具仅在开发、测试与构建阶段使用，不随静态站点发布；它们各自的依赖同样适用其许可证。

## 演示素材与字体

- 演示工程的背景 / 立绘 / UI 图标 / BGM / 音效由本仓库 `scripts/gen_*.py` **程序化原创生成**（见 README「演示素材与脚本再生成」），未包含第三方受版权保护的图片、音乐或录音。
- 「墨稿」PWA 图标由项目内脚本生成；界面字体使用操作系统自带字体（`Segoe UI`、`PingFang SC`、`Microsoft YaHei`、`Noto Sans/Serif SC` 等），产品界面不随仓库分发字体文件。
- **E2E 测试字体夹具**：`tests/fixtures/e2e-adv-sans.otf` 与 `tests/fixtures/e2e-nvl-serif.otf` 是 [Noto Sans SC](https://github.com/notofonts/noto-cjk) / [Noto Serif SC](https://github.com/notofonts/noto-cjk) 的小型子集，仅用于字体上传 / 预览 / 生成脚本的自动化测试；按 **SIL Open Font License 1.1** 分发，许可全文见 [tests/fixtures/OFL-NotoCJK.txt](tests/fixtures/OFL-NotoCJK.txt)。它们不是 StageLab 的运行时字体，也不会自动加入用户导出的 Ren'Py 工程。
- 编辑器界面中的 Lucide 图标按上文 `lucide-react` 的 ISC / MIT 条款使用。
- 注意：本仓库不包含 Ren'Py SDK、Steamworks SDK 或 Steam 客户端；由 StageLab 导出的 Ren'Py 工程与用户创作内容不因此改变归属，仍由用户自行决定其许可。

## 许可证全文

### MIT License（适用于上表 MIT 组件）

```text
MIT License

Copyright notices for the MIT-licensed components are listed in the table above.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### ISC License（`lucide-react`）

```text
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

### Apache License 2.0（`idb-keyval` 等）

以下为 Apache License 2.0 标准条款文本；适用于 `idb-keyval`（Copyright 2016, Jake Archibald）及开发依赖中的 Apache-2.0 组件。

```text
Apache License

Version 2.0, January 2004

http://www.apache.org/licenses/ 

TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

1. Definitions.

"License" shall mean the terms and conditions for use, reproduction, and distribution as defined by Sections 1 through 9 of this document.

"Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the License.

"Legal Entity" shall mean the union of the acting entity and all other entities that control, are controlled by, or are under common control with that entity. For the purposes of this definition, "control" means (i) the power, direct or indirect, to cause the direction or management of such entity, whether by contract or otherwise, or (ii) ownership of fifty percent (50%) or more of the outstanding shares, or (iii) beneficial ownership of such entity.

"You" (or "Your") shall mean an individual or Legal Entity exercising permissions granted by this License.

"Source" form shall mean the preferred form for making modifications, including but not limited to software source code, documentation source, and configuration files.

"Object" form shall mean any form resulting from mechanical transformation or translation of a Source form, including but not limited to compiled object code, generated documentation, and conversions to other media types.

"Work" shall mean the work of authorship, whether in Source or Object form, made available under the License, as indicated by a copyright notice that is included in or attached to the work (an example is provided in the Appendix below).

"Derivative Works" shall mean any work, whether in Source or Object form, that is based on (or derived from) the Work and for which the editorial revisions, annotations, elaborations, or other modifications represent, as a whole, an original work of authorship. For the purposes of this License, Derivative Works shall not include works that remain separable from, or merely link (or bind by name) to the interfaces of, the Work and Derivative Works thereof.

"Contribution" shall mean any work of authorship, including the original version of the Work and any modifications or additions to that Work or Derivative Works thereof, that is intentionally submitted to Licensor for inclusion in the Work by the copyright owner or by an individual or Legal Entity authorized to submit on behalf of the copyright owner. For the purposes of this definition, "submitted" means any form of electronic, verbal, or written communication sent to the Licensor or its representatives, including but not limited to communication on electronic mailing lists, source code control systems, and issue tracking systems that are managed by, or on behalf of, the Licensor for the purpose of discussing and improving the Work, but excluding communication that is conspicuously marked or otherwise designated in writing by the copyright owner as "Not a Contribution."

"Contributor" shall mean Licensor and any individual or Legal Entity on behalf of whom a Contribution has been received by Licensor and subsequently incorporated within the Work.

2. Grant of Copyright License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare Derivative Works of, publicly display, publicly perform, sublicense, and distribute the Work and such Derivative Works in Source or Object form.

3. Grant of Patent License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable (except as stated in this section) patent license to make, have made, use, offer to sell, sell, import, and otherwise transfer the Work, where such license applies only to those patent claims licensable by such Contributor that are necessarily infringed by their Contribution(s) alone or by combination of their Contribution(s) with the Work to which such Contribution(s) was submitted. If You institute patent litigation against any entity (including a cross-claim or counterclaim in a lawsuit) alleging that the Work or a Contribution incorporated within the Work constitutes direct or contributory patent infringement, then any patent licenses granted to You under this License for that Work shall terminate as of the date such litigation is filed.

4. Redistribution. You may reproduce and distribute copies of the Work or Derivative Works thereof in any medium, with or without modifications, and in Source or Object form, provided that You meet the following conditions:

You must give any other recipients of the Work or Derivative Works a copy of this License; and

You must cause any modified files to carry prominent notices stating that You changed the files; and

You must retain, in the Source form of any Derivative Works that You distribute, all copyright, patent, trademark, and attribution notices from the Source form of the Work, excluding those notices that do not pertain to any part of the Derivative Works; and

If the Work includes a "NOTICE" text file as part of its distribution, then any Derivative Works that You distribute must include a readable copy of the attribution notices contained within such NOTICE file, excluding those notices that do not pertain to any part of the Derivative Works, in at least one of the following places: within a NOTICE text file distributed as part of the Derivative Works; within the Source form or documentation, if provided along with the Derivative Works; or, within a display generated by the Derivative Works, if and wherever such third-party notices normally appear. The contents of the NOTICE file are for informational purposes only and do not modify the License. You may add Your own attribution notices within Derivative Works that You distribute, alongside or as an addendum to the NOTICE text from the Work, provided that such additional attribution notices cannot be construed as modifying the License. You may add Your own copyright statement to Your modifications and may provide additional or different license terms and conditions for use, reproduction, or distribution of Your modifications, or for any such Derivative Works as a whole, provided Your use, reproduction, and distribution of the Work otherwise complies with the conditions stated in this License.

5. Submission of Contributions. Unless You explicitly state otherwise, any Contribution intentionally submitted for inclusion in the Work by You to the Licensor shall be under the terms and conditions of this License, without any additional terms or conditions. Notwithstanding the above, nothing herein shall supersede or modify the terms of any separate license agreement you may have executed with Licensor regarding such Contributions.

6. Trademarks. This License does not grant permission to use the trade names, trademarks, service marks, or product names of the Licensor, except as required for reasonable and customary use in describing the origin of the Work and reproducing the content of the NOTICE file.

7. Disclaimer of Warranty. Unless required by applicable law or agreed to in writing, Licensor provides the Work (and each Contributor provides its Contributions) on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied, including, without limitation, any warranties or conditions of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A PARTICULAR PURPOSE. You are solely responsible for determining the appropriateness of using or redistributing the Work and assume any risks associated with Your exercise of permissions under this License.

8. Limitation of Liability. In no event and under no legal theory, whether in tort (including negligence), contract, or otherwise, unless required by applicable law (such as deliberate and grossly negligent acts) or agreed to in writing, shall any Contributor be liable to You for damages, including any direct, indirect, special, incidental, or consequential damages of any character arising as a result of this License or out of the use or inability to use the Work (including but not limited to damages for loss of goodwill, work stoppage, computer failure or malfunction, or any and all other commercial damages or losses), even if such Contributor has been advised of the possibility of such damages.

9. Accepting Warranty or Additional Liability. While redistributing the Work or Derivative Works thereof, You may choose to offer, and charge a fee for, acceptance of support, warranty, indemnity, or other liability obligations and/or rights consistent with this License. However, in accepting such obligations, You may act only on Your own behalf and on Your sole responsibility, not on behalf of any other Contributor, and only if You agree to indemnify, defend, and hold each Contributor harmless for any liability incurred by, or claims asserted against, such Contributor by reason of your accepting any such warranty or additional liability.

END OF TERMS AND CONDITIONS
```
