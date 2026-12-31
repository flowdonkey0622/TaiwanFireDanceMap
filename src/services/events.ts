import { loadRows } from "./loadRows";
import { normalizeVideo, videoKinds, type Recording } from "./recordings";
import { supabase } from "../lib/supabase";
import type { CalendarEventTone, FireDanceEvent } from "../types";

export type EventStatus = "draft" | "published" | "archived";
export type EventType = FireDanceEvent["type"];

export const eventTypeLabels: Record<EventType, string> = {
  workshop: "工作坊",
  jam: "交流 Jam",
  performance: "演出",
  festival: "節慶",
  competition: "賽事",
};

export const calendarToneLabels: Record<CalendarEventTone, string> = {
  blue: "北區（藍色）",
  red: "中區（紅色）",
  orange: "南區（橘色）",
  purple: "東區（紫色）",
};

export type ManagedEvent = FireDanceEvent & {
  status: EventStatus;
  slug: string | null;
  calendarTitle: string | null;
  calendarTone: string | null;
};

export type EventInput = {
  videoSeason: string;
  videoTitle: string;
  videoDate: string;
  videoLinks: Recording[];
  title: string;
  eventDate: string;
  endDate: string;
  county: string;
  venue: string;
  type: EventType;
  summary: string;
  link: string;
  status: EventStatus;
  clubId: string;
  slug: string;
  calendarTitle: string;
  calendarTone: string;
};

type EventRow = {
  video_season: string | null;
  video_title: string | null;
  video_date: string | null;
  video_links: Recording[];
  id: string;
  title: string;
  event_date: string;
  end_date: string | null;
  county: string;
  venue: string;
  type: string;
  summary: string;
  link: string;
  status: string;
  club_id: string | null;
  clubs: { club_name: string } | { club_name: string }[] | null;
  slug: string | null;
  calendar_title: string | null;
  calendar_tone: string | null;
};

const eventStatuses: EventStatus[] = ["draft", "published", "archived"];
const eventTypes = Object.keys(eventTypeLabels);

// 驗證邏輯靠近 Supabase 寫入點，避免無效表單資料繞過 UI 後直接寫入。
function getTrimmedText(value: string, label: string, maxLength: number): string {
  const trimmedValue = value.trim();

  if (trimmedValue.length > maxLength) {
    throw new Error(`${label} 最多 ${maxLength} 個字。`);
  }

  return trimmedValue;
}

function isEventStatus(status: unknown): status is EventStatus {
  return eventStatuses.includes(status as EventStatus);
}

function isEventType(type: unknown): type is EventType {
  return typeof type === "string" && eventTypes.includes(type);
}

function getSafeExternalUrl(url: string | null): string | null {
  if (!url) {
    return null;
  }

  const trimmedUrl = url.trim();

  if (!trimmedUrl) {
    return null;
  }

  try {
    const parsedUrl = new URL(trimmedUrl);
    return parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:"
      ? parsedUrl.toString()
      : null;
  } catch {
    return null;
  }
}

function getInputExternalUrl(url: string, label: string): string {
  const safeUrl = getSafeExternalUrl(url);

  if (!safeUrl) {
    throw new Error(`${label} 只允許 http 或 https URL。`);
  }

  return safeUrl;
}

export function formatEventDate(date: string, endDate?: string | null): string {
  const dateFormatter = new Intl.DateTimeFormat("zh-TW", {
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Taipei",
  });

  const formattedStartDate = dateFormatter.format(new Date(`${date}T12:00:00+08:00`));

  return endDate && endDate !== date
    ? `${formattedStartDate}～${dateFormatter.format(new Date(`${endDate}T12:00:00+08:00`))}`
    : formattedStartDate;
}

function getJoinedClubName(clubs: EventRow["clubs"]): string | null {
  // Supabase 關聯查詢結果可能因關聯形狀回傳物件或陣列，這裡統一取第一個社團名。
  if (Array.isArray(clubs)) {
    return clubs[0]?.club_name ?? null;
  }

  return clubs?.club_name ?? null;
}

// 資料庫欄位轉換集中在這裡，後台元件可維持 camelCase 命名。
function toManagedEvent(row: EventRow): ManagedEvent {
  return {
    videoSeason: row.video_season ?? "",
    videoTitle: row.video_title ?? "",
    videoDate: row.video_date ?? "",
    videoLinks: row.video_links.filter(link => normalizeVideo(link.url) === link.url && !!link.url),
    id: row.id,
    title: row.title,
    date: row.event_date,
    endDate: row.end_date,
    county: row.county,
    venue: row.venue,
    type: isEventType(row.type) ? row.type : "performance",
    summary: row.summary,
    link: getSafeExternalUrl(row.link) ?? "",
    clubId: row.club_id,
    clubName: getJoinedClubName(row.clubs),
    status: isEventStatus(row.status) ? row.status : "draft",
    slug: row.slug,
    calendarTitle: row.calendar_title,
    calendarTone: row.calendar_tone,
  };
}

function toEventRow(input: EventInput) {
  // 介面層命名只在這裡轉回資料庫使用的 snake_case。
  if (!isEventType(input.type)) {
    throw new Error("活動類型不正確。");
  }

  if (!isEventStatus(input.status)) {
    throw new Error("活動狀態不正確。");
  }

  if (!input.eventDate) {
    throw new Error("請填寫活動開始日期。");
  }

  if (input.endDate && input.endDate < input.eventDate) {
    throw new Error("活動結束日期不得早於開始日期。");
  }

  return {
    video_season: input.videoSeason || null,
    video_title: input.videoSeason && input.videoTitle.trim() || null,
    video_date: input.videoSeason && input.videoDate || null,
    video_links: input.videoLinks.map(({kind, url}, i) => {
      if (!input.videoSeason) throw new Error("請選擇成發季別，或先移除影片。");
      const clean = normalizeVideo(url);
      if (!clean || !videoKinds.includes(kind)) throw new Error(`請確認第 ${i+1} 筆 YouTube 連結與類型。`);
      return {kind, url: clean};
    }),
    title: getTrimmedText(input.title, "活動名稱", 160),
    event_date: input.eventDate,
    end_date: input.endDate || null,
    county: getTrimmedText(input.county, "縣市", 32),
    venue: getTrimmedText(input.venue, "地點", 160),
    type: input.type,
    summary: getTrimmedText(input.summary, "簡介", 2000),
    link: getInputExternalUrl(input.link, "活動連結"),
    status: input.status,
    club_id: input.clubId || null,
    slug: getTrimmedText(input.slug, "Slug", 120) || null,
    calendar_title: getTrimmedText(input.calendarTitle, "日曆短標題", 80) || null,
    calendar_tone: getTrimmedText(input.calendarTone, "日曆色調", 32) || null,
  };
}

export async function getManagedEvents(): Promise<ManagedEvent[]> {
  if (!supabase) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const data = await loadRows(
    supabase
      .from("events")
      .select(
        "id, title, event_date, end_date, county, venue, type, summary, link, status, club_id, slug, calendar_title, calendar_tone, video_season, video_title, video_date, video_links, clubs(club_name)", { count: "exact" }
      )
      .order("event_date", { ascending: true })
      .order("title", { ascending: true })
      .order("id"),
  );

  return (data ?? []).map(toManagedEvent);
}

export async function getPublishedEvents(): Promise<FireDanceEvent[]> {
  if (!supabase) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const data = await loadRows(
    supabase
      .from("events")
      .select(
        "id, title, event_date, end_date, county, venue, type, summary, link, status, club_id, slug, calendar_title, calendar_tone, video_season, video_title, video_date, video_links, clubs(club_name)", { count: "exact" }
      )
      .eq("status", "published")
      .order("event_date", { ascending: true })
      .order("title", { ascending: true })
      .order("id"),
  );

  return (data ?? []).map(toManagedEvent);
}

export async function createEvent(input: EventInput): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const { error } = await supabase.from("events").insert(toEventRow(input));

  if (error) {
    throw error;
  }
}

export async function updateEvent(id: string, input: EventInput): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const { error } = await supabase.from("events").update(toEventRow(input)).eq("id", id).select("id").single();

  if (error) {
    throw error;
  }
}

export async function archiveEvent(id: string): Promise<void> {
  if (!supabase) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const { error } = await supabase
    .from("events")
    .update({ status: "archived" })
    .eq("id", id).select("id").single();

  if (error) {
    throw error;
  }
}

