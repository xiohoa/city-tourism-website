package com.fuyang.tourism.service;

import com.fuyang.tourism.model.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

/**
 * 文件 IO 持久化类：景点/评论/用户保存为 data/*.json（UTF-8），图片保存到 data/images/。
 * JSON 使用 Java 原生方式手工拼接与解析，不依赖第三方库，并处理转义字符。
 */
public class FileManager {
    private final Path dataDir;
    private final Path spotsFile;
    private final Path commentsFile;
    private final Path usersFile;
    private final Path tripPlansFile;
    private final Path operationsFile;
    private final Path contentsFile;
    private final Path imagesDir;

    public FileManager() {
        String dir = System.getProperty("fuyang.data.dir",
                System.getenv().getOrDefault("FUYANG_DATA_DIR", "data"));
        this.dataDir = Paths.get(dir);
        this.spotsFile = dataDir.resolve("spots.json");
        this.commentsFile = dataDir.resolve("comments.json");
        this.usersFile = dataDir.resolve("users.json");
        this.tripPlansFile = dataDir.resolve("trip-plans.json");
        this.operationsFile = dataDir.resolve("operations.json");
        this.contentsFile = dataDir.resolve("contents.json");
        this.imagesDir = dataDir.resolve("images");
        try {
            Files.createDirectories(imagesDir);
        } catch (IOException e) {
            System.err.println("创建数据目录失败：" + e.getMessage());
        }
    }

    public Path getDataDir() { return dataDir; }
    public Path getImagesDir() { return imagesDir; }
    public boolean hasData() { return Files.exists(spotsFile); }
    public boolean hasContents() { return Files.exists(contentsFile); }
    public Path getContentsFile() { return contentsFile; }

    /** 按分类创建对应子类对象（多态工厂）。 */
    public static Spot createSpot(String type) {
        if (type == null) return new GardenSpot();
        switch (type) {
            case "红色旅游": return new RedSite();
            case "古桥古塔": return new BridgeTowerSpot();
            case "历史古迹": return new HeritageSpot();
            case "人文场馆": return new VenueSpot();
            case "生态景区": return new EcoSpot();
            case "园林景点":
            default: return new GardenSpot();
        }
    }

    // ================= 保存 =================
    public synchronized void saveAll(List<Spot> spots, List<Comment> comments, Collection<User> users) {
        try {
            Files.createDirectories(imagesDir);
            writeText(spotsFile, spotsToJson(spots));
            writeText(commentsFile, commentsToJson(comments));
            writeText(usersFile, usersToJson(users));
        } catch (IOException e) {
            System.err.println("保存数据失败：" + e.getMessage());
        }
    }

    private void writeText(Path file, String text) throws IOException {
        Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
        Files.writeString(tmp, text, StandardCharsets.UTF_8);
        try {
            Files.move(tmp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } catch (AtomicMoveNotSupportedException e) {
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private String spotsToJson(List<Spot> spots) {
        StringBuilder sb = new StringBuilder("[\n");
        for (int i = 0; i < spots.size(); i++) {
            Spot s = spots.get(i);
            sb.append("  {");
            field(sb, "id", s.getId()); sb.append(',');
            field(sb, "name", s.getName()); sb.append(',');
            field(sb, "address", s.getAddress()); sb.append(',');
            field(sb, "type", s.getType()); sb.append(',');
            field(sb, "ticketPrice", s.getTicketPrice()); sb.append(',');
            field(sb, "openTime", s.getOpenTime()); sb.append(',');
            field(sb, "description", s.getDescription()); sb.append(',');
            field(sb, "imagePath", s.getImagePath() == null ? "" : s.getImagePath()); sb.append(',');
            field(sb, "tags", s.getTags()); sb.append(',');
            field(sb, "feature", s.getFeature()); sb.append(',');
            field(sb, "viewCount", s.getViewCount()); sb.append(',');
            field(sb, "likeCount", s.getLikeCount()); sb.append(',');
            field(sb, "favoriteCount", s.getFavoriteCount()); sb.append(',');
            field(sb, "shareCount", s.getShareCount()); sb.append(',');
            field(sb, "region", s.getRegion()); sb.append(',');
            field(sb, "openStatus", s.getOpenStatus()); sb.append(',');
            field(sb, "recommended", s.isRecommended()); sb.append(',');
            field(sb, "carousel", s.isCarousel()); sb.append(',');
            field(sb, "sortOrder", s.getSortOrder()); sb.append(',');
            field(sb, "updatedAt", s.getUpdatedAt()); sb.append(',');
            field(sb, "longitude", s.getLongitude()); sb.append(',');
            field(sb, "latitude", s.getLatitude());
            sb.append('}').append(i + 1 < spots.size() ? ",\n" : "\n");
        }
        return sb.append("]\n").toString();
    }

    private String commentsToJson(List<Comment> comments) {
        StringBuilder sb = new StringBuilder("[\n");
        for (int i = 0; i < comments.size(); i++) {
            Comment c = comments.get(i);
            sb.append("  {");
            field(sb, "commentId", c.getCommentId()); sb.append(',');
            field(sb, "spotId", c.getSpotId()); sb.append(',');
            field(sb, "nickname", c.getNickname()); sb.append(',');
            field(sb, "content", c.getContent()); sb.append(',');
            field(sb, "rating", c.getRating()); sb.append(',');
            field(sb, "createdAt", c.getCreatedAt()); sb.append(',');
            field(sb, "username", c.getUsername() == null ? "" : c.getUsername()); sb.append(',');
            field(sb, "image", c.getImage()); sb.append(',');
            field(sb, "hidden", c.isHidden()); sb.append(',');
            field(sb, "parentId", c.getParentId()); sb.append(',');
            field(sb, "likeCount", c.getLikeCount()); sb.append(',');
            field(sb, "replyTo", c.getReplyTo()); sb.append(',');
            field(sb, "likedBy", String.join(",", c.getLikedBy()));
            sb.append('}').append(i + 1 < comments.size() ? ",\n" : "\n");
        }
        return sb.append("]\n").toString();
    }

    private String usersToJson(Collection<User> users) {
        StringBuilder sb = new StringBuilder("[\n");
        int i = 0;
        for (User u : users) {
            sb.append("  {");
            field(sb, "username", u.getUsername()); sb.append(',');
            // 明文禁止落盘：写入前兜底哈希（旧哈希原样保留，登录后升级）
            String storedPw = u.getPassword();
            if (storedPw != null && !PasswordHasher.isHashed(storedPw)
                    && !PasswordHasher.isLegacyHash(storedPw)) {
                storedPw = PasswordHasher.hash(storedPw);
                u.setPassword(storedPw);
            }
            field(sb, "password", storedPw); sb.append(',');
            field(sb, "nickname", u.getNickname()); sb.append(',');
            field(sb, "role", u.getRole()); sb.append(',');
            field(sb, "createdAt", u.getCreatedAt() == null ? "" : u.getCreatedAt()); sb.append(',');
            sb.append("\"favorites\":").append(u.getFavorites().toString()); sb.append(',');
            sb.append("\"likes\":").append(u.getLikes().toString()); sb.append(',');
            sb.append("\"history\":").append(stringArrayJson(u.getHistory())); sb.append(',');
            field(sb, "signature", u.getSignature()); sb.append(',');
            field(sb, "avatar", u.getAvatar()); sb.append(',');
            field(sb, "disabled", u.isDisabled());
            sb.append('}').append(++i < users.size() ? ",\n" : "\n");
        }
        return sb.append("]\n").toString();
    }

    private void field(StringBuilder sb, String key, Object value) {
        sb.append('"').append(key).append("\":");
        if (value instanceof Number || value instanceof Boolean) sb.append(value);
        else sb.append('"').append(escape(value == null ? "" : value.toString())).append('"');
    }

    private String stringArrayJson(List<String> list) {
        StringBuilder sb = new StringBuilder("[");
        if (list != null) {
            for (int i = 0; i < list.size(); i++) {
                if (i > 0) sb.append(',');
                sb.append('"').append(escape(list.get(i) == null ? "" : list.get(i))).append('"');
            }
        }
        return sb.append(']').toString();
    }

    /** 保存行程计划到 data/trip-plans.json。 */
    public synchronized void saveTripPlans(List<TripPlan> plans) {
        try {
            Files.createDirectories(dataDir);
            StringBuilder sb = new StringBuilder("[\n");
            for (int i = 0; i < plans.size(); i++) {
                TripPlan tp = plans.get(i);
                sb.append("  {");
                field(sb, "id", tp.getId()); sb.append(',');
                field(sb, "username", tp.getUsername()); sb.append(',');
                field(sb, "name", tp.getName()); sb.append(',');
                field(sb, "date", tp.getDate()); sb.append(',');
                field(sb, "note", tp.getNote()); sb.append(',');
                sb.append("\"spotIds\":").append(tp.getSpotIds().toString()); sb.append(',');
                field(sb, "createdAt", tp.getCreatedAt()); sb.append(',');
                field(sb, "updatedAt", tp.getUpdatedAt());
                sb.append('}').append(i + 1 < plans.size() ? ",\n" : "\n");
            }
            writeText(tripPlansFile, sb.append("]\n").toString());
        } catch (IOException e) {
            System.err.println("保存行程计划失败：" + e.getMessage());
        }
    }

    /** 保存最近操作记录到 data/operations.json。 */
    public synchronized void saveOperations(List<OperationRecord> records) {
        try {
            Files.createDirectories(dataDir);
            StringBuilder sb = new StringBuilder("[\n");
            for (int i = 0; i < records.size(); i++) {
                OperationRecord r = records.get(i);
                sb.append("  {");
                field(sb, "id", r.getId()); sb.append(',');
                field(sb, "username", r.getUsername()); sb.append(',');
                field(sb, "action", r.getAction()); sb.append(',');
                field(sb, "target", r.getTarget()); sb.append(',');
                field(sb, "detail", r.getDetail()); sb.append(',');
                field(sb, "createdAt", r.getCreatedAt());
                sb.append('}').append(i + 1 < records.size() ? ",\n" : "\n");
            }
            writeText(operationsFile, sb.append("]\n").toString());
        } catch (IOException e) {
            System.err.println("保存操作记录失败：" + e.getMessage());
        }
    }

    /** JSON 字符串转义。 */
    public static String escape(String s) {
        StringBuilder sb = new StringBuilder();
        for (char ch : s.toCharArray()) {
            switch (ch) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                case '\b': sb.append("\\b"); break;
                case '\f': sb.append("\\f"); break;
                default:
                    if (ch < 0x20) sb.append(String.format("\\u%04x", (int) ch));
                    else sb.append(ch);
            }
        }
        return sb.toString();
    }

    // ================= 读取 =================
    @SuppressWarnings("unchecked")
    public List<Spot> loadSpots() {
        List<Spot> list = new ArrayList<>();
        try {
            if (!Files.exists(spotsFile)) return list;
            Object parsed = Json.parse(Files.readString(spotsFile, StandardCharsets.UTF_8));
            if (!(parsed instanceof List)) return list;
            for (Object o : (List<Object>) parsed) {
                Map<String, Object> m = (Map<String, Object>) o;
                Spot s = createSpot(str(m, "type"));
                s.setId(num(m, "id"));
                s.setName(str(m, "name"));
                s.setAddress(str(m, "address"));
                s.setTicketPrice(dnum(m, "ticketPrice"));
                s.setOpenTime(str(m, "openTime"));
                s.setDescription(str(m, "description"));
                s.setImagePath(str(m, "imagePath"));
                s.setTags(str(m, "tags"));
                s.setFeature(str(m, "feature"));
                s.setViewCount(num(m, "viewCount"));
                s.setLikeCount(num(m, "likeCount"));
                s.setFavoriteCount(num(m, "favoriteCount"));
                s.setShareCount(num(m, "shareCount"));
                String region = str(m, "region");
                s.setRegion(region.isEmpty() ? Spot.deriveRegion(s.getAddress()) : region);
                s.setOpenStatus(str(m, "openStatus"));
                if (m.containsKey("recommended")) {
                    s.setRecommended(bool(m, "recommended", false));
                    s.setCarousel(bool(m, "carousel", false));
                    s.setSortOrder(num(m, "sortOrder"));
                } else {
                    // 旧版数据无推荐字段：按种子顺序补默认推荐/轮播（字段存在时尊重管理员设置）
                    Map<Integer, Integer> seedOrder = Map.of(1, 1, 2, 2, 9, 3, 6, 4, 4, 5);
                    Integer order = seedOrder.get(s.getId());
                    s.setRecommended(order != null);
                    s.setCarousel(order != null && order <= 4);
                    s.setSortOrder(order == null ? 0 : order);
                }
                s.setUpdatedAt(str(m, "updatedAt"));
                s.setLongitude(dnum(m, "longitude"));
                s.setLatitude(dnum(m, "latitude"));
                boolean dup = false;
                for (Spot e : list) if (e.getId() == s.getId()) dup = true;
                if (dup) {
                    System.err.println("景点编号重复，已跳过后一条：编号 " + s.getId());
                } else {
                    list.add(s);
                }
            }
        } catch (Exception e) {
            System.err.println("读取景点数据失败：" + e.getMessage());
        }
        return list;
    }

    @SuppressWarnings("unchecked")
    public List<Comment> loadComments() {
        List<Comment> list = new ArrayList<>();
        try {
            if (!Files.exists(commentsFile)) return list;
            Object parsed = Json.parse(Files.readString(commentsFile, StandardCharsets.UTF_8));
            if (!(parsed instanceof List)) return list;
            for (Object o : (List<Object>) parsed) {
                Map<String, Object> m = (Map<String, Object>) o;
                Comment c = new Comment(num(m, "commentId"), num(m, "spotId"), str(m, "nickname"),
                        str(m, "content"), num(m, "rating"), str(m, "createdAt"), str(m, "username"),
                        str(m, "image"), bool(m, "hidden", false));
                c.setParentId(num(m, "parentId"));
                c.setLikeCount(num(m, "likeCount"));
                c.setReplyTo(str(m, "replyTo"));
                String lb = str(m, "likedBy");
                if (!lb.isEmpty()) for (String x : lb.split(",")) if (!x.isBlank()) c.getLikedBy().add(x.trim());
                boolean dup = false;
                for (Comment e : list) if (e.getCommentId() == c.getCommentId()) dup = true;
                if (!dup) list.add(c);
            }
        } catch (Exception e) {
            System.err.println("读取评论数据失败：" + e.getMessage());
        }
        return list;
    }

    @SuppressWarnings("unchecked")
    public Map<String, User> loadUsers() {
        Map<String, User> map = new LinkedHashMap<>();
        try {
            if (!Files.exists(usersFile)) return map;
            Object parsed = Json.parse(Files.readString(usersFile, StandardCharsets.UTF_8));
            if (!(parsed instanceof List)) return map;
            for (Object o : (List<Object>) parsed) {
                Map<String, Object> m = (Map<String, Object>) o;
                User u = new User(str(m, "username"), str(m, "password"), str(m, "nickname"),
                        str(m, "role"), str(m, "createdAt"));
                u.setFavorites(intList(m, "favorites"));
                u.setLikes(intList(m, "likes"));
                u.setHistory(stringList(m, "history"));
                u.setSignature(str(m, "signature"));
                u.setAvatar(str(m, "avatar"));
                u.setDisabled(bool(m, "disabled", false));
                if (!u.getUsername().isEmpty()) map.put(u.getUsername(), u);
            }
        } catch (Exception e) {
            System.err.println("读取用户数据失败：" + e.getMessage());
        }
        return map;
    }

    /** 读取行程计划；文件不存在返回空列表。 */
    @SuppressWarnings("unchecked")
    public List<TripPlan> loadTripPlans() {
        List<TripPlan> list = new ArrayList<>();
        try {
            if (!Files.exists(tripPlansFile)) return list;
            Object parsed = Json.parse(Files.readString(tripPlansFile, StandardCharsets.UTF_8));
            if (!(parsed instanceof List)) return list;
            for (Object o : (List<Object>) parsed) {
                Map<String, Object> m = (Map<String, Object>) o;
                list.add(new TripPlan(num(m, "id"), str(m, "username"), str(m, "name"),
                        str(m, "date"), str(m, "note"), intList(m, "spotIds"),
                        str(m, "createdAt"), str(m, "updatedAt")));
            }
        } catch (Exception e) {
            System.err.println("读取行程计划失败：" + e.getMessage());
        }
        return list;
    }

    /** 读取操作记录；文件不存在返回空列表。 */
    @SuppressWarnings("unchecked")
    public List<OperationRecord> loadOperations() {
        List<OperationRecord> list = new ArrayList<>();
        try {
            if (!Files.exists(operationsFile)) return list;
            Object parsed = Json.parse(Files.readString(operationsFile, StandardCharsets.UTF_8));
            if (!(parsed instanceof List)) return list;
            for (Object o : (List<Object>) parsed) {
                Map<String, Object> m = (Map<String, Object>) o;
                Object idv = m.get("id");
                long id = idv instanceof Number ? ((Number) idv).longValue() : num(m, "id");
                list.add(new OperationRecord(id, str(m, "username"), str(m, "action"),
                        str(m, "target"), str(m, "detail"), str(m, "createdAt")));
            }
        } catch (Exception e) {
            System.err.println("读取操作记录失败：" + e.getMessage());
        }
        return list;
    }

    /** 保存路线/文化/美食内容到 data/contents.json。 */
    public synchronized void saveContents(List<ContentItem> items) {
        try {
            Files.createDirectories(dataDir);
            StringBuilder sb = new StringBuilder("[\n");
            for (int i = 0; i < items.size(); i++) {
                ContentItem c = items.get(i);
                sb.append("  {");
                field(sb, "id", c.getId()); sb.append(',');
                field(sb, "kind", c.getKind()); sb.append(',');
                field(sb, "title", c.getTitle()); sb.append(',');
                field(sb, "subtitle", c.getSubtitle()); sb.append(',');
                field(sb, "body", c.getBody()); sb.append(',');
                field(sb, "image", c.getImage()); sb.append(',');
                field(sb, "days", c.getDays()); sb.append(',');
                sb.append("\"tags\":").append(stringArrayJson(c.getTags())); sb.append(',');
                sb.append("\"spotIds\":").append(c.getSpotIds().toString()); sb.append(',');
                field(sb, "sortOrder", c.getSortOrder()); sb.append(',');
                field(sb, "enabled", c.isEnabled()); sb.append(',');
                field(sb, "updatedAt", c.getUpdatedAt());
                sb.append('}').append(i + 1 < items.size() ? ",\n" : "\n");
            }
            writeText(contentsFile, sb.append("]\n").toString());
        } catch (IOException e) {
            System.err.println("保存内容数据失败：" + e.getMessage());
        }
    }

    /** 读取路线/文化/美食内容；文件不存在返回空列表（由 SpotManager 决定是否种子化）。 */
    @SuppressWarnings("unchecked")
    public List<ContentItem> loadContents() {
        List<ContentItem> list = new ArrayList<>();
        try {
            if (!Files.exists(contentsFile)) return list;
            Object parsed = Json.parse(Files.readString(contentsFile, StandardCharsets.UTF_8));
            if (!(parsed instanceof List)) return list;
            for (Object o : (List<Object>) parsed) {
                Map<String, Object> m = (Map<String, Object>) o;
                ContentItem c = new ContentItem(str(m, "id"), str(m, "kind"), str(m, "title"),
                        m.containsKey("subtitle") ? str(m, "subtitle") : str(m, "desc"),
                        str(m, "body"),
                        m.containsKey("image") ? str(m, "image") : str(m, "img"),
                        str(m, "days"), stringList(m, "tags"), intList(m, "spotIds"),
                        num(m, "sortOrder"));
                c.setEnabled(bool(m, "enabled", true));
                c.setUpdatedAt(str(m, "updatedAt"));
                if (!c.getId().isEmpty()) list.add(c);
            }
        } catch (Exception e) {
            System.err.println("读取内容数据失败：" + e.getMessage());
        }
        return list;
    }

    /** 保存上传图片，文件名使用 UUID，返回文件名。 */
    public String saveImage(byte[] bytes, String originalName) throws IOException {
        Files.createDirectories(imagesDir);
        String ext = ".jpg";
        if (originalName != null) {
            int dot = originalName.lastIndexOf('.');
            if (dot >= 0) {
                String e = originalName.substring(dot).toLowerCase(Locale.ROOT);
                if (e.matches("\\.(jpg|jpeg|png|gif|webp)")) ext = e;
            }
        }
        String name = UUID.randomUUID() + ext;
        Files.write(imagesDir.resolve(name), bytes);
        return name;
    }

    public Path imagePath(String fileName) {
        // 防目录穿越：只取文件名部分
        return imagesDir.resolve(Paths.get(fileName).getFileName().toString());
    }

    /** 备份 data 目录下的 JSON 到 data/backup-时间戳/。 */
    public String backup() throws IOException {
        String stamp = new java.text.SimpleDateFormat("yyyyMMdd-HHmmss").format(new Date());
        Path dir = dataDir.resolve("backup-" + stamp);
        Files.createDirectories(dir);
        for (Path f : new Path[]{spotsFile, commentsFile, usersFile, tripPlansFile, operationsFile, contentsFile}) {
            if (Files.exists(f)) Files.copy(f, dir.resolve(f.getFileName()), StandardCopyOption.REPLACE_EXISTING);
        }
        return dir.toString();
    }

    public static String str(Map<String, Object> m, String k) {
        Object v = m.get(k);
        return v == null ? "" : v.toString();
    }
    public static int num(Map<String, Object> m, String k) {
        Object v = m.get(k);
        if (v instanceof Number) return ((Number) v).intValue();
        try { return Integer.parseInt(String.valueOf(v)); } catch (Exception e) { return 0; }
    }
    public static double dnum(Map<String, Object> m, String k) {
        Object v = m.get(k);
        if (v instanceof Number) return ((Number) v).doubleValue();
        try { return Double.parseDouble(String.valueOf(v)); } catch (Exception e) { return 0; }
    }

    public static boolean bool(Map<String, Object> m, String k, boolean def) {
        Object v = m.get(k);
        if (v instanceof Boolean) return (Boolean) v;
        if (v instanceof Number) return ((Number) v).intValue() != 0;
        if (v instanceof String) return Boolean.parseBoolean((String) v);
        return def;
    }
    @SuppressWarnings("unchecked")
    public static List<Integer> intList(Map<String, Object> m, String k) {
        List<Integer> out = new ArrayList<>();
        Object v = m.get(k);
        if (v instanceof List) {
            for (Object o : (List<Object>) v) {
                if (o instanceof Number) out.add(((Number) o).intValue());
                else try { out.add(Integer.parseInt(String.valueOf(o).trim())); } catch (Exception ignored) { }
            }
        }
        return out;
    }
    @SuppressWarnings("unchecked")
    public static List<String> stringList(Map<String, Object> m, String k) {
        List<String> out = new ArrayList<>();
        Object v = m.get(k);
        if (v instanceof List) {
            for (Object o : (List<Object>) v) if (o != null) out.add(o.toString());
        }
        return out;
    }

    /** 极简 JSON 解析器：支持对象/数组/字符串（含转义）/数字/布尔/null。 */
    public static final class Json {
        private final String s;
        private int pos;
        private Json(String s) { this.s = s == null ? "" : s; }

        public static Object parse(String text) {
            Json j = new Json(text);
            j.skip();
            Object v = j.value();
            j.skip();
            return v;
        }

        private void skip() { while (pos < s.length() && Character.isWhitespace(s.charAt(pos))) pos++; }

        private Object value() {
            if (pos >= s.length()) return null;
            char c = s.charAt(pos);
            if (c == '{') return object();
            if (c == '[') return array();
            if (c == '"') return string();
            if (s.startsWith("true", pos)) { pos += 4; return Boolean.TRUE; }
            if (s.startsWith("false", pos)) { pos += 5; return Boolean.FALSE; }
            if (s.startsWith("null", pos)) { pos += 4; return null; }
            return number();
        }

        private Map<String, Object> object() {
            Map<String, Object> map = new LinkedHashMap<>();
            pos++; skip();
            if (pos < s.length() && s.charAt(pos) == '}') { pos++; return map; }
            while (pos < s.length()) {
                skip();
                String key = string();
                skip();
                if (pos < s.length() && s.charAt(pos) == ':') pos++;
                skip();
                map.put(key, value());
                skip();
                if (pos < s.length() && s.charAt(pos) == ',') { pos++; continue; }
                if (pos < s.length() && s.charAt(pos) == '}') pos++;
                break;
            }
            return map;
        }

        private List<Object> array() {
            List<Object> list = new ArrayList<>();
            pos++; skip();
            if (pos < s.length() && s.charAt(pos) == ']') { pos++; return list; }
            while (pos < s.length()) {
                skip();
                list.add(value());
                skip();
                if (pos < s.length() && s.charAt(pos) == ',') { pos++; continue; }
                if (pos < s.length() && s.charAt(pos) == ']') pos++;
                break;
            }
            return list;
        }

        private String string() {
            StringBuilder sb = new StringBuilder();
            if (pos < s.length() && s.charAt(pos) == '"') pos++;
            while (pos < s.length()) {
                char c = s.charAt(pos++);
                if (c == '"') break;
                if (c == '\\' && pos < s.length()) {
                    char e = s.charAt(pos++);
                    switch (e) {
                        case 'n': sb.append('\n'); break;
                        case 'r': sb.append('\r'); break;
                        case 't': sb.append('\t'); break;
                        case 'b': sb.append('\b'); break;
                        case 'f': sb.append('\f'); break;
                        case '/': sb.append('/'); break;
                        case 'u':
                            if (pos + 4 <= s.length()) {
                                sb.append((char) Integer.parseInt(s.substring(pos, pos + 4), 16));
                                pos += 4;
                            }
                            break;
                        default: sb.append(e);
                    }
                } else sb.append(c);
            }
            return sb.toString();
        }

        private Number number() {
            int start = pos;
            while (pos < s.length() && "-+0123456789.eE".indexOf(s.charAt(pos)) >= 0) pos++;
            String n = s.substring(start, pos);
            try {
                if (n.contains(".") || n.contains("e") || n.contains("E")) return Double.parseDouble(n);
                return Long.parseLong(n);
            } catch (NumberFormatException e) {
                return 0;
            }
        }
    }
}
