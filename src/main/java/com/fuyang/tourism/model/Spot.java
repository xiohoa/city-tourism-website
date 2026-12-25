package com.fuyang.tourism.model;

import java.util.ArrayList;
import java.util.List;

/**
 * 景点抽象类：封装所有景点共有的属性与行为，不能直接实例化。
 * 六个分类子类通过继承复用这里的代码，并各自实现抽象方法（多态）。
 */
public abstract class Spot implements Commentable {
    private int id;
    private String name;
    private String address;
    private String type;
    private double ticketPrice;
    private String openTime;
    private String description;
    private String imagePath;
    private String tags;
    private int viewCount;
    private int likeCount;
    private int favoriteCount;
    private int shareCount;
    private String region = "";              // 所在地区，如颍上县/颍州区
    private String openStatus = "信息待确认"; // 正常开放/暂时关闭/信息待确认
    private boolean recommended;             // 首页推荐
    private boolean carousel;                // 首页轮播
    private int sortOrder;                   // 推荐排序（越小越靠前，0=未设置）
    private String updatedAt = "";           // 最后更新时间 yyyy-MM-dd HH:mm:ss
    private double longitude;                // 经度（0=未核实录入，禁止编造）
    private double latitude;                 // 纬度（0=未核实录入，禁止编造）
    private List<Comment> comments = new ArrayList<>();

    protected Spot() { }

    protected Spot(int id, String name, String address, String type, double ticketPrice,
                   String openTime, String description, String imagePath, String tags) {
        this.id = id; this.name = name; this.address = address; this.type = type;
        this.ticketPrice = ticketPrice; this.openTime = openTime;
        this.description = description; this.imagePath = imagePath; this.tags = tags;
    }

    /** 多态展示：每个子类给出自己的信息文本。 */
    public abstract String showInfo();
    /** 返回分类名。 */
    public abstract String getType();
    /** 返回该类型特有属性的标签名，如“园林风格”。 */
    public abstract String getFeatureLabel();
    /** 返回该类型特有属性的值。 */
    public abstract String getFeature();
    /** 设置该类型特有属性的值（供文件加载与后台修改统一调用）。 */
    public abstract void setFeature(String feature);

    // ---- Commentable 接口实现（子类继承复用） ----
    @Override public void addComment(Comment comment) { if (comment != null) comments.add(comment); }
    @Override public List<Comment> getComments() { return comments; }
    @Override public void removeComment(int commentId) { comments.removeIf(c -> c.getCommentId() == commentId); }
    @Override public double getAverageRating() {
        int sum = 0, n = 0;
        for (Comment c : comments) if (!c.isHidden() && !c.isReply()) { sum += c.getRating(); n++; }
        if (n == 0) return 0.0;
        return Math.round(sum * 10.0 / n) / 10.0;
    }
    @Override public int getRatingCount() {
        int n = 0; for (Comment c : comments) if (!c.isHidden() && !c.isReply()) n++;
        return n;
    }
    /** 兼容旧命名：添加一条带评分的评论。 */
    public void addRating(Comment comment) { addComment(comment); }

    // ---- 通用行为 ----
    public void like() { likeCount++; }
    public void favorite() { favoriteCount++; }
    public void addView() { viewCount++; }
    public void share() { shareCount++; }

    /** 门票展示口径：未定价时不写“免费”，统一以景区公告为准。 */
    public String getTicketLabel() {
        return ticketPrice <= 0 ? "查看票务" : "¥" + ticketPrice + "起";
    }

    /** 前端展示图：管理员上传图优先，否则用前端本地图 /images/spot-{id}.webp。 */
    public String getDisplayImage() {
        return (imagePath != null && !imagePath.isEmpty())
                ? "/api/spots/" + id + "/image" : "/images/spot-" + id + ".webp";
    }

    /** 从地址文本中拆分所在地区（旧数据无 region 字段时用）。 */
    public static String deriveRegion(String address) {
        if (address == null) return "";
        String[] known = {"颍上县", "颍州区", "颍泉区", "颍东区", "临泉县",
                "阜南县", "太和县", "界首市", "阜阳市区", "阜阳市"};
        for (String k : known) if (address.contains(k)) return k;
        return address.trim();
    }

    /** 校验开放状态取值，非法值归为“信息待确认”。 */
    public static String normalizeOpenStatus(String status) {
        if ("正常开放".equals(status) || "暂时关闭".equals(status)) return status;
        return "信息待确认";
    }

    protected String baseInfo() {
        return "编号：" + id + "\n名称：" + name + "\n分类：" + getType()
                + "\n地区：" + (region == null || region.isEmpty() ? deriveRegion(address) : region)
                + "\n地址：" + address
                + "\n开放状态：" + normalizeOpenStatus(openStatus)
                + "\n门票：" + getTicketLabel()
                + "\n开放时间：" + openTime
                + "\n" + getFeatureLabel() + "：" + getFeature()
                + "\n标签：" + tags
                + "\n浏览：" + viewCount + "  点赞：" + likeCount + "  收藏：" + favoriteCount + "  转发：" + shareCount
                + "\n平均评分：" + getAverageRating() + "（" + getRatingCount() + " 条评论）"
                + "\n介绍：" + description;
    }

    // ---- Getter / Setter（封装） ----
    public int getId() { return id; }
    public void setId(int id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public void setType(String type) { this.type = type; }
    public double getTicketPrice() { return ticketPrice; }
    public void setTicketPrice(double ticketPrice) { this.ticketPrice = ticketPrice; }
    public String getOpenTime() { return openTime; }
    public void setOpenTime(String openTime) { this.openTime = openTime; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getImagePath() { return imagePath; }
    public void setImagePath(String imagePath) { this.imagePath = imagePath; }
    public String getTags() { return tags; }
    public void setTags(String tags) { this.tags = tags; }
    public int getViewCount() { return viewCount; }
    public void setViewCount(int viewCount) { this.viewCount = viewCount; }
    public int getLikeCount() { return likeCount; }
    public void setLikeCount(int likeCount) { this.likeCount = likeCount; }
    public int getFavoriteCount() { return favoriteCount; }
    public void setFavoriteCount(int favoriteCount) { this.favoriteCount = favoriteCount; }
    public int getShareCount() { return shareCount; }
    public void setShareCount(int shareCount) { this.shareCount = Math.max(0, shareCount); }
    public String getRegion() { return region == null ? "" : region; }
    public void setRegion(String region) { this.region = region == null ? "" : region; }
    public String getOpenStatus() { return normalizeOpenStatus(openStatus); }
    public void setOpenStatus(String openStatus) { this.openStatus = normalizeOpenStatus(openStatus); }
    public boolean isRecommended() { return recommended; }
    public void setRecommended(boolean recommended) { this.recommended = recommended; }
    public boolean isCarousel() { return carousel; }
    public void setCarousel(boolean carousel) { this.carousel = carousel; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    public String getUpdatedAt() { return updatedAt == null ? "" : updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt == null ? "" : updatedAt; }
    public double getLongitude() { return longitude; }
    public void setLongitude(double longitude) { this.longitude = longitude; }
    public double getLatitude() { return latitude; }
    public void setLatitude(double latitude) { this.latitude = latitude; }
    public void setComments(List<Comment> comments) {
        this.comments = comments == null ? new ArrayList<>() : comments;
    }

    @Override public String toString() { return showInfo(); }
}
