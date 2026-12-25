package com.fuyang.tourism.model;

/** 古桥古塔子类：继承 Spot，实现 Commentable，特有属性为建造年代。 */
public class BridgeTowerSpot extends Spot {
    private String buildEra;

    public BridgeTowerSpot() { super(); setType("古桥古塔"); }

    public BridgeTowerSpot(int id, String name, String address, double ticketPrice, String openTime,
                 String description, String imagePath, String tags, String buildEra) {
        super(id, name, address, "古桥古塔", ticketPrice, openTime, description, imagePath, tags);
        this.buildEra = buildEra;
    }

    @Override public String getType() { return "古桥古塔"; }
    @Override public String getFeatureLabel() { return "建造年代"; }
    @Override public String getFeature() { return buildEra == null ? "" : buildEra; }
    @Override public void setFeature(String feature) { this.buildEra = feature; }
    @Override public String showInfo() { return "【古桥古塔】\n" + baseInfo(); }

    public String getBuildEra() { return buildEra; }
    public void setBuildEra(String buildEra) { this.buildEra = buildEra; }
}
