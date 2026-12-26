package com.cel3.meterwise;
import org.junit.Test;
import java.util.*;
import static org.junit.Assert.*;

public class NotificationHistoryTest {
    NotificationHistory.Item item(String id, long time) { return new NotificationHistory.Item(id, time, false); }
    @Test public void baselineAndHistorySurviveRestartAndFeedDisappearance() {
        NotificationHistory history = new NotificationHistory(false, 0, Map.of());
        assertTrue(history.observe(List.of(item("old", 500)), 1000).isEmpty());
        assertEquals(Set.of("new"), history.observe(List.of(item("old", 500), item("new", 1100)), 1200));
        history = new NotificationHistory(true, history.baseline, history.seen);
        history.observe(List.of(), 1300);
        assertTrue(history.observe(List.of(item("new", 1100), item("late-old", 800)), 1400).isEmpty());
        assertEquals(Set.of("next"), history.observe(List.of(item("next", 1500)), 1600));
    }
    @Test public void readAndUndatedItemsDoNotReplayAndHistoryIsBounded() {
        NotificationHistory history = new NotificationHistory(true, 1000, Map.of());
        assertTrue(history.observe(List.of(item("undated", 0), new NotificationHistory.Item("read", 1200, true)), 1300).isEmpty());
        List<NotificationHistory.Item> many = new ArrayList<>();
        for (int i = 0; i < 5000; i++) many.add(item("id" + i, 2000 + i));
        history.observe(many, 8000); assertEquals(4096, history.seen.size());
        assertTrue(history.observe(List.of(item("id0", 2000)), 9000).isEmpty());
    }
}
