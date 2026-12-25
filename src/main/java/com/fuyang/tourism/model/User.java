package com.fuyang.tourism.model;

import java.util.ArrayList;
import java.util.List;

/** 用户对象：游客（visitor）与管理员（admin）。 */
public class User {
    private String username;
    private String password;
    private String nickname;
    private String role;                 // visitor / admin
    private boolean loggedIn;            // 内存中管理，不持久化
    private String createdAt;            // 注册时间（扩展字段）
    private List<Integer> favorites = new ArrayList<>(); // 收藏景点编号（扩展字段，持久化）
    private List<Integer> likes = new ArrayList<>();     // 点赞景点编号（持久化）
    private List<String> history = new ArrayList<>();    // 浏览足迹 "spotId@yyyy-MM-dd HH:mm:ss"（持久化）
    private String signature = "";                       // 个性签名
    private String avatar = "";                          // 头像（URL 或 data URL，可空）
    private boolean disabled;                            // 是否被管理员停用

    public User() { }

    public User(String username, String password, String nickname, String role, String createdAt) {
        this.username = username;
        this.password = password;
        this.nickname = nickname;
        this.role = role;
        this.createdAt = createdAt;
    }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public String getNickname() { return nickname; }
    public void setNickname(String nickname) { this.nickname = nickname; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public boolean isLoggedIn() { return loggedIn; }
    public void setLoggedIn(boolean loggedIn) { this.loggedIn = loggedIn; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public List<Integer> getFavorites() { return favorites; }
    public void setFavorites(List<Integer> favorites) {
        this.favorites = favorites == null ? new ArrayList<>() : favorites;
    }
    public List<Integer> getLikes() { return likes; }
    public void setLikes(List<Integer> likes) {
        this.likes = likes == null ? new ArrayList<>() : likes;
    }
    public List<String> getHistory() { return history; }
    public void setHistory(List<String> history) {
        this.history = history == null ? new ArrayList<>() : history;
    }
    public String getSignature() { return signature == null ? "" : signature; }
    public void setSignature(String signature) { this.signature = signature == null ? "" : signature; }
    public String getAvatar() { return avatar == null ? "" : avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar == null ? "" : avatar; }
    public boolean isDisabled() { return disabled; }
    public void setDisabled(boolean disabled) { this.disabled = disabled; }
    public boolean isAdmin() { return "admin".equals(role); }

    @Override
    public String toString() {
        return "User{username=" + username + ", nickname=" + nickname + ", role=" + role + "}";
    }
}
