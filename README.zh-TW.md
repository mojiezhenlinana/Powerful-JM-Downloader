# Powerful JM Downloader (PJD)

[简体中文](README.md) · **繁體中文** · [English](README.en.md) · **[專案網站](https://mojiezhenlinana.github.io/Powerful-JM-Downloader/?lang=zh-TW)**

PJD 是桌面版 Chrome 的非官方擴充功能，支援管理 JMComic（`18comic.vip`）的收藏。將滑鼠移到封面即可翻頁預覽，勾選多部作品後，每部會分別儲存為一個 ZIP，多章作品會依章節建立資料夾。

**[下載最新正式版](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/latest)** · [圖文安裝教學](README.md#下载安装教程) · [提供意見](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new/choose) · [MIT 授權](LICENSE)

![離線示範，從預覽、勾選、命名到查看下載進度](docs/demo.gif)

*擴充功能介面使用簡體中文。以下保留畫面中的按鈕原文，方便對照。動圖使用虛構範例與模擬進度。*

## 選擇下載方式

| | 瀏覽器下載 | Windows 本機服務 |
| --- | --- | --- |
| 需要安裝 | 桌面版 Chrome 116 以上及擴充功能 | 另裝服務套件與 Python 3.12 |
| 下載期間 | 保持 Chrome 執行 | 清單交接完成後可關閉 Chrome |
| 中斷後 | 未完成的作品須從頭下載 | 檢查已存頁面，僅補下載缺漏或損壞的頁面 |

初次使用建議先試一部，保留低頻模式及自動保護暫停。兩種模式的下載位置分開設定，無法交互續傳。

## 安裝與使用

1. 開啟[最新正式版](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/latest)，在 **Assets** 下載檔名以 `-Chrome.zip` 結尾的壓縮檔。解壓縮到固定位置。
2. 在 Chrome 網址列輸入 `chrome://extensions/`，開啟「開發人員模式」，點「載入未封裝項目」，選取直接包含 `manifest.json` 的 `PJD` 資料夾。安裝後請保留該資料夾。
3. 重新開啟「我的最愛」，勾選封面左上角的方框，點右上角 **PJD**，再點 **选择目录并下载 →**。將滑鼠停在封面上可用滾輪翻頁，按 Esc 退出。
4. 在「已选择」點 **＋ 选择文件夹** 並允許寫入。核對檔名後點 **浏览器下载**，在 **浏览器任务** 查看進度。使用單一分頁模式時，請保留專用分頁。

[安裝圖解](docs/guide/chrome.png) · [勾選收藏](docs/guide/select.png) · [瀏覽器下載](docs/guide/browser.png)

### Windows 本機服務（選用）

安裝 Python 3.12 後，從[同一個正式版](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/releases/latest)下載檔名以 `-Windows.zip` 結尾的壓縮檔，解壓縮到個人可寫入的固定資料夾。執行 `PJD-Service/Setup.cmd`。首次安裝需連網取得 Pillow 與 lxml，並為目前使用者註冊本機通訊元件。隨附的 Windows 執行檔未經程式碼簽署。GitHub 自動產生的原始碼壓縮檔不含編譯好的元件與安裝指令檔。

開啟 **本地任务**，如尚未連線，點 **启动并连接** 並允許本機通訊。先點 **更换目录**，再點 **提交已选**。準備清單時保留管理器和專用分頁，等到顯示「后台下载中，可关闭 Chrome」再退出瀏覽器。若要續傳，點 **按页继续**。點「清理本批」會刪除未完成的續傳資料。

[安裝服務](docs/guide/service.png) · [連線](docs/guide/connect.png) · [提交工作](docs/guide/submit.png)

## 限制與隱私

- 不支援行動裝置、Firefox、Safari 或其他鏡像站。本機服務僅支援 Windows。瀏覽器模式每部作品的 ZIP 須小於 4 GiB。
- 請只儲存有權存取及保存的作品，並遵守網站規定。遇到登入要求、驗證、401、403 或 429 時請停止操作。PJD 不提供繞過存取限制的功能。
- 預覽會發送請求，也可能留下閱讀紀錄。使用 Chrome 登入狀態時，擴充功能會將目錄、章節與圖片網址清單交給本機服務，不會複製 Chrome 的 Cookie。服務會獨立取得圖片，瀏覽器能開啟的作品仍可能無法下載。

## 提供意見

[回報問題](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=01-bug.yml) · [功能建議](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=02-feature.yml) · [使用求助](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=03-help.yml) · [介面意見](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=04-ui.yml)

可直接使用繁體中文。先[搜尋已有討論](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues?q=is%3Aissue)，如有相同情況，可在原帖補充。內容公開可見，請移除帳號、路徑、完整網址、Cookie、作品內容及原始紀錄。
