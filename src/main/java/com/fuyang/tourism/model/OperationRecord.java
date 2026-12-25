package com.fuyang.tourism.model;

/** 管理操作记录：新增/修改/删除景点、上传图片、删除评论、启停用户等。 */
public class OperationRecord {
    private long id;
    private String username;   // 操作者账号
    private String action;     // 如 新增景点/修改景点/删除景点/上传图片/删除评论/停用用户/启用用户
    private String target;     // 操作对象，如景点名称或用户名
    private String detail;     // 补充说明，可空
    private String createdAt;  // yyyy-MM-dd HH:mm:ss

    public OperationRecord() { }

    public OperationRecord(long id, String username, String action, String target,
                           String detail, String createdAt) {
        this.id = id;
        this.username = username;
        this.action = action;
        this.target = target;
        this.detail = detail;
        this.createdAt = createdAt;
    }

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }
    public String getUsername() { return username == null ? "" : username; }
    public void setUsername(String username) { this.username = username; }
    public String getAction() { return action == null ? "" : action; }
    public void setAction(String action) { this.action = action; }
    public String getTarget() { return target == null ? "" : target; }
    public void setTarget(String target) { this.target = target; }
    public String getDetail() { return detail == null ? "" : detail; }
    public void setDetail(String detail) { this.detail = detail; }
    public String getCreatedAt() { return createdAt == null ? "" : createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    @Override
    public String toString() {
        return "OperationRecord{" + createdAt + " " + username + " " + action + " " + target + "}";
    }
}
