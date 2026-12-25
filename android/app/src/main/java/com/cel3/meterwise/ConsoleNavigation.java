package com.cel3.meterwise;

/** Intent extras cannot turn the console into an arbitrary URL launcher. */
final class ConsoleNavigation {
    static String entry(String path) {
        return path != null && path.matches("/admin(?:/[A-Za-z0-9_-]+)*/?") ? path : "/admin";
    }
    static String entry(String path, String root) {
        if (!"/portal".equals(root)) return entry(path);
        // Notification links may carry a conversation query; never accept arbitrary origins.
        if (path == null || !path.matches("/portal(?:/[A-Za-z0-9_-]+)*/?(?:\\?[A-Za-z0-9_=&%.-]*)?")) return root;
        return path;
    }
    static boolean internal(String origin, String url) { return BackofficeScope.contains(origin + "/", url); }
}
