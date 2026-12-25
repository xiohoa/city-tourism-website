# 城市文旅介绍网站

以安徽阜阳十二景为例，湖光塔影里，慢看一座城（站内品牌「颍上风华」）。一个用纯 Java 17 写的城市文旅景点信息管理系统：游客端浏览、搜索、看详情、评论、收藏、点赞、听讲解、放背景音乐，管理员有后台，本地还有控制台菜单，三端共用同一套数据。

![Java 17](https://img.shields.io/badge/Java-17-orange) ![Maven](https://img.shields.io/badge/Maven-3.8%2B-blue) ![零第三方运行依赖](https://img.shields.io/badge/%E8%BF%90%E8%A1%8C%E4%BE%9D%E8%B5%96-%E9%9B%B6-green) ![License](https://img.shields.io/badge/License-MIT%20(%E4%BB%A3%E7%A0%81)-lightgrey)

## 这是什么

这是面向对象程序设计课程的综合项目，做成了一个可以直接打开用的文旅网站，而不是只有控制台的作业：

- **游客端**：12 个阜阳景点（园林、生态、古桥古塔、历史古迹、人文场馆、红色旅游六类），首页轮播、精选、搜索筛选、景点详情、路线/文化/美食、评论与楼中楼回复、收藏、点赞、旅行计划、个人中心。
- **声音**：每个景点有语音讲解，页面有背景音乐开关，进详情可播放讲解并跟随进度。
- **管理员后台**：浅色 SaaS 风格，景点/评论/用户/内容管理，数据看板，增删改查都真实落盘。
- **控制台**：Java 控制台菜单与网站共用同一个 `SpotManager`，改一处三端同步。
- **面向对象设计**：抽象类 `Spot` + 6 个子类（`GardenSpot`、`EcoSpot`、`BridgeTowerSpot`、`HeritageSpot`、`VenueSpot`、`RedSite`），`Commentable` 接口，封装/继承/多态在代码里真实使用，不是摆设。

界面是液态玻璃（Liquid Glass）风格：真实照片首屏、悬浮玻璃导航、Bento 精选卡片、深色模式、⌘K 命令面板、手机扫码同 Wi-Fi 访问。第三方库（Three.js、ECharts 等）全部本地打包，断网也能跑。

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | Java 17、JDK 内置 `HttpServer`、Maven、JSON 文件持久化、PBKDF2 密码哈希 |
| 前端 | HTML / CSS / JavaScript（原生）、液态玻璃样式、Three.js、ECharts、本地字体 |
| 数据 | 本地 `data/` 目录 JSON 文件，无需 MySQL/Redis/Node |

零第三方运行依赖：不用装数据库，不用 `npm install`，有 JDK 17 就能跑。

## 快速开始

环境：JDK 17 或更高（可选 Maven 3.8+，IDEA 打开即可）。

首次运行前，先自己设置管理员/演示账号的初始密码（公开仓库不内置明文密码）：

```bash
# macOS / Linux
export FUYANG_DEMO_PASSWORD='你自己设的密码'
# Windows PowerShell
$env:FUYANG_DEMO_PASSWORD='你自己设的密码'
```

然后运行：

```bash
git clone https://github.com/xiohoa/city-tourism-website.git
cd city-tourism-website
mvn package
java -jar target/FuyangTourismSystem.jar
```

也可以在 IDEA 里打开项目，直接运行 `com.fuyang.tourism.Main`；Windows 用户可双击 `启动系统.bat`（需先在系统环境变量里设好上面的密码）。

启动后打开：

- 游客端：http://localhost:8080
- 管理后台：http://localhost:8080/admin （管理员账号 `admin`，密码为你上面设置的值；登录页 `/admin-login`）

端口默认 8080，被占用会自动顺延到 8081、8082……，控制台会打印实际端口和局域网地址（手机同 Wi-Fi 扫码可访问）。也可用 `--port=9090` 指定端口，`--no-browser` 不自动开浏览器，`--no-console` 只跑 Web 服务。

> 没设置 `FUYANG_DEMO_PASSWORD` 就首次运行时，演示账号密码会随机生成、无法登录后台。补救：设置环境变量后删除项目下的 `data/` 目录，重新启动即可重新初始化。

## 演示数据说明

首次启动自动生成演示种子数据：12 个景点、每景点 320 条演示评价 + 110 条回复（共 3840 评论 / 1320 回复）、200 个演示用户，带收藏/点赞/足迹/旅行计划。**这些评论和用户都是程序生成的演示数据，不是真实游客评价**，只为让页面和看板看起来像真实平台。景点名称与介绍按阜阳真实景点整理，票价/开放时间等信息请以景区官方公布为准。

图片为网络公开图片整理（来源逐张记录在 `docs/图片来源.md`，含真实照片与概念示意的标注），仅供学习演示；**商用或公开发布前请自行取得图片授权或替换为自有图片**。讲解音频为合成语音，背景音乐为本地合成。

## 项目结构

```text
city-tourism-website/
├── pom.xml                     # Maven 配置（Java 17，零运行依赖）
├── config.example.properties   # 可选配置示例（地图/天气 Key，不填自动降级）
├── 启动系统.bat                 # Windows 一键启动
├── docs/                       # 图片来源、第三方库、讲解稿说明
└── src/main/
    ├── java/com/fuyang/tourism/
    │   ├── Main.java           # 程序入口（启动 Web 服务 + 控制台）
    │   ├── ConsoleMenu.java    # 控制台菜单
    │   ├── model/              # Spot 抽象类与 6 个子类、Comment、User 等
    │   ├── service/            # SpotManager 业务核心、FileManager 持久化、密码哈希
    │   └── server/             # WebServer（内置 HttpServer + REST 接口）
    └── resources/static/       # 前端页面、样式、脚本、图片、音频、本地库与字体
```

运行后生成的 `data/`（JSON 数据）和 `target/`（编译产物）不进仓库，见 `.gitignore`。

## 可选配置

复制 `config.example.properties` 为 `config.properties` 后可填写高德地图 Key、天气接口等；不填则地图/天气自动降级隐藏，不影响其他功能。**不要把填了真实 Key 的 `config.properties` 提交到公开仓库**（已在 `.gitignore` 中忽略）。

## 贡献

欢迎提 Issue 和 Pull Request：修 bug、补景点资料、优化界面都可以。提 PR 前请先在本地跑通 `mvn package` 并启动验证游客端与后台都能打开；涉及演示数据的改动请保持「演示数据」标注，不要把生成内容写成真实评价。

## 许可证与声明

代码以 MIT 许可证开源（见 `LICENSE`）。仓库内的图片、音频等素材不随代码授权，仅供学习演示，商用需另行取得授权。本项目为学习作品，与阜阳市文旅部门及各景区无隶属或合作关系，景点信息以官方公布为准。
