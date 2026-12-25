package com.fuyang.tourism.model;

import java.util.ArrayList;
import java.util.List;

/** 游客评论对象。 */
public class Comment {
    private int commentId;
    private int spotId;
    private String nickname;
    private String content;
    private int rating;          // 1-5 星
    private String createdAt;    // yyyy-MM-dd HH:mm:ss
    private String username;     // 发表者账号（扩展字段，用于“我的评论/删除自己的评论”）
    private String image = "";   // 评论配图：上传文件名或图片 URL（可空）
    private boolean hidden;      // 是否被管理员隐藏（隐藏后游客端不展示、不计入评分）
    private int parentId;        // 楼中楼：0=顶层评价，>0=回复的顶层评论编号
    private int likeCount;       // 评论点赞数（含演示种子基数）
    private String replyTo = ""; // 回复对象昵称（楼中楼互回时展示）
    private final List<String> likedBy = new ArrayList<>(); // 真实点赞用户（隔离防重复）

    public Comment() { }

    public Comment(int commentId, int spotId, String nickname, String content,
                   int rating, String createdAt, String username) {
        this.commentId = commentId;
        this.spotId = spotId;
        this.nickname = nickname;
        this.content = content;
        this.rating = rating;
        this.createdAt = createdAt;
        this.username = username;
    }

    public Comment(int commentId, int spotId, String nickname, String content,
                   int rating, String createdAt, String username, String image, boolean hidden) {
        this(commentId, spotId, nickname, content, rating, createdAt, username);
        this.image = image == null ? "" : image;
        this.hidden = hidden;
    }

    public int getCommentId() { return commentId; }
    public void setCommentId(int commentId) { this.commentId = commentId; }
    public int getSpotId() { return spotId; }
    public void setSpotId(int spotId) { this.spotId = spotId; }
    public String getNickname() { return nickname; }
    public void setNickname(String nickname) { this.nickname = nickname; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public int getRating() { return rating; }
    public void setRating(int rating) { this.rating = rating; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getImage() { return image == null ? "" : image; }
    public void setImage(String image) { this.image = image == null ? "" : image; }
    public int getParentId() { return parentId; }
    public void setParentId(int parentId) { this.parentId = parentId; }
    public boolean isReply() { return parentId > 0; }
    public int getLikeCount() { return likeCount; }
    public void setLikeCount(int likeCount) { this.likeCount = Math.max(0, likeCount); }
    public String getReplyTo() { return replyTo == null ? "" : replyTo; }
    public void setReplyTo(String replyTo) { this.replyTo = replyTo == null ? "" : replyTo; }
    public List<String> getLikedBy() { return likedBy; }
    public boolean isHidden() { return hidden; }
    public void setHidden(boolean hidden) { this.hidden = hidden; }
    /** 配图展示地址：上传文件走 /api/comments/image/，站内/外链原样返回。 */
    public String getImageUrl() {
        String img = getImage();
        if (img.isEmpty() || img.startsWith("/") || img.startsWith("http")) return img;
        return "/api/comments/image/" + img;
    }

    @Override
    public String toString() {
        return "Comment{id=" + commentId + ", spotId=" + spotId + ", nickname=" + nickname
                + ", rating=" + rating + ", createdAt=" + createdAt + ", content=" + content + "}";
    }
}
