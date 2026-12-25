<div align="center">

<img src="src/main/resources/static/favicon.svg" width="96" alt="城市文旅介绍网站图标" />

# 城市文旅介绍网站

**以安徽阜阳十二景为例的文旅景点信息管理系统 · 湖光塔影里，慢看一座城**

基于 Java 17 与原生前端构建 · 游客端 / 管理后台 / 控制台三端共用一套数据 · 液态玻璃界面 · 景点语音讲解与背景音乐

![Java](https://img.shields.io/badge/Java-17-orange?style=flat-square) ![Maven](https://img.shields.io/badge/Maven-3.8%2B-blue?style=flat-square) ![依赖](https://img.shields.io/badge/%E8%BF%90%E8%A1%8C%E4%BE%9D%E8%B5%96-%E9%9B%B6%E7%AC%AC%E4%B8%89%E6%96%B9-green?style=flat-square) ![License](https://img.shields.io/badge/License-MIT%20(%E4%BB%A3%E7%A0%81)-lightgrey?style=flat-square)

</div>

---

## 简介

**城市文旅介绍网站**（站内品牌「颍上风华」）是一套可以直接打开使用的文旅景点信息管理系统，面向对象程序设计课程综合项目。游客端浏览、搜索、看详情、评论、收藏、点赞、听讲解、放背景音乐；管理员有浅色 SaaS 风格后台；本地还有 Java 控制台菜单，三端共用同一个 `SpotManager`，改一处处处同步。

**无需数据库、无需 Node、无需联网装依赖**，有 JDK 17 就能跑：后端用 JDK 内置 `HttpServer`，数据落本地 JSON 文件，前端第三方库（Three.js、ECharts 等）全部本地打包，断网也能完整演示。

---

## 核心功能

| 模块 | 能力说明 |
| --- | --- |
| **游客端** | 12 个阜阳景点（园林、生态、古桥古塔、历史古迹、人文场馆、红色旅游六类），首页真实照片轮播、悬浮玻璃导航、Bento 精选卡片、搜索筛选、景点详情、路线 / 文化 / 美食、⌘K 命令面板、深色模式 |
| **互动** | 评论与楼中楼回复、好中差评、收藏、点赞、旅行计划、个人中心，卡片 / 详情 / 评价页 / 看板数字口径一致 |
| **声音** | 每景点一段语音讲解（详情页播放、进度跟随），页面背景音乐开关与音量，讲解时音乐自动压低 |
| **管理后台** | 景点 / 评论 / 用户 / 内容管理与数据看板，增删改查真实落盘，后台会话登录，密码 PBKDF2 哈希存储 |
| **控制台** | Java 控制台菜单与网站共用业务核心，增删改查、按类筛选、搜索、评论演示，适合答辩现场演示 |
| **面向对象设计** | 抽象类 `Spot` + 6 个子类（`GardenSpot`、`EcoSpot`、`BridgeTowerSpot`、`HeritageSpot`、`VenueSpot`、`RedSite`），`Commentable` 接口，封装 / 继承 / 多态在代码里真实使用 |
| **局域网访问** | 启动打印局域网地址，手机同 Wi-Fi 扫码即可打开游客端 |

---

## 与其他同类作业的差异

课程文旅系统常见三类做法：**纯控制台菜单**、**Spring Boot + MySQL 全家桶**、与本项目的**零依赖单机三端**。三者在部署成本、演示效果与答辩可讲性上区别明显：

| 对比维度 | 本项目（零依赖三端） | 纯控制台作业 | Spring Boot + MySQL |
| --- | --- | --- | --- |
| **运行前置** | 仅 JDK 17，**无需数据库、无需装依赖、断网可跑** | 仅 JDK | 需 MySQL、Maven 联网拉依赖、改配置 |
| **游客可见界面** | 真实照片首屏、液态玻璃、讲解与音乐，接近商业旅行产品 | 无界面，只有菜单文字 | 取决于前端投入，常见模板后台风 |
| **数据持久化** | 本地 JSON 文件，删 `data/` 即重置演示数据 | 常为内存或文本文件 | 数据库表，迁移与备份更重 |
| **答辩演示** | 游客端 / 后台 / 控制台同数据现场联动 | 只能演示菜单增删改查 | 演示前要先保证数据库与服务都起得来 |
| **主要局限** | 单机文件存储，不适合多实例高并发；图片为学习演示素材 | 无法体现 Web 与交互能力 | 环境搭建成本高，离线教室易翻车 |

---

## 环境兼容性

| 环境 | 支持状态 | 说明 |
| --- | --- | --- |
| **JDK 17+** | 必需 | 后端与控制台运行环境，IDEA 自带 JBR 亦可 |
| **Maven 3.8+** | 可选 | 打包用；不用 Maven 时在 IDEA 直接运行 `Main` 即可 |
| **Windows / macOS / Linux** | 支持 | Windows 可双击 `启动系统.bat`，其余系统用命令行或 IDEA |
| **浏览器** | 现代浏览器 | Chrome / Edge / Safari 近年版本，液态玻璃与 WebGL 效果最佳 |
| **手机** | 同 Wi-Fi 访问 | 扫启动时打印的局域网地址二维码 |

> 地图与天气为可选配置：复制 `config.example.properties` 为 `config.properties` 填入自己的 Key 后启用，不填自动降级隐藏，不影响其他功能。**不要把填了真实 Key 的 `config.properties` 提交到公开仓库**（已在 `.gitignore` 中忽略）。

---

## 获取与使用方式

1. 克隆仓库：`git clone https://github.com/xiohoa/city-tourism-website.git`
2. 首次运行前设置管理员 / 演示账号初始密码（公开仓库不内置明文密码）：

   ```bash
   # macOS / Linux
   export FUYANG_DEMO_PASSWORD='你自己设的密码'
   # Windows PowerShell
   $env:FUYANG_DEMO_PASSWORD='你自己设的密码'
   ```

3. 启动（任选一种）：IDEA 打开项目运行 `com.fuyang.tourism.Main`；或 `mvn package` 后 `java -jar target/FuyangTourismSystem.jar`；Windows 双击 `启动系统.bat`（需先在系统环境变量里设好上面的密码）。
4. 浏览器打开游客端 http://localhost:8080 ，管理后台 http://localhost:8080/admin （管理员账号 `admin`，密码为第 2 步设置的值）。

> 端口默认 8080，被占用会自动顺延到 8081、8082……，控制台会打印实际端口与局域网地址。可用 `--port=9090` 指定端口，`--no-browser` 不自动开浏览器，`--no-console` 只跑 Web 服务。

---

## 从源码构建

### 环境要求

- JDK 17 或更高
- Maven 3.8+（可选，仅打包需要）

项目零第三方运行依赖，无需先装数据库或执行 `npm install`。

### 1. 编译打包

```bash
mvn package
```

### 2. 运行

```bash
java -jar target/FuyangTourismSystem.jar
```

### 3. 项目结构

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

---

## 常见问题

**1. 启动时端口被占用怎么办？**

程序会自动顺延到 8081、8082……并在控制台打印实际端口，照打印的地址打开即可；也可以用 `--port=9090` 固定端口。

**2. 管理员密码是什么？忘了怎么办？**

公开仓库不内置明文密码。首次运行前用环境变量 `FUYANG_DEMO_PASSWORD` 自己设置，管理员账号 `admin` 的密码就是它。没设置就首次运行时演示账号密码随机生成、无法登录后台；补救方法是设置环境变量后删除项目下的 `data/` 目录，重新启动重新初始化。

**3. 评论和用户是真实的吗？**

不是。首次启动自动生成演示种子数据：12 个景点、每景点 320 条演示评价 + 110 条回复（共 3840 评论 / 1320 回复）、200 个演示用户，带收藏 / 点赞 / 足迹 / 旅行计划。**这些都是程序生成的演示数据，不是真实游客评价**，只为让页面和看板像真实平台。景点名称与介绍按阜阳真实景点整理，票价 / 开放时间请以景区官方公布为准。

**4. 图片能商用吗？**

不能直接商用。图片为网络公开图片整理（来源逐张记录在 `docs/图片来源.md`，含真实照片与概念示意的标注），仅供学习演示；商用或公开发布前请自行取得授权或替换为自有图片。讲解音频为合成语音，背景音乐为本地合成。

**5. 没有 Maven 能跑吗？**

能。IDEA 打开项目直接运行 `com.fuyang.tourism.Main` 即可，Maven 只在打包成 jar 时需要。

**6. 想换成自己城市的景点怎么办？**

景点种子数据与图片在源码资源目录中，替换景点数据、图片与讲解音频即可复用三端框架；涉及演示数据的改动请保留「演示数据」标注，不要把生成内容写成真实评价。

---

## 免责声明与许可证

本项目为学习作品，与阜阳市文旅部门及各景区无隶属或合作关系，景点信息以官方公布为准；演示评论与用户均为程序生成，不代表真实评价。

代码以 MIT 许可证开源（见 `LICENSE`）。仓库内的图片、音频等素材不随代码授权，仅供学习演示，商用需另行取得授权。欢迎提 Issue 和 Pull Request：修 bug、补景点资料、优化界面都可以，提 PR 前请先在本地跑通并启动验证游客端与后台都能打开。
