package com.fuyang.tourism.model;

/** 园林景点子类：继承 Spot，实现 Commentable，特有属性为园林风格。 */
public class GardenSpot extends Spot {
    private String gardenStyle;

    public GardenSpot() { super(); setType("园林景点"); }

    public GardenSpot(int id, String name, String address, double ticketPrice, String openTime,
                 String description, String imagePath, String tags, String gardenStyle) {
        super(id, name, address, "园林景点", ticketPrice, openTime, description, imagePath, tags);
        this.gardenStyle = gardenStyle;
    }

    @Override public String getType() { return "园林景点"; }
    @Override public String getFeatureLabel() { return "园林风格"; }
    @Override public String getFeature() { return gardenStyle == null ? "" : gardenStyle; }
    @Override public void setFeature(String feature) { this.gardenStyle = feature; }
    @Override public String showInfo() { return "【园林景点】\n" + baseInfo(); }

    public String getGardenStyle() { return gardenStyle; }
    public void setGardenStyle(String gardenStyle) { this.gardenStyle = gardenStyle; }
}
