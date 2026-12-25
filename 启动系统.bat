@echo off
chcp 65001 >nul
title 城市文旅介绍网站
cd /d %~dp0
echo 正在启动城市文旅介绍网站...
echo 游客前端：http://localhost:8080
echo 管理后台：http://localhost:8080/admin （admin，密码为环境变量 FUYANG_DEMO_PASSWORD 所设值）
if not defined FUYANG_DEMO_PASSWORD echo 提示：未设置 FUYANG_DEMO_PASSWORD，首次运行演示账号密码将随机生成，请先设置再启动。
echo.
if exist target\FuyangTourismSystem.jar (
  java -jar target\FuyangTourismSystem.jar
) else (
  echo 未找到 target\FuyangTourismSystem.jar，尝试用 Maven 编译运行...
  call mvn -q package
  java -jar target\FuyangTourismSystem.jar
)
pause
