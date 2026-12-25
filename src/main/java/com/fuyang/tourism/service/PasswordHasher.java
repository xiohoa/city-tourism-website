package com.fuyang.tourism.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * 密码哈希工具：PBKDF2WithHmacSHA256 + 随机盐。
 * 存储格式：pbkdf2$迭代次数$盐(Base64)$哈希(Base64)，明文永不落盘。
 * 兼容旧数据：明文、SHA-256 十六进制、MD5 十六进制均可校验，
 * 登录成功后由 SpotManager 自动升级为 pbkdf2 格式。
 */
public final class PasswordHasher {
    public static final int ITERATIONS = 120_000;
    private static final int SALT_BYTES = 16;
    private static final int KEY_BITS = 256;
    private static final SecureRandom RANDOM = new SecureRandom();

    private PasswordHasher() { }

    /** 生成带盐哈希（每次调用盐都不同）。 */
    public static String hash(String plain) {
        byte[] salt = new byte[SALT_BYTES];
        RANDOM.nextBytes(salt);
        byte[] dk = derive(plain == null ? "" : plain, salt, ITERATIONS);
        return "pbkdf2$" + ITERATIONS + "$"
                + Base64.getEncoder().encodeToString(salt) + "$"
                + Base64.getEncoder().encodeToString(dk);
    }

    public static boolean isHashed(String stored) {
        return stored != null && stored.startsWith("pbkdf2$");
    }

    /** 是否为无法反推的旧哈希（SHA-256/MD5 十六进制），只能登录成功后升级。 */
    public static boolean isLegacyHash(String stored) {
        return stored != null && (stored.matches("[0-9a-fA-F]{64}")
                || stored.matches("[0-9a-fA-F]{32}"));
    }

    /** 是否需要升级：非 pbkdf2，或迭代次数低于当前标准。 */
    public static boolean needsUpgrade(String stored) {
        if (!isHashed(stored)) return true;
        try {
            return Integer.parseInt(stored.split("\\$")[1]) < ITERATIONS;
        } catch (Exception e) {
            return true;
        }
    }

    /** 常量时间比较校验；支持 pbkdf2 与旧格式（明文/SHA-256/MD5）。 */
    public static boolean verify(String plain, String stored) {
        if (plain == null || stored == null) return false;
        try {
            if (isHashed(stored)) {
                String[] p = stored.split("\\$");
                if (p.length != 4) return false;
                int iters = Integer.parseInt(p[1]);
                byte[] salt = Base64.getDecoder().decode(p[2]);
                byte[] expected = Base64.getDecoder().decode(p[3]);
                return MessageDigest.isEqual(expected, derive(plain, salt, iters));
            }
            if (stored.matches("[0-9a-fA-F]{64}")) {
                return MessageDigest.isEqual(
                        digestHex("SHA-256", plain).getBytes(StandardCharsets.UTF_8),
                        stored.toLowerCase().getBytes(StandardCharsets.UTF_8));
            }
            if (stored.matches("[0-9a-fA-F]{32}")) {
                return MessageDigest.isEqual(
                        digestHex("MD5", plain).getBytes(StandardCharsets.UTF_8),
                        stored.toLowerCase().getBytes(StandardCharsets.UTF_8));
            }
            return MessageDigest.isEqual(plain.getBytes(StandardCharsets.UTF_8),
                    stored.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }

    private static byte[] derive(String plain, byte[] salt, int iterations) {
        try {
            PBEKeySpec spec = new PBEKeySpec(plain.toCharArray(), salt, iterations, KEY_BITS);
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                    .generateSecret(spec).getEncoded();
        } catch (Exception e) {
            throw new IllegalStateException("PBKDF2 哈希失败", e);
        }
    }

    private static String digestHex(String algo, String text) throws Exception {
        byte[] d = MessageDigest.getInstance(algo).digest(text.getBytes(StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        for (byte b : d) sb.append(String.format("%02x", b));
        return sb.toString();
    }
}
