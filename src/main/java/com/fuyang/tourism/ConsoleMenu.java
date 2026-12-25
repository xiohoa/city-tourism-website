package com.fuyang.tourism;

import com.fuyang.tourism.model.Comment;
import com.fuyang.tourism.model.Spot;
import com.fuyang.tourism.service.FileManager;
import com.fuyang.tourism.service.SpotManager;

import java.util.InputMismatchException;
import java.util.List;
import java.util.Scanner;

/**
 * 控制台菜单（老师要求的命令行版本）。
 * 与网页共享同一个 SpotManager 对象，数据实时同步。
 */
public class ConsoleMenu {
    private final SpotManager manager;
    private final Scanner scanner = new Scanner(System.in, java.nio.charset.StandardCharsets.UTF_8);

    public ConsoleMenu(SpotManager manager) {
        this.manager = manager;
    }

    public void start() {
        boolean running = true;
        while (running) {
            printMenu();
            try {
                String line = scanner.nextLine().trim();
                int choice = Integer.parseInt(line);
                switch (choice) {
                    case 1: addSpot(); break;
                    case 2: showAll(); break;
                    case 3: queryByType(); break;
                    case 4: queryByName(); break;
                    case 5: updateSpot(); break;
                    case 6: deleteSpot(); break;
                    case 7: addComment(); break;
                    case 8: showComments(); break;
                    case 0:
                        manager.save();
                        System.out.println("数据已保存，系统退出。再见！");
                        running = false;
                        break;
                    default:
                        System.out.println("请输入 0-8 之间的功能编号。");
                }
            } catch (NumberFormatException | InputMismatchException e) {
                System.out.println("输入不匹配：请输入数字编号，不要输入文字。");
            } catch (Exception e) {
                System.out.println("操作失败：" + e.getMessage());
            }
        }
    }

    private void printMenu() {
        System.out.println();
        System.out.println("========================================");
        System.out.println("        控制台菜单");
        System.out.println("========================================");
        System.out.println("  1. 添加景点");
        System.out.println("  2. 展示全部景点");
        System.out.println("  3. 按景点类型查询");
        System.out.println("  4. 按景点名称查询");
        System.out.println("  5. 修改景点信息");
        System.out.println("  6. 删除景点");
        System.out.println("  7. 添加游客评论");
        System.out.println("  8. 查看游客评论");
        System.out.println("  0. 退出系统");
        System.out.println("========================================");
        System.out.println("当前景点总数：" + manager.getAllSpots().size());
        System.out.print("请输入功能编号：");
    }

    private String input(String label) {
        System.out.print(label);
        return scanner.nextLine().trim();
    }

    private int inputInt(String label) {
        while (true) {
            try {
                return Integer.parseInt(input(label));
            } catch (NumberFormatException e) {
                System.out.println("输入不匹配：请输入整数。");
            }
        }
    }

    private String chooseType() {
        System.out.println("景点分类：");
        for (int i = 0; i < SpotManager.CATEGORIES.length; i++) {
            System.out.println("  " + (i + 1) + ". " + SpotManager.CATEGORIES[i]);
        }
        int n = inputInt("请选择分类编号：");
        if (n < 1 || n > SpotManager.CATEGORIES.length) {
            System.out.println("分类编号不合法，默认使用园林景点。");
            return SpotManager.CATEGORIES[0];
        }
        return SpotManager.CATEGORIES[n - 1];
    }

    private void addSpot() {
        int id = inputInt("请输入景点编号：");
        if (manager.getSpotById(id) != null) {
            System.out.println("编号重复：编号 " + id + " 已存在，添加失败。");
            return;
        }
        String name = input("请输入景点名称：");
        String address = input("请输入景点地址：");
        String type = chooseType();
        Spot spot = FileManager.createSpot(type);
        spot.setId(id);
        spot.setName(name);
        spot.setAddress(address);
        spot.setTicketPrice(0);
        spot.setOpenTime("以景区公告为准");
        spot.setDescription(input("请输入景点介绍："));
        spot.setTags(input("请输入标签（逗号分隔）："));
        spot.setFeature(input("请输入" + spot.getFeatureLabel() + "："));
        spot.setImagePath("");
        spot.setRegion(com.fuyang.tourism.model.Spot.deriveRegion(address));
        spot.setOpenStatus("信息待确认");
        if (manager.addSpot(spot)) System.out.println("添加成功：" + name);
        else System.out.println("添加失败：编号重复。");
    }

    private void showAll() {
        List<Spot> list = manager.getAllSpots();
        if (list.isEmpty()) { System.out.println("暂无景点。"); return; }
        // 多态：List<Spot> 统一调用 showInfo()
        for (Spot s : list) {
            System.out.println("----------------------------------------");
            System.out.println(s.showInfo());
        }
    }

    private void queryByType() {
        String type = chooseType();
        List<Spot> list = manager.searchSpots("", type);
        if (list.isEmpty()) { System.out.println("该分类下暂无景点。"); return; }
        for (Spot s : list) System.out.println(s.getId() + "  " + s.getName() + "  " + s.getAddress());
    }

    private void queryByName() {
        String keyword = input("请输入景点名称关键词：");
        List<Spot> list = manager.searchSpots(keyword, "");
        if (list.isEmpty()) { System.out.println("未找到符合条件的景点。"); return; }
        for (Spot s : list) {
            System.out.println("----------------------------------------");
            System.out.println(s.showInfo());
        }
    }

    private void updateSpot() {
        int id = inputInt("请输入要修改的景点编号：");
        Spot old = manager.getSpotById(id);
        if (old == null) { System.out.println("景点不存在。"); return; }
        System.out.println("当前信息：\n" + old.showInfo());
        String type = chooseType();
        Spot spot = FileManager.createSpot(type);
        spot.setId(id);
        String name = input("新名称（回车保留原值）：");
        spot.setName(name.isEmpty() ? old.getName() : name);
        String address = input("新地址（回车保留原值）：");
        spot.setAddress(address.isEmpty() ? old.getAddress() : address);
        spot.setTicketPrice(old.getTicketPrice());
        spot.setOpenTime(old.getOpenTime());
        String desc = input("新介绍（回车保留原值）：");
        spot.setDescription(desc.isEmpty() ? old.getDescription() : desc);
        String tags = input("新标签（回车保留原值）：");
        spot.setTags(tags.isEmpty() ? old.getTags() : tags);
        String feature = input("新" + spot.getFeatureLabel() + "（回车保留原值）：");
        spot.setFeature(feature.isEmpty() ? old.getFeature() : feature);
        spot.setImagePath(old.getImagePath());
        spot.setRegion(old.getRegion());
        spot.setOpenStatus(old.getOpenStatus());
        spot.setRecommended(old.isRecommended());
        spot.setCarousel(old.isCarousel());
        spot.setSortOrder(old.getSortOrder());
        if (manager.updateSpot(spot)) System.out.println("修改成功。");
        else System.out.println("修改失败。");
    }

    private void deleteSpot() {
        int id = inputInt("请输入要删除的景点编号：");
        Spot s = manager.getSpotById(id);
        if (s == null) { System.out.println("景点不存在。"); return; }
        String confirm = input("确定删除「" + s.getName() + "」吗？输入 y 确认：");
        if (!"y".equalsIgnoreCase(confirm)) { System.out.println("已取消删除。"); return; }
        if (manager.deleteSpot(id)) System.out.println("删除成功。");
        else System.out.println("删除失败。");
    }

    private void addComment() {
        int id = inputInt("请输入景点编号：");
        if (manager.getSpotById(id) == null) { System.out.println("景点不存在。"); return; }
        String nickname = input("请输入游客昵称：");
        String content = input("请输入评论内容：");
        int rating = inputInt("请输入星级评分（1-5）：");
        Comment c = manager.addComment(id, nickname, content, rating, "");
        if (c != null) System.out.println("评论添加成功，评论编号：" + c.getCommentId());
        else System.out.println("评论添加失败。");
    }

    private void showComments() {
        int id = inputInt("请输入景点编号：");
        Spot s = manager.getSpotById(id);
        if (s == null) { System.out.println("景点不存在。"); return; }
        List<Comment> list = manager.getCommentsBySpot(id);
        if (list.isEmpty()) { System.out.println("该景点暂无评论。"); return; }
        for (Comment c : list) {
            System.out.println(c.getNickname() + "  " + c.getRating() + "星  " + c.getCreatedAt());
            System.out.println("  " + c.getContent());
        }
    }
}
