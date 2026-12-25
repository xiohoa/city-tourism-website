package com.fuyang.tourism.model;

import java.util.ArrayList;
import java.util.List;

/** 用户行程计划：某用户在某日期计划游览的一组景点。 */
public class TripPlan {
    private int id;
    private String username;
    private String name;
    private String date;                 // yyyy-MM-dd，可空
    private String note;
    private List<Integer> spotIds = new ArrayList<>();
    private String createdAt;
    private String updatedAt;

    public TripPlan() { }

    public TripPlan(int id, String username, String name, String date, String note,
                    List<Integer> spotIds, String createdAt, String updatedAt) {
        this.id = id;
        this.username = username;
        this.name = name;
        this.date = date;
        this.note = note;
        setSpotIds(spotIds);
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }
    public String getUsername() { return username == null ? "" : username; }
    public void setUsername(String username) { this.username = username; }
    public String getName() { return name == null ? "" : name; }
    public void setName(String name) { this.name = name; }
    public String getDate() { return date == null ? "" : date; }
    public void setDate(String date) { this.date = date; }
    public String getNote() { return note == null ? "" : note; }
    public void setNote(String note) { this.note = note; }
    public List<Integer> getSpotIds() { return spotIds; }
    public void setSpotIds(List<Integer> spotIds) {
        this.spotIds = spotIds == null ? new ArrayList<>() : spotIds;
    }
    public String getCreatedAt() { return createdAt == null ? "" : createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getUpdatedAt() { return updatedAt == null ? "" : updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }

    @Override
    public String toString() {
        return "TripPlan{id=" + id + ", username=" + username + ", name=" + name
                + ", date=" + date + ", spotIds=" + spotIds + "}";
    }
}
