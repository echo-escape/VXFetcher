微信公众号竞品文章 Markdown 导出插件 - Vibe Coding 开发规范
一、 项目概述
产品形态：Chrome 浏览器扩展程序 (基于 Manifest V3)。

核心目标：在微信公众号后台（mp.weixin.qq.com），拦截用户正常浏览操作时产生的竞品文章列表数据，并提供单篇文章或批量提取正文内容，清洗格式后导出为包含可用图片的 Markdown 文件。

安全红线：严禁使用代码主动发起批量高频 API 请求。必须采用“被动监听（劫持 XHR）”方案，完全依赖用户的真实鼠标滚动/翻页操作来触发数据加载，以此规避微信后台的严厉封号风控。

二、 核心技术栈
基础框架：Chrome Extension Manifest V3、Vanilla JavaScript (ES6+)、HTML/CSS。

核心依赖：Turndown.js (及其 GFM 插件，用于 HTML 转 Markdown)。

三、 架构设计与模块指引 (AI Prompting 重点)
1. 网络拦截模块 (inject.js)
任务说明：Content Script 运行在隔离环境，无法直接读取页面的 XHR 响应。必须通过动态创建 <script> 标签将其注入到宿主页面 (Main World) 中。

功能要求：

重写/劫持 window.XMLHttpRequest。

拦截 URL 中包含 appmsg?action=list_ex 的网络请求。

在请求 load 完成后，解析 responseText 中的 JSON 数据（提取 app_msg_list）。

使用 window.postMessage 将提取到的干净数据发送给 Content Script。

2. 交互与中转模块 (content.js)
任务说明：作为宿主页面和 Background Service Worker 之间的桥梁，并负责 DOM 操作。

功能要求：

监听 window.addEventListener('message', ...) 接收 inject.js 发来的文章列表数据。

UI 注入：在公众号后台页面（例如“查找其他公众号”的弹窗侧边或顶部）无侵入地注入一个悬浮控制面板。包含：检测到的文章列表展示、单篇“导出 Markdown”按钮、批量导出按钮。

单页解析逻辑：当触发导出时，若需请求单篇文章详情，提取 #js_content 节点的 HTML 树。

3. 数据清洗与格式化模块 (parser.js 或合并于 content.js)
任务说明：处理微信极其复杂的富文本 DOM，将其净化为标准的 Markdown。

功能要求 (极其关键)：

图片还原：遍历所有 <img> 标签，读取 data-src 属性的值，并将其赋值给 src 属性，移除空白占位图。

冗余清除：remove() 掉所有的 <style>, <script>, <iframe >, 以及类名为 .js_sub_scene 等与正文无关的隐藏/扫码节点。

Markdown 转换：实例化 TurndownService。必须配置自定义规则 (addRule)：针对微信的代码块（通常多行 span 嵌套）和复杂的块级元素进行降级处理，保留纯文本或标准换行，防止解析出满屏的 HTML 标签。

4. 突破防盗链与导出模块 (background.js & export.js)
任务说明：解决微信图片的防盗链问题，并触发本地文件下载。

功能要求：

图片防盗链规避方案：通过 Background Service Worker 发起带有特定 Referer (或置空 Referer) 的 fetch 请求获取图片 Blob 数据。

Base64 替换：将获取到的图片转化为 Base64 编码，直接硬编码替换回 Markdown 字符串中的图片链接位置。（或选择进阶方案：将 Markdown 与图片一起打包为 .zip 下载，需引入 JSZip）。

触发下载：使用 chrome.downloads.download 或生成 Blob URL 触发浏览器的原生下载动作，文件命名规则为：发布日期_文章标题.md。

四、 Vibe Coding 给 AI 的硬性约束条件 (Constraints)
绝对禁止在后台使用 setInterval 或 for 循环自动调用微信的 cgi-bin/appmsg 接口翻页。所有列表数据的增加，必须且只能来源于用户手动在页面上操作加载后的网络拦截。

权限声明 (Manifest)：仅申请 activeTab, scripting, downloads, 以及必要的 host_permissions (*://[mp.weixin.qq.com/](https://mp.weixin.qq.com/)*, *://*.mmbiz.qpic.cn/*)，遵循最小权限原则。

容错处理：必须考虑到 DOM 节点不存在的情况。微信文章排版多样，若找不到 #js_content 或解析失败，需提供友好的 Console log 或 UI 提示，不可导致整个插件崩溃。

代码风格：保持模块化。UI 渲染代码、DOM 解析代码、网络拦截代码必须解耦，方便后期随着微信后台更新进行独立维护