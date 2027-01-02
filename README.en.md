# Powerful JM Downloader (PJD)

[简体中文](README.md) · [繁體中文](README.zh-TW.md) · **English** · **[Website](https://mojiezhenlinana.github.io/Powerful-JM-Downloader/?lang=en)**

An unofficial desktop Chrome extension for managing JMComic favorites on `18comic.vip`. Hover to preview pages, select multiple works and save each as a ZIP. Multi-chapter works get one folder per chapter.

**[Download the latest release](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/latest)** · [Illustrated guide](README.md#下载安装教程) · [Send feedback](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new/choose) · [MIT license](LICENSE)

![Offline demo of hover previews, selection, naming and the local queue](docs/demo.gif)

*The interface is in Simplified Chinese. The animation uses fictional examples and simulated progress.*

## Choose a download mode

| | Browser | Windows service |
| --- | --- | --- |
| Install | Desktop Chrome 116+ and the extension | Extension, service package and Python 3.12 |
| While downloading | Keep Chrome running | After handoff, Chrome may close |
| After interruption | Restart incomplete works | Verify saved pages and resume missing ones |

Start with one work. Keep low-frequency mode and automatic protection enabled. The two modes have separate output directories and cannot share partial downloads.

## Install and use

1. Open [Releases](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/latest). Under **Assets**, download the ZIP ending in `-Chrome.zip` and extract it to a permanent folder.
2. Open `chrome://extensions/`, enable **Developer mode** and select **Load unpacked**. Choose the `PJD` folder containing `manifest.json`. Keep that folder in place.
3. Reopen your favorites. Check the top-left corner of a cover, click **PJD** and select **选择目录并下载 →**. To preview a work, hover over its cover and use the wheel. Press Esc to exit.
4. In **已选择**, click **＋ 选择文件夹** and allow writing. Check the filename preview and choose **浏览器下载**. Follow progress under **浏览器任务**. If you use single-tab mode, leave its dedicated tab open.

[Chrome installation](docs/guide/chrome.png) · [Selecting works](docs/guide/select.png) · [Browser downloads](docs/guide/browser.png)

### Optional Windows service

Install Python 3.12. From the [same release](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/latest), extract the ZIP ending in `-Windows.zip` to a private, writable folder. Run `PJD-Service/Setup.cmd`. First-time setup downloads Pillow and lxml, then registers the native host for the current user. The bundled Windows executable is unsigned. GitHub's source archives omit the compiled host and setup script.

Open **本地任务**. If needed, click **启动并连接** and allow native messaging. Choose the local folder with **更换目录** and click **提交已选**. Keep the manager and any dedicated tab open until **后台下载中，可关闭 Chrome** appears. To resume, use **按页继续**. **清理本批** deletes unfinished checkpoints.

[Setup](docs/guide/service.png) · [Connect](docs/guide/connect.png) · [Submit](docs/guide/submit.png)

## Limits and privacy

- Mobile, Firefox, Safari and mirror domains are unsupported. The standalone service is Windows-only. Browser ZIP archives must be smaller than 4 GiB per work.
- Save only material you have permission to access and keep. Respect site rules. Stop on login prompts, verification challenges, HTTP 401, 403 or 429. PJD does not bypass access restrictions.
- Previews generate requests and may affect reading history. With Chrome session mode, Chrome prepares the catalog and page URLs. The service receives the manifest without Chrome cookies and fetches images separately. Browser access does not guarantee service access.

## Feedback

[Bug report](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=01-bug.yml) · [Feature request](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=02-feature.yml) · [Help](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=03-help.yml) · [UI feedback](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=04-ui.yml)

English is welcome. [Search existing issues](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues?q=is%3Aissue) first. Everything you post is public. Remove account details, paths, URLs, cookies, media and raw logs. [Contribution guide](CONTRIBUTING.md#english)
