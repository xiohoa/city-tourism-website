package com.fuyang.tourism.service;

import com.fuyang.tourism.model.*;

import java.text.SimpleDateFormat;
import java.util.*;

/**
 * 核心业务管理类：用 ArrayList 管理景点与评论，用 Map 管理用户与登录会话。
 * 游客前端、管理员后台、控制台菜单共享同一个 SpotManager 对象，数据实时同步。
 */
public class SpotManager {
    private final ArrayList<Spot> spots = new ArrayList<>();
    private final ArrayList<Comment> comments = new ArrayList<>();
    private final Map<String, User> users = new LinkedHashMap<>();
    private final Map<String, String> sessions = new HashMap<>(); // token -> username
    private final ArrayList<TripPlan> tripPlans = new ArrayList<>();
    private final ArrayList<OperationRecord> operations = new ArrayList<>(); // 最近50条，旧->新
    private final ArrayList<ContentItem> contents = new ArrayList<>(); // 路线/文化/美食
    private boolean firstInit; // 本次启动是否为首次初始化（data 不存在）
    private final FileManager fileManager = new FileManager();

    // 分类顺序与游客前端 data.js 一致：园林/生态/古桥古塔/历史古迹/人文场馆/红色旅游
    public static final String[] CATEGORIES = {
            "园林景点", "生态景区", "古桥古塔", "历史古迹", "人文场馆", "红色旅游"};

    public SpotManager() {
        load();
    }

    /** 启动时读取 JSON；文件不存在则初始化内置默认数据。 */
    public synchronized void load() {
        firstInit = !fileManager.hasData();
        spots.clear(); comments.clear(); users.clear();
        tripPlans.clear(); operations.clear(); contents.clear();
        tripPlans.addAll(fileManager.loadTripPlans());
        operations.addAll(fileManager.loadOperations());
        trimOperations();
        if (fileManager.hasData()) {
            spots.addAll(fileManager.loadSpots());
            comments.addAll(fileManager.loadComments());
            users.putAll(fileManager.loadUsers());
        }
        if (spots.isEmpty()) seedSpots();
        if (users.isEmpty()) seedUsers();
        if (comments.isEmpty() && !fileManager.hasData()) seedComments();
        contents.addAll(fileManager.loadContents());
        if (contents.isEmpty() && !fileManager.hasContents()) seedContents();
        enrichDemoUsers();
        enrichDemoComments();
        seedTripPlansIfEmpty();
        migrateDescriptions();
        migrateCategories();
        migratePasswords();
        syncSpotComments();
        save();
    }

    /** 本次启动是否为首次初始化（Main 据此打印管理员提示）。 */
    public boolean isFirstInit() { return firstInit; }

    /**
     * 分类一致性迁移：种子景点中八里河/迪沟/生态乐园应为生态景区，
     * 旧数据里若仍是园林景点且名称未改，换成 EcoSpot 子类并保留全部字段/计数/评论。
     * 不删除任何景点/评论/用户。
     */
    private void migrateCategories() {
        Map<Integer, String> ecoSeeds = Map.of(
                1, "八里河旅游区", 3, "迪沟生态旅游区", 5, "阜阳生态乐园");
        for (int i = 0; i < spots.size(); i++) {
            Spot s = spots.get(i);
            String seedName = ecoSeeds.get(s.getId());
            if (seedName != null && seedName.equals(s.getName())
                    && !"生态景区".equals(s.getType())) {
                Spot neo = FileManager.createSpot("生态景区");
                copyAllFields(s, neo);
                spots.set(i, neo);
            }
        }
    }

    /** 把一个景点的全部字段（含计数/图片/推荐/经纬度）复制到另一子类对象。 */
    private void copyAllFields(Spot from, Spot to) {
        copyFields(from, to);
        to.setViewCount(from.getViewCount());
        to.setLikeCount(from.getLikeCount());
        to.setFavoriteCount(from.getFavoriteCount());
        to.setShareCount(from.getShareCount());
        to.setLongitude(from.getLongitude());
        to.setLatitude(from.getLatitude());
        to.setUpdatedAt(from.getUpdatedAt());
        if (from.getImagePath() != null && !from.getImagePath().isEmpty()) {
            to.setImagePath(from.getImagePath());
        }
    }

    /**
     * 密码迁移：存量明文在启动时立即哈希（明文已知，可直接升级）；
     * 旧哈希（SHA-256/MD5）无法反推，保留待登录成功后自动升级。
     */
    private void migratePasswords() {
        for (User u : users.values()) {
            String pw = u.getPassword();
            if (pw != null && !PasswordHasher.isHashed(pw)
                    && !PasswordHasher.isLegacyHash(pw)) {
                u.setPassword(PasswordHasher.hash(pw));
            }
        }
    }

    /** 恢复默认数据（系统设置）。 */
    public synchronized void resetDefault() {
        spots.clear(); comments.clear(); users.clear(); sessions.clear();
        tripPlans.clear(); operations.clear(); contents.clear();
        seedSpots(); seedUsers(); seedComments(); seedContents(); seedTripPlansIfEmpty();
        syncSpotComments();
        save();
    }

    public synchronized void save() {
        fileManager.saveAll(spots, comments, users.values());
        fileManager.saveTripPlans(tripPlans);
        fileManager.saveOperations(operations);
        fileManager.saveContents(contents);
    }

    private void trimOperations() {
        while (operations.size() > 50) operations.remove(0);
    }

    /** 记录一条管理操作（内存+持久化，仅保留最近50条）。 */
    public synchronized void recordOperation(String username, String action, String target, String detail) {
        long nextId = operations.stream().mapToLong(OperationRecord::getId).max().orElse(0) + 1;
        operations.add(new OperationRecord(nextId, username == null ? "" : username,
                action, target == null ? "" : target, detail == null ? "" : detail, now()));
        trimOperations();
        fileManager.saveOperations(operations);
    }

    /** 操作记录列表（时间倒序，最新在前）。 */
    public synchronized List<OperationRecord> getOperations() {
        List<OperationRecord> list = new ArrayList<>(operations);
        Collections.reverse(list);
        return list;
    }

    public FileManager getFileManager() { return fileManager; }

    private void syncSpotComments() {
        for (Spot s : spots) s.setComments(new ArrayList<>());
        for (Comment c : comments) {
            Spot s = getSpotById(c.getSpotId());
            if (s != null) s.addComment(c);
        }
    }

    // ================= 内置数据 =================
    /**
     * 演示种子用户（演示数据）。初始密码由首次运行者通过环境变量
     * FUYANG_DEMO_PASSWORD 自行设置；未设置时随机生成，管理员需设置后
     * 删除 data/ 重新初始化，或通过控制台/后台改密。公开仓库不内置明文密码。
     */
    private String demoPassword() {
        String pw = System.getenv("FUYANG_DEMO_PASSWORD");
        if (pw != null && !pw.isBlank()) return pw;
        return java.util.UUID.randomUUID().toString();
    }

    private void seedUsers() {
        users.put("admin", new User("admin", PasswordHasher.hash(demoPassword()), "管理员", "admin", now()));
        addDemoUser("xiaoli", "小李爱旅行", "周末就出发，阜阳慢慢逛。", java.util.List.of(1,2,6,9), java.util.List.of(1,2,6,9,10),
                java.util.List.of("2@2026-09-04 9:00:00","6@2026-10-08 10:07:00","9@2026-11-12 11:14:00","1@2026-10-16 12:21:00","10@2026-11-20 13:28:00","4@2026-12-24 14:35:00"));
        addDemoUser("azhe", "阿哲", "拍照和走路，总要占一样。", java.util.List.of(6,7,10), java.util.List.of(6,7,10,9),
                java.util.List.of("6@2026-12-04 9:00:00","7@2026-09-08 10:07:00","10@2026-10-12 11:14:00","9@2026-10-16 12:21:00","3@2026-12-20 13:28:00"));
        addDemoUser("momo", "Momo", "湖边散步爱好者。", java.util.List.of(2,5,8), java.util.List.of(2,5,8,1),
                java.util.List.of("2@2026-09-04 9:00:00","8@2026-10-08 10:07:00","5@2026-11-12 11:14:00","2@2026-10-16 12:21:00","1@2026-11-20 13:28:00"));
        addDemoUser("xiaozhou", "小周", "带娃看家乡。", java.util.List.of(5,10,2), java.util.List.of(5,10,11),
                java.util.List.of("10@2026-12-04 9:00:00","5@2026-09-08 10:07:00","11@2026-10-12 11:14:00","2@2026-10-16 12:21:00"));
        addDemoUser("linwan", "林晚", "喜欢傍晚的光。", java.util.List.of(2,9,4), java.util.List.of(2,9,4,6),
                java.util.List.of("9@2026-12-04 9:00:00","2@2026-09-08 10:07:00","4@2026-10-12 11:14:00","6@2026-10-16 12:21:00","9@2026-11-20 13:28:00"));
        addDemoUser("chenxi", "陈曦", "早起看湖的人。", java.util.List.of(1,3,8), java.util.List.of(1,3,8),
                java.util.List.of("1@2026-11-04 9:00:00","3@2026-12-08 10:07:00","8@2026-09-12 11:14:00","5@2026-10-16 12:21:00"));
        addDemoUser("doudou", "豆豆妈", "亲子游记录员。", java.util.List.of(5,1,2), java.util.List.of(5,1),
                java.util.List.of("5@2026-10-04 9:00:00","5@2026-12-08 10:07:00","1@2026-09-12 11:14:00","2@2026-10-16 12:21:00","10@2026-10-20 13:28:00"));
        addDemoUser("laowang", "老王", "老阜阳，爱讲老故事。", java.util.List.of(6,7,9,11), java.util.List.of(6,7,9),
                java.util.List.of("7@2026-11-04 9:00:00","6@2026-11-08 10:07:00","11@2026-12-12 11:14:00","9@2026-10-16 12:21:00"));
        addDemoUser("sasa", "莎莎", "美食和老街不可辜负。", java.util.List.of(9,8), java.util.List.of(9,2,8),
                java.util.List.of("9@2026-09-04 9:00:00","9@2026-10-08 10:07:00","8@2026-12-12 11:14:00","2@2026-10-16 12:21:00"));
        addDemoUser("jianing", "嘉宁", "博物馆常客。", java.util.List.of(10,11,12), java.util.List.of(10,11,12),
                java.util.List.of("10@2026-09-04 9:00:00","11@2026-10-08 10:07:00","12@2026-11-12 11:14:00","10@2026-10-16 12:21:00"));
        addDemoUser("haoran", "浩然", "周末自驾党。", java.util.List.of(1,3,12), java.util.List.of(1,3,12,6),
                java.util.List.of("3@2026-11-04 9:00:00","1@2026-12-08 10:07:00","12@2026-09-12 11:14:00","6@2026-10-16 12:21:00"));
        addDemoUser("yutong", "雨桐", "园林与建筑都爱看。", java.util.List.of(4,6,7), java.util.List.of(4,6,7,10),
                java.util.List.of("4@2026-10-04 9:00:00","7@2026-12-08 10:07:00","6@2026-09-12 11:14:00","10@2026-10-16 12:21:00"));
        addDemoUser("feifei", "菲菲", "出片率第一。", java.util.List.of(2,1,9), java.util.List.of(2,1,9,5),
                java.util.List.of("2@2026-10-04 9:00:00","1@2026-11-08 10:07:00","9@2026-11-12 11:14:00","5@2026-10-16 12:21:00","2@2026-12-20 13:28:00"));
        addDemoUser("dongdong", "东东", "红色研学带队老师。", java.util.List.of(11,12,10), java.util.List.of(11,12),
                java.util.List.of("11@2026-09-04 9:00:00","12@2026-10-08 10:07:00","11@2026-12-12 11:14:00","10@2026-10-16 12:21:00"));
        addDemoUser("xiaoman", "小满", "慢旅行，不赶路。", java.util.List.of(3,4,8,2), java.util.List.of(3,4,8),
                java.util.List.of("3@2026-09-04 9:00:00","4@2026-10-08 10:07:00","8@2026-11-12 11:14:00","2@2026-10-16 12:21:00","3@2026-11-20 13:28:00"));
    }

    private void addDemoUser(String username, String nickname, String signature,
                             List<Integer> favorites, List<Integer> likes, List<String> history) {
        if (users.containsKey(username)) return;
        User u = new User(username, PasswordHasher.hash(demoPassword()), nickname, "user", now());
        u.setSignature(signature);
        u.setFavorites(new ArrayList<>(favorites));
        u.setLikes(new ArrayList<>(likes));
        u.setHistory(new ArrayList<>(history));
        users.put(username, u);
    }

    /** 存量旧种子（5用户）升级：补齐演示用户与互动，不动已有账号数据。 */
    private void enrichDemoUsers() {
        if (users.size() <= 5) seedUsers();
        ensureDemoUsers200();
    }


    /** 12 个景点各自独立的旅行短文案（不编造票价/开放/历史细节）。 */
    private static final Map<Integer, String> DESCRIPTIONS = Map.ofEntries(
        Map.entry(1, "湖面辽阔、岛屿错落，沿湖慢慢走，风里都是水汽。适合留出大半天，带家人把节奏放慢。"),
        Map.entry(2, "颍州西湖的傍晚最动人：湖岸绿树、倒影和晚霞一起落进水里，沿湖散步刚刚好。"),
        Map.entry(3, "绿意层层叠叠，栈道与水面相连。想躲开城市的吵闹，来这里深呼吸。"),
        Map.entry(4, "砖墙、庭院与老树相映成趣，一步一景。适合喜欢园林和老建筑的人慢慢看。"),
        Map.entry(5, "草坪、湖水和摩天轮，亲子出游的轻松选择。孩子放电，大人也能偷个闲。"),
        Map.entry(6, "文峰塔是阜阳最有辨识度的地标。黄昏时分塔影与晚霞同框，值得专程来看一眼。"),
        Map.entry(7, "奎星楼静静立在市区，飞檐与砖木细节值得细看，是城市记忆里的一页。"),
        Map.entry(8, "清颍公园是本地人晨练散步的日常。荷塘、亭台与树荫，藏着阜阳的慢生活。"),
        Map.entry(9, "管仲老街牌坊下烟火气十足，边走边吃、边看老宅，节奏刚刚好。"),
        Map.entry(10, "想了解阜阳从哪里来，先来博物馆。展陈清楚，带孩子来也合适。"),
        Map.entry(11, "庄重安静的纪念空间，参观过程令人动容，适合带孩子了解这段历史。"),
        Map.entry(12, "纪念园开阔肃穆，广场与建筑相衬，是一次值得静下心来的红色之旅。"));

    /** 存量数据迁移：旧模板化简介替换为独立文案，用户自改内容不动。 */
    private void migrateDescriptions() {
        for (Spot s : spots) {
            String d = s.getDescription();
            if (d != null && d.contains("的代表去处之一") && DESCRIPTIONS.containsKey(s.getId())) {
                s.setDescription(DESCRIPTIONS.get(s.getId()));
            }
        }
    }

    private void seedSpots() {
        // 门票统一 0，开放时间统一“以景区公告为准”，简介为课程演示文字。
        Object[][] data = {
            {1, "八里河旅游区", "颍上县", "生态景区", "湖泊生态（课程演示）", "自然风光,湖泊,休闲"},
            {2, "颍州西湖", "颍州区", "园林景点", "湖泊园林（课程演示）", "湖泊,园林,休闲"},
            {3, "迪沟生态旅游区", "颍上县", "生态景区", "生态园林（课程演示）", "生态,园林,休闲"},
            {4, "尤家花园", "颍上县", "园林景点", "花园景观（课程演示）", "花园,园林,观赏"},
            {5, "阜阳生态乐园", "颍泉区", "生态景区", "生态乐园（课程演示）", "生态,乐园,亲子"},
            {6, "阜阳文峰塔", "颍州区", "古桥古塔", "古塔（课程演示）", "古塔,地标,观赏"},
            {7, "奎星楼", "阜阳市区", "历史古迹", "历史建筑（课程演示）", "古迹,建筑,文化"},
            {8, "清颍公园", "颍泉区", "园林景点", "城市公园（课程演示）", "公园,休闲,散步"},
            {9, "管仲老街", "颍上县", "历史古迹", "老街风貌（课程演示）", "老街,文化,漫步"},
            {10, "阜阳市博物馆", "阜阳市区", "人文场馆", "综合展陈（课程演示）", "博物馆,展览,文化"},
            {11, "阜阳市革命烈士纪念馆", "阜阳市", "红色旅游", "纪念展陈（课程演示）", "红色,纪念,教育"},
            {12, "临泉千里跃进大别山纪念园", "临泉县", "红色旅游", "纪念园区（课程演示）", "红色,纪念,园区"},
        };
        // 首页推荐顺序：八里河/颍州西湖/管仲老街/文峰塔/尤家花园，前4个进轮播
        Map<Integer, Integer> recommendOrder = Map.of(1, 1, 2, 2, 9, 3, 6, 4, 4, 5);
        int[] views = {38600,34200,21800,17400,25600,29800,19200,14800,23600,26400,19800,16200};
        int[] likes = {5230,4860,3140,2480,3720,4310,2860,2140,3480,3960,2680,2210};
        int[] favs  = {2680,2410,1520,1180,1830,2140,1390,960,1720,1960,1340,1080};
        int[] shares= {1920,1680,1040,820,1260,1480,940,680,1390,1210,860,740};
        for (int i = 0; i < data.length; i++) {
            Object[] d = data[i];
            Spot s = FileManager.createSpot((String) d[3]);
            s.setId((Integer) d[0]);
            s.setName((String) d[1]);
            s.setAddress((String) d[2]);
            s.setTicketPrice(0);
            s.setOpenTime("以景区公告为准");
            s.setDescription(DESCRIPTIONS.getOrDefault((Integer) d[0], ""));
            s.setImagePath("");
            s.setTags((String) d[5]);
            s.setFeature((String) d[4]);
            s.setViewCount(views[i]);
            s.setLikeCount(likes[i]);
            s.setFavoriteCount(favs[i]);
            s.setShareCount(shares[i]);
            s.setRegion(Spot.deriveRegion(s.getAddress()));
            s.setOpenStatus("信息待确认");
            Integer order = recommendOrder.get(s.getId());
            s.setRecommended(order != null);
            s.setCarousel(order != null && order <= 4);
            s.setSortOrder(order == null ? 0 : order);
            s.setUpdatedAt(now());
            spots.add(s);
        }
    }

    // ================= 美团式评论种子（演示数据） =================
    /** 每景点顶层评价目标数（几百条起步）与楼中楼回复目标数。 */
    public static final int SEED_COMMENTS_PER_SPOT = 320;
    public static final int SEED_REPLIES_PER_SPOT = 110;

    private static final String[] DEMO_SURNAMES = {"王","李","张","刘","陈","杨","黄","赵","吴","周","徐","孙","胡","朱","高","林","何","郭","马","罗"};
    private static final String[] DEMO_GIVEN = {"子涵","浩然","欣怡","宇航","思远","雨桐","嘉宁","晨曦","子墨","若溪","天宇","诗涵","俊杰","晓彤","明轩","语嫣","文博","佳怡","志强","雪儿","建国","小梅","大勇","丽华","海涛","春梅","国强","玉兰","永强","秀英"};
    private static final String[] DEMO_TAGS = {"爱旅行","在路上","慢慢逛","拍照片","带娃游","周末党","老阜阳","新阜阳人","自驾游","散步君"};

    /** 演示用户扩至约200：昵称组合生成，收藏/点赞/足迹确定性伪随机，密码哈希复用一份避免启动慢。 */
    private void ensureDemoUsers200() {
        if (users.size() >= 200) return;
        String sharedHash = PasswordHasher.hash(demoPassword());
        Random rnd = new Random(20261221L);
        int seq = 1;
        while (users.size() < 200) {
            String username = String.format("demo%03d", seq);
            if (!users.containsKey(username)) {
                String nick = DEMO_SURNAMES[(seq * 7) % DEMO_SURNAMES.length]
                        + DEMO_GIVEN[(seq * 13) % DEMO_GIVEN.length]
                        + (seq % 3 == 0 ? "·" + DEMO_TAGS[seq % DEMO_TAGS.length] : "");
                User u = new User(username, sharedHash, nick, "user",
                        String.format("202%d-%02d-%02d 10:00:00", 4 + seq % 3, 1 + seq % 12, 1 + seq % 28));
                List<Integer> fav = new ArrayList<>(), like = new ArrayList<>();
                List<String> hist = new ArrayList<>();
                for (int k = 0; k < 2 + rnd.nextInt(4); k++) {
                    int id = 1 + rnd.nextInt(12);
                    if (!fav.contains(id)) fav.add(id);
                    int id2 = 1 + rnd.nextInt(12);
                    if (!like.contains(id2)) like.add(id2);
                    hist.add((1 + rnd.nextInt(12)) + String.format("@2026-%02d-%02d %02d:%02d:00",
                            1 + rnd.nextInt(12), 1 + rnd.nextInt(28), 8 + rnd.nextInt(11), rnd.nextInt(60)));
                }
                u.setFavorites(fav); u.setLikes(like); u.setHistory(hist);
                u.setSignature("阜阳慢慢逛，记录每一次出发。");
                users.put(username, u);
            }
            seq++;
        }
    }

    private List<User> demoAuthors() {
        List<User> list = new ArrayList<>();
        for (User u : users.values()) if (!u.isAdmin()) list.add(u);
        if (list.isEmpty()) list.addAll(users.values());
        return list;
    }

    private static final Map<Integer, String[]> SPOT_HIGHLIGHTS = Map.ofEntries(
        Map.entry(1, new String[]{"湖面辽阔","岛屿错落","沿湖栈道","水上风光","湖边亭子","湿地芦苇"}),
        Map.entry(2, new String[]{"湖岸倒影","傍晚晚霞","环湖步道","湖边绿树","清晨湖面","亭台水榭"}),
        Map.entry(3, new String[]{"湿地栈道","层层绿意","水杉林","鸟鸣声","生态湿地","林间小路"}),
        Map.entry(4, new String[]{"砖墙庭院","老树参天","门窗雕花","一步一景","青砖小径","园林格局"}),
        Map.entry(5, new String[]{"摩天轮","大草坪","湖边风光","亲子设施","绿化环境","游乐项目"}),
        Map.entry(6, new String[]{"塔身飞檐","黄昏塔影","地标气势","砖塔细节","塔下广场","老城氛围"}),
        Map.entry(7, new String[]{"飞檐翘角","砖木结构","历史感","楼体细节","街巷烟火","文化底蕴"}),
        Map.entry(8, new String[]{"荷塘","树荫步道","亭台","晨练氛围","湖面清风","本地日常"}),
        Map.entry(9, new String[]{"牌坊","老街石板路","夜市摊位","老宅建筑","小吃烟火","街巷夜景"}),
        Map.entry(10, new String[]{"展陈内容","老物件","讲解牌","历史脉络","互动展项","馆内环境"}),
        Map.entry(11, new String[]{"展墙","群英谱","庄重氛围","讲解内容","纪念空间","历史照片"}),
        Map.entry(12, new String[]{"纪念广场","主体建筑","展陈内容","开阔园区","庄重氛围","红色教育"}));

    private static final String[] COMPANIONS = {"带爸妈来的","和朋友一起","带孩子来的","一个人来的","陪外地朋友","周末和家人","和同事团建","带长辈来的","情侣出游","带学生研学"};
    private static final String[] TIMES = {"清晨","上午","傍晚","黄昏时分","周末","工作日","节假日","雨后","晴天","阴天"};
    private static final String[] GOOD_OPEN = {"这次来体验很好，","超出预期，","第二次来了还是喜欢，","专程跑一趟值得，","本地人推荐没错，","随手一拍都好看，","慢慢逛了两个多小时，","是这次阜阳之行最满意的一站，"};
    private static final String[] GOOD_MID = {"状态特别好","比想象中更耐看","氛围感拉满","维护得不错","细节很讲究","让人想多待一会儿","拍照不用找角度","节奏刚刚好"};
    private static final String[] GOOD_END = {"还会再来。","推荐给来阜阳的朋友。","下次带家人一起。","值得留出半天。","已经安利给同事了。","秋天再来看看。","适合慢慢逛不赶路。","离开时还有点舍不得。"};
    private static final String[] MID_OPEN = {"整体还行，","中规中矩，","有亮点也有不足，","顺路逛逛可以，","期望别太高，","第一次来感觉一般偏上，"};
    private static final String[] MID_END = {"配套再完善一点就更好了。","人少的时候体验会好很多。","指示牌再清楚些就好了。","座椅和遮阴可以再多一点。","讲解内容希望更丰富。","错峰来应该不错。"};
    private static final String[] BAD_POINTS = {"停车位太紧张，绕了好几圈","节假日人挤人，体验大打折扣","配套餐饮选择少，价格偏高","指示牌不清楚，走了冤枉路","排队时间太长，孩子都等烦了","周边环境有点杂乱","蚊虫多，没做防护被咬了好几个包","部分设施在维修，提前也没通知","遮阴太少，夏天晒得难受","卫生间排队久，卫生也一般"};
    private static final String[] BAD_END = {"希望管理方能改进。","建议错峰再来。","短期内不会再来了。","专程跑一趟有点失望。","等整改后再看看吧。"};
    private static final String[] REPLY_TEXTS = {
        "同感，上次去也是这个感觉。","请问停车方便吗？准备周末带老人去。","停车场在入口东边，早点去有位置。",
        "傍晚去最好，光线绝了。","带孩子去合适吗？","很合适，路平好走，记得带水。",
        "照片拍得真好，是哪个角度？","在湖边亭子那侧拍的，傍晚光线最好。","门票信息以景区公告为准，出发前查一下。",
        "上周刚去，人不多体验很好。","谢谢分享，收藏了。","请问逛完大概要多久？","慢慢逛两三个小时刚好。",
        "本地人表示从小逛到大，还是喜欢。","雨天去过一次，别有一番味道。","建议避开节假日，平时舒服很多。",
        "附近有什么好吃的推荐吗？","老街那边的卷馍和格拉条都不错。","说得太对了，完全同意。","我去的时候人很少，可能和天气有关。",
        "下次试试清晨去，人少景美。","带长辈去要注意台阶，慢慢走。","已经转发给朋友约起来了。","这个评价很中肯，参考了。"};

    private String seedContent(Random rnd, int spotId, int rating) {
        String[] hl = SPOT_HIGHLIGHTS.getOrDefault(spotId, new String[]{"风景","环境","氛围"});
        String h1 = hl[rnd.nextInt(hl.length)], h2 = hl[rnd.nextInt(hl.length)];
        String comp = COMPANIONS[rnd.nextInt(COMPANIONS.length)];
        String time = TIMES[rnd.nextInt(TIMES.length)];
        if (rating >= 4) {
            return GOOD_OPEN[rnd.nextInt(GOOD_OPEN.length)] + h1 + GOOD_MID[rnd.nextInt(GOOD_MID.length)]
                    + "，" + comp + "，" + time + "的" + h2 + "尤其难忘。" + GOOD_END[rnd.nextInt(GOOD_END.length)];
        } else if (rating == 3) {
            return MID_OPEN[rnd.nextInt(MID_OPEN.length)] + h1 + "值得一看，" + comp + "逛了大半天，"
                    + MID_END[rnd.nextInt(MID_END.length)];
        }
        return comp + "，" + time + "到的。" + h1 + "本身还可以，但"
                + BAD_POINTS[rnd.nextInt(BAD_POINTS.length)] + "。" + BAD_END[rnd.nextInt(BAD_END.length)];
    }

    private int seedRating(Random rnd, int spotId) {
        int roll = rnd.nextInt(100);
        int five = 36 + (spotId * 7) % 14; // 36-49%
        if (roll < five) return 5;
        if (roll < five + 31) return 4;
        if (roll < five + 45) return 3;
        if (roll < five + 53) return 2;
        return 1;
    }

    private String seedDate(Random rnd) {
        return String.format("202%d-%02d-%02d %02d:%02d:%02d",
                4 + rnd.nextInt(3), 1 + rnd.nextInt(12), 1 + rnd.nextInt(28),
                7 + rnd.nextInt(14), rnd.nextInt(60), rnd.nextInt(60));
    }

    private int nextCommentId() {
        return comments.stream().mapToInt(Comment::getCommentId).max().orElse(0) + 1;
    }

    /** 生成一批种子顶层评价（演示数据，非真实游客评价）。 */
    private void generateSeedComments(int spotId, int count, Random rnd, List<User> authors) {
        for (int i = 0; i < count; i++) {
            User author = authors.get(rnd.nextInt(authors.size()));
            int rating = seedRating(rnd, spotId);
            Comment c = new Comment(nextCommentId(), spotId, author.getNickname(),
                    seedContent(rnd, spotId, rating), rating, seedDate(rnd), author.getUsername(),
                    rnd.nextInt(100) < 28 ? "/images/spot-" + spotId + ".webp" : "", false);
            int base = rating >= 4 ? rnd.nextInt(90) : rating == 3 ? rnd.nextInt(35) : rnd.nextInt(20);
            c.setLikeCount(base + (rnd.nextInt(100) < 3 ? 120 + rnd.nextInt(260) : 0));
            comments.add(c);
        }
    }

    /** 生成楼中楼回复：挂在该景点顶层评价下，用户互相回答。 */
    private void generateSeedReplies(int spotId, int count, Random rnd, List<User> authors) {
        List<Comment> tops = new ArrayList<>();
        for (Comment c : comments) if (c.getSpotId() == spotId && !c.isReply() && !c.isHidden()) tops.add(c);
        if (tops.isEmpty()) return;
        Map<Integer, List<Comment>> byParent = new HashMap<>();
        for (Comment c : comments) if (c.isReply()) byParent.computeIfAbsent(c.getParentId(), k -> new ArrayList<>()).add(c);
        List<Comment> shuffled = new ArrayList<>(tops);
        Collections.shuffle(shuffled, rnd);
        for (int i = 0; i < count; i++) {
            // 前70%回复分散到不同评价，后30%叠加成楼中楼讨论
            Comment parent = i < count * 7 / 10
                    ? shuffled.get(i % shuffled.size())
                    : shuffled.get(rnd.nextInt(Math.max(1, count * 7 / 10)));
            User author = authors.get(rnd.nextInt(authors.size()));
            List<Comment> siblings = byParent.getOrDefault(parent.getCommentId(), List.of());
            String replyTo = (!siblings.isEmpty() && rnd.nextBoolean())
                    ? siblings.get(rnd.nextInt(siblings.size())).getNickname() : parent.getNickname();
            Comment r = new Comment(nextCommentId(), spotId, author.getNickname(),
                    REPLY_TEXTS[rnd.nextInt(REPLY_TEXTS.length)], 0, seedDate(rnd),
                    author.getUsername(), "", false);
            r.setParentId(parent.getCommentId());
            r.setReplyTo(replyTo);
            r.setLikeCount(rnd.nextInt(45));
            comments.add(r);
            byParent.computeIfAbsent(parent.getCommentId(), k -> new ArrayList<>()).add(r);
        }
    }

    /** 演示种子评论：每景点320条顶层评价+110条回复（课程演示数据）。 */
    private void seedComments() {
        ensureDemoUsers200();
        List<User> authors = demoAuthors();
        Random rnd = new Random(987654321L);
        for (int spotId = 1; spotId <= 12; spotId++) {
            generateSeedComments(spotId, SEED_COMMENTS_PER_SPOT, rnd, authors);
        }
        for (int spotId = 1; spotId <= 12; spotId++) {
            generateSeedReplies(spotId, SEED_REPLIES_PER_SPOT, rnd, authors);
        }
    }

    /** 存量数据升级：补齐到每景点320条评价+110条回复，用户新增完整保留。 */
    private void enrichDemoComments() {
        ensureDemoUsers200();
        List<User> authors = demoAuthors();
        Random rnd = new Random(135792468L + comments.size());
        for (Spot s : spots) {
            long top = comments.stream().filter(c -> c.getSpotId() == s.getId() && !c.isReply()).count();
            if (top < SEED_COMMENTS_PER_SPOT) {
                generateSeedComments(s.getId(), (int) (SEED_COMMENTS_PER_SPOT - top), rnd, authors);
            }
            long replies = comments.stream().filter(c -> c.getSpotId() == s.getId() && c.isReply()).count();
            if (replies < SEED_REPLIES_PER_SPOT) {
                generateSeedReplies(s.getId(), (int) (SEED_REPLIES_PER_SPOT - replies), rnd, authors);
            }
        }
        enrichSpotCounts();
    }

    /** 景点互动计数升级到几百上千级（只升不降，保留真实增量）。 */
    private void enrichSpotCounts() {
        int[] views = {38600,34200,21800,17400,25600,29800,19200,14800,23600,26400,19800,16200};
        int[] likes = {5230,4860,3140,2480,3720,4310,2860,2140,3480,3960,2680,2210};
        int[] favs  = {2680,2410,1520,1180,1830,2140,1390,960,1720,1960,1340,1080};
        int[] shares= {1920,1680,1040,820,1260,1480,940,680,1390,1210,860,740};
        for (Spot s : spots) {
            int i = s.getId() - 1;
            if (i < 0 || i >= 12) continue;
            s.setViewCount(Math.max(s.getViewCount(), views[i]));
            s.setLikeCount(Math.max(s.getLikeCount(), likes[i]));
            s.setFavoriteCount(Math.max(s.getFavoriteCount(), favs[i]));
            s.setShareCount(Math.max(s.getShareCount(), shares[i]));
        }
    }

    /** 路线/文化/美食种子内容（与前端 data.js 一致，现由后端统一管理）。 */
    private void seedContents() {
        Object[][] routes = {
            {"r1", "阜阳城市漫步一日游", "从古塔到老街，慢慢走完一座城的日常。", "/images/route-1.webp", "1 天", new String[]{"城市漫步", "轻松"}, new Integer[]{6, 7, 8, 10}},
            {"r2", "颍上湖光园林之旅", "把时间留给湖面、树影和园林里的风。", "/images/route-2.webp", "1–2 天", new String[]{"湖光", "园林"}, new Integer[]{1, 3, 4, 9}},
            {"r3", "阜阳历史文化探索", "在古塔、老街与博物馆之间读一座城。", "/images/route-3.webp", "1 天", new String[]{"历史", "人文"}, new Integer[]{6, 7, 9, 10}},
            {"r4", "亲子自然休闲之旅", "草坪、湖水和不赶路的下午。", "/images/route-4.webp", "1 天", new String[]{"亲子", "自然"}, new Integer[]{5, 2, 8}},
            {"r5", "阜阳特色美食之旅", "跟着本地人的胃口，逛吃老城街巷。", "/images/route-5.webp", "半天", new String[]{"美食", "老街"}, new Integer[]{9, 8, 7}},
        };
        Object[][] culture = {
            {"c1", "阜阳剪纸", "一把剪刀，一张红纸，剪出颍淮人家的日子。", "阜阳剪纸是流传于颍淮大地的民间艺术，题材多取自生活场景与吉祥纹样。线条讲究连绵不断，一幅作品往往一次成型。走进本地非遗展陈，可以近距离看到艺人手中的纸如何变成画。（课程演示文案）", "/images/culture-1.webp"},
            {"c2", "花鼓灯", "锣鼓一响，脚步就有了自己的节奏。", "花鼓灯是淮河流域具有代表性的民间歌舞，舞者持扇、巾，步伐轻快，队形多变。它源于田间地头的庆祝，至今仍在节庆场合里热闹上演。（课程演示文案）", "/images/culture-2.webp"},
            {"c3", "颍州文化", "湖光与诗意，是这座城的底色。", "颍州之名沿用已久，颍河穿城而过，湖泊与园林散落其间。文人墨客曾在此停留，留下关于湖光山色的篇章，也让这座城多了一层书卷气。（课程演示文案）", "/images/culture-3.webp"},
            {"c4", "管仲文化", "老街的砖瓦里，藏着两千多年的故事。", "颍上是管仲故里一带，管仲老街以传统街巷风貌承载着地方记忆。漫步其间，牌坊、老宅与小吃摊交错，是感受阜阳市井气息的好去处。（课程演示文案）", "/images/culture-4.webp"},
            {"c5", "地方戏曲", "一腔一调，都是乡音。", "嗨子戏、淮北梆子等地方剧种在阜阳民间流传，唱腔质朴，故事多来自百姓生活。逢年过节的乡村戏台，至今仍是许多人记忆里的热闹。（课程演示文案）", "/images/culture-5.webp"},
            {"c6", "传统民俗", "节气、庙会与人间烟火。", "从春节庙会到端午龙舟，阜阳的民俗活动带着浓郁的江淮气息。它们不宏大，却真实——是这座城最动人的日常注脚。（课程演示文案）", "/images/culture-6.webp"},
        };
        Object[][] food = {
            {"f1", "阜阳格拉条", "粗面配豆芽与芝麻酱，本地人的心头好。", "格拉条是阜阳标志性的面食：面条粗壮筋道，拌上豆芽、芝麻酱与辣椒油，香气扑鼻。街边小店里来一碗，是最地道的阜阳味道。（课程演示文案）", "/images/food-1.webp"},
            {"f2", "阜阳卷馍", "薄皮卷起满满的馅，一口满足。", "卷馍用薄面皮卷入豆芽、面筋等馅料，再浇上调味汁，软糯与爽脆交织。早餐摊与夜市上都少不了它的身影。（课程演示文案）", "/images/food-2.webp"},
            {"f3", "枕头馍", "形似枕头，麦香十足。", "枕头馍因形状得名，个头大、层次多，掰开能闻到浓浓的麦香。配一碗咸汤，就是一顿扎实的阜阳早餐。（课程演示文案）", "/images/food-3.webp"},
            {"f4", "太和板面", "宽面劲道，汤头醇厚。", "太和板面以宽厚劲道的面条和醇厚的汤底闻名，配上辣椒与牛肉，热辣过瘾，是皖北面食的代表之一。（课程演示文案）", "/images/food-4.webp"},
        };
        int order = 1;
        for (Object[] r : routes) {
            contents.add(new ContentItem((String) r[0], "route", (String) r[1], (String) r[2],
                    "", (String) r[3], (String) r[4],
                    Arrays.asList((String[]) r[5]), Arrays.asList((Integer[]) r[6]), order++));
        }
        order = 1;
        for (Object[] c : culture) {
            contents.add(new ContentItem((String) c[0], "culture", (String) c[1], (String) c[2],
                    (String) c[3], (String) c[4], "", List.of(), List.of(), order++));
        }
        order = 1;
        for (Object[] f : food) {
            contents.add(new ContentItem((String) f[0], "food", (String) f[1], (String) f[2],
                    (String) f[3], (String) f[4], "", List.of(), List.of(), order++));
        }
        for (ContentItem c : contents) c.setUpdatedAt(now());
    }


    /** 演示旅行计划（课程演示数据）。 */
    private void seedTripPlansIfEmpty() {
        if (!tripPlans.isEmpty()) return;
        tripPlans.add(new TripPlan(1, "xiaoli", "周末湖光慢游", "2026-12-26", "上午八里河，下午颍州西湖看晚霞。", List.of(1, 2), now(), now()));
        tripPlans.add(new TripPlan(2, "xiaoli", "老城一日", "2027-01-02", "文峰塔、奎星楼、管仲老街边走边吃。", List.of(6, 7, 9), now(), now()));
        tripPlans.add(new TripPlan(3, "momo", "亲子轻松局", "2026-12-27", "生态乐园放电，傍晚湖边散步。", List.of(5, 2, 8), now(), now()));
        tripPlans.add(new TripPlan(4, "jianing", "红色研学线", "2027-01-09", "博物馆、纪念馆、纪念园。", List.of(10, 11, 12), now(), now()));
        tripPlans.add(new TripPlan(5, "haoran", "颍上自驾", "2027-01-16", "八里河、迪沟、尤家花园。", List.of(1, 3, 4), now(), now()));
    }

    public static String now() {
        return new SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new Date());
    }

    // ================= 景点 CRUD =================
    public synchronized List<Spot> getAllSpots() { return new ArrayList<>(spots); }

    public synchronized Spot getSpotById(int id) {
        for (Spot s : spots) if (s.getId() == id) return s;
        return null;
    }

    /** 添加景点；编号重复时返回 false。 */
    public synchronized boolean addSpot(Spot spot) {
        if (spot == null || getSpotById(spot.getId()) != null) return false;
        if (spot.getRegion().isEmpty()) spot.setRegion(Spot.deriveRegion(spot.getAddress()));
        spot.setOpenStatus(spot.getOpenStatus());
        if (spot.getUpdatedAt().isEmpty()) spot.setUpdatedAt(now());
        spots.add(spot);
        spots.sort(Comparator.comparingInt(Spot::getId));
        save();
        return true;
    }

    public synchronized boolean deleteSpot(int id) {
        Spot s = getSpotById(id);
        if (s == null) return false;
        spots.remove(s);
        comments.removeIf(c -> c.getSpotId() == id);
        for (User u : users.values()) {
            u.getFavorites().removeIf(f -> f == id);
            u.getLikes().removeIf(f -> f == id);
            u.getHistory().removeIf(h -> h != null && h.startsWith(id + "@"));
        }
        for (TripPlan tp : tripPlans) tp.getSpotIds().removeIf(f -> f == id);
        save();
        return true;
    }

    /** 修改景点：以传入对象覆盖同编号景点的可编辑字段，保留计数与评论。 */
    public synchronized boolean updateSpot(Spot updated) {
        Spot s = getSpotById(updated.getId());
        if (s == null) return false;
        if (!s.getType().equals(updated.getType())) {
            // 分类变化时换成对应子类，保留计数/评论/图片
            Spot neo = FileManager.createSpot(updated.getType());
            copyFields(updated, neo);
            neo.setViewCount(s.getViewCount());
            neo.setLikeCount(s.getLikeCount());
            neo.setFavoriteCount(s.getFavoriteCount());
            neo.setLongitude(updated.getLongitude());
            neo.setLatitude(updated.getLatitude());
            if (neo.getImagePath() == null || neo.getImagePath().isEmpty()) neo.setImagePath(s.getImagePath());
            spots.set(spots.indexOf(s), neo);
            syncSpotComments();
        } else {
            copyFields(updated, s);
        }
        Spot target = getSpotById(updated.getId());
        if (target != null) target.setUpdatedAt(now());
        save();
        return true;
    }

    private void copyFields(Spot from, Spot to) {
        to.setId(from.getId());
        to.setName(from.getName());
        to.setAddress(from.getAddress());
        to.setTicketPrice(from.getTicketPrice());
        to.setOpenTime(from.getOpenTime());
        to.setDescription(from.getDescription());
        if ("__clear__".equals(from.getImagePath())) to.setImagePath("");
        else if (from.getImagePath() != null && !from.getImagePath().isEmpty()) to.setImagePath(from.getImagePath());
        to.setTags(from.getTags());
        to.setFeature(from.getFeature());
        to.setRegion(from.getRegion().isEmpty()
                ? Spot.deriveRegion(from.getAddress()) : from.getRegion());
        to.setOpenStatus(from.getOpenStatus());
        to.setRecommended(from.isRecommended());
        to.setCarousel(from.isCarousel());
        to.setSortOrder(from.getSortOrder());
        to.setLongitude(from.getLongitude());
        to.setLatitude(from.getLatitude());
    }

    /** 按关键词（名称/地址/标签/介绍）和类型搜索。 */
    public synchronized List<Spot> searchSpots(String keyword, String type) {
        return searchSpots(keyword, type, "", "", "");
    }

    /**
     * 景点筛选与排序：keyword/type/region/openStatus 过滤；
     * sort = recommended|rating|views|favorites|likes|newest，空=编号顺序（兼容旧行为）。
     */
    public synchronized List<Spot> searchSpots(String keyword, String type,
                                               String region, String openStatus, String sort) {
        List<Spot> result = new ArrayList<>();
        String kw = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        for (Spot s : spots) {
            if (type != null && !type.isEmpty() && !"全部".equals(type) && !s.getType().equals(type)) continue;
            if (region != null && !region.isEmpty() && !"全部".equals(region)
                    && !region.equals(s.getRegion())) continue;
            if (openStatus != null && !openStatus.isEmpty() && !"全部".equals(openStatus)
                    && !openStatus.equals(s.getOpenStatus())) continue;
            if (!kw.isEmpty()) {
                String hay = (s.getName() + " " + s.getAddress() + " " + s.getRegion() + " "
                        + s.getTags() + " " + s.getDescription() + " " + s.getType())
                        .toLowerCase(Locale.ROOT);
                if (!hay.contains(kw)) continue;
            }
            result.add(s);
        }
        sortSpots(result, sort);
        return result;
    }

    /** 推荐排序比较器：recommended 优先，其次 sortOrder（0 视为未设置排后），再评分/浏览。 */
    public static Comparator<Spot> recommendedComparator() {
        return (a, b) -> {
            int cmp = Boolean.compare(b.isRecommended(), a.isRecommended());
            if (cmp != 0) return cmp;
            cmp = Boolean.compare(b.isCarousel(), a.isCarousel());
            if (cmp != 0) return cmp;
            int oa = a.getSortOrder() <= 0 ? Integer.MAX_VALUE : a.getSortOrder();
            int ob = b.getSortOrder() <= 0 ? Integer.MAX_VALUE : b.getSortOrder();
            cmp = Integer.compare(oa, ob);
            if (cmp != 0) return cmp;
            cmp = Double.compare(b.getAverageRating(), a.getAverageRating());
            if (cmp != 0) return cmp;
            cmp = Integer.compare(b.getViewCount(), a.getViewCount());
            return cmp != 0 ? cmp : Integer.compare(a.getId(), b.getId());
        };
    }

    private void sortSpots(List<Spot> list, String sort) {
        if (sort == null || sort.isEmpty()) return;
        switch (sort) {
            case "recommended": list.sort(recommendedComparator()); break;
            case "rating":
                list.sort((a, b) -> {
                    int cmp = Double.compare(b.getAverageRating(), a.getAverageRating());
                    if (cmp != 0) return cmp;
                    cmp = Integer.compare(b.getRatingCount(), a.getRatingCount());
                    return cmp != 0 ? cmp : Integer.compare(b.getViewCount(), a.getViewCount());
                });
                break;
            case "views": list.sort((a, b) -> Integer.compare(b.getViewCount(), a.getViewCount())); break;
            case "favorites": list.sort((a, b) -> Integer.compare(b.getFavoriteCount(), a.getFavoriteCount())); break;
            case "likes": list.sort((a, b) -> Integer.compare(b.getLikeCount(), a.getLikeCount())); break;
            case "newest":
                list.sort((a, b) -> {
                    int cmp = b.getUpdatedAt().compareTo(a.getUpdatedAt());
                    return cmp != 0 ? cmp : Integer.compare(b.getId(), a.getId());
                });
                break;
            default: break;
        }
    }

    /** 首页推荐：recommended 优先 + 评分/浏览排序，取前 limit 个。 */
    public synchronized List<Spot> getRecommendations(int limit) {
        List<Spot> list = new ArrayList<>(spots);
        list.sort(recommendedComparator());
        int n = Math.max(0, Math.min(limit, list.size()));
        return new ArrayList<>(list.subList(0, n));
    }

    // ================= 评论 =================
    public synchronized List<Comment> getAllComments() {
        List<Comment> list = new ArrayList<>(comments);
        list.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()));
        return list;
    }

    /** 游客可见评论（不含管理员隐藏的）。 */
    public synchronized List<Comment> getCommentsBySpot(int spotId) {
        return getCommentsBySpot(spotId, false);
    }

    public synchronized List<Comment> getCommentsBySpot(int spotId, boolean includeHidden) {
        List<Comment> list = new ArrayList<>();
        for (Comment c : comments) {
            if (c.getSpotId() == spotId && (includeHidden || !c.isHidden())) list.add(c);
        }
        list.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()));
        return list;
    }

    /** 全部可见评论（游客/统计口径）。 */
    public synchronized List<Comment> getVisibleComments() {
        List<Comment> list = new ArrayList<>();
        for (Comment c : comments) if (!c.isHidden()) list.add(c);
        list.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()));
        return list;
    }

    public synchronized List<Comment> getCommentsByUser(String username) {
        List<Comment> list = new ArrayList<>();
        for (Comment c : comments) if (username != null && username.equals(c.getUsername())) list.add(c);
        list.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()));
        return list;
    }

    public synchronized Comment addComment(int spotId, String nickname, String content,
                                           int rating, String username) {
        return addComment(spotId, nickname, content, rating, username, "");
    }

    /** 发表评论（可带配图 image：上传文件名或图片 URL）。 */
    public synchronized Comment addComment(int spotId, String nickname, String content,
                                           int rating, String username, String image) {
        Spot s = getSpotById(spotId);
        if (s == null) return null;
        int nextId = comments.stream().mapToInt(Comment::getCommentId).max().orElse(0) + 1;
        Comment c = new Comment(nextId, spotId, nickname, content,
                Math.max(1, Math.min(5, rating)), now(), username == null ? "" : username,
                image == null ? "" : image, false);
        comments.add(c);
        s.addComment(c);
        save();
        return c;
    }

    /** 管理员隐藏/恢复评论；成功返回 true。 */
    public synchronized boolean setCommentHidden(int commentId, boolean hidden) {
        Comment c = getCommentById(commentId);
        if (c == null) return false;
        c.setHidden(hidden);
        save();
        return true;
    }

    public synchronized boolean deleteComment(int commentId) {
        Comment target = null;
        for (Comment c : comments) if (c.getCommentId() == commentId) target = c;
        if (target == null) return false;
        comments.remove(target);
        comments.removeIf(c -> c.getParentId() == commentId);
        Spot s = getSpotById(target.getSpotId());
        if (s != null) { s.removeComment(commentId); s.getComments().removeIf(c -> c.getParentId() == commentId); }
        save();
        return true;
    }


    /** 发表楼中楼回复（rating=0，不计入评分）。 */
    public synchronized Comment addReply(int parentId, String nickname, String content,
                                         String username, String replyTo) {
        Comment parent = getCommentById(parentId);
        if (parent == null || parent.isHidden()) return null;
        int topId = parent.isReply() ? parent.getParentId() : parent.getCommentId();
        Comment r = new Comment(nextCommentId(), parent.getSpotId(), nickname, content, 0,
                now(), username == null ? "" : username, "", false);
        r.setParentId(topId);
        r.setReplyTo(replyTo == null || replyTo.isBlank() ? parent.getNickname() : replyTo);
        comments.add(r);
        Spot s = getSpotById(parent.getSpotId());
        if (s != null) s.addComment(r);
        save();
        return r;
    }

    /** 评论点赞切换（按用户隔离防重复）；返回 [liked?1:0, likeCount]，评论不存在返回 null。 */
    public synchronized int[] toggleCommentLike(int commentId, User user) {
        Comment c = getCommentById(commentId);
        if (c == null || user == null) return null;
        boolean liked;
        if (c.getLikedBy().contains(user.getUsername())) {
            c.getLikedBy().remove(user.getUsername());
            c.setLikeCount(c.getLikeCount() - 1);
            liked = false;
        } else {
            c.getLikedBy().add(user.getUsername());
            c.setLikeCount(c.getLikeCount() + 1);
            liked = true;
        }
        save();
        return new int[]{liked ? 1 : 0, c.getLikeCount()};
    }

    public synchronized int replyCountOf(int commentId) {
        int n = 0;
        for (Comment c : comments) if (c.getParentId() == commentId && !c.isHidden()) n++;
        return n;
    }

    public synchronized Map<Integer, Integer> replyCounts() {
        Map<Integer, Integer> map = new HashMap<>();
        for (Comment c : comments) if (c.isReply() && !c.isHidden()) map.merge(c.getParentId(), 1, Integer::sum);
        return map;
    }

    public synchronized List<Comment> getReplies(int parentId, boolean includeHidden) {
        List<Comment> list = new ArrayList<>();
        for (Comment c : comments) {
            if (c.getParentId() == parentId && (includeHidden || !c.isHidden())) list.add(c);
        }
        list.sort(Comparator.comparing(Comment::getCreatedAt));
        return list;
    }

    /** 评论分页查询：spotId<=0 全部景点；filter=all/good/mid/bad/image/star1-5；sort=hot/new/high/low。仅顶层。 */
    public synchronized List<Comment> queryTopComments(int spotId, String filter, String sort,
                                                       String keyword, boolean includeHidden) {
        List<Comment> list = new ArrayList<>();
        String kw = keyword == null ? "" : keyword.trim();
        for (Comment c : comments) {
            if (c.isReply()) continue;
            if (!includeHidden && c.isHidden()) continue;
            if (spotId > 0 && c.getSpotId() != spotId) continue;
            if (filter != null) {
                switch (filter) {
                    case "good": if (c.getRating() < 4) continue; break;
                    case "mid": if (c.getRating() != 3) continue; break;
                    case "bad": if (c.getRating() > 2) continue; break;
                    case "image": if (c.getImage().isEmpty()) continue; break;
                    default:
                        if (filter.startsWith("star") && filter.length() == 5
                                && c.getRating() != filter.charAt(4) - '0') continue;
                }
            }
            if (!kw.isEmpty()) {
                Spot s = getSpotById(c.getSpotId());
                String hay = c.getNickname() + c.getContent() + (s == null ? "" : s.getName());
                if (!hay.contains(kw)) continue;
            }
            list.add(c);
        }
        Map<Integer, Integer> rc = replyCounts();
        switch (sort == null ? "hot" : sort) {
            case "new": list.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt())); break;
            case "high": list.sort((a, b) -> b.getRating() != a.getRating()
                    ? Integer.compare(b.getRating(), a.getRating())
                    : Integer.compare(b.getLikeCount(), a.getLikeCount())); break;
            case "low": list.sort((a, b) -> a.getRating() != b.getRating()
                    ? Integer.compare(a.getRating(), b.getRating())
                    : Integer.compare(b.getLikeCount(), a.getLikeCount())); break;
            default: list.sort((a, b) -> {
                int sa = a.getLikeCount() * 2 + rc.getOrDefault(a.getCommentId(), 0) * 15
                        + (a.getImage().isEmpty() ? 0 : 20);
                int sb = b.getLikeCount() * 2 + rc.getOrDefault(b.getCommentId(), 0) * 15
                        + (b.getImage().isEmpty() ? 0 : 20);
                return sb != sa ? Integer.compare(sb, sa) : b.getCreatedAt().compareTo(a.getCreatedAt());
            });
        }
        return list;
    }

    /** 单景点评价汇总：总数/均分/星级分布/好中差/带图/回复总数。 */
    public synchronized Map<String, Object> commentSummary(int spotId) {
        Map<String, Object> m = new LinkedHashMap<>();
        int total = 0, good = 0, mid = 0, bad = 0, image = 0, replies = 0;
        long sum = 0;
        Map<String, Integer> dist = new LinkedHashMap<>();
        for (int star = 5; star >= 1; star--) dist.put(String.valueOf(star), 0);
        for (Comment c : comments) {
            if (c.getSpotId() != spotId || c.isHidden()) continue;
            if (c.isReply()) { replies++; continue; }
            total++; sum += c.getRating();
            dist.merge(String.valueOf(Math.max(1, Math.min(5, c.getRating()))), 1, Integer::sum);
            if (c.getRating() >= 4) good++; else if (c.getRating() == 3) mid++; else bad++;
            if (!c.getImage().isEmpty()) image++;
        }
        m.put("total", total);
        m.put("average", total == 0 ? 0.0 : Math.round(sum * 10.0 / total) / 10.0);
        m.put("dist", dist);
        m.put("good", good); m.put("mid", mid); m.put("bad", bad);
        m.put("imageCount", image); m.put("replyTotal", replies);
        return m;
    }

    public synchronized Spot shareSpot(int id) {
        Spot s = getSpotById(id);
        if (s == null) return null;
        s.share();
        save();
        return s;
    }

    public synchronized int commentCountOfUser(String username) {
        int n = 0;
        for (Comment c : comments) if (username != null && username.equals(c.getUsername()) && !c.isReply()) n++;
        return n;
    }

    public synchronized Comment getCommentById(int commentId) {
        for (Comment c : comments) if (c.getCommentId() == commentId) return c;
        return null;
    }

    // ================= 点赞 / 收藏 / 浏览 =================
    public synchronized Spot likeSpot(int id) { return likeSpot(id, null); }

    /** 点赞：登录用户写入个人 likes（去重，重复点赞不重复计数）。 */
    public synchronized Spot likeSpot(int id, User user) {
        Spot s = getSpotById(id);
        if (s == null) return null;
        if (user != null) {
            if (!user.getLikes().contains(id)) {
                user.getLikes().add(id);
                s.like();
            }
        } else {
            s.like();
        }
        save();
        return s;
    }

    /** 取消点赞：计数 -1（不低于 0），移除用户 likes。 */
    public synchronized Spot unlikeSpot(int id, User user) {
        Spot s = getSpotById(id);
        if (s == null) return null;
        if (user != null && user.getLikes().removeIf(f -> f == id)) {
            s.setLikeCount(Math.max(0, s.getLikeCount() - 1));
        }
        save();
        return s;
    }

    /** 收藏：登录用户写入个人收藏（去重），计数 +1。 */
    public synchronized Spot favoriteSpot(int id, User user) {
        Spot s = getSpotById(id);
        if (s == null) return null;
        if (user != null) {
            if (!user.getFavorites().contains(id)) {
                user.getFavorites().add(id);
                s.favorite();
            }
        } else {
            s.favorite();
        }
        save();
        return s;
    }

    /** 取消收藏：计数 -1（不低于 0），移除用户收藏。 */
    public synchronized Spot unfavoriteSpot(int id, User user) {
        Spot s = getSpotById(id);
        if (s == null) return null;
        if (user != null && user.getFavorites().removeIf(f -> f == id)) {
            s.setFavoriteCount(Math.max(0, s.getFavoriteCount() - 1));
        }
        save();
        return s;
    }

    public synchronized Spot addView(int id) { return addView(id, null); }

    /** 浏览计数 +1；登录用户同时记录浏览足迹（同景点只保留最近一次，最多50条）。 */
    public synchronized Spot addView(int id, User user) {
        Spot s = getSpotById(id);
        if (s == null) return null;
        s.addView();
        if (user != null) {
            user.getHistory().removeIf(h -> h != null && h.startsWith(id + "@"));
            user.getHistory().add(id + "@" + now());
            while (user.getHistory().size() > 50) user.getHistory().remove(0);
        }
        save();
        return s;
    }

    public synchronized List<Spot> getLikes(User user) {
        List<Spot> list = new ArrayList<>();
        if (user != null) {
            for (int id : user.getLikes()) {
                Spot s = getSpotById(id);
                if (s != null) list.add(s);
            }
        }
        return list;
    }

    public synchronized void clearHistory(User user) {
        if (user != null) { user.getHistory().clear(); save(); }
    }

    // ================= 用户与会话 =================
    public synchronized boolean register(String username, String password, String nickname) {
        if (username == null || username.isBlank() || password == null || password.isBlank()) return false;
        if (users.containsKey(username)) return false;
        users.put(username, new User(username, PasswordHasher.hash(password),
                nickname == null || nickname.isBlank() ? username : nickname, "visitor", now()));
        save();
        return true;
    }

    /** 校验账号密码，成功返回用户（不判断 disabled），失败返回 null。 */
    public synchronized User authenticate(String username, String password) {
        // PBKDF2 校验，兼容明文/旧哈希；旧格式通过后自动升级为 pbkdf2 并落盘
        User u = username == null ? null : users.get(username);
        if (u == null || password == null
                || !PasswordHasher.verify(password, u.getPassword())) return null;
        if (PasswordHasher.needsUpgrade(u.getPassword())) {
            u.setPassword(PasswordHasher.hash(password));
            save();
        }
        return u;
    }

    /** 为已校验用户创建会话 token。 */
    public synchronized String createSession(User u) {
        u.setLoggedIn(true);
        String token = UUID.randomUUID().toString();
        sessions.put(token, u.getUsername());
        return token;
    }

    /** 登录成功返回会话 token，失败（含账号被停用）返回 null。 */
    public synchronized String login(String username, String password) {
        User u = authenticate(username, password);
        if (u == null || u.isDisabled()) return null;
        return createSession(u);
    }

    public synchronized User getUserByUsername(String username) {
        return username == null ? null : users.get(username);
    }

    /** 修改个人资料（参数为 null 表示不改该项）。 */
    public synchronized User updateProfile(User user, String nickname, String signature, String avatar) {
        if (user == null) return null;
        if (nickname != null) user.setNickname(nickname);
        if (signature != null) user.setSignature(signature);
        if (avatar != null) user.setAvatar(avatar);
        save();
        return user;
    }

    /** 修改密码：校验旧密码；成功后使该用户其他会话失效（保留 keepToken）。 */
    public synchronized boolean changePassword(User user, String oldPassword,
                                               String newPassword, String keepToken) {
        if (user == null || oldPassword == null
                || !PasswordHasher.verify(oldPassword, user.getPassword())) return false;
        if (newPassword == null || newPassword.isEmpty()) return false;
        user.setPassword(PasswordHasher.hash(newPassword));
        sessions.entrySet().removeIf(e -> e.getValue().equals(user.getUsername())
                && !e.getKey().equals(keepToken));
        save();
        return true;
    }

    /**
     * 管理员启停账号。返回 null=成功，否则为失败原因。
     * 不能停用 admin；停用时立即使该用户全部会话失效。
     */
    public synchronized String setUserDisabled(String username, boolean disabled) {
        User u = users.get(username);
        if (u == null) return "用户不存在";
        if (u.isAdmin() && disabled) return "不能停用管理员账号";
        u.setDisabled(disabled);
        if (disabled) {
            sessions.entrySet().removeIf(e -> e.getValue().equals(username));
            u.setLoggedIn(false);
        }
        save();
        return null;
    }

    /**
     * 管理员重置用户密码。返回 null=成功，否则为失败原因。
     * 重置后该用户全部会话失效，需用新密码重新登录。
     */
    public synchronized String resetUserPassword(String username, String newPassword) {
        User u = users.get(username);
        if (u == null) return "用户不存在";
        if (newPassword == null || newPassword.length() < 6) return "新密码至少6位";
        u.setPassword(PasswordHasher.hash(newPassword));
        sessions.entrySet().removeIf(e -> e.getValue().equals(username));
        u.setLoggedIn(false);
        save();
        return null;
    }

    public synchronized void logout(String token) {
        String username = sessions.remove(token);
        if (username != null) {
            User u = users.get(username);
            if (u != null) u.setLoggedIn(false);
        }
    }

    public synchronized User getUserByToken(String token) {
        if (token == null) return null;
        String username = sessions.get(token);
        User u = username == null ? null : users.get(username);
        return (u == null || u.isDisabled()) ? null : u;
    }

    public synchronized boolean isLoggedIn(String token) { return getUserByToken(token) != null; }

    public synchronized List<User> getAllUsers() { return new ArrayList<>(users.values()); }

    public synchronized List<Spot> getFavorites(User user) {
        List<Spot> list = new ArrayList<>();
        if (user != null) {
            for (int id : user.getFavorites()) {
                Spot s = getSpotById(id);
                if (s != null) list.add(s);
            }
        }
        return list;
    }

    // ================= 行程计划 =================
    public synchronized List<TripPlan> getTripPlans(String username) {
        List<TripPlan> list = new ArrayList<>();
        for (TripPlan tp : tripPlans) if (tp.getUsername().equals(username)) list.add(tp);
        list.sort((a, b) -> {
            int cmp = b.getUpdatedAt().compareTo(a.getUpdatedAt());
            return cmp != 0 ? cmp : Integer.compare(b.getId(), a.getId());
        });
        return list;
    }

    public synchronized TripPlan getTripPlanById(int id) {
        for (TripPlan tp : tripPlans) if (tp.getId() == id) return tp;
        return null;
    }

    /** 只保留存在的景点编号并去重（保持顺序）。 */
    public synchronized List<Integer> sanitizeSpotIds(List<Integer> ids) {
        List<Integer> out = new ArrayList<>();
        if (ids != null) {
            for (Integer id : ids) {
                if (id != null && getSpotById(id) != null && !out.contains(id)) out.add(id);
            }
        }
        return out;
    }

    public synchronized TripPlan createTripPlan(String username, String name, String date,
                                                String note, List<Integer> spotIds) {
        int nextId = tripPlans.stream().mapToInt(TripPlan::getId).max().orElse(0) + 1;
        TripPlan tp = new TripPlan(nextId, username, name, date == null ? "" : date,
                note == null ? "" : note, sanitizeSpotIds(spotIds), now(), now());
        tripPlans.add(tp);
        save();
        return tp;
    }

    /** 更新行程（参数 null 表示不改）；仅本人可改，失败返回 null。 */
    public synchronized TripPlan updateTripPlan(int id, String username, String name, String date,
                                                String note, List<Integer> spotIds) {
        TripPlan tp = getTripPlanById(id);
        if (tp == null || !tp.getUsername().equals(username)) return null;
        if (name != null) tp.setName(name);
        if (date != null) tp.setDate(date);
        if (note != null) tp.setNote(note);
        if (spotIds != null) tp.setSpotIds(sanitizeSpotIds(spotIds));
        tp.setUpdatedAt(now());
        save();
        return tp;
    }

    /** 删除行程；仅本人可删。 */
    public synchronized boolean deleteTripPlan(int id, String username) {
        TripPlan tp = getTripPlanById(id);
        if (tp == null || !tp.getUsername().equals(username)) return false;
        tripPlans.remove(tp);
        save();
        return true;
    }

    // ================= 路线/文化/美食内容 =================
    public synchronized List<ContentItem> getContents(String kind, boolean includeDisabled) {
        List<ContentItem> list = new ArrayList<>();
        for (ContentItem c : contents) {
            if (kind != null && !kind.isEmpty() && !kind.equals(c.getKind())) continue;
            if (!includeDisabled && !c.isEnabled()) continue;
            list.add(c);
        }
        list.sort((a, b) -> {
            int cmp = Integer.compare(a.getSortOrder(), b.getSortOrder());
            return cmp != 0 ? cmp : a.getId().compareTo(b.getId());
        });
        return list;
    }

    public synchronized ContentItem getContentById(String id) {
        for (ContentItem c : contents) if (c.getId().equals(id)) return c;
        return null;
    }

    /** 新增内容；id 为空时按 kind 自动生成（r/c/f + 序号），重复返回 null。 */
    public synchronized ContentItem addContent(ContentItem item) {
        if (item == null || item.getTitle() == null || item.getTitle().isBlank()) return null;
        if (!List.of("route", "culture", "food").contains(item.getKind())) return null;
        if (item.getId() == null || item.getId().isBlank()) {
            String prefix = item.getKind().substring(0, 1);
            int n = 1;
            while (getContentById(prefix + n) != null) n++;
            item.setId(prefix + n);
        } else if (getContentById(item.getId()) != null) {
            return null;
        }
        item.setSpotIds(sanitizeSpotIds(item.getSpotIds()));
        item.setUpdatedAt(now());
        contents.add(item);
        save();
        return item;
    }

    /** 修改内容（以传入对象覆盖同 id 条目）；不存在返回 false。 */
    public synchronized boolean updateContent(ContentItem updated) {
        ContentItem c = getContentById(updated.getId());
        if (c == null) return false;
        c.setKind(updated.getKind());
        c.setTitle(updated.getTitle());
        c.setSubtitle(updated.getSubtitle());
        c.setBody(updated.getBody());
        c.setImage(updated.getImage());
        c.setDays(updated.getDays());
        c.setTags(updated.getTags());
        c.setSpotIds(sanitizeSpotIds(updated.getSpotIds()));
        c.setSortOrder(updated.getSortOrder());
        c.setEnabled(updated.isEnabled());
        c.setUpdatedAt(now());
        save();
        return true;
    }

    public synchronized boolean deleteContent(String id) {
        ContentItem c = getContentById(id);
        if (c == null) return false;
        contents.remove(c);
        save();
        return true;
    }

    public synchronized boolean setContentEnabled(String id, boolean enabled) {
        ContentItem c = getContentById(id);
        if (c == null) return false;
        c.setEnabled(enabled);
        c.setUpdatedAt(now());
        save();
        return true;
    }

    /** 首页轮播景点（carousel=true，按推荐排序）。 */
    public synchronized List<Spot> getCarouselSpots() {
        List<Spot> list = new ArrayList<>();
        for (Spot s : spots) if (s.isCarousel()) list.add(s);
        list.sort(recommendedComparator());
        return list;
    }

    /** 批量设置推荐/轮播/排序（后台推荐轮播管理）；返回实际更新条数。 */
    public synchronized int updateRecommendations(List<int[]> rows) {
        // rows: [spotId, recommended(0/1/-1不改), carousel(0/1/-1不改), sortOrder(-999不改)]
        int n = 0;
        for (int[] r : rows) {
            Spot s = getSpotById(r[0]);
            if (s == null) continue;
            if (r[1] >= 0) s.setRecommended(r[1] == 1);
            if (r[2] >= 0) s.setCarousel(r[2] == 1);
            if (r[3] != -999) s.setSortOrder(r[3]);
            s.setUpdatedAt(now());
            n++;
        }
        if (n > 0) save();
        return n;
    }

    // ================= 统计 =================
    public synchronized Map<String, Object> getStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        int totalViews = 0, totalLikes = 0, totalFavs = 0, totalShares = 0;
        double ratingSum = 0;
        Map<String, Integer> byCategory = new LinkedHashMap<>();
        for (String c : CATEGORIES) byCategory.put(c, 0);
        for (Spot s : spots) {
            totalViews += s.getViewCount();
            totalLikes += s.getLikeCount();
            totalFavs += s.getFavoriteCount();
            totalShares += s.getShareCount();
            byCategory.merge(s.getType(), 1, Integer::sum);
        }
        List<Comment> visibleAll = getVisibleComments();
        List<Comment> visible = new ArrayList<>();
        int replyCount = 0;
        long commentLikeTotal = 0;
        for (Comment c : visibleAll) {
            commentLikeTotal += c.getLikeCount();
            if (c.isReply()) replyCount++; else visible.add(c);
        }
        for (Comment c : visible) ratingSum += c.getRating();
        stats.put("spotCount", spots.size());
        stats.put("commentCount", visible.size());
        stats.put("hiddenCommentCount", comments.size() - visibleAll.size());
        stats.put("contentCount", contents.size());
        stats.put("userCount", users.size());
        stats.put("averageRating", visible.isEmpty() ? 0.0
                : Math.round(ratingSum * 10.0 / visible.size()) / 10.0);
        stats.put("totalViews", totalViews);
        stats.put("totalLikes", totalLikes);
        stats.put("totalFavorites", totalFavs);
        stats.put("likeTotal", totalLikes);
        stats.put("favoriteTotal", totalFavs);
        stats.put("totalShares", totalShares);
        stats.put("shareTotal", totalShares);
        stats.put("replyCount", replyCount);
        stats.put("commentLikeTotal", commentLikeTotal);
        List<Map<String, Object>> perSpot = new ArrayList<>();
        for (Spot s : spots) {
            Map<String, Object> row = new LinkedHashMap<>();
            Map<String, Object> sum = commentSummary(s.getId());
            row.put("id", s.getId()); row.put("name", s.getName());
            row.put("commentCount", sum.get("total")); row.put("replyCount", sum.get("replyTotal"));
            row.put("averageRating", sum.get("average"));
            row.put("likeCount", s.getLikeCount()); row.put("favoriteCount", s.getFavoriteCount());
            row.put("shareCount", s.getShareCount()); row.put("viewCount", s.getViewCount());
            perSpot.add(row);
        }
        stats.put("perSpot", perSpot);
        stats.put("byCategory", byCategory);
        stats.put("categoryDistribution", byCategory);
        Map<String, Integer> ratingDist = new LinkedHashMap<>();
        for (int star = 1; star <= 5; star++) ratingDist.put(String.valueOf(star), 0);
        for (Comment c : visible) {
            int star = Math.max(1, Math.min(5, c.getRating()));
            ratingDist.merge(String.valueOf(star), 1, Integer::sum);
        }
        stats.put("ratingDistribution", ratingDist);
        // 互动趋势：按月统计评论 + 浏览足迹（演示种子数据与真实使用同口径）
        Map<String, Integer> trendMap = new TreeMap<>();
        for (Comment c : visible) {
            String d = c.getCreatedAt() == null ? "" : c.getCreatedAt();
            if (d.length() >= 7) trendMap.merge(d.substring(0, 7), 1, Integer::sum);
        }
        for (User u : users.values()) {
            for (String h : u.getHistory()) {
                int at = h == null ? -1 : h.indexOf('@');
                if (at >= 0 && h.length() >= at + 8) {
                    trendMap.merge(h.substring(at + 1, at + 8), 1, Integer::sum);
                }
            }
        }
        List<Map<String, Object>> trend = new ArrayList<>();
        List<String> months = new ArrayList<>(trendMap.keySet());
        for (String m : months.subList(Math.max(0, months.size() - 6), months.size())) {
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", m);
            point.put("views", trendMap.get(m));
            trend.add(point);
        }
        stats.put("trend", trend);
        List<Comment> recent = visible;
        stats.put("recentComments", new ArrayList<>(recent.subList(0, Math.min(5, recent.size()))));
        List<Spot> hot = new ArrayList<>(spots);
        hot.sort((a, b) -> Integer.compare(b.getViewCount(), a.getViewCount()));
        List<Spot> top = new ArrayList<>(hot.subList(0, Math.min(5, hot.size())));
        stats.put("hotTop5", top);
        stats.put("topSpots", top);
        List<Spot> rated = new ArrayList<>(spots);
        rated.sort((a, b) -> {
            int cmp = Double.compare(b.getAverageRating(), a.getAverageRating());
            return cmp != 0 ? cmp : Integer.compare(b.getRatingCount(), a.getRatingCount());
        });
        stats.put("ratingRanking", rated);
        return stats;
    }
}
