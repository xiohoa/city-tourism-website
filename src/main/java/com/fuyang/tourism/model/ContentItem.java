package com.fuyang.tourism.model;

import java.util.ArrayList;
import java.util.List;

/**
 * 内容条目：旅行路线（route）/ 文化专题（culture）/ 美食（food）。
 * 由管理员后台统一管理，游客前端通过 /api/contents 读取。
 */
public class ContentItem {
    private String id;            // 如 r1 / c1 / f1
    private String kind;          // route / culture / food
    private String title;
    private String subtitle = ""; // 卡片短文案（desc）
    private String body = "";     // 详情正文
    private String image = "";    // 如 /images/route-1.webp
    private String days = "";     // 路线天数建议（文化/美食可空）
    private List<String> tags = new ArrayList<>();
    private List<Integer> spotIds = new ArrayList<>(); // 路线关联景点
    private int sortOrder;
    private boolean enabled = true;
    private String updatedAt = "";

    public ContentItem() { }

    public ContentItem(String id, String kind, String title, String subtitle, String body,
                       String image, String days, List<String> tags, List<Integer> spotIds,
                       int sortOrder) {
        this.id = id; this.kind = kind; this.title = title;
        this.subtitle = subtitle == null ? "" : subtitle;
        this.body = body == null ? "" : body;
        this.image = image == null ? "" : image;
        this.days = days == null ? "" : days;
        setTags(tags); setSpotIds(spotIds);
        this.sortOrder = sortOrder;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSubtitle() { return subtitle == null ? "" : subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle == null ? "" : subtitle; }
    public String getBody() { return body == null ? "" : body; }
    public void setBody(String body) { this.body = body == null ? "" : body; }
    public String getImage() { return image == null ? "" : image; }
    public void setImage(String image) { this.image = image == null ? "" : image; }
    public String getDays() { return days == null ? "" : days; }
    public void setDays(String days) { this.days = days == null ? "" : days; }
    public List<String> getTags() { return tags; }
    public void setTags(List<String> tags) { this.tags = tags == null ? new ArrayList<>() : tags; }
    public List<Integer> getSpotIds() { return spotIds; }
    public void setSpotIds(List<Integer> spotIds) {
        this.spotIds = spotIds == null ? new ArrayList<>() : spotIds;
    }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public String getUpdatedAt() { return updatedAt == null ? "" : updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt == null ? "" : updatedAt; }

    @Override public String toString() {
        return "ContentItem{id=" + id + ", kind=" + kind + ", title=" + title + "}";
    }
}
