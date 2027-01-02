const languages = {
  "zh-CN": {
    "features": "功能特性",
    "guide": "安装指南",
    "log": "更新日志",
    "feedback": "用户反馈",
    "stable": "正式版",
    "summary": "在 JMComic 收藏页悬停预览，勾选多部作品后，每部单独打包成 ZIP。",
    "extension": "下载 Chrome 扩展",
    "service": "Windows 本地服务",
    "optional": "本地服务可选",
    "mit": "MIT 开源",
    "watch": "观看演示",
    "preview": "悬停预览",
    "previewText": "鼠标停在封面上，滚动滚轮即可翻页。",
    "batch": "批量下载",
    "batchText": "勾选多部作品，每部独立打包，按章节分目录。",
    "naming": "自定义命名",
    "namingText": "自由组合作者、标题和 JM 编号，保存前预览路径。",
    "resume": "按页续传",
    "resumeText": "Windows 本地服务校验已存页面，只补缺失或损坏的页。",
    "chromeMode": "Chrome 扩展",
    "windowsMode": "Windows 服务",
    "manual": "完整图文教程",
    "all": "所有版本",
    "search": "搜索已有反馈",
    "bug": "报告故障",
    "feature": "功能建议",
    "help": "使用求助",
    "ui": "界面反馈",
    "private": "GitHub 反馈会公开显示。提交前请隐去账号、路径、链接、Cookie 和作品内容。",
    "legal": "非官方开源项目，仅支持 18comic.vip 指定页面。仅保存获授权内容，遇到访问限制请停止操作。",
    "chromeInfo": "只用浏览器下载，安装扩展即可。支持桌面 Chrome 116 及以上版本，暂不支持手机。",
    "windowsInfo": "可选组件，需先安装扩展和 Python 3.12。服务首次安装需联网，Windows 本机组件未做代码签名。",
    "chrome": [
      [
        "解压并加载扩展",
        "把扩展 ZIP 解压到固定目录。打开 chrome://extensions/，开启「开发者模式」，点击「加载已解压的扩展程序」，选中含 manifest.json 的 PJD 文件夹。",
        "chrome"
      ],
      [
        "在收藏页勾选作品",
        "重新打开「我的最爱」，勾选封面左上角的方框。点击右上角 PJD，选择「选择目录并下载」进入管理器。",
        "select"
      ],
      [
        "确认保存位置并下载",
        "点击「选择文件夹」并授权写入。确认命名预览后，点击「浏览器下载」。下载期间请保持 Chrome 运行。",
        "browser"
      ]
    ],
    "windows": [
      [
        "安装本地服务",
        "将服务 ZIP 解压到个人可写的固定目录，双击 PJD-Service 文件夹中的 Setup.cmd，等待显示 Done。",
        "service"
      ],
      [
        "连接下载管理器",
        "打开 PJD 管理器，选择「本地任务」。点击「启动并连接」，按提示允许与本机应用通信。",
        "connect"
      ],
      [
        "提交并确认交接",
        "点击「更换目录」并「提交已选」。保留管理器和专用页，看到「后台下载中，可关闭 Chrome」后再退出。中断后可点「按页继续」。",
        "submit"
      ]
    ],
    "copy": "复制扩展管理页地址",
    "copied": "已复制，请粘贴到 Chrome 地址栏",
    "offline": "离线示例，进度为模拟数据。关闭窗口可停止播放。",
    "check": "到 GitHub 核对最新版本 ↗",
    "source": "来自 GitHub Releases ↗",
    "more": "查看发布说明",
    "initial": "增加防误关确认。提交任务或准备清单时，请保留管理器和专用页。若专用页显示「启用关页确认」，请点击一次。Chrome 可能跳过未交互页面的确认框。",
    "zoom": "放大截图",
    "download": "前往发布页下载",
    "heading": "JMComic 收藏管理与批量下载",
    "gallery": "作品选展",
    "hint": "点击封面查看书目，左右切换",
    "prev": "上一张封面",
    "next": "下一张封面",
    "close": "关闭",
    "titles": [
      "勇者再次启程",
      "我心里危险的东西 · 外传",
      "DRAWING"
    ],
    "tagline": "先翻几页，再批量下载",
    "notice": "封面版权归各权利人所有，不适用本项目的 MIT 许可。",
    "genre": [
      "冒险",
      "恋爱喜剧",
      "异世界"
    ],
    "left": "滚动滚轮翻页！",
    "right": "每部一个 ZIP！",
    "edition": "日版书影",
    "volumes": [
      "第 1 卷",
      "第 1 卷",
      "第 19 卷"
    ],
    "catalog": "书影来源"
  },
  "zh-TW": {
    "features": "功能特色",
    "guide": "安裝指南",
    "log": "更新紀錄",
    "feedback": "意見回饋",
    "stable": "正式版",
    "summary": "在 JMComic 收藏頁懸停預覽，勾選多部作品後，每部獨立打包成 ZIP。",
    "extension": "下載 Chrome 擴充功能",
    "service": "Windows 本機服務",
    "optional": "本機服務選用",
    "mit": "MIT 開源",
    "watch": "觀看示範",
    "preview": "滑鼠預覽",
    "previewText": "將滑鼠停在封面上，用滾輪即可翻頁。",
    "batch": "批次下載",
    "batchText": "勾選多部作品，各自打包並依章節建立資料夾。",
    "naming": "自訂檔名",
    "namingText": "自由組合作者、標題和 JM 編號，儲存前先預覽路徑。",
    "resume": "逐頁續傳",
    "resumeText": "Windows 本機服務檢查已存頁面，只補齊缺少或損壞的頁面。",
    "chromeMode": "Chrome 擴充功能",
    "windowsMode": "Windows 服務",
    "manual": "完整圖文教學",
    "all": "所有版本",
    "search": "搜尋已有討論",
    "bug": "回報問題",
    "feature": "功能建議",
    "help": "使用求助",
    "ui": "介面意見",
    "private": "GitHub 意見會公開顯示。請先隱去帳號、路徑、連結、Cookie 及作品內容。",
    "legal": "非官方開源專案，僅支援 18comic.vip 指定頁面。請只儲存已獲授權的內容，遇到存取限制時請停止操作。",
    "chromeInfo": "使用瀏覽器下載只需擴充功能。支援桌面版 Chrome 116 以上版本，暫不支援手機。介面為簡體中文。",
    "windowsInfo": "選用元件。請先安裝擴充功能和 Python 3.12。首次安裝需連網，Windows 元件未經程式碼簽署。",
    "chrome": [
      [
        "解壓縮並載入擴充功能",
        "將擴充功能 ZIP 解壓縮到固定位置。開啟 chrome://extensions/，啟用「開發人員模式」，點選「載入未封裝項目」，選取含 manifest.json 的 PJD 資料夾。",
        "chrome"
      ],
      [
        "在收藏頁勾選作品",
        "重新開啟「我的最愛」，勾選封面左上角的方框，點右上角的 PJD，再點「选择目录并下载」。",
        "select"
      ],
      [
        "確認儲存位置並下載",
        "點「选择文件夹」並允許寫入，核對檔名後點「浏览器下载」。請保持 Chrome 執行。",
        "browser"
      ]
    ],
    "windows": [
      [
        "安裝本機服務",
        "將服務 ZIP 解壓縮到個人可寫入的固定資料夾，執行 PJD-Service 裡的 Setup.cmd，等待顯示 Done。",
        "service"
      ],
      [
        "連線至下載管理器",
        "在管理器中開啟「本地任务」，點「启动并连接」並允許本機通訊。",
        "connect"
      ],
      [
        "提交並確認交接",
        "點「更换目录」及「提交已选」。保留管理器和專用分頁，直到顯示「后台下载中，可关闭 Chrome」。中斷後點「按页继续」。",
        "submit"
      ]
    ],
    "copy": "複製擴充功能管理頁網址",
    "copied": "已複製，請貼到 Chrome 網址列",
    "offline": "離線範例，進度為模擬資料。關閉視窗即可停止播放。",
    "check": "前往 GitHub 確認最新版本 ↗",
    "source": "來自 GitHub Releases ↗",
    "more": "查看版本說明",
    "initial": "新增防誤關確認。提交或準備清單時，請保留管理器和專用分頁。若出現「启用关页确认」請點一下。Chrome 可能略過未互動頁面的確認視窗。",
    "zoom": "放大截圖",
    "download": "前往發行頁下載",
    "heading": "JMComic 收藏管理與批次下載",
    "gallery": "作品選展",
    "hint": "點選封面查看書目，左右切換",
    "prev": "上一張封面",
    "next": "下一張封面",
    "close": "關閉",
    "titles": [
      "勇者再次啟程",
      "我內心的糟糕念頭 · 外傳",
      "DRAWING"
    ],
    "tagline": "先翻幾頁，再批次下載",
    "notice": "封面版權歸各權利人所有，不適用本專案的 MIT 授權。",
    "genre": [
      "冒險",
      "戀愛喜劇",
      "異世界"
    ],
    "left": "滾動滾輪翻頁！",
    "right": "每部一個 ZIP！",
    "edition": "日版書影",
    "volumes": [
      "第 1 卷",
      "第 1 卷",
      "第 19 卷"
    ],
    "catalog": "書影來源"
  },
  "en": {
    "features": "Features",
    "guide": "Installation",
    "log": "Changelog",
    "feedback": "Feedback",
    "stable": "Stable",
    "summary": "Preview pages in your JMComic favorites, then save your picks in one batch. Each title gets its own ZIP.",
    "extension": "Get Chrome extension",
    "service": "Windows service",
    "optional": "Optional service",
    "mit": "MIT license",
    "watch": "Watch demo",
    "preview": "Hover previews",
    "previewText": "Hover over a cover and scroll to turn the pages.",
    "batch": "Batch downloads",
    "batchText": "Get one ZIP per work, with a folder for each chapter.",
    "naming": "Custom filenames",
    "namingText": "Combine artist, title and JM ID. Check the path before saving.",
    "resume": "Page-level resume",
    "resumeText": "The Windows service checks saved pages and fetches only missing or damaged ones.",
    "chromeMode": "Chrome extension",
    "windowsMode": "Windows service",
    "manual": "Full guide",
    "all": "All releases",
    "search": "Search issues",
    "bug": "Report a bug",
    "feature": "Request a feature",
    "help": "Get help",
    "ui": "UI feedback",
    "private": "GitHub issues are public. Remove accounts, paths, links, cookies and media before posting.",
    "legal": "Unofficial project for supported pages on 18comic.vip. Save only authorized content. Stop if access is restricted.",
    "chromeInfo": "For browser downloads, all you need is the extension and desktop Chrome 116+. The extension UI is in Simplified Chinese. Mobile is unsupported.",
    "windowsInfo": "Optional. Install the extension and Python 3.12 first. Initial setup needs internet access. The Windows host is unsigned.",
    "chrome": [
      [
        "Load the extension",
        "Extract the ZIP to a permanent folder. Open chrome://extensions/, enable Developer mode, click Load unpacked and select the PJD folder containing manifest.json.",
        "chrome"
      ],
      [
        "Select your favorites",
        "Reopen Favorites. Check the top-left box on a cover, click PJD in the upper right and select “选择目录并下载”.",
        "select"
      ],
      [
        "Choose a folder and start",
        "Click “选择文件夹” and allow writing. Review the filename, then select “浏览器下载”. Keep Chrome running until the download finishes.",
        "browser"
      ]
    ],
    "windows": [
      [
        "Install the service",
        "Extract the service ZIP to a private, writable folder. Run Setup.cmd in PJD-Service and wait for Done.",
        "service"
      ],
      [
        "Connect to the manager",
        "Open “本地任务” in PJD. Click “启动并连接” if needed, then allow native messaging.",
        "connect"
      ],
      [
        "Submit your selection",
        "Choose a folder with “更换目录” and click “提交已选”. Keep the manager and dedicated tab open until “后台下载中，可关闭 Chrome” appears. Use “按页继续” to resume.",
        "submit"
      ]
    ],
    "copy": "Copy extensions URL",
    "copied": "Copied. Paste in Chrome’s address bar.",
    "offline": "Offline demonstration with simulated progress. Close to stop playback.",
    "check": "Check latest release on GitHub ↗",
    "source": "From GitHub Releases ↗",
    "more": "View release notes",
    "initial": "Added close warnings while submitting jobs or preparing a manifest. Keep the manager and dedicated tab open. Click “启用关页确认” if shown. Chrome may skip prompts for tabs with no user interaction.",
    "zoom": "Enlarge screenshot",
    "download": "Download from Releases",
    "heading": "JMComic favorites and batch downloads",
    "gallery": "Manga showcase",
    "hint": "Select a book for details. Swipe or use the arrows.",
    "prev": "Previous cover",
    "next": "Next cover",
    "close": "Close",
    "titles": [
      "Albus Changes the World",
      "The Dangers in My Heart · Spin-off",
      "DRAWING"
    ],
    "tagline": "Flip through. Pick your favorites.",
    "notice": "Cover art belongs to its respective owners and is excluded from the project’s MIT license.",
    "genre": [
      "Adventure",
      "Romantic comedy",
      "Isekai"
    ],
    "left": "Hover to peek!",
    "right": "One ZIP per title!",
    "edition": "Japanese editions",
    "volumes": [
      "Vol. 1",
      "Vol. 1",
      "Vol. 19"
    ],
    "catalog": "Cover source"
  }
};
