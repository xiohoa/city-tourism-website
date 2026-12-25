package com.fuyang.tourism.model;

/** 红色旅游子类：继承 Spot，实现 Commentable，特有属性为历史事件。 */
public class RedSite extends Spot {
    private String historicalEvent;

    public RedSite() { super(); setType("红色旅游"); }

    public RedSite(int id, String name, String address, double ticketPrice, String openTime,
                 String description, String imagePath, String tags, String historicalEvent) {
        super(id, name, address, "红色旅游", ticketPrice, openTime, description, imagePath, tags);
        this.historicalEvent = historicalEvent;
    }

    @Override public String getType() { return "红色旅游"; }
    @Override public String getFeatureLabel() { return "历史事件"; }
    @Override public String getFeature() { return historicalEvent == null ? "" : historicalEvent; }
    @Override public void setFeature(String feature) { this.historicalEvent = feature; }
    @Override public String showInfo() { return "【红色旅游】\n" + baseInfo(); }

    public String getHistoricalEvent() { return historicalEvent; }
    public void setHistoricalEvent(String historicalEvent) { this.historicalEvent = historicalEvent; }
}
