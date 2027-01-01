# 参与 PJD

[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [提交反馈](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new/choose)

## 使用者

[搜索已有反馈](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues?q=is%3Aissue)时，试试出错阶段或按钮名，例如「更换目录」「任务暂停」。如果已经有人提出同样的问题，可以补充版本和不同之处，或点 👍 表示也有需要。

### 选择表单

| 我想… | 从哪里开始 |
| --- | --- |
| [报告故障](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=01-bug.yml) | 写下版本、上次操作和出错阶段。遇到 403 或 429 请先停止，无需再次触发。 |
| [建议新功能](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=02-feature.yml) | 描述一个使用场景，以及希望 PJD 替你完成的步骤。 |
| [询问使用方法](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=03-help.yml) | 告诉我们你想做什么，卡在哪一步。 |
| [反馈界面体验](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new?template=04-ui.yml) | 指出页面、按钮或看不懂的提示，截图可选。 |

### 反馈示例

> **标题**　[Bug] 选择目录后，下载按钮仍为灰色  
> **环境**　PJD x.y.z，桌面 Chrome，Windows，浏览器下载  
> **操作**　勾选 1 部示例作品，选择文件夹，允许写入。  
> **看到的结果**　页面已显示目录名，下载按钮仍不可用。  
> **预期**　可以开始下载。

以上仅为写法示例。若站点要求验证或限制访问，请停止并记录已有提示。

**内容公开可见。** 请使用示例名称，裁掉截图里的地址栏、头像、目录和封面。不要分享账号、Cookie、令牌、原始日志、网络抓包、作品内容或服务的 `data` 文件。不要把未公开的安全问题细节贴在公开 Issue 中。

## 文档和代码贡献

1. 先核对[支持范围](README.md#支持范围)。较大的改动建议先开一个 Issue 说明使用场景。
2. 从 `main` 新建分支，每个 Pull Request 聚焦一个改动。使用离线示例数据，不提交用户文件、私钥或打包产物。
3. 按[离线验证说明](README.md#开发与离线验证)运行与改动相关的测试。在 Pull Request 中写明动机、验证方式和未测试的部分。界面变更可以附脱敏的前后对比。
4. 如改变安装、权限或下载方式，请同步用户须知和语言版说明。编辑下载区域时请保留 `## 下载安装包` 与 `## 界面截图` 两个标题，[自动同步流程](.github/workflows/readme-downloads.yml)会用它们定位直链。

## English

[Search existing issues](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues?q=is%3Aissue) or [choose a feedback form](https://github.com/mojiezhenlinana/Powerful-JM-Downloader/issues/new/choose). English is welcome. Include the affected step, environment and observed result. Stop on access restrictions. Never post private data or copyrighted pages. For a pull request, describe the change and the offline tests you ran.
