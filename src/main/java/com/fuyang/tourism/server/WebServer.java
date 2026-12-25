package com.fuyang.tourism.server;

import com.fuyang.tourism.model.*;
import com.fuyang.tourism.service.FileManager;
import com.fuyang.tourism.service.SpotManager;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * Java 内置 HTTP 服务类：com.sun.net.httpserver.HttpServer，默认端口 8080。
 * 处理全部 API 路由、静态文件、CORS、Multipart 图片上传与 JSON 请求体。
 * 管理员写操作与评论发表使用后端会话 token 校验。
 */
public class WebServer {
    private final SpotManager manager;
    private final int requestedPort;
    private int port; // 实际监听端口（start 后确定，占用时顺延）
    private HttpServer server;

    public WebServer(SpotManager manager) {
        this(manager, Integer.parseInt(System.getProperty("fuyang.port",
                System.getenv().getOrDefault("PORT", "8080"))));
    }

    public WebServer(SpotManager manager, int port) {
        this.manager = manager;
        this.requestedPort = port;
        this.port = port;
    }

    /** 实际监听端口（start 成功后为顺延后的真实端口）。 */
    public int getPort() { return port; }
    public int getRequestedPort() { return requestedPort; }

    /**
     * 启动服务：首选端口被占用时自动顺延（8080 -> 8081 -> 8082 ...，最多试 20 个），
     * 并在控制台提示实际端口。
     */
    public void start() throws IOException {
        IOException last = null;
        for (int candidate = requestedPort; candidate < requestedPort + 20; candidate++) {
            try {
                server = HttpServer.create(new InetSocketAddress(candidate), 0);
                port = candidate;
                break;
            } catch (BindException e) {
                last = e;
                System.out.println("端口 " + candidate + " 已被占用，尝试顺延到 " + (candidate + 1) + " ……");
            }
        }
        if (server == null) throw last != null ? last : new IOException("无可用端口");
        if (port != requestedPort) {
            System.out.println("提示：首选端口 " + requestedPort + " 被占用，已改用实际端口 " + port);
        }
        server.createContext("/", this::handle);
        server.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
        server.start();
    }

    /**
     * 获取局域网 IPv4：排除 loopback / link-local(169.254) / 未启用网卡，
     * 优选站点本地地址（192.168 > 10 > 172.16-31），虚拟网卡降权。
     * 无可用地址返回 null。
     */
    public static String getLanIp() {
        String best = null;
        int bestScore = -1;
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface ni = ifaces.nextElement();
                try {
                    if (!ni.isUp() || ni.isLoopback()) continue;
                } catch (SocketException e) { continue; }
                String name = (ni.getName() + " " + ni.getDisplayName()).toLowerCase(Locale.ROOT);
                boolean virtual = ni.isVirtual() || name.contains("docker") || name.contains("veth")
                        || name.contains("vmware") || name.contains("virtualbox")
                        || name.contains("hyper-v") || name.contains("wsl");
                Enumeration<InetAddress> addrs = ni.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (!(addr instanceof Inet4Address)) continue;
                    if (addr.isLoopbackAddress() || addr.isLinkLocalAddress()
                            || addr.isAnyLocalAddress() || addr.isMulticastAddress()) continue;
                    String ip = addr.getHostAddress();
                    int score = 0;
                    if (ip.startsWith("192.168.")) score += 40;
                    else if (ip.startsWith("10.")) score += 30;
                    else if (addr.isSiteLocalAddress()) score += 20;
                    if (virtual) score -= 15;
                    if (score > bestScore) { bestScore = score; best = ip; }
                }
            }
        } catch (Exception ignored) { }
        return best;
    }

    public void stop() {
        if (server != null) server.stop(0);
    }

    // ================= 路由分发 =================
    private void handle(HttpExchange ex) {
        try {
            addCors(ex);
            String method = ex.getRequestMethod();
            String path = ex.getRequestURI().getPath();
            if ("OPTIONS".equals(method)) { send(ex, 204, "text/plain", new byte[0]); return; }

            if (path.startsWith("/api/")) {
                handleApi(ex, method, path);
            } else {
                handlePage(ex, path);
            }
        } catch (Exception e) {
            e.printStackTrace();
            try { sendJson(ex, 500, "{\"success\":false,\"message\":\"服务器错误：" + esc(e.getMessage()) + "\"}"); }
            catch (Exception ignored) { }
        } finally {
            ex.close();
        }
    }

    private void handlePage(HttpExchange ex, String path) throws IOException {
        switch (path) {
            case "/": case "/index.html": serveStatic(ex, "index.html"); return;
            case "/detail": case "/detail.html": serveStatic(ex, "detail.html"); return;
            case "/login": case "/login.html": serveStatic(ex, "login.html"); return;
            case "/admin": case "/admin.html": serveStatic(ex, "admin.html"); return;
            case "/admin-login": case "/admin-login.html": serveStatic(ex, "admin-login.html"); return;
            case "/favicon.ico": case "/favicon.svg": case "/favicon.png":
                serveFavicon(ex, path.substring(1)); return;
            default:
                if (path.startsWith("/css/") || path.startsWith("/js/") || path.startsWith("/images/")
                        || path.startsWith("/lib/") || path.startsWith("/fonts/") || path.startsWith("/audio/")) {
                    serveStatic(ex, path.substring(1));
                } else if (path.startsWith("/admin/")) {
                    serveStatic(ex, "admin.html"); // 后台子路由回退
                } else if (path.matches("/(explore|routes|culture|food|reviews|search|profile|favorites|likes|my-reviews|history|plans|settings|register)(/.*)?")) {
                    // 已知前端页面路径回退首页（Hash 路由），未知路径返回 404
                    serveStatic(ex, "index.html");
                } else {
                    sendJson(ex, 404, "{\"success\":false,\"message\":\"页面不存在\"}");
                }
        }
    }

    /** favicon：依次找 static/ 与 static/images/，都没有时返回 204 避免浏览器报错。 */
    private void serveFavicon(HttpExchange ex, String name) throws IOException {
        for (String candidate : new String[]{name, "images/" + name}) {
            byte[] bytes = readStatic(candidate);
            if (bytes != null) { send(ex, 200, contentType(candidate), bytes); return; }
        }
        send(ex, 204, "image/x-icon", new byte[0]);
    }

    /** 读取静态资源字节；防路径穿越（拒绝 .. 与绝对路径，规范化后必须在 static 目录内）。 */
    private byte[] readStatic(String name) throws IOException {
        if (name == null || name.isEmpty() || name.contains("..") || name.contains("\\")
                || name.startsWith("/") || name.contains("\0")) {
            return null;
        }
        try (InputStream in = getClass().getResourceAsStream("/static/" + name)) {
            if (in != null) return in.readAllBytes();
        }
        Path base = Paths.get("src/main/resources/static").toAbsolutePath().normalize();
        Path p = base.resolve(name).normalize();
        if (!p.startsWith(base)) return null;
        return Files.exists(p) && Files.isRegularFile(p) ? Files.readAllBytes(p) : null;
    }

    private String contentType(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.endsWith(".css")) return "text/css; charset=utf-8";
        if (n.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (n.endsWith(".html")) return "text/html; charset=utf-8";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".gif")) return "image/gif";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".ico")) return "image/x-icon";
        if (n.endsWith(".woff2")) return "font/woff2";
        if (n.endsWith(".woff")) return "font/woff";
        if (n.endsWith(".ttf")) return "font/ttf";
        if (n.endsWith(".json")) return "application/json; charset=utf-8";
        if (n.endsWith(".mp3")) return "audio/mpeg";
        if (n.endsWith(".m4a")) return "audio/mp4";
        if (n.endsWith(".ogg")) return "audio/ogg";
        if (n.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    private void serveStatic(HttpExchange ex, String name) throws IOException {
        byte[] bytes = readStatic(name);
        if (bytes == null) {
            sendJson(ex, 404, "{\"success\":false,\"message\":\"静态文件不存在：" + esc(name) + "\"}");
            return;
        }
        // 本地库/字体/图片/讲解音频可长缓存，页面与脚本不缓存（改版即时生效）
        if (name.startsWith("lib/") || name.startsWith("fonts/") || name.startsWith("images/")
                || name.startsWith("audio/")) {
            ex.getResponseHeaders().set("Cache-Control", "public, max-age=604800");
        } else {
            ex.getResponseHeaders().set("Cache-Control", "no-cache");
        }
        // Range 支持：讲解音频拖动进度/断点续播需要 206 分段返回
        ex.getResponseHeaders().set("Accept-Ranges", "bytes");
        String range = ex.getRequestHeaders().getFirst("Range");
        if (range != null && range.startsWith("bytes=") && bytes.length > 0) {
            try {
                String spec = range.substring(6).split(",")[0].trim();
                int dash = spec.indexOf('-');
                long start, end;
                if (dash == 0) { // 后缀范围 bytes=-N
                    long suffix = Long.parseLong(spec.substring(1));
                    start = Math.max(0, bytes.length - suffix);
                    end = bytes.length - 1L;
                } else {
                    start = Long.parseLong(spec.substring(0, dash));
                    end = dash < spec.length() - 1
                            ? Math.min(Long.parseLong(spec.substring(dash + 1)), bytes.length - 1L)
                            : bytes.length - 1L;
                }
                if (start > end || start >= bytes.length) {
                    ex.getResponseHeaders().set("Content-Range", "bytes */" + bytes.length);
                    send(ex, 416, "text/plain", new byte[0]);
                    return;
                }
                byte[] part = java.util.Arrays.copyOfRange(bytes, (int) start, (int) end + 1);
                ex.getResponseHeaders().set("Content-Range",
                        "bytes " + start + "-" + end + "/" + bytes.length);
                send(ex, 206, contentType(name), part);
                return;
            } catch (NumberFormatException ignored) {
                // Range 头无法解析时按整文件返回
            }
        }
        send(ex, 200, contentType(name), bytes);
    }

    @SuppressWarnings("unchecked")
    private void handleApi(HttpExchange ex, String method, String path) throws IOException {
        Map<String, String> query = parseQuery(ex.getRequestURI().getRawQuery());
        String[] seg = path.split("/"); // ["", "api", ...]

        // ---- 局域网信息（二维码内容只用纯 ASCII 的 url） ----
        if (path.equals("/api/network-info") && method.equals("GET")) {
            String ip = getLanIp();
            boolean available = ip != null && !ip.isEmpty();
            String url = available ? "http://" + ip + ":" + port : "";
            ok(ex, "{\"ip\":\"" + esc(available ? ip : "") + "\",\"port\":" + port
                    + ",\"url\":\"" + url + "\",\"available\":" + available + "}");
            return;
        }
        if (path.equals("/api/carousel") && method.equals("GET")) {
            User u = manager.getUserByToken(tokenOf(ex));
            List<Spot> list = manager.getCarouselSpots();
            ok(ex, "{\"total\":" + list.size() + ",\"items\":" + spotsJson(list, u) + "}");
            return;
        }
        // ---- 路线/文化/美食内容 ----
        if ((path.equals("/api/contents") || path.equals("/api/admin/contents"))
                && method.equals("GET")) {
            User u = manager.getUserByToken(tokenOf(ex));
            boolean admin = u != null && u.isAdmin();
            boolean all = admin && ("1".equals(query.get("all"))
                    || path.startsWith("/api/admin/"));
            List<ContentItem> list = manager.getContents(query.getOrDefault("kind", ""), all);
            ok(ex, "{\"total\":" + list.size() + ",\"items\":" + contentsJson(list) + "}");
            return;
        }
        if ((path.equals("/api/routes") || path.equals("/api/culture")
                || path.equals("/api/food")) && method.equals("GET")) {
            String kind = path.equals("/api/routes") ? "route"
                    : path.equals("/api/culture") ? "culture" : "food";
            List<ContentItem> list = manager.getContents(kind, false);
            ok(ex, "{\"total\":" + list.size() + ",\"items\":" + contentsJson(list) + "}");
            return;
        }
        if ((path.equals("/api/contents") || path.equals("/api/admin/contents"))
                && method.equals("POST")) {
            if (!requireAdmin(ex)) return;
            ContentItem item = contentFromBody(readJsonBody(ex), null);
            if (item.getTitle().isBlank()) { fail(ex, 400, "标题不能为空"); return; }
            ContentItem saved = manager.addContent(item);
            if (saved == null) { fail(ex, 409, "内容编号已存在或分类不合法（route/culture/food）"); return; }
            manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                    "新增内容", saved.getTitle(), saved.getKind() + "/" + saved.getId());
            ok(ex, "{\"message\":\"新增成功\",\"item\":" + contentJson(saved) + "}");
            return;
        }
        if (seg.length >= 4 && (seg[2].equals("contents")
                || (seg.length >= 5 && seg[2].equals("admin") && seg[3].equals("contents")))) {
            int idIdx = seg[2].equals("contents") ? 3 : 4;
            if (seg.length > idIdx) {
                String cid = seg[idIdx];
                if (seg.length == idIdx + 1 && method.equals("GET")) {
                    ContentItem c = manager.getContentById(cid);
                    User u = manager.getUserByToken(tokenOf(ex));
                    if (c == null || (!c.isEnabled() && (u == null || !u.isAdmin()))) {
                        fail(ex, 404, "内容不存在"); return;
                    }
                    ok(ex, "{\"item\":" + contentJson(c) + "}");
                    return;
                }
                if (seg.length == idIdx + 1 && method.equals("PUT")) {
                    if (!requireAdmin(ex)) return;
                    ContentItem existing = manager.getContentById(cid);
                    if (existing == null) { fail(ex, 404, "内容不存在"); return; }
                    ContentItem item = contentFromBody(readJsonBody(ex), existing);
                    item.setId(cid);
                    if (item.getTitle().isBlank()) { fail(ex, 400, "标题不能为空"); return; }
                    manager.updateContent(item);
                    manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                            "修改内容", item.getTitle(), item.getKind() + "/" + cid);
                    ok(ex, "{\"message\":\"修改成功\",\"item\":" + contentJson(manager.getContentById(cid)) + "}");
                    return;
                }
                if (seg.length == idIdx + 1 && method.equals("DELETE")) {
                    if (!requireAdmin(ex)) return;
                    ContentItem existing = manager.getContentById(cid);
                    if (existing == null) { fail(ex, 404, "内容不存在"); return; }
                    manager.deleteContent(cid);
                    manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                            "删除内容", existing.getTitle(), existing.getKind() + "/" + cid);
                    ok(ex, "{\"message\":\"删除成功\"}");
                    return;
                }
                if (seg.length == idIdx + 2 && seg[idIdx + 1].equals("status")
                        && method.equals("PUT")) {
                    if (!requireAdmin(ex)) return;
                    Map<String, Object> body = readJsonBody(ex);
                    boolean enabled = body.containsKey("enabled")
                            ? FileManager.bool(body, "enabled", true)
                            : !"disabled".equals(FileManager.str(body, "status"));
                    if (!manager.setContentEnabled(cid, enabled)) {
                        fail(ex, 404, "内容不存在"); return;
                    }
                    ok(ex, "{\"message\":\"" + (enabled ? "已启用" : "已停用")
                            + "\",\"item\":" + contentJson(manager.getContentById(cid)) + "}");
                    return;
                }
            }
        }
        // ---- 推荐/轮播批量管理 ----
        if ((path.equals("/api/admin/recommendations") || path.equals("/api/admin/carousel"))
                && method.equals("POST")) {
            if (!requireAdmin(ex)) return;
            Map<String, Object> body = readJsonBody(ex);
            List<int[]> rows = new ArrayList<>();
            Object items = body.get("items");
            if (items instanceof List) {
                for (Object o : (List<?>) items) {
                    if (!(o instanceof Map)) continue;
                    @SuppressWarnings("unchecked")
                    Map<String, Object> m = (Map<String, Object>) o;
                    rows.add(new int[]{FileManager.num(m, "id"),
                            m.containsKey("recommended") ? (FileManager.bool(m, "recommended", false) ? 1 : 0) : -1,
                            m.containsKey("carousel") ? (FileManager.bool(m, "carousel", false) ? 1 : 0) : -1,
                            m.containsKey("sortOrder") ? FileManager.num(m, "sortOrder") : -999});
                }
            }
            int n = manager.updateRecommendations(rows);
            manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                    "推荐轮播管理", n + " 个景点", "");
            ok(ex, "{\"message\":\"已更新 " + n + " 个景点\",\"updated\":" + n + "}");
            return;
        }

        // ---- 用户 API ----
        if (path.equals("/api/register") && method.equals("POST")) {
            Map<String, Object> body = readJsonBody(ex);
            String username = FileManager.str(body, "username").trim();
            String password = FileManager.str(body, "password");
            String nickname = FileManager.str(body, "nickname").trim();
            if (username.isEmpty() || password.isEmpty()) { fail(ex, 400, "用户名和密码不能为空"); return; }
            if (!manager.register(username, password, nickname)) { fail(ex, 409, "用户名已存在"); return; }
            ok(ex, "{\"message\":\"注册成功\"}");
            return;
        }
        if (path.equals("/api/login") && method.equals("POST")) {
            Map<String, Object> body = readJsonBody(ex);
            User u = manager.authenticate(FileManager.str(body, "username").trim(),
                    FileManager.str(body, "password"));
            if (u == null) { fail(ex, 401, "用户名或密码错误"); return; }
            if (u.isDisabled()) { fail(ex, 403, "账号已被停用，请联系管理员"); return; }
            String token = manager.createSession(u);
            ok(ex, "{\"message\":\"登录成功\",\"token\":\"" + token + "\",\"user\":" + userJson(u) + "}");
            return;
        }
        if (path.equals("/api/logout") && method.equals("POST")) {
            manager.logout(tokenOf(ex));
            ok(ex, "{\"message\":\"已退出登录\"}");
            return;
        }
        if (path.equals("/api/me") && method.equals("GET")) {
            User u = manager.getUserByToken(tokenOf(ex));
            if (u == null) { fail(ex, 401, "未登录"); return; }
            ok(ex, "{\"user\":" + userJson(u) + "}");
            return;
        }
        if (path.equals("/api/users") && method.equals("GET")) {
            if (!requireAdmin(ex)) return;
            StringBuilder sb = new StringBuilder("{\"items\":[");
            List<User> users = manager.getAllUsers();
            for (int i = 0; i < users.size(); i++) {
                if (i > 0) sb.append(',');
                sb.append(userJson(users.get(i)));
            }
            ok(ex, sb.append("]}").toString());
            return;
        }
        if (path.equals("/api/favorites") && method.equals("GET")) {
            User u = manager.getUserByToken(tokenOf(ex));
            if (u == null) { fail(ex, 401, "请先登录"); return; }
            ok(ex, "{\"items\":" + spotsJson(manager.getFavorites(u), u) + "}");
            return;
        }
        if (path.equals("/api/likes") && method.equals("GET")) {
            User u = requireUser(ex); if (u == null) return;
            ok(ex, "{\"items\":" + spotsJson(manager.getLikes(u), u) + "}");
            return;
        }
        if (path.equals("/api/history") && method.equals("GET")) {
            User u = requireUser(ex); if (u == null) return;
            ok(ex, "{\"items\":" + historyJson(u) + "}");
            return;
        }
        if (path.equals("/api/history") && method.equals("DELETE")) {
            User u = requireUser(ex); if (u == null) return;
            manager.clearHistory(u);
            ok(ex, "{\"message\":\"浏览足迹已清空\",\"items\":[]}");
            return;
        }
        if (path.equals("/api/recommendations") && method.equals("GET")) {
            int limit = Math.max(1, Math.min(50, parseInt(query.get("limit"), 10)));
            User u = manager.getUserByToken(tokenOf(ex));
            List<Spot> list = manager.getRecommendations(limit);
            ok(ex, "{\"total\":" + list.size() + ",\"items\":" + spotsJson(list, u) + "}");
            return;
        }
        if (path.equals("/api/me") && method.equals("PUT")) {
            User u = requireUser(ex); if (u == null) return;
            Map<String, Object> body = readJsonBody(ex);
            String nickname = body.containsKey("nickname")
                    ? FileManager.str(body, "nickname").trim() : null;
            String signature = body.containsKey("signature")
                    ? FileManager.str(body, "signature") : null;
            String avatar = body.containsKey("avatar")
                    ? FileManager.str(body, "avatar") : null;
            if (nickname != null && nickname.isEmpty()) { fail(ex, 400, "昵称不能为空"); return; }
            if (signature != null && signature.length() > 200) { fail(ex, 400, "签名不能超过200字"); return; }
            if (avatar != null && avatar.length() > 1000000) { fail(ex, 400, "头像数据过大"); return; }
            manager.updateProfile(u, nickname, signature, avatar);
            ok(ex, "{\"message\":\"资料已更新\",\"user\":" + userJson(u) + "}");
            return;
        }
        if (path.equals("/api/me/password") && method.equals("POST")) {
            User u = requireUser(ex); if (u == null) return;
            Map<String, Object> body = readJsonBody(ex);
            String oldPw = body.containsKey("oldPassword")
                    ? FileManager.str(body, "oldPassword") : FileManager.str(body, "currentPassword");
            String newPw = FileManager.str(body, "newPassword");
            if (newPw.length() < 6) { fail(ex, 400, "新密码至少6位"); return; }
            if (!manager.changePassword(u, oldPw, newPw, tokenOf(ex))) {
                fail(ex, 400, "旧密码不正确");
                return;
            }
            ok(ex, "{\"message\":\"密码已修改\"}");
            return;
        }
        // 行程计划（仅本人）
        if (path.equals("/api/trip-plans") && method.equals("GET")) {
            User u = requireUser(ex); if (u == null) return;
            ok(ex, "{\"items\":" + tripPlansJson(manager.getTripPlans(u.getUsername()), u) + "}");
            return;
        }
        if (path.equals("/api/trip-plans") && method.equals("POST")) {
            User u = requireUser(ex); if (u == null) return;
            Map<String, Object> body = readJsonBody(ex);
            String name = FileManager.str(body, "name").trim();
            if (name.isEmpty()) { fail(ex, 400, "行程名称不能为空"); return; }
            TripPlan tp = manager.createTripPlan(u.getUsername(), name,
                    FileManager.str(body, "date").trim(), FileManager.str(body, "note"),
                    FileManager.intList(body, "spotIds"));
            ok(ex, "{\"message\":\"行程已创建\",\"item\":" + tripPlanJson(tp, u) + "}");
            return;
        }
        if (seg.length == 4 && seg[2].equals("trip-plans")
                && (method.equals("PUT") || method.equals("DELETE"))) {
            User u = requireUser(ex); if (u == null) return;
            int planId = parseInt(seg[3], -1);
            TripPlan existing = manager.getTripPlanById(planId);
            if (existing == null) { fail(ex, 404, "行程不存在"); return; }
            if (!existing.getUsername().equals(u.getUsername())) {
                fail(ex, 403, "只能操作自己的行程");
                return;
            }
            if (method.equals("DELETE")) {
                manager.deleteTripPlan(planId, u.getUsername());
                ok(ex, "{\"message\":\"行程已删除\"}");
                return;
            }
            Map<String, Object> body = readJsonBody(ex);
            String name = body.containsKey("name") ? FileManager.str(body, "name").trim() : null;
            if (name != null && name.isEmpty()) { fail(ex, 400, "行程名称不能为空"); return; }
            TripPlan tp = manager.updateTripPlan(planId, u.getUsername(), name,
                    body.containsKey("date") ? FileManager.str(body, "date").trim() : null,
                    body.containsKey("note") ? FileManager.str(body, "note") : null,
                    body.containsKey("spotIds") ? FileManager.intList(body, "spotIds") : null);
            ok(ex, "{\"message\":\"行程已更新\",\"item\":" + tripPlanJson(tp, u) + "}");
            return;
        }
        // 管理员启停账号
        if (seg.length == 5 && seg[2].equals("users") && seg[4].equals("status")
                && method.equals("PUT")) {
            User admin = manager.getUserByToken(tokenOf(ex));
            if (admin == null) { fail(ex, 401, "请先登录"); return; }
            if (!admin.isAdmin()) { fail(ex, 403, "需要管理员权限"); return; }
            String username = seg[3]; // getPath() 已解码
            Map<String, Object> body = readJsonBody(ex);
            boolean disabled;
            if (body.containsKey("disabled")) disabled = FileManager.bool(body, "disabled", false);
            else if (body.containsKey("enabled")) disabled = !FileManager.bool(body, "enabled", true);
            else disabled = "disabled".equals(FileManager.str(body, "status"));
            String err = manager.setUserDisabled(username, disabled);
            if (err != null) {
                fail(ex, "用户不存在".equals(err) ? 404 : 400, err);
                return;
            }
            manager.recordOperation(admin.getUsername(), disabled ? "停用用户" : "启用用户",
                    username, "");
            ok(ex, "{\"message\":\"" + (disabled ? "账号已停用" : "账号已启用")
                    + "\",\"user\":" + userJson(manager.getUserByUsername(username)) + "}");
            return;
        }
        // 管理员重置用户密码
        if (seg.length == 5 && seg[2].equals("users")
                && (seg[4].equals("password") || seg[4].equals("reset-password"))
                && (method.equals("PUT") || method.equals("POST"))) {
            User admin = manager.getUserByToken(tokenOf(ex));
            if (admin == null) { fail(ex, 401, "请先登录"); return; }
            if (!admin.isAdmin()) { fail(ex, 403, "需要管理员权限"); return; }
            Map<String, Object> body = readJsonBody(ex);
            String newPw = body.containsKey("newPassword")
                    ? FileManager.str(body, "newPassword") : FileManager.str(body, "password");
            String err = manager.resetUserPassword(seg[3], newPw);
            if (err != null) {
                fail(ex, "用户不存在".equals(err) ? 404 : 400, err);
                return;
            }
            manager.recordOperation(admin.getUsername(), "重置用户密码", seg[3], "");
            ok(ex, "{\"message\":\"密码已重置，该用户需重新登录\"}");
            return;
        }
        if (path.equals("/api/admin/operations") && method.equals("GET")) {
            if (!requireAdmin(ex)) return;
            ok(ex, "{\"items\":" + operationsJson(manager.getOperations()) + "}");
            return;
        }
        if (path.equals("/api/stats") && method.equals("GET")) {
            ok(ex, statsJson());
            return;
        }
        if (path.equals("/api/config/public") && method.equals("GET")) {
            Properties cfg = loadConfig();
            String amapKey = cfg.getProperty("amap.key", "").trim();
            boolean weatherOn = !cfg.getProperty("weather.api.url", "").trim().isEmpty();
            ok(ex, "{\"amapKey\":\"" + esc(amapKey) + "\",\"amapConfigured\":" + !amapKey.isEmpty()
                    + ",\"weatherConfigured\":" + weatherOn + "}");
            return;
        }
        if (path.equals("/api/weather") && method.equals("GET")) {
            Properties cfg = loadConfig();
            String url = cfg.getProperty("weather.api.url", "").trim();
            if (url.isEmpty()) { fail(ex, 404, "天气未配置"); return; }
            url = url.replace("{key}", cfg.getProperty("weather.api.key", "").trim());
            try {
                HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setConnectTimeout(4000); conn.setReadTimeout(4000);
                String text = new String(conn.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
                Object parsed = FileManager.Json.parse(text);
                String temp = null, wtext = "";
                if (parsed instanceof Map) {
                    Map<?, ?> m = (Map<?, ?>) parsed;
                    Object t = m.get("temp"); if (t == null) t = m.get("temperature");
                    if (t == null && m.get("now") instanceof Map) {
                        Map<?, ?> now = (Map<?, ?>) m.get("now");
                        t = now.get("temp"); Object tx = now.get("text");
                        if (tx != null) wtext = String.valueOf(tx);
                    }
                    if (t != null) temp = String.valueOf(t);
                    Object tx = m.get("text"); if (tx != null && wtext.isEmpty()) wtext = String.valueOf(tx);
                }
                if (temp == null) { fail(ex, 502, "天气数据不可用"); return; }
                ok(ex, "{\"temp\":\"" + esc(temp) + "\",\"text\":\"" + esc(wtext) + "\"}");
            } catch (Exception e) {
                fail(ex, 502, "天气数据不可用");
            }
            return;
        }
        if (path.startsWith("/api/admin/export/") && method.equals("GET")) {
            if (!requireAdmin(ex)) return;
            String kind = path.substring("/api/admin/export/".length());
            String csv = null, filename = null;
            if (kind.equals("spots.csv")) { csv = spotsCsv(); filename = "spots.csv"; }
            else if (kind.equals("users.csv")) { csv = usersCsv(); filename = "users.csv"; }
            else if (kind.equals("comments.csv")) { csv = commentsCsv(); filename = "comments.csv"; }
            if (csv == null) { fail(ex, 404, "导出类型不存在"); return; }
            ex.getResponseHeaders().set("Content-Disposition", "attachment; filename=\"" + filename + "\"");
            send(ex, 200, "text/csv; charset=utf-8",
                    ("\uFEFF" + csv).getBytes(StandardCharsets.UTF_8));
            return;
        }
        if (path.equals("/api/admin/backup/download") && method.equals("GET")) {
            if (!requireAdmin(ex)) return;
            byte[] zip = backupZip();
            ex.getResponseHeaders().set("Content-Disposition",
                    "attachment; filename=\"fuyang-backup.zip\"");
            send(ex, 200, "application/zip", zip);
            return;
        }
        if (path.equals("/api/admin/backup") && method.equals("POST")) {
            if (!requireAdmin(ex)) return;
            String dir = manager.getFileManager().backup();
            ok(ex, "{\"message\":\"数据已备份到 " + esc(dir) + "\"}");
            return;
        }
        if (path.equals("/api/admin/reset") && method.equals("POST")) {
            if (!requireAdmin(ex)) return;
            manager.resetDefault();
            ok(ex, "{\"message\":\"已恢复默认数据\"}");
            return;
        }

        // ---- 评论 API（跨景点） ----
        if (path.equals("/api/comments") && method.equals("GET")) {
            User viewer = manager.getUserByToken(tokenOf(ex));
            boolean admin = viewer != null && viewer.isAdmin();
            String userId = query.get("userId");
            int page = Math.max(1, parseInt(query.get("page"), 1));
            int size = Math.max(1, Math.min(100, parseInt(query.get("size"), 20)));
            List<Comment> list;
            if (userId != null && !userId.isEmpty()) {
                list = manager.getCommentsByUser(userId);
                boolean own = viewer != null && viewer.getUsername().equals(userId);
                if (!admin && !own) list.removeIf(Comment::isHidden);
            } else {
                String filter = query.getOrDefault("filter", "all");
                String star = query.get("star");
                if (star != null && !star.isEmpty()) filter = "star" + star;
                list = manager.queryTopComments(parseInt(query.get("spotId"), 0), filter,
                        query.getOrDefault("sort", "hot"), query.getOrDefault("keyword", ""), admin);
            }
            int total = list.size();
            int from = Math.min(total, (page - 1) * size);
            int to = Math.min(total, from + size);
            ok(ex, "{\"total\":" + total + ",\"page\":" + page + ",\"size\":" + size
                    + ",\"items\":" + commentsJson(list.subList(from, to), viewer) + "}");
            return;
        }
        // 楼中楼：回复列表 / 发表回复 / 评论点赞
        if (seg.length == 5 && seg[2].equals("comments") && seg[4].equals("replies")
                && method.equals("GET")) {
            int commentId = parseInt(seg[3], -1);
            if (manager.getCommentById(commentId) == null) { fail(ex, 404, "评论不存在"); return; }
            User viewer = manager.getUserByToken(tokenOf(ex));
            boolean admin = viewer != null && viewer.isAdmin();
            List<Comment> list = manager.getReplies(commentId, admin);
            int page = Math.max(1, parseInt(query.get("page"), 1));
            int size = Math.max(1, Math.min(100, parseInt(query.get("size"), 20)));
            int total = list.size();
            int from = Math.min(total, (page - 1) * size);
            int to = Math.min(total, from + size);
            ok(ex, "{\"total\":" + total + ",\"page\":" + page + ",\"size\":" + size
                    + ",\"items\":" + commentsJson(list.subList(from, to), viewer) + "}");
            return;
        }
        if (seg.length == 5 && seg[2].equals("comments") && seg[4].equals("reply")
                && method.equals("POST")) {
            User u = requireUser(ex); if (u == null) return;
            Map<String, Object> body = readJsonBody(ex);
            String content = FileManager.str(body, "content").trim();
            if (content.isEmpty()) { fail(ex, 400, "回复内容不能为空"); return; }
            if (content.length() > 500) { fail(ex, 400, "回复不能超过500字"); return; }
            Comment r = manager.addReply(parseInt(seg[3], -1), u.getNickname(), content,
                    u.getUsername(), FileManager.str(body, "replyTo").trim());
            if (r == null) { fail(ex, 404, "评论不存在"); return; }
            ok(ex, "{\"message\":\"回复成功\",\"item\":" + commentJson(r, u) + "}");
            return;
        }
        if (seg.length == 5 && seg[2].equals("comments") && seg[4].equals("like")
                && method.equals("POST")) {
            User u = requireUser(ex); if (u == null) return;
            int[] res = manager.toggleCommentLike(parseInt(seg[3], -1), u);
            if (res == null) { fail(ex, 404, "评论不存在"); return; }
            ok(ex, "{\"liked\":" + (res[0] == 1) + ",\"likeCount\":" + res[1] + "}");
            return;
        }
        // 评论配图上传（需登录）与读取
        if (path.equals("/api/comments/image") && method.equals("POST")) {
            User u = requireUser(ex); if (u == null) return;
            MultipartFile file = readMultipartFile(ex);
            if (file == null || file.bytes.length == 0) { fail(ex, 400, "未收到图片文件"); return; }
            if (file.bytes.length > 5 * 1024 * 1024) { fail(ex, 400, "图片不能超过 5MB"); return; }
            String name = manager.getFileManager().saveImage(file.bytes, file.filename);
            ok(ex, "{\"message\":\"图片上传成功\",\"image\":\"/api/comments/image/" + name
                    + "\",\"imagePath\":\"" + name + "\"}");
            return;
        }
        if (seg.length == 5 && seg[2].equals("comments") && seg[3].equals("image")
                && method.equals("GET")) {
            Path img = manager.getFileManager().imagePath(seg[4]);
            if (!Files.exists(img)) { fail(ex, 404, "图片文件不存在"); return; }
            String lower = img.getFileName().toString().toLowerCase(Locale.ROOT);
            String type = lower.endsWith(".png") ? "image/png"
                    : lower.endsWith(".gif") ? "image/gif"
                    : lower.endsWith(".webp") ? "image/webp" : "image/jpeg";
            send(ex, 200, type, Files.readAllBytes(img));
            return;
        }
        // 管理员隐藏/恢复评论
        if (seg.length == 5 && seg[2].equals("comments")
                && (seg[4].equals("visibility") || seg[4].equals("hidden"))
                && method.equals("PUT")) {
            if (!requireAdmin(ex)) return;
            int commentId = parseInt(seg[3], -1);
            Comment c = manager.getCommentById(commentId);
            if (c == null) { fail(ex, 404, "评论不存在"); return; }
            Map<String, Object> body = readJsonBody(ex);
            boolean hidden = body.containsKey("hidden")
                    ? FileManager.bool(body, "hidden", true)
                    : !"visible".equals(FileManager.str(body, "status"));
            manager.setCommentHidden(commentId, hidden);
            manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                    hidden ? "隐藏评论" : "恢复评论", "评论#" + commentId, c.getContent());
            ok(ex, "{\"message\":\"" + (hidden ? "评论已隐藏" : "评论已恢复")
                    + "\",\"item\":" + commentJson(manager.getCommentById(commentId)) + "}");
            return;
        }
        if (seg.length == 4 && seg[2].equals("comments") && method.equals("DELETE")) {
            int commentId = parseInt(seg[3], -1);
            Comment c = manager.getCommentById(commentId);
            if (c == null) { fail(ex, 404, "评论不存在"); return; }
            User u = manager.getUserByToken(tokenOf(ex));
            boolean own = u != null && u.getUsername().equals(c.getUsername());
            if (u == null || (!u.isAdmin() && !own)) { fail(ex, 403, "无权删除该评论"); return; }
            String target = "评论#" + commentId + "（" + c.getNickname() + "）";
            manager.deleteComment(commentId);
            manager.recordOperation(u.getUsername(), "删除评论", target, c.getContent());
            ok(ex, "{\"message\":\"评论已删除\"}");
            return;
        }

        // ---- 景点 API ----
        if (path.equals("/api/spots") && method.equals("GET")) {
            List<Spot> all = manager.searchSpots(query.getOrDefault("keyword", ""),
                    query.getOrDefault("type", ""), query.getOrDefault("region", ""),
                    query.getOrDefault("openStatus", ""), query.getOrDefault("sort", ""));
            int page = Math.max(1, parseInt(query.get("page"), 1));
            int size = Math.max(1, Math.min(100, parseInt(query.get("size"), 12)));
            int total = all.size();
            int from = Math.min(total, (page - 1) * size);
            int to = Math.min(total, from + size);
            User viewer = manager.getUserByToken(tokenOf(ex));
            ok(ex, "{\"total\":" + total + ",\"page\":" + page + ",\"size\":" + size
                    + ",\"items\":" + spotsJson(all.subList(from, to), viewer) + "}");
            return;
        }
        if (path.equals("/api/spots") && method.equals("POST")) {
            if (!requireAdmin(ex)) return;
            Spot s = spotFromBody(readJsonBody(ex), -1, null);
            if (s.getId() <= 0) { fail(ex, 400, "编号必须为正整数"); return; }
            if (s.getName().isBlank()) { fail(ex, 400, "景点名称不能为空"); return; }
            if (!manager.addSpot(s)) { fail(ex, 409, "编号已存在，请更换"); return; }
            manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                    "新增景点", s.getName(), "编号 " + s.getId());
            ok(ex, "{\"message\":\"新增成功\",\"item\":" + spotJson(manager.getSpotById(s.getId())) + "}");
            return;
        }
        if (seg.length >= 4 && seg[2].equals("spots")) {
            int id = parseInt(seg[3], -1);
            if (id < 0) { fail(ex, 400, "景点编号不合法"); return; }

            if (seg.length == 4 && method.equals("GET")) {
                Spot s = manager.getSpotById(id);
                if (s == null) { fail(ex, 404, "景点不存在"); return; }
                ok(ex, "{\"item\":" + spotJson(s, manager.getUserByToken(tokenOf(ex))) + "}");
                return;
            }
            if (seg.length == 4 && method.equals("PUT")) {
                if (!requireAdmin(ex)) return;
                Spot existing = manager.getSpotById(id);
                if (existing == null) { fail(ex, 404, "景点不存在"); return; }
                Spot s = spotFromBody(readJsonBody(ex), id, existing);
                if (s.getName().isBlank()) { fail(ex, 400, "景点名称不能为空"); return; }
                if (!manager.updateSpot(s)) { fail(ex, 404, "景点不存在"); return; }
                manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                        "修改景点", manager.getSpotById(id).getName(), "编号 " + id);
                ok(ex, "{\"message\":\"修改成功\",\"item\":" + spotJson(manager.getSpotById(id)) + "}");
                return;
            }
            if (seg.length == 4 && method.equals("DELETE")) {
                if (!requireAdmin(ex)) return;
                Spot existing = manager.getSpotById(id);
                if (existing == null) { fail(ex, 404, "景点不存在"); return; }
                String name = existing.getName();
                if (!manager.deleteSpot(id)) { fail(ex, 404, "景点不存在"); return; }
                manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                        "删除景点", name, "编号 " + id);
                ok(ex, "{\"message\":\"删除成功\"}");
                return;
            }
            if (seg.length == 5 && method.equals("DELETE")
                    && (seg[4].equals("like") || seg[4].equals("favorite"))) {
                User u = requireUser(ex); if (u == null) return;
                boolean isLike = seg[4].equals("like");
                Spot s = isLike ? manager.unlikeSpot(id, u) : manager.unfavoriteSpot(id, u);
                if (s == null) { fail(ex, 404, "景点不存在"); return; }
                ok(ex, "{\"message\":\"" + (isLike ? "已取消点赞" : "已取消收藏") + "\",\""
                        + (isLike ? "liked" : "favorited") + "\":false,\"item\":"
                        + spotJson(s, u) + "}");
                return;
            }
            if (seg.length == 5 && method.equals("POST")) {
                switch (seg[4]) {
                    case "like": {
                        User u = requireUser(ex); if (u == null) return;
                        Spot s = manager.likeSpot(id, u);
                        if (s == null) { fail(ex, 404, "景点不存在"); return; }
                        ok(ex, "{\"liked\":true,\"item\":" + spotJson(s, u) + "}");
                        return;
                    }
                    case "favorite": {
                        User u = requireUser(ex); if (u == null) return;
                        Spot s = manager.favoriteSpot(id, u);
                        if (s == null) { fail(ex, 404, "景点不存在"); return; }
                        ok(ex, "{\"favorited\":true,\"item\":" + spotJson(s, u) + "}");
                        return;
                    }
                    case "share": {
                        Spot s = manager.shareSpot(id);
                        if (s == null) { fail(ex, 404, "景点不存在"); return; }
                        ok(ex, "{\"item\":" + spotJson(s, manager.getUserByToken(tokenOf(ex))) + "}");
                        return;
                    }
                    case "view": {
                        // 游客可浏览计数；登录用户同时记录浏览足迹
                        User u = manager.getUserByToken(tokenOf(ex));
                        Spot s = manager.addView(id, u);
                        if (s == null) { fail(ex, 404, "景点不存在"); return; }
                        ok(ex, "{\"item\":" + spotJson(s, u) + "}");
                        return;
                    }
                    case "image": {
                        if (!requireAdmin(ex)) return;
                        Spot s = manager.getSpotById(id);
                        if (s == null) { fail(ex, 404, "景点不存在"); return; }
                        MultipartFile file = readMultipartFile(ex);
                        if (file == null || file.bytes.length == 0) { fail(ex, 400, "未收到图片文件"); return; }
                        if (file.bytes.length > 5 * 1024 * 1024) { fail(ex, 400, "图片不能超过 5MB"); return; }
                        String name = manager.getFileManager().saveImage(file.bytes, file.filename);
                        s.setImagePath(name);
                        s.setUpdatedAt(SpotManager.now());
                        manager.save();
                        manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                                "上传图片", s.getName(), name);
                        ok(ex, "{\"message\":\"图片上传成功\",\"imagePath\":\"" + name
                                + "\",\"item\":" + spotJson(s) + "}");
                        return;
                    }
                    case "comments": {
                        User u = manager.getUserByToken(tokenOf(ex));
                        if (u == null) { fail(ex, 401, "请先登录后发表评论"); return; }
                        Map<String, Object> body = readJsonBody(ex);
                        String content = FileManager.str(body, "content").trim();
                        if (content.isEmpty()) { fail(ex, 400, "评论内容不能为空"); return; }
                        int rating = FileManager.num(body, "rating");
                        if (rating < 1 || rating > 5) rating = 5;
                        String image = FileManager.str(body, "image").trim();
                        if (image.isEmpty()) image = FileManager.str(body, "imageUrl").trim();
                        if (image.length() > 500 || image.contains("..")) {
                            fail(ex, 400, "评论配图地址不合法"); return;
                        }
                        Comment c = manager.addComment(id, u.getNickname(), content, rating,
                                u.getUsername(), image);
                        if (c == null) { fail(ex, 404, "景点不存在"); return; }
                        ok(ex, "{\"message\":\"评论发表成功\",\"item\":" + commentJson(c) + "}");
                        return;
                    }
                    default:
                        fail(ex, 404, "接口不存在");
                        return;
                }
            }
            if (seg.length == 5 && seg[4].equals("comments") && method.equals("GET")) {
                if (manager.getSpotById(id) == null) { fail(ex, 404, "景点不存在"); return; }
                User viewer = manager.getUserByToken(tokenOf(ex));
                boolean admin = viewer != null && viewer.isAdmin();
                String filter = query.getOrDefault("filter", "all");
                String star = query.get("star");
                if (star != null && !star.isEmpty()) filter = "star" + star;
                List<Comment> list = manager.queryTopComments(id, filter,
                        query.getOrDefault("sort", "hot"), query.getOrDefault("keyword", ""), admin);
                int page = Math.max(1, parseInt(query.get("page"), 1));
                int size = Math.max(1, Math.min(100, parseInt(query.get("size"), 10)));
                int total = list.size();
                int from = Math.min(total, (page - 1) * size);
                int to = Math.min(total, from + size);
                ok(ex, "{\"total\":" + total + ",\"page\":" + page + ",\"size\":" + size
                        + ",\"summary\":" + summaryJson(manager.commentSummary(id))
                        + ",\"items\":" + commentsJson(list.subList(from, to), viewer) + "}");
                return;
            }
            // 单景点推荐/轮播开关（后台）
            if (seg.length == 5 && seg[4].equals("recommend") && method.equals("PUT")) {
                if (!requireAdmin(ex)) return;
                if (manager.getSpotById(id) == null) { fail(ex, 404, "景点不存在"); return; }
                Map<String, Object> body = readJsonBody(ex);
                manager.updateRecommendations(List.of(new int[]{id,
                        body.containsKey("recommended") ? (FileManager.bool(body, "recommended", false) ? 1 : 0) : -1,
                        body.containsKey("carousel") ? (FileManager.bool(body, "carousel", false) ? 1 : 0) : -1,
                        body.containsKey("sortOrder") ? FileManager.num(body, "sortOrder") : -999}));
                manager.recordOperation(manager.getUserByToken(tokenOf(ex)).getUsername(),
                        "推荐轮播管理", manager.getSpotById(id).getName(), "编号 " + id);
                ok(ex, "{\"message\":\"已更新\",\"item\":" + spotJson(manager.getSpotById(id)) + "}");
                return;
            }
            if (seg.length == 5 && seg[4].equals("image") && method.equals("GET")) {
                Spot s = manager.getSpotById(id);
                if (s == null || s.getImagePath() == null || s.getImagePath().isEmpty()) {
                    fail(ex, 404, "该景点暂无图片");
                    return;
                }
                Path img = manager.getFileManager().imagePath(s.getImagePath());
                if (!Files.exists(img)) { fail(ex, 404, "图片文件不存在"); return; }
                String lower = img.getFileName().toString().toLowerCase(Locale.ROOT);
                String type = lower.endsWith(".png") ? "image/png"
                        : lower.endsWith(".gif") ? "image/gif"
                        : lower.endsWith(".webp") ? "image/webp" : "image/jpeg";
                send(ex, 200, type, Files.readAllBytes(img));
                return;
            }
        }

        fail(ex, 404, "接口不存在：" + method + " " + path);
    }

    // ================= 辅助 =================
    /** 要求登录：未登录返回 401 并返回 null。 */
    private User requireUser(HttpExchange ex) throws IOException {
        User u = manager.getUserByToken(tokenOf(ex));
        if (u == null) fail(ex, 401, "请先登录");
        return u;
    }

    private boolean requireAdmin(HttpExchange ex) throws IOException {
        User u = manager.getUserByToken(tokenOf(ex));
        if (u == null) { fail(ex, 401, "请先登录"); return false; }
        if (!u.isAdmin()) { fail(ex, 403, "需要管理员权限"); return false; }
        return true;
    }

    private String tokenOf(HttpExchange ex) {
        String auth = ex.getRequestHeaders().getFirst("Authorization");
        if (auth != null && auth.startsWith("Bearer ")) return auth.substring(7).trim();
        String x = ex.getRequestHeaders().getFirst("X-Token");
        return x == null ? "" : x.trim();
    }

    /**
     * 从请求体构建景点。base 非空（PUT 修改）时，请求体未提供的字段保留原值，
     * 避免前端只传部分字段时把推荐/轮播等新字段清掉。
     */
    private Spot spotFromBody(Map<String, Object> body, int fixedId, Spot base) {
        String type = FileManager.str(body, "type");
        if (type.isBlank()) type = base != null ? base.getType() : "园林景点";
        Spot s = FileManager.createSpot(type);
        s.setId(fixedId > 0 ? fixedId : FileManager.num(body, "id"));
        s.setName(body.containsKey("name") ? FileManager.str(body, "name").trim()
                : base != null ? base.getName() : "");
        s.setAddress(body.containsKey("address") ? FileManager.str(body, "address").trim()
                : base != null ? base.getAddress() : "");
        s.setTicketPrice(body.containsKey("ticketPrice")
                ? Math.max(0, FileManager.dnum(body, "ticketPrice"))
                : base != null ? base.getTicketPrice() : 0);
        String open = body.containsKey("openTime") ? FileManager.str(body, "openTime").trim()
                : base != null ? base.getOpenTime() : "";
        s.setOpenTime(open.isEmpty() ? "以景区公告为准" : open);
        s.setDescription(body.containsKey("description") ? FileManager.str(body, "description")
                : base != null ? base.getDescription() : "");
        s.setImagePath(body.containsKey("imagePath") ? FileManager.str(body, "imagePath")
                : base != null ? base.getImagePath() : "");
        s.setTags(body.containsKey("tags") ? FileManager.str(body, "tags")
                : base != null ? base.getTags() : "");
        s.setFeature(body.containsKey("feature") ? FileManager.str(body, "feature")
                : base != null ? base.getFeature() : "");
        String region = body.containsKey("region") ? FileManager.str(body, "region").trim()
                : base != null ? base.getRegion() : "";
        s.setRegion(region.isEmpty() ? Spot.deriveRegion(s.getAddress()) : region);
        s.setOpenStatus(body.containsKey("openStatus") ? FileManager.str(body, "openStatus").trim()
                : base != null ? base.getOpenStatus() : "信息待确认");
        s.setRecommended(body.containsKey("recommended")
                ? FileManager.bool(body, "recommended", false)
                : base != null && base.isRecommended());
        s.setCarousel(body.containsKey("carousel")
                ? FileManager.bool(body, "carousel", false)
                : base != null && base.isCarousel());
        s.setSortOrder(body.containsKey("sortOrder") ? FileManager.num(body, "sortOrder")
                : base != null ? base.getSortOrder() : 0);
        s.setLongitude(body.containsKey("longitude") ? FileManager.dnum(body, "longitude")
                : base != null ? base.getLongitude() : 0);
        s.setLatitude(body.containsKey("latitude") ? FileManager.dnum(body, "latitude")
                : base != null ? base.getLatitude() : 0);
        return s;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> readJsonBody(HttpExchange ex) throws IOException {
        byte[] bytes = ex.getRequestBody().readAllBytes();
        if (bytes.length == 0) return new LinkedHashMap<>();
        try {
            Object parsed = FileManager.Json.parse(new String(bytes, StandardCharsets.UTF_8));
            if (parsed instanceof Map) return (Map<String, Object>) parsed;
        } catch (Exception ignored) { }
        return new LinkedHashMap<>();
    }

    private static final class MultipartFile {
        String filename;
        byte[] bytes;
    }

    /** 手工解析 multipart/form-data，取出第一个文件字段。 */
    private MultipartFile readMultipartFile(HttpExchange ex) throws IOException {
        byte[] body = ex.getRequestBody().readAllBytes();
        String contentType = ex.getRequestHeaders().getFirst("Content-Type");
        if (contentType == null || !contentType.contains("boundary=")) {
            // 非 multipart 时按原始图片字节处理
            if (body.length == 0) return null;
            MultipartFile f = new MultipartFile();
            f.filename = "upload.jpg";
            f.bytes = body;
            return f;
        }
        String boundary = contentType.substring(contentType.indexOf("boundary=") + 9).trim();
        if (boundary.startsWith("\"") && boundary.endsWith("\"") && boundary.length() > 1) {
            boundary = boundary.substring(1, boundary.length() - 1);
        }
        byte[] marker = ("--" + boundary).getBytes(StandardCharsets.UTF_8);
        int idx = 0;
        while (true) {
            int start = indexOf(body, marker, idx);
            if (start < 0) return null;
            int headerStart = start + marker.length;
            // 跳过 \r\n
            if (headerStart + 1 < body.length && body[headerStart] == '\r') headerStart += 2;
            else if (headerStart < body.length && body[headerStart] == '\n') headerStart += 1;
            if (headerStart + 1 < body.length && body[headerStart] == '-' ) return null; // 结束标记
            int headerEnd = indexOf(body, "\r\n\r\n".getBytes(StandardCharsets.UTF_8), headerStart);
            int sepLen = 4;
            if (headerEnd < 0) {
                headerEnd = indexOf(body, "\n\n".getBytes(StandardCharsets.UTF_8), headerStart);
                sepLen = 2;
            }
            if (headerEnd < 0) return null;
            String headers = new String(body, headerStart, headerEnd - headerStart, StandardCharsets.UTF_8);
            int dataStart = headerEnd + sepLen;
            int next = indexOf(body, marker, dataStart);
            if (next < 0) return null;
            int dataEnd = next;
            // 去掉数据末尾的 \r\n
            if (dataEnd >= 2 && body[dataEnd - 2] == '\r' && body[dataEnd - 1] == '\n') dataEnd -= 2;
            else if (dataEnd >= 1 && body[dataEnd - 1] == '\n') dataEnd -= 1;
            if (headers.contains("filename=")) {
                MultipartFile f = new MultipartFile();
                int a = headers.indexOf("filename=\"");
                if (a >= 0) {
                    int b = headers.indexOf('"', a + 10);
                    f.filename = b > a ? headers.substring(a + 10, b) : "upload.jpg";
                } else f.filename = "upload.jpg";
                f.bytes = Arrays.copyOfRange(body, dataStart, Math.max(dataStart, dataEnd));
                return f;
            }
            idx = next;
        }
    }

    private int indexOf(byte[] hay, byte[] needle, int from) {
        outer:
        for (int i = Math.max(0, from); i + needle.length <= hay.length; i++) {
            for (int j = 0; j < needle.length; j++) {
                if (hay[i + j] != needle[j]) continue outer;
            }
            return i;
        }
        return -1;
    }

    private Map<String, String> parseQuery(String raw) {
        Map<String, String> map = new HashMap<>();
        if (raw == null || raw.isEmpty()) return map;
        for (String pair : raw.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0) {
                map.put(URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8),
                        URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8));
            }
        }
        return map;
    }

    private int parseInt(String s, int def) {
        try { return Integer.parseInt(s); } catch (Exception e) { return def; }
    }

    private void addCors(HttpExchange ex) {
        ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        ex.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Token");
    }

    private void send(HttpExchange ex, int code, String type, byte[] bytes) throws IOException {
        ex.getResponseHeaders().set("Content-Type", type);
        ex.sendResponseHeaders(code, bytes.length == 0 ? -1 : bytes.length);
        if (bytes.length > 0) {
            try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
        }
    }

    private void sendJson(HttpExchange ex, int code, String json) throws IOException {
        send(ex, code, "application/json; charset=utf-8", json.getBytes(StandardCharsets.UTF_8));
    }

    private void ok(HttpExchange ex, String inner) throws IOException {
        // inner 形如 {"message":...} 或 {"items":...}，统一包上 success
        String body = inner.startsWith("{")
                ? "{\"success\":true," + inner.substring(1)
                : "{\"success\":true,\"data\":" + inner + "}";
        sendJson(ex, 200, body);
    }

    private void fail(HttpExchange ex, int code, String message) throws IOException {
        sendJson(ex, code, "{\"success\":false,\"message\":\"" + esc(message) + "\"}");
    }

    private static String esc(String s) {
        return FileManager.escape(s == null ? "" : s);
    }


    /** 读取运行目录 config.properties（不存在则返回空配置，不报错）。 */
    private Properties loadConfig() {
        Properties p = new Properties();
        Path f = Paths.get("config.properties");
        if (Files.exists(f)) {
            try (InputStream in = Files.newInputStream(f)) { p.load(in); } catch (Exception ignored) { }
        }
        return p;
    }

    private static String csvCell(Object v) {
        String t = v == null ? "" : String.valueOf(v);
        return "\"" + t.replace("\"", "\"\"") + "\"";
    }

    private String spotsCsv() {
        StringBuilder sb = new StringBuilder("编号,名称,分类,地区,地址,门票,开放时间,开放状态,评分,浏览,点赞,收藏,推荐,轮播,经度,\u7eac度,更新时间\n");
        for (Spot s : manager.getAllSpots()) {
            sb.append(String.join(",", csvCell(s.getId()), csvCell(s.getName()), csvCell(s.getType()),
                    csvCell(s.getRegion()), csvCell(s.getAddress()), csvCell(s.getTicketLabel()),
                    csvCell(s.getOpenTime()), csvCell(s.getOpenStatus()), csvCell(s.getAverageRating()),
                    csvCell(s.getViewCount()), csvCell(s.getLikeCount()), csvCell(s.getFavoriteCount()),
                    csvCell(s.isRecommended() ? "是" : "否"), csvCell(s.isCarousel() ? "是" : "否"),
                    csvCell(s.getLongitude() == 0 ? "" : s.getLongitude()),
                    csvCell(s.getLatitude() == 0 ? "" : s.getLatitude()),
                    csvCell(s.getUpdatedAt()))).append("\n");
        }
        return sb.toString();
    }

    private String usersCsv() {
        // 仅公开信息，绝不导出密码/哈希
        StringBuilder sb = new StringBuilder("用户名,昵称,角色,注册时间,收藏数,点赞数,状态\n");
        for (User u : manager.getAllUsers()) {
            sb.append(String.join(",", csvCell(u.getUsername()), csvCell(u.getNickname()),
                    csvCell(u.getRole()), csvCell(u.getCreatedAt()),
                    csvCell(u.getFavorites().size()), csvCell(u.getLikes().size()),
                    csvCell(u.isDisabled() ? "已停用" : "正常"))).append("\n");
        }
        return sb.toString();
    }

    private String commentsCsv() {
        StringBuilder sb = new StringBuilder("编号,景点编号,景点名称,昵称,评分,内容,时间\n");
        for (Comment c : manager.getAllComments()) {
            Spot s = manager.getSpotById(c.getSpotId());
            sb.append(String.join(",", csvCell(c.getCommentId()), csvCell(c.getSpotId()),
                    csvCell(s == null ? "" : s.getName()), csvCell(c.getNickname()),
                    csvCell(c.getRating()), csvCell(c.getContent()), csvCell(c.getCreatedAt()))).append("\n");
        }
        return sb.toString();
    }

    /** 备份打包：data 下 JSON + 上传图片，生成 ZIP 字节。 */
    private byte[] backupZip() throws IOException {
        manager.save();
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        try (java.util.zip.ZipOutputStream zos = new java.util.zip.ZipOutputStream(bos)) {
            Path dataDir = manager.getFileManager().getDataDir();
            if (Files.isDirectory(dataDir)) {
                try (java.util.stream.Stream<Path> walk = Files.walk(dataDir)) {
                    for (Path f : (Iterable<Path>) walk.filter(Files::isRegularFile)::iterator) {
                        String name = dataDir.relativize(f).toString().replace('\\', '/');
                        if (name.startsWith("backup-")) continue;
                        zos.putNextEntry(new java.util.zip.ZipEntry(name));
                        Files.copy(f, zos);
                        zos.closeEntry();
                    }
                }
            }
        }
        return bos.toByteArray();
    }

    // ================= JSON 输出 =================
    private String spotJson(Spot s) { return spotJson(s, null); }

    /** 景点 JSON；viewer 非空时附带 liked/favorited（当前用户是否已点赞/收藏）。 */
    private String spotJson(Spot s, User viewer) {
        String image = s.getDisplayImage();
        boolean liked = viewer != null && viewer.getLikes().contains(s.getId());
        boolean favorited = viewer != null && viewer.getFavorites().contains(s.getId());
        return "{"
                + "\"id\":" + s.getId()
                + ",\"name\":\"" + esc(s.getName()) + "\""
                + ",\"address\":\"" + esc(s.getAddress()) + "\""
                + ",\"region\":\"" + esc(s.getRegion()) + "\""
                + ",\"type\":\"" + esc(s.getType()) + "\""
                + ",\"ticketPrice\":" + s.getTicketPrice()
                + ",\"ticketLabel\":\"" + esc(s.getTicketLabel()) + "\""
                + ",\"openTime\":\"" + esc(s.getOpenTime()) + "\""
                + ",\"openStatus\":\"" + esc(s.getOpenStatus()) + "\""
                + ",\"description\":\"" + esc(s.getDescription()) + "\""
                + ",\"imagePath\":\"" + esc(s.getImagePath() == null ? "" : s.getImagePath()) + "\""
                + ",\"image\":\"" + image + "\""
                + ",\"imageUrl\":\"" + image + "\""
                + ",\"tags\":\"" + esc(s.getTags()) + "\""
                + ",\"featureLabel\":\"" + esc(s.getFeatureLabel()) + "\""
                + ",\"feature\":\"" + esc(s.getFeature()) + "\""
                + ",\"viewCount\":" + s.getViewCount()
                + ",\"likeCount\":" + s.getLikeCount()
                + ",\"favoriteCount\":" + s.getFavoriteCount()
                + ",\"shareCount\":" + s.getShareCount()
                + ",\"averageRating\":" + s.getAverageRating()
                + ",\"ratingCount\":" + s.getRatingCount()
                + ",\"commentCount\":" + s.getRatingCount()
                + ",\"recommended\":" + s.isRecommended()
                + ",\"carousel\":" + s.isCarousel()
                + ",\"longitude\":" + s.getLongitude()
                + ",\"latitude\":" + s.getLatitude()
                + ",\"sortOrder\":" + s.getSortOrder()
                + ",\"updatedAt\":\"" + esc(s.getUpdatedAt()) + "\""
                + ",\"liked\":" + liked
                + ",\"favorited\":" + favorited
                + ",\"showInfo\":\"" + esc(s.showInfo()) + "\""
                + "}";
    }

    private String spotsJson(List<Spot> list) { return spotsJson(list, null); }

    private String spotsJson(List<Spot> list, User viewer) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(spotJson(list.get(i), viewer));
        }
        return sb.append(']').toString();
    }

    /** 浏览足迹结构化输出（时间倒序）：spotId/name/image/viewedAt + 完整 spot。 */
    private String historyJson(User u) {
        StringBuilder sb = new StringBuilder("[");
        List<String> history = u.getHistory();
        boolean first = true;
        for (int i = history.size() - 1; i >= 0; i--) {
            String entry = history.get(i);
            int at = entry == null ? -1 : entry.indexOf('@');
            if (at <= 0) continue;
            int spotId = parseInt(entry.substring(0, at), -1);
            Spot s = manager.getSpotById(spotId);
            if (s == null) continue;
            String viewedAt = entry.substring(at + 1);
            if (!first) sb.append(',');
            first = false;
            sb.append("{\"spotId\":").append(spotId)
                    .append(",\"name\":\"").append(esc(s.getName())).append("\"")
                    .append(",\"spotName\":\"").append(esc(s.getName())).append("\"")
                    .append(",\"image\":\"").append(s.getDisplayImage()).append("\"")
                    .append(",\"imageUrl\":\"").append(s.getDisplayImage()).append("\"")
                    .append(",\"viewedAt\":\"").append(esc(viewedAt)).append("\"")
                    .append(",\"spot\":").append(spotJson(s, u))
                    .append('}');
        }
        return sb.append(']').toString();
    }

    private String tripPlanJson(TripPlan tp, User viewer) {
        List<Spot> spots = new ArrayList<>();
        for (int id : tp.getSpotIds()) {
            Spot s = manager.getSpotById(id);
            if (s != null) spots.add(s);
        }
        return "{"
                + "\"id\":" + tp.getId()
                + ",\"username\":\"" + esc(tp.getUsername()) + "\""
                + ",\"name\":\"" + esc(tp.getName()) + "\""
                + ",\"date\":\"" + esc(tp.getDate()) + "\""
                + ",\"note\":\"" + esc(tp.getNote()) + "\""
                + ",\"spotIds\":" + tp.getSpotIds().toString()
                + ",\"spots\":" + spotsJson(spots, viewer)
                + ",\"createdAt\":\"" + esc(tp.getCreatedAt()) + "\""
                + ",\"updatedAt\":\"" + esc(tp.getUpdatedAt()) + "\""
                + "}";
    }

    private String tripPlansJson(List<TripPlan> list, User viewer) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(tripPlanJson(list.get(i), viewer));
        }
        return sb.append(']').toString();
    }

    private String operationsJson(List<OperationRecord> list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            OperationRecord r = list.get(i);
            if (i > 0) sb.append(',');
            sb.append("{\"id\":").append(r.getId())
                    .append(",\"username\":\"").append(esc(r.getUsername())).append("\"")
                    .append(",\"action\":\"").append(esc(r.getAction())).append("\"")
                    .append(",\"target\":\"").append(esc(r.getTarget())).append("\"")
                    .append(",\"detail\":\"").append(esc(r.getDetail())).append("\"")
                    .append(",\"createdAt\":\"").append(esc(r.getCreatedAt())).append("\"}");
        }
        return sb.append(']').toString();
    }

    private String commentJson(Comment c) { return commentJson(c, null); }

    private String commentJson(Comment c, User viewer) {
        return commentJson(c, viewer, manager.replyCounts());
    }

    private String commentJson(Comment c, User viewer, Map<Integer, Integer> replyCounts) {
        Spot s = manager.getSpotById(c.getSpotId());
        boolean likedByMe = viewer != null && c.getLikedBy().contains(viewer.getUsername());
        return "{"
                + "\"commentId\":" + c.getCommentId()
                + ",\"spotId\":" + c.getSpotId()
                + ",\"spotName\":\"" + esc(s == null ? "" : s.getName()) + "\""
                + ",\"nickname\":\"" + esc(c.getNickname()) + "\""
                + ",\"content\":\"" + esc(c.getContent()) + "\""
                + ",\"rating\":" + c.getRating()
                + ",\"createdAt\":\"" + esc(c.getCreatedAt()) + "\""
                + ",\"username\":\"" + esc(c.getUsername() == null ? "" : c.getUsername()) + "\""
                + ",\"image\":\"" + esc(c.getImage()) + "\""
                + ",\"imageUrl\":\"" + esc(c.getImageUrl()) + "\""
                + ",\"hidden\":" + c.isHidden()
                + ",\"parentId\":" + c.getParentId()
                + ",\"likeCount\":" + c.getLikeCount()
                + ",\"replyCount\":" + replyCounts.getOrDefault(c.getCommentId(), 0)
                + ",\"likedByMe\":" + likedByMe
                + ",\"replyTo\":\"" + esc(c.getReplyTo()) + "\""
                + "}";
    }

    private String commentsJson(List<Comment> list) { return commentsJson(list, null); }

    private String commentsJson(List<Comment> list, User viewer) {
        Map<Integer, Integer> rc = manager.replyCounts();
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(commentJson(list.get(i), viewer, rc));
        }
        return sb.append(']').toString();
    }

    @SuppressWarnings("unchecked")
    private String summaryJson(Map<String, Object> m) {
        Map<String, Integer> dist = (Map<String, Integer>) m.get("dist");
        StringBuilder d = new StringBuilder("{");
        int i = 0;
        for (Map.Entry<String, Integer> e : dist.entrySet()) {
            if (i++ > 0) d.append(',');
            d.append('"').append(e.getKey()).append("\":").append(e.getValue());
        }
        d.append('}');
        return "{\"total\":" + m.get("total") + ",\"average\":" + m.get("average")
                + ",\"dist\":" + d + ",\"good\":" + m.get("good") + ",\"mid\":" + m.get("mid")
                + ",\"bad\":" + m.get("bad") + ",\"imageCount\":" + m.get("imageCount")
                + ",\"replyTotal\":" + m.get("replyTotal") + "}";
    }

    private String userJson(User u) {
        StringBuilder history = new StringBuilder("[");
        for (int i = 0; i < u.getHistory().size(); i++) {
            if (i > 0) history.append(',');
            history.append('"').append(esc(u.getHistory().get(i))).append('"');
        }
        history.append(']');
        return "{"
                + "\"username\":\"" + esc(u.getUsername()) + "\""
                + ",\"nickname\":\"" + esc(u.getNickname()) + "\""
                + ",\"role\":\"" + esc(u.getRole()) + "\""
                + ",\"createdAt\":\"" + esc(u.getCreatedAt() == null ? "" : u.getCreatedAt()) + "\""
                + ",\"signature\":\"" + esc(u.getSignature()) + "\""
                + ",\"avatar\":\"" + esc(u.getAvatar()) + "\""
                + ",\"disabled\":" + u.isDisabled()
                + ",\"commentCount\":" + manager.commentCountOfUser(u.getUsername())
                + ",\"favorites\":" + u.getFavorites().toString()
                + ",\"likes\":" + u.getLikes().toString()
                + ",\"history\":" + history
                + "}";
    }

    /** 从请求体构建内容条目；base 非空时未传字段保留原值，兼容 desc/body/img 别名。 */
    private ContentItem contentFromBody(Map<String, Object> body, ContentItem base) {
        ContentItem c = new ContentItem();
        c.setId(body.containsKey("id") ? FileManager.str(body, "id").trim()
                : base != null ? base.getId() : "");
        c.setKind(body.containsKey("kind") ? FileManager.str(body, "kind").trim()
                : base != null ? base.getKind() : "route");
        c.setTitle(body.containsKey("title") ? FileManager.str(body, "title").trim()
                : base != null ? base.getTitle() : "");
        c.setSubtitle(body.containsKey("subtitle") ? FileManager.str(body, "subtitle")
                : body.containsKey("desc") ? FileManager.str(body, "desc")
                : base != null ? base.getSubtitle() : "");
        c.setBody(body.containsKey("body") ? FileManager.str(body, "body")
                : body.containsKey("description") ? FileManager.str(body, "description")
                : base != null ? base.getBody() : "");
        c.setImage(body.containsKey("image") ? FileManager.str(body, "image").trim()
                : body.containsKey("img") ? FileManager.str(body, "img").trim()
                : base != null ? base.getImage() : "");
        c.setDays(body.containsKey("days") ? FileManager.str(body, "days").trim()
                : base != null ? base.getDays() : "");
        c.setTags(body.containsKey("tags") ? FileManager.stringList(body, "tags")
                : base != null ? base.getTags() : List.of());
        c.setSpotIds(body.containsKey("spotIds") ? FileManager.intList(body, "spotIds")
                : base != null ? base.getSpotIds() : List.of());
        c.setSortOrder(body.containsKey("sortOrder") ? FileManager.num(body, "sortOrder")
                : base != null ? base.getSortOrder() : 0);
        c.setEnabled(body.containsKey("enabled") ? FileManager.bool(body, "enabled", true)
                : base == null || base.isEnabled());
        return c;
    }

    private String contentJson(ContentItem c) {
        StringBuilder tags = new StringBuilder("[");
        for (int i = 0; i < c.getTags().size(); i++) {
            if (i > 0) tags.append(',');
            tags.append('"').append(esc(c.getTags().get(i))).append('"');
        }
        tags.append(']');
        return "{"
                + "\"id\":\"" + esc(c.getId()) + "\""
                + ",\"kind\":\"" + esc(c.getKind()) + "\""
                + ",\"title\":\"" + esc(c.getTitle()) + "\""
                + ",\"subtitle\":\"" + esc(c.getSubtitle()) + "\""
                + ",\"desc\":\"" + esc(c.getSubtitle()) + "\""
                + ",\"body\":\"" + esc(c.getBody()) + "\""
                + ",\"description\":\"" + esc(c.getBody()) + "\""
                + ",\"image\":\"" + esc(c.getImage()) + "\""
                + ",\"img\":\"" + esc(c.getImage()) + "\""
                + ",\"days\":\"" + esc(c.getDays()) + "\""
                + ",\"tags\":" + tags
                + ",\"spotIds\":" + c.getSpotIds().toString()
                + ",\"sortOrder\":" + c.getSortOrder()
                + ",\"enabled\":" + c.isEnabled()
                + ",\"updatedAt\":\"" + esc(c.getUpdatedAt()) + "\""
                + "}";
    }

    private String contentsJson(List<ContentItem> list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(contentJson(list.get(i)));
        }
        return sb.append(']').toString();
    }

    @SuppressWarnings("unchecked")
    private String trendJson(Map<String, Object> st) {
        List<Map<String, Object>> trend = (List<Map<String, Object>>) st.get("trend");
        if (trend == null) return "[]";
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < trend.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append("{\"date\":\"").append(esc(String.valueOf(trend.get(i).get("date"))))
              .append("\",\"views\":").append(trend.get(i).get("views")).append('}');
        }
        return sb.append(']').toString();
    }

    @SuppressWarnings("unchecked")
    private String perSpotJson(Map<String, Object> st) {
        List<Map<String, Object>> rows = (List<Map<String, Object>>) st.get("perSpot");
        if (rows == null) return "[]";
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < rows.size(); i++) {
            Map<String, Object> r = rows.get(i);
            if (i > 0) sb.append(',');
            sb.append("{\"id\":").append(r.get("id"))
              .append(",\"name\":\"").append(esc(String.valueOf(r.get("name")))).append("\"")
              .append(",\"commentCount\":").append(r.get("commentCount"))
              .append(",\"replyCount\":").append(r.get("replyCount"))
              .append(",\"averageRating\":").append(r.get("averageRating"))
              .append(",\"likeCount\":").append(r.get("likeCount"))
              .append(",\"favoriteCount\":").append(r.get("favoriteCount"))
              .append(",\"shareCount\":").append(r.get("shareCount"))
              .append(",\"viewCount\":").append(r.get("viewCount")).append('}');
        }
        return sb.append(']').toString();
    }

    private String statsJson() {
        Map<String, Object> st = manager.getStats();
        Map<String, Integer> byCat = (Map<String, Integer>) st.get("byCategory");
        StringBuilder cat = new StringBuilder("{");
        int i = 0;
        for (Map.Entry<String, Integer> e : byCat.entrySet()) {
            if (i++ > 0) cat.append(',');
            cat.append('"').append(esc(e.getKey())).append("\":").append(e.getValue());
        }
        cat.append('}');
        Map<String, Integer> ratingDist = (Map<String, Integer>) st.get("ratingDistribution");
        StringBuilder dist = new StringBuilder("{");
        int j = 0;
        for (Map.Entry<String, Integer> e : ratingDist.entrySet()) {
            if (j++ > 0) dist.append(',');
            dist.append('"').append(esc(e.getKey())).append("\":").append(e.getValue());
        }
        dist.append('}');
        return "{"
                + "\"spotCount\":" + st.get("spotCount")
                + ",\"commentCount\":" + st.get("commentCount")
                + ",\"hiddenCommentCount\":" + st.get("hiddenCommentCount")
                + ",\"contentCount\":" + st.get("contentCount")
                + ",\"userCount\":" + st.get("userCount")
                + ",\"averageRating\":" + st.get("averageRating")
                + ",\"totalViews\":" + st.get("totalViews")
                + ",\"totalLikes\":" + st.get("totalLikes")
                + ",\"likeTotal\":" + st.get("likeTotal")
                + ",\"totalFavorites\":" + st.get("totalFavorites")
                + ",\"favoriteTotal\":" + st.get("favoriteTotal")
                + ",\"totalShares\":" + st.get("totalShares")
                + ",\"shareTotal\":" + st.get("shareTotal")
                + ",\"replyCount\":" + st.get("replyCount")
                + ",\"commentLikeTotal\":" + st.get("commentLikeTotal")
                + ",\"perSpot\":" + perSpotJson(st)
                + ",\"byCategory\":" + cat
                + ",\"categoryDistribution\":" + cat
                + ",\"ratingDistribution\":" + dist
                + ",\"hotTop5\":" + spotsJson((List<Spot>) st.get("hotTop5"))
                + ",\"topSpots\":" + spotsJson((List<Spot>) st.get("topSpots"))
                + ",\"ratingRanking\":" + spotsJson((List<Spot>) st.get("ratingRanking"))
                + ",\"trend\":" + trendJson(st)
                + ",\"recentComments\":" + commentsJson((List<Comment>) st.get("recentComments"))
                + "}";
    }
}
