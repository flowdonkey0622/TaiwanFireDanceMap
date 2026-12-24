import { expect, test, vi } from "vitest";
import { isAdminLocation } from "../src/lib/routes";
import { taipeiDate } from "../src/hooks/useTaipeiDate";
import { getEventDateKeys } from "../src/components/CalendarView";
import { filterEventsByDate } from "../src/pages/MapPage";
import { loadRows } from "../src/services/loadRows";
import { updateEvent, archiveEvent } from "../src/services/events";
import { archiveClub } from "../src/services/clubs";
import { archiveLearningContent } from "../src/services/learningContents";
import { archiveOnlineActivity } from "../src/services/onlineActivities";

const single = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from() { return this; },
    update() { return this; },
    eq() { return this; },
    select() { return this; },
    single,
  },
}));

test.each(["/admin", "/admin/", "/#/admin", "/?p=%2Fadmin%2F"])("%s 進入後台", path => {
  expect(isAdminLocation(new URL(path, "https://example.org"))).toBe(true);
});

test("文章 slug 不會誤入後台", () => {
  expect(isAdminLocation(new URL("https://example.org/articles/admin"))).toBe(false);
});

test("台灣午夜切換日期，活動結束日仍在地圖上", () => {
  const event = { date: "2026-12-31", endDate: "2027-01-01" };
  expect(getEventDateKeys(event)).toEqual(["2026-12-31", "2027-01-01"]);
  const before = taipeiDate(new Date("2027-01-01T15:59:59Z"));
  const after = taipeiDate(new Date("2027-01-01T16:00:00Z"));
  expect(filterEventsByDate([event], "active", before)).toEqual([event]);
  expect(filterEventsByDate([event], "active", after)).toEqual([]);
  expect(filterEventsByDate([event], "past", after)).toEqual([event]);
});

test("伺服器回傳上限小於分頁大小也不漏資料", async () => {
  const rows = Array.from({ length: 1001 }, (_, id) => id);
  expect(await loadRows({
    range: async from => ({ data: rows.slice(from, from + 200), count: rows.length }),
  })).toEqual(rows);
});

test("分頁失敗不回傳部分資料", async () => {
  await expect(loadRows({
    range: async from => from ? { error: new Error("讀取失敗") } : { data: [1], count: 2 },
  })).rejects.toThrow("讀取失敗");
});

test.each([archiveEvent, archiveClub, archiveLearningContent, archiveOnlineActivity])(
  "第 %# 組零筆封存失敗，單筆成功", async archive => {
    single.mockResolvedValueOnce({ error: new Error("零筆") });
    await expect(archive("missing")).rejects.toThrow("零筆");
    single.mockResolvedValueOnce({ data: { id: "1" }, error: null });
    await expect(archive("1")).resolves.toBeUndefined();
  },
);

test("活動更新零筆時拒絕回報成功", async () => {
  single.mockResolvedValueOnce({ error: new Error("零筆") });
  await expect(updateEvent("missing", {
    eventDate: "2026-12-31", title: "活動", venue: "場地", county: "臺北市",
    type: "performance", status: "published", summary: "介紹", videoLinks: [],
    link: "https://example.org", slug: "", calendarTitle: "", calendarTone: "",
  })).rejects.toThrow("零筆");
});
