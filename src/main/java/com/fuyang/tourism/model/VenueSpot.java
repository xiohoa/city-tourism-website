package com.fuyang.tourism.model;

/** 人文场馆子类：继承 Spot，实现 Commentable，特有属性为展陈特色。 */
public class VenueSpot extends Spot {
    private String exhibitionFeature;

    public VenueSpot() { super(); setType("人文场馆"); }

    public VenueSpot(int id, String name, String address, double ticketPrice, String openTime,
                 String description, String imagePath, String tags, String exhibitionFeature) {
        super(id, name, address, "人文场馆", ticketPrice, openTime, description, imagePath, tags);
        this.exhibitionFeature = exhibitionFeature;
    }

    @Override public String getType() { return "人文场馆"; }
    @Override public String getFeatureLabel() { return "展陈特色"; }
    @Override public String getFeature() { return exhibitionFeature == null ? "" : exhibitionFeature; }
    @Override public void setFeature(String feature) { this.exhibitionFeature = feature; }
    @Override public String showInfo() { return "【人文场馆】\n" + baseInfo(); }

    public String getExhibitionFeature() { return exhibitionFeature; }
    public void setExhibitionFeature(String exhibitionFeature) { this.exhibitionFeature = exhibitionFeature; }
}
