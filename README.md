# Powerful JM Downloader (PJD)

**桌面 Chrome 116+ · MIT**　[最新正式版](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/latest) · [快速安装](#快速安装) · **[使用教程](#使用教程)** · [界面截图](#界面截图) · [支持范围](#支持范围) · [许可证](LICENSE)

在 `18comic.vip` 的「我的最爱」勾选作品，预览文件名并选择保存目录。PJD 将每部作品保存为一个 ZIP，多章作品按章节分文件夹。

## 下载安装包

| [v2.0.10](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/tag/v2.0.10) | 适用场景 |
| --- | --- |
| **[下载 Chrome 扩展 ZIP](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/download/v2.0.10/PJD-2.0.10-Chrome.zip)** | 首次安装选这个。浏览器下载只需扩展，无需 Python。 |
| **[下载 Windows 本地服务 ZIP](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/download/v2.0.10/PJD-Service-2.0.10-Windows.zip)** | 可选。配合扩展使用，支持按页续传和退出 Chrome 后继续下载。需 Python 3.12。 |

[签名 CRX](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/download/v2.0.10/PJD-2.0.10.crx) · [SHA-256 校验文件](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/download/v2.0.10/SHA256SUMS.txt) · [所有版本](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases)

如果 Chrome 限制直接安装 CRX，请使用上面的扩展 ZIP。GitHub 自动生成的 `Source code` 源码包不含 Windows 服务的预编译组件和 `Setup.cmd`。

## 快速安装

### 1. 安装 Chrome 扩展

1. 解压 [Chrome 扩展 ZIP](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/download/v2.0.10/PJD-2.0.10-Chrome.zip) 到固定目录，保留解压后的文件夹。
2. 在桌面 Chrome 打开 `chrome://extensions/`，开启「开发者模式」，点击「加载已解压的扩展程序」。
3. 选中包含 `manifest.json` 的 **`PJD`** 文件夹。
4. 重新打开收藏页。只使用浏览器下载时，可直接跳到[使用教程](#使用教程)。

### 2. 安装 Windows 本地服务（可选）

1. 安装 Windows 版 Python 3.12，建议同时安装 Python 启动器。
2. 解压 [Windows 本地服务 ZIP](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/download/v2.0.10/PJD-Service-2.0.10-Windows.zip) 到当前用户独享、可写的固定目录。进入 **`PJD-Service`** 文件夹，双击 **`Setup.cmd`**。首次安装需联网获取 Pillow 和 lxml，脚本会为当前用户注册本机通信组件。
3. 安装完成后，在 PJD 管理器中打开「本地任务」。若尚未连接，点击「启动并连接」并允许与本机应用通信。服务按需启动，可选择全部成功后自动退出。

服务包内的 `PJDHost.exe` 由[公开源码](PJD-Service/PJDHost.cs)编译，未做 Windows 代码签名。升级前请完成或暂停任务，保留 `data` 和成品目录。若提示已有其他安装位置，请先按[本地服务说明](PJD-Service/README.txt)核对注册路径。

## 使用教程

### 1. 在收藏页勾选作品

打开「我的最爱」，在作品封面左上角打勾。请只选择有权保存的作品。将鼠标停在封面上即可预览，用滚轮翻页，移开鼠标或按 `Esc` 退出。

点击右上角的 **PJD**，核对「已选」数量，再点 **选择目录并下载 →** 打开管理器。此时还可以调整选项。

### 2. 选择一种下载方式

**浏览器下载（[图 1](#界面截图)）**　首次使用建议先试 1 部。

1. 在「已选择」中核对作品，点击右侧「＋ 选择文件夹」，允许写入。
2. 确认文件名预览，保留「智能省空间」和「低频模式」，点击右下角的 **浏览器下载**。
3. 切换到「浏览器任务」查看进度。下载期间保持 Chrome 运行。
**本地下载（[图 2](#界面截图)）**　支持按页续传，需先[安装 Windows 本地服务](#快速安装)。

1. 点击「本地任务」，首次连接时按提示允许通信。
2. 用「更换目录」单独设置保存位置，再点 **提交已选**。
3. 准备清单时保留管理器和专用页。等到显示 **「后台下载中，可关闭 Chrome」** 再退出浏览器。

### 3. 找到下载结果

显示「已完成」后，打开所选目录。每部作品对应一个 ZIP，单章图片直接放在压缩包内，多章按章节分文件夹。若本地任务中断，点 **按页继续** 核对并补齐缺页。「清理本批」会删除未完成的断点。

## 界面截图

点击图片可查看原图。图中作品和路径均为离线示例。

| 图 1　下载管理器 | 图 2　本地任务 |
| --- | --- |
| [![已选择页左侧是作品清单，右侧是保存目录、命名预览和浏览器下载按钮](https://github.com/user-attachments/assets/ac2bf7fd-f619-49c4-ac69-bcf33386e5ee)](https://github.com/user-attachments/assets/ac2bf7fd-f619-49c4-ac69-bcf33386e5ee) | [![本地任务页上方是后台运行状态和总进度，下方是每部作品的页数和剩余时间](https://github.com/user-attachments/assets/c5f1821c-c412-4621-ac13-e7c27fbaa16f)](https://github.com/user-attachments/assets/c5f1821c-c412-4621-ac13-e7c27fbaa16f) |
| **看右侧的「预览」**。图中选择了「按作者创建文件夹」，第一部作品会保存在 `白川/[白川] 云端邮局 (群岛纪事).zip`。 | **看左侧的「完成 2 / 6」**。6 部中已有 2 部完成，第 3 部已下载 16 / 40 页。上方的 2 分 27 秒是整批预计剩余时间，35 秒是第 3 部的预计剩余时间。 |

## 选择下载方式

| 功能 | 浏览器下载 | 本地下载（推荐批量使用） |
| --- | --- | --- |
| 额外组件 | 无 | Windows 本机通信组件和 Python 服务 |
| 下载过程中 | 保持 Chrome 运行，单标签模式还要保留专用页 | 使用 Chrome 准备清单时保留管理器和专用页，显示“后台下载中”后可退出 Chrome |
| 中断恢复 | 从未完成作品的开头重下 | 校验已保存的页，只补缺失或损坏的页 |
| 并发 | 常规模式最多 10 部，单标签模式固定 1 部 | 最多 10 部，使用 Chrome 准备清单时依次读取，一批最多提交 500 部 |
| 保存位置 | 在浏览器中选择目录并授权写入 | 在“本地任务”里独立选择目录 |
| 适用场景 | 少量下载，或不想安装服务 | 大批量任务、多章节作品、需要续传 |

浏览器下载时，可选择「单标签批量下载」，用一个可见的专用页依次处理作品。

默认启用低频模式，每次下载 1 部。多章节作品仍按 1 部计算。并发上限不代表推荐速度，建议保留低频模式和自动保护暂停。两种模式不能互相接续断点。

## 支持范围

| 状态 | 项目 | 说明 |
| --- | --- | --- |
| 支持 | 桌面 Chrome | Manifest V3 声明最低 Chrome 116，主要使用环境为 Windows 桌面 Chrome |
| 支持 | 收藏与预览 | 收藏勾选、读取收藏分页、选择与反选。首页及匹配的作品列表支持鼠标悬停预览、滚轮翻页，可关闭预览 |
| 支持 | ZIP 和图片 | 单章图片放在 ZIP 根目录，多章按章节建目录。智能省空间、WebP、JPG、PNG 四档 |
| 支持 | 命名与分类 | 自定义字段，统一目录、按作者分类或每部独立目录。可按历史记录跳过已下载作品 |
| 支持 | 进度与任务 | 单部和整批剩余时间估算、暂停、继续、失败提示、手动重试和下载历史 |
| 有条件支持 | 关闭前确认 | 仅在关闭会中断任务时请求确认。专用页若出现“启用关页确认”，请点击一次。Chrome 可能对未交互的页面跳过弹窗，强制退出也无法拦截 |
| 未验证 | 其他桌面浏览器和系统 | 未对 Edge、其他 Chromium 浏览器或 macOS、Linux 的浏览器模式作兼容性承诺 |
| 不支持 | 移动端和其他浏览器 | 无 Android、iOS、触屏专用界面，也未提供 Firefox、Safari 版本。独立服务仅适用于 Windows |
| 不支持 | 其他站点或镜像入口 | 扩展仅匹配 `https://18comic.vip/` 下的指定页面，不是通用网页下载器 |
| 不支持 | 浏览器模式按页续传、超大 ZIP | 浏览器模式使用 ZIP32，单部须小于 4 GiB。按页续传需使用本地模式 |
| 不支持 | 自动绕过访问限制 | 不提供绕过登录、验证码、访问拒绝或限流的功能。网页可阅读不保证独立服务能读取图片 |

## 文件命名

默认模板为 `[{author}] {title} ({series})`。例如 `[示例作者] 夏日手记 (示例系列).zip`。缺少原作时会省略对应空括号。

| 可用字段 | 内容 |
| --- | --- |
| `{id}`、`{number}`、`{index}`、`{date}` | 带 JM 的编号、纯数字编号、队列序号、日期 |
| `{author}`、`{title}`、`{series}`、`{raw}` | 作者、正文标题、原作、网站完整标题 |
| `{circle}`、`{event}`、`{group}`、`{language}`、`{tags}` | 社团、展会、汉化组、语言、其他标签 |

字段按常见标题格式推断。遇到特殊标点或多重括号时请核对预览，必要时使用 `{raw}`。网站详情页与收藏列表提供的信息可能不同。

## 使用须知与隐私

- 这是非官方工具。仅在拥有访问和保存权限时使用，并遵守站点规则。MIT 许可证只覆盖本项目代码与随附项目文件，不授予任何第三方作品的权利。
- 预览和下载会产生请求、流量及可能的阅读记录。遇到 401、403、429、登录或验证提示时请停止并确认权限。不要反复提交。
- 2.0.10 增加防误关确认。提交和准备清单时保留管理器。专用标签页可切到后台，请勿刷新或关闭。自动切换章节和正常完成关页时会解除本扩展的确认。浏览器单标签任务成功后只关闭仍由本批控制的专用页。
- Chrome 管理站点登录状态。启用会话读取后，扩展将作品信息、章节与图片地址清单交给本地服务，不将 Chrome Cookie 复制给服务。服务独立读取图片，不监听网络端口。
- 扩展使用 `storage` 保存设置和记录，使用 `offscreen` 处理浏览器后台任务。只有选用本地服务才需授予 `nativeMessaging`。扩展清单内的公钥用于稳定扩展 ID，修改它会影响本机组件配对。
- 本机服务的 `data` 中含队列、路径、历史和未完成页。清理本批会删除未完成断点。提交问题时请删除账号、完整链接、目录、Cookie 和个人记录，不要上传作品内容。

## 开发与离线验证

### 从源码安装

[下载源码 ZIP](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/archive/refs/heads/main.zip) 或克隆仓库。[PJD](PJD) 文件夹可直接加载为扩展。若要自行编译 [Windows 本地服务](PJD-Service)，请准备 Windows 版 Python 3.12、Python 启动器和 .NET Framework 4.x 的 C# 编译器。以下命令在仓库根目录的命令提示符（`cmd.exe`）中执行。

```bat
cd PJD-Service
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
Build.cmd
Install.cmd
```

- `Build.cmd` 从 [PJDHost.cs](PJD-Service/PJDHost.cs) 编译本机通信组件。仓库不包含预编译的 EXE。
- `Install.cmd` 将 `com.pjd.local` 注册到当前用户的 Chrome 本机通信设置。若发现其他安装位置，脚本会停止。移动目录前请先退出服务并按[卸载说明](PJD-Service/README.txt)核对注册路径。

### 离线测试

[tests](tests) 仅使用模拟页面和合成数据。以下命令从仓库根目录运行，JavaScript 测试使用 Node.js 24，Python 测试使用上面创建的环境。

```bat
node tests\tab_test.cjs
node tests\notice.cjs
node tests\protect.cjs
PJD-Service\.venv\Scripts\python.exe -B tests\catalog_test.py
PJD-Service\.venv\Scripts\python.exe -B tests\denials.py
```

离线测试覆盖标签页交接、误关保护、取消、拒绝访问和续传。网站结构和资源权限变化可能影响实际使用。反馈问题时请提供 PJD 版本、浏览器版本、下载模式和脱敏后的失败阶段。
