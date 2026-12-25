package com.fuyang.tourism.model;

/** 生态景区子类：继承 Spot，实现 Commentable，特有属性为生态特色。 */
public class EcoSpot extends Spot {
    private String ecoFeature;

    public EcoSpot() { super(); setType("生态景区"); }

    public EcoSpot(int id, String name, String address, double ticketPrice, String openTime,
                 String description, String imagePath, String tags, String ecoFeature) {
        super(id, name, address, "生态景区", ticketPrice, openTime, description, imagePath, tags);
        this.ecoFeature = ecoFeature;
    }

    @Override public String getType() { return "生态景区"; }
    @Override public String getFeatureLabel() { return "生态特色"; }
    @Override public String getFeature() { return ecoFeature == null ? "" : ecoFeature; }
    @Override public void setFeature(String feature) { this.ecoFeature = feature; }
    @Override public String showInfo() { return "【生态景区】\n" + baseInfo(); }

    public String getEcoFeature() { return ecoFeature; }
    public void setEcoFeature(String ecoFeature) { this.ecoFeature = ecoFeature; }
}
