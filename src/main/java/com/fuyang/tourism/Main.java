package com.fuyang.tourism;

import com.fuyang.tourism.server.WebServer;
import com.fuyang.tourism.service.SpotManager;

import java.awt.Desktop;
import java.net.URI;

/**
 * 程序入口：初始化 SpotManager -> 加载数据 -> 启动 WebServer
 * -> 自动打开浏览器 -> 显示控制台菜单。关键步骤均有 try-catch。
 *
 * 可选参数（不影响默认行为）：
 *   --no-browser  不自动打开浏览器（无桌面环境自动降级）
 *   --no-console  不进入控制台菜单，仅运行 Web 服务（便于自动化测试）
 *   --port=8080   指定首选端口（被占用时自动顺延 8081/8082...）
 */
public class Main {
    public static void main(String[] args) {
        // 控制台统一 UTF-8，避免不同系统默认编码导致中文乱码
        try {
            System.setOut(new java.io.PrintStream(System.out, true, "UTF-8"));
            System.setErr(new java.io.PrintStream(System.err, true, "UTF-8"));
        } catch (Exception ignored) { }
        boolean noBrowser = hasArg(args, "--no-browser")
                || "1".equals(System.getenv("NO_BROWSER"));
        boolean noConsole = hasArg(args, "--no-console");
        int preferredPort = parsePortArg(args);

        SpotManager manager;
        try {
            manager = new SpotManager();
        } catch (Exception e) {
            System.err.println("数据加载失败：" + e.getMessage());
            return;
        }

        WebServer server = preferredPort > 0
                ? new WebServer(manager, preferredPort) : new WebServer(manager);
        try {
            server.start();
        } catch (Exception e) {
            System.err.println("Web 服务启动失败（端口 " + server.getRequestedPort() + " 起连续端口均不可用）：" + e.getMessage());
            return;
        }

        int spotCount = manager.getAllSpots().size();
        int commentCount = manager.getAllComments().size();
        int port = server.getPort();
        String lanIp = WebServer.getLanIp();
        System.out.println();
        System.out.println("                    /\\");
        System.out.println("                   /  \\        文 峰 塔");
        System.out.println("                  /____\\");
        System.out.println("                 /______\\");
        System.out.println("                /________\\");
        System.out.println("               /__________\\");
        System.out.println("              /____________\\");
        System.out.println("             /______________\\");
        System.out.println("            /________________\\");
        System.out.println("           /__________________\\");
        System.out.println("          |  |  |  |  |  |  |  |");
        System.out.println("        ~~~~~~~~~~~~~~~~~~~~~~~~~~~~  颍河");
        System.out.println();
        System.out.println("==================================================");
        System.out.println("        颍上风华 · 阜阳文旅系统");
        System.out.println("        FuyangTourismSystem v1.0");
        System.out.println("==================================================");
        if (manager.isFirstInit()) {
            System.out.println("  首次运行：已自动初始化 data/ 数据目录");
            System.out.println("  已生成示例数据：" + spotCount + " 个景点 / " + commentCount
                    + " 条评论 / 路线·文化·美食内容");
            System.out.println("  管理员账号：admin（密码为首次运行前环境变量 FUYANG_DEMO_PASSWORD 所设值，未设置则随机生成）");
        } else {
            System.out.println("  数据加载成功：" + spotCount + " 个景点 / " + commentCount + " 条评论");
        }
        if (port != server.getRequestedPort()) {
            System.out.println("  提示：端口 " + server.getRequestedPort()
                    + " 已被占用，已顺延使用实际端口 " + port);
        }
        System.out.println("  本机访问：  http://localhost:" + port);
        if (lanIp != null) {
            System.out.println("  局域网访问：http://" + lanIp + ":" + port
                    + "（手机扫码/同 Wi-Fi 可访问）");
        } else {
            System.out.println("  局域网访问：未检测到局域网 IP，仅本机可访问");
        }
        System.out.println("  管理后台：  http://localhost:" + port + "/admin"
                + "（登录页 /admin-login）");
        System.out.println("==================================================");
        System.out.println();

        if (!noBrowser) {
            openBrowser("http://localhost:" + server.getPort());
        }

        if (noConsole) {
            System.out.println("Web 服务运行中（--no-console 模式），按 Ctrl+C 退出。");
            Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                try { manager.save(); } catch (Exception ignored) { }
                server.stop();
            }));
            try {
                Thread.currentThread().join();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return;
        }

        try {
            new ConsoleMenu(manager).start();
        } catch (Exception e) {
            System.err.println("控制台菜单异常：" + e.getMessage());
        } finally {
            try { manager.save(); } catch (Exception ignored) { }
            server.stop();
        }
    }

    /** 解析 --port=8080 / --port 8080；未指定返回 -1（走默认 8080/环境变量）。 */
    private static int parsePortArg(String[] args) {
        for (int i = 0; i < args.length; i++) {
            try {
                if (args[i].startsWith("--port=")) {
                    return Integer.parseInt(args[i].substring("--port=".length()));
                }
                if ("--port".equals(args[i]) && i + 1 < args.length) {
                    return Integer.parseInt(args[i + 1]);
                }
            } catch (NumberFormatException ignored) { }
        }
        return -1;
    }

    private static boolean hasArg(String[] args, String target) {
        for (String a : args) if (target.equals(a)) return true;
        return false;
    }

    /** 自动打开浏览器；headless/无桌面环境安全降级，只打印提示。 */
    private static void openBrowser(String url) {
        try {
            if (java.awt.GraphicsEnvironment.isHeadless()) {
                System.out.println("当前为无桌面环境，请手动打开浏览器访问：" + url);
                return;
            }
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(new URI(url));
                System.out.println("浏览器已自动打开……");
            } else {
                System.out.println("无法自动打开浏览器，请手动访问：" + url);
            }
        } catch (Exception e) {
            System.out.println("自动打开浏览器失败，请手动访问：" + url);
        }
    }
}
