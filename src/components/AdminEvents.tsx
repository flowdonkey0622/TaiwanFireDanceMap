import type { AdminEditor } from "../hooks/useAdminEditor";
import { statusLabel } from "./statusLabel";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { FireDanceClub } from "../types";
import { videoKinds, seasons, type Recording } from "../services/recordings";
import { counties } from "../data/taiwanRegions";
import {
  archiveEvent,
  createEvent,
  getManagedEvents,
  updateEvent,
  calendarToneLabels,
  eventTypeLabels,
  type EventInput,
  type EventStatus,
  type EventType,
  type ManagedEvent,
} from "../services/events";
import { getManagedClubs } from "../services/clubs";
import { useTaipeiDate } from "../hooks/useTaipeiDate";

type EventDateFilter = "all" | "active" | "past";
type EventSortOrder = "dateAsc" | "dateDesc" | "titleAsc";
type EventStatusFilter = "all" | EventStatus;

const emptyEventForm: EventInput = {
  title: "",
  eventDate: "",
  endDate: "",
  county: "臺北市",
  venue: "",
  type: "performance",
  summary: "",
  link: "",
  status: "draft",
  clubId: "",
  slug: "",
  videoTitle: "", videoDate: "", videoSeason: "", videoLinks: [],
  calendarTitle: "",
  calendarTone: "",
};

function toEventFormState(event: ManagedEvent): EventInput {
  return {
    title: event.title,
    eventDate: event.date,
    endDate: event.endDate ?? "",
    county: event.county,
    venue: event.venue,
    type: event.type,
    summary: event.summary,
    link: event.link,
    status: event.status,
    clubId: event.clubId ?? "",
    slug: event.slug ?? "",
    videoTitle: event.videoTitle ?? "",
    videoSeason: event.videoSeason ?? "",
    videoDate: event.videoDate ?? "",
    videoLinks: event.videoLinks ?? [],
    calendarTitle: event.calendarTitle ?? "",
    calendarTone: event.calendarTone ?? "",
  };
}

export function AdminEvents({ editor }: { editor: AdminEditor }) {
  const [clubs, setClubs] = useState<FireDanceClub[]>([]);
  const [events, setEvents] = useState<ManagedEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [eventFormState, setEventFormState] = useState<EventInput>(emptyEventForm);
  const [eventDateFilter, setEventDateFilter] = useState<EventDateFilter>("all");
  const [eventSortOrder, setEventSortOrder] = useState<EventSortOrder>("dateAsc");
  const [eventStatusFilter, setEventStatusFilter] =
    useState<EventStatusFilter>("all");
  const { isSaving, setIsSaving } = editor;
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );
  const todayDateKey = useTaipeiDate();
  const filteredEvents = useMemo(() => {

    return events
      .filter((event) => {
        if (eventStatusFilter !== "all" && event.status !== eventStatusFilter) {
          return false;
        }

        if (eventDateFilter === "active") {
          return (event.endDate ?? event.date) >= todayDateKey;
        }

        if (eventDateFilter === "past") {
          return (event.endDate ?? event.date) < todayDateKey;
        }

        return true;
      })
      .sort((a, b) => {
        if (eventSortOrder === "dateDesc") {
          return b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "zh-Hant");
        }

        if (eventSortOrder === "titleAsc") {
          return a.title.localeCompare(b.title, "zh-Hant") || a.date.localeCompare(b.date);
        }

        return a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "zh-Hant");
      });
  }, [eventDateFilter, eventSortOrder, eventStatusFilter, events, todayDateKey]);

  useEffect(() => {
    loadClubs();
    loadEvents();
  }, []);

  async function loadClubs() {
    setErrorMessage("");

    try {
      const nextClubs = await getManagedClubs();
      setClubs(nextClubs);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "社團資料讀取失敗。",
      );
    }
  }

  async function loadEvents() {
    setErrorMessage("");

    try {
      const nextEvents = await getManagedEvents();
      setEvents(nextEvents);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "活動資料讀取失敗。",
      );
    }
  }

  function setVideos(videoLinks: Recording[]) {
    editor.markDirty();
    setEventFormState(prev => ({...prev, videoLinks}));
  }

  function handleSelectEvent(event: ManagedEvent) {
    if (!editor.begin()) return;
    setSelectedEventId(event.id);
    setEventFormState(toEventFormState(event));
    setMessage("");
    setErrorMessage("");
  }

  function handleNewEvent() {
    if (!editor.begin()) return;
    setSelectedEventId(null);
    setEventFormState(emptyEventForm);
    setMessage("");
    setErrorMessage("");
  }

  function closeEvent() {
    editor.close();
    setSelectedEventId(null);
  }

  async function handleSaveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      // 是否有已選活動 ID，決定這次提交是編輯既有活動或新增活動。
      if (selectedEventId) {
        await updateEvent(selectedEventId, eventFormState);
        setMessage("活動資料已更新。");
      } else {
        await createEvent(eventFormState);
        setMessage("活動資料已新增。");
      }

      await loadEvents();
      closeEvent();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "活動資料儲存失敗。");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchiveEvent() {
    if (!selectedEventId || !window.confirm("確定封存這筆資料？封存後將停止公開顯示。")) {
      return;
    }

    setIsSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      await archiveEvent(selectedEventId);
      await loadEvents();
      closeEvent();
      setMessage("活動資料已封存。");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "活動資料封存失敗。");
    } finally {
      setIsSaving(false);
    }
  }
  return (
    <>
      <section className="admin-card">
        <div className="admin-card__title">
          <h2>活動列表</h2>
          <button type="button" onClick={handleNewEvent} disabled={isSaving}>
            新增活動
          </button>
        </div>
        <div className="admin-filters">
          <label>
            時間範圍
            <select
              value={eventDateFilter}
              onChange={(event) =>
                setEventDateFilter(event.target.value as EventDateFilter)
              }
            >
              <option value="all">全部活動</option>
              <option value="active">尚未結束</option>
              <option value="past">已結束</option>
            </select>
          </label>
          <label>
            排序
            <select
              value={eventSortOrder}
              onChange={(event) =>
                setEventSortOrder(event.target.value as EventSortOrder)
              }
            >
              <option value="dateAsc">日期由近到遠</option>
              <option value="dateDesc">日期由遠到近</option>
              <option value="titleAsc">名稱排序</option>
            </select>
          </label>
          <label>
            狀態
            <select
              value={eventStatusFilter}
              onChange={(event) =>
                setEventStatusFilter(event.target.value as EventStatusFilter)
              }
            >
              <option value="all">全部狀態</option>
              <option value="draft">草稿</option>
              <option value="published">已發布</option>
              <option value="archived">已封存</option>
            </select>
          </label>
        </div>
        <div className="admin-list">
          {filteredEvents.length > 0 ? (
            filteredEvents.map((event) => (
              <button
                className={
                  selectedEvent?.id === event.id
                    ? "admin-list-item is-active"
                    : "admin-list-item"
                }
                type="button"
                key={event.id}
                onClick={() => handleSelectEvent(event)} disabled={isSaving}
              >
                <span>{event.title}</span>
                <small>
                  {event.date}{event.endDate ? `～${event.endDate}` : ""} / {event.county} / {statusLabel(event.status)}{event.videoSeason && (event.videoLinks?.length ? " · 已收錄" : " · 待補影片")}
                </small>
              </button>
            ))
          ) : (
            <p className="admin-list-empty">沒有符合篩選條件的活動。</p>
          )}
        </div>
      </section>

      {!editor.open ? (
        <div className="admin-idle" role="status">
          {message && <p className="admin-success">{message}</p>}
          {errorMessage && <p className="admin-error">{errorMessage}</p>}
          {!message && !errorMessage && "選擇一筆資料進行編輯，或點選新增。"}
        </div>
      ) : (
      <section className="admin-card admin-editor" ref={editor.panel} tabIndex={-1} aria-label="編輯表單">
        <h2>{selectedEvent ? "編輯活動" : "新增活動"}</h2>
        <form className="admin-form" inert={isSaving} onChange={editor.markDirty} onSubmit={handleSaveEvent}>
          <label>
            活動名稱
            <input
              value={eventFormState.title}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, title: event.target.value })
              }
              required
            />
          </label>
          <label>
            活動開始日期
            <input
              type="date"
              value={eventFormState.eventDate}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, eventDate: event.target.value })
              }
              required
            />
          </label>
          <label>
            活動結束日期（選填）
            <input
              type="date"
              min={eventFormState.eventDate || undefined}
              value={eventFormState.endDate}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, endDate: event.target.value })
              }
            />
          </label>
          <label>
            縣市
            <select
              value={eventFormState.county}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, county: event.target.value })
              }
              required
            >
              {counties.map((county) => (
                <option value={county} key={county}>
                  {county}
                </option>
              ))}
            </select>
          </label>
          <label>
            地點
            <input
              value={eventFormState.venue}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, venue: event.target.value })
              }
              required
            />
          </label>
          <label>
            類型
            <select
              value={eventFormState.type}
              onChange={(event) =>
                setEventFormState({
                  ...eventFormState,
                  type: event.target.value as EventType,
                })
              }
            >
              {Object.entries(eventTypeLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            簡介
            <textarea
              rows={4}
              value={eventFormState.summary}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, summary: event.target.value })
              }
              required
            />
          </label>
          <label>
            活動連結
            <input
              type="url"
              value={eventFormState.link}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, link: event.target.value })
              }
              required
            />
          </label>
          <label>
            連結社團
            <select
              value={eventFormState.clubId}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, clubId: event.target.value })
              }
            >
              <option value="">非社團活動</option>
              {clubs.map((club) => (
                <option value={club.id} key={club.id}>
                  {club.clubName}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="film-editor">
            <legend>表演影片</legend>
            <label>季別
              <select value={eventFormState.videoSeason}
                onChange={e=>setEventFormState({...eventFormState,videoSeason:e.target.value})}>
                <option value="" disabled={!!eventFormState.videoLinks.length}>不收錄</option>
                {seasons.map(v=><option key={v}>{v}</option>)}
              </select>
            </label>
            {eventFormState.videoSeason && <>
              <label>成發主題（預設使用活動名稱）
                <input maxLength={160} value={eventFormState.videoTitle}
                  onChange={e=>setEventFormState({...eventFormState,videoTitle:e.target.value})}/>
              </label>
              <label>影片發布日（選填）
                <input type="date" value={eventFormState.videoDate}
                  onChange={e=>setEventFormState({...eventFormState,videoDate:e.target.value})}/>
              </label>
              <small>只填公開影片。首筆為封面，沒有連結時列為待補。播放清單可貼第一支影片含 list 的網址。</small>
              {eventFormState.videoLinks.map((link,i,links)=>{
                const change = (patch:Partial<Recording>) => setVideos(links.map((v,j)=>i===j?{...v,...patch}:v));
                return <div key={i}>
                  <label>{i+1} · 影片類型
                    <select value={link.kind} onChange={e=>change({kind:e.target.value})}>
                      {videoKinds.map(v=><option key={v}>{v}</option>)}
                    </select>
                  </label>
                  <label>YouTube 連結
                    <input type="url" required value={link.url} onChange={e=>change({url:e.target.value})}/>
                  </label>
                  {i>0 && <button type="button" onClick={()=>setVideos([link,...links.filter((_,j)=>i!==j)])}>設為主影片</button>}
                  <button type="button" onClick={()=>setVideos(links.filter((_,j)=>i!==j))}>移除</button>
                </div>;
              })}
              <button type="button" onClick={()=>setVideos([...eventFormState.videoLinks,{kind:"完整版",url:""}])}>＋ 新增影片</button>
            </>}
          </fieldset>
          <label>
            Slug
            <input
              value={eventFormState.slug}
              onChange={(event) =>
                setEventFormState({ ...eventFormState, slug: event.target.value })
              }
            />
          </label>
          <label>
            日曆短標題
            <input
              value={eventFormState.calendarTitle}
              onChange={(event) =>
                setEventFormState({
                  ...eventFormState,
                  calendarTitle: event.target.value,
                })
              }
            />
          </label>
          <label>
            日曆色調
            <select
              value={eventFormState.calendarTone}
              onChange={(event) =>
                setEventFormState({
                  ...eventFormState,
                  calendarTone: event.target.value,
                })
              }
            >
              <option value="">預設（藍色）</option>
              {Object.entries(calendarToneLabels).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            狀態
            <select
              value={eventFormState.status}
              onChange={(event) =>
                setEventFormState({
                  ...eventFormState,
                  status: event.target.value as EventStatus,
                })
              }
            >
              <option value="draft">草稿</option>
              <option value="published">發布</option>
              <option value="archived">封存</option>
            </select>
          </label>

          {errorMessage && <p role="alert" className="admin-error">{errorMessage}</p>}
          <div className="admin-actions">
            <button type="submit" disabled={isSaving}>
              {isSaving ? "儲存中" : "儲存"}
            </button>
            {selectedEventId ? (
              <button
                className="admin-secondary-button"
                type="button"
                onClick={handleArchiveEvent}
                disabled={isSaving}
              >
                封存
              </button>
            ) : null}
              <button
                className="admin-secondary-button"
                type="button"
                onClick={() => { if (editor.canLeave()) { closeEvent(); setErrorMessage(""); } }}
                disabled={isSaving}
              >
                {selectedEventId ? "取消編輯" : "取消新增"}
            </button>
          </div>
        </form>
      </section>
      )}
    </>
  );
}
