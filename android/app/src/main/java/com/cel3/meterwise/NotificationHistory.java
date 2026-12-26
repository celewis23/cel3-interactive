package com.cel3.meterwise;

import java.util.*;

/** Delivery state, separate from unread/read product state and retained across upgrades. */
final class NotificationHistory {
    static final class Item {
        final String id; final long timestamp; final boolean read;
        Item(String id, long timestamp, boolean read) { this.id = id; this.timestamp = timestamp; this.read = read; }
    }
    boolean initialized;
    long baseline;
    final Map<String, Long> seen;
    NotificationHistory(boolean initialized, long baseline, Map<String, Long> seen) {
        this.initialized = initialized; this.baseline = baseline; this.seen = new HashMap<>(seen);
    }
    Set<String> observe(List<Item> items, long serverTime) {
        boolean wasInitialized = initialized;
        if (!wasInitialized) baseline = serverTime;
        Set<String> fresh = new HashSet<>();
        for (Item item : items) {
            if (item.id == null || item.id.isEmpty() || item.id.length() > 1024 || seen.containsKey(item.id)) continue;
            if (wasInitialized && !item.read && item.timestamp > baseline) fresh.add(item.id);
            seen.put(item.id, item.timestamp);
        }
        if (seen.size() > 4096) {
            List<Map.Entry<String, Long>> oldest = new ArrayList<>(seen.entrySet());
            oldest.sort(Map.Entry.comparingByValue());
            int remove = seen.size() - 4096;
            for (int i = 0; i < remove; i++) { Map.Entry<String, Long> item = oldest.get(i); baseline = Math.max(baseline, item.getValue()); seen.remove(item.getKey()); }
        }
        initialized = true;
        return fresh;
    }
}
