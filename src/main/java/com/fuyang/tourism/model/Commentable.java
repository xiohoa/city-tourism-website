package com.fuyang.tourism.model;

import java.util.List;

/** 评论功能接口：规范所有景点子类必须提供的评论与评分行为。 */
public interface Commentable {
    void addComment(Comment comment);
    List<Comment> getComments();
    void removeComment(int commentId);
    double getAverageRating();
    int getRatingCount();
}
