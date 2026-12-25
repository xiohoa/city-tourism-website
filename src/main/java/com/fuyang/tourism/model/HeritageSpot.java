package com.fuyang.tourism.model;

/** 历史古迹子类：继承 Spot，实现 Commentable，特有属性为文化特色。 */
public class HeritageSpot extends Spot {
    private String culturalFeature;

    public HeritageSpot() { super(); setType("历史古迹"); }

    public HeritageSpot(int id, String name, String address, double ticketPrice, String openTime,
                 String description, String imagePath, String tags, String culturalFeature) {
        super(id, name, address, "历史古迹", ticketPrice, openTime, description, imagePath, tags);
        this.culturalFeature = culturalFeature;
    }

    @Override public String getType() { return "历史古迹"; }
    @Override public String getFeatureLabel() { return "文化特色"; }
    @Override public String getFeature() { return culturalFeature == null ? "" : culturalFeature; }
    @Override public void setFeature(String feature) { this.culturalFeature = feature; }
    @Override public String showInfo() { return "【历史古迹】\n" + baseInfo(); }

    public String getCulturalFeature() { return culturalFeature; }
    public void setCulturalFeature(String culturalFeature) { this.culturalFeature = culturalFeature; }
}
