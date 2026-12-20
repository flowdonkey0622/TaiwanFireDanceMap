import { useAdminEditor } from "../hooks/useAdminEditor";
import { videoKinds, seasons, type Recording } from "../services/recordings";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { logoUrl } from "../assets";
import { counties, taiwanRegions } from "../data/taiwanRegions";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { AdminLearningContents } from "./AdminLearningContents";
import { AdminOnlineActivities } from "./AdminOnlineActivities";
import {
  archiveClub,
  createClub,
  getManagedClubs,
  updateClub,
  type ClubInput,
  type ClubStatus,
} from "../services/clubs";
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
import type { FireDanceClub } from "../types";

type AdminSection = "clubs" | "events" | "learning" | "online";
type EventDateFilter = "all" | "active" | "past";
type EventSortOrder = "dateAsc" | "dateDesc" | "titleAsc";
type EventStatusFilter = "all" | EventStatus;

const emptyClubForm: ClubInput = {
  schoolName: "",
  clubName: "",
  county: "臺北市",
  summary: "",
  instagramUrl: "",
  youtubeUrl: "",
  status: "draft",
};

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

function toClubFormState(club: FireDanceClub): ClubInput {
  return {
    schoolName: club.schoolName,
    clubName: club.clubName,
    county: club.county,
    summary: club.summary,
    instagramUrl: club.instagramUrl ?? "",
    youtubeUrl: club.youtubeUrl ?? "",
    status: club.status ?? "draft",
  };
}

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

function statusLabel(status: ClubStatus | EventStatus | undefined): string {
  if (status === "published") {
    return "已發布";
  }

  if (status === "archived") {
    return "已封存";
  }

  return "草稿";
}

function getTodayDateKey(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function AdminApp() {
  const [activeSection, setActiveSection] = useState<AdminSection>("clubs");
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clubs, setClubs] = useState<FireDanceClub[]>([]);
  const [events, setEvents] = useState<ManagedEvent[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [formState, setFormState] = useState<ClubInput>(emptyClubForm);
  const [eventFormState, setEventFormState] = useState<EventInput>(emptyEventForm);
  const [eventDateFilter, setEventDateFilter] = useState<EventDateFilter>("all");
  const [eventSortOrder, setEventSortOrder] = useState<EventSortOrder>("dateAsc");
  const [eventStatusFilter, setEventStatusFilter] =
    useState<EventStatusFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const editor = useAdminEditor();
  const { isSaving, setIsSaving } = editor;
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const selectedClub = useMemo(
    () => clubs.find((club) => club.id === selectedClubId) ?? null,
    [clubs, selectedClubId],
  );
  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );
  // 新增模式下停用既有項目按鈕，避免尚未儲存的表單內容被覆蓋。
  const clubsByRegion = useMemo(
    () =>
      taiwanRegions
        .map((region) => ({
          ...region,
          clubs: clubs.filter((club) => region.counties.includes(club.county)),
        }))
        .filter((region) => region.clubs.length > 0),
    [clubs],
  );
  const filteredEvents = useMemo(() => {
    const todayDateKey = getTodayDateKey();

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
  }, [eventDateFilter, eventSortOrder, eventStatusFilter, events]);
  const adminTitle =
    activeSection === "clubs"
      ? "社團資料後台"
      : activeSection === "events"
        ? "活動資料後台"
        : activeSection === "learning"
          ? "教學與文章後台"
          : "網路活動後台";

  useEffect(() => {
    // 後台依賴 Supabase Auth；公開頁的缺少設定狀態由各自頁面處理。
    if (!supabase) {
      setIsLoading(false);
      setErrorMessage("尚未設定 Supabase 環境變數。");
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data.session);
        setIsLoading(false);
      }
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      isMounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // 每個後台分頁只載入需要的資料；活動分頁也載入社團，才能建立活動與社團的關聯。
    if (!session) {
      editor.close(false);
      setSelectedClubId(null);
      setSelectedEventId(null);
      setFormState(emptyClubForm);
      setEventFormState(emptyEventForm);
      setClubs([]);
      setEvents([]);
      return;
    }

    if (activeSection === "clubs") {
      loadClubs();
    } else if (activeSection === "events") {
      loadEvents();
      loadClubs();
    }
  }, [session, activeSection]);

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

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setErrorMessage("尚未設定 Supabase 環境變數。");
      return;
    }

    setIsSaving(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setIsSaving(false);

    if (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleLogout() {
    if (!supabase) {
      return;
    }

    if (!editor.canLeave()) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    editor.close(false);
    setSelectedClubId(null);
    setSelectedEventId(null);
    setFormState(emptyClubForm);
    setEventFormState(emptyEventForm);
    setMessage("");
  }

  function handleSelectSection(section: AdminSection) {
    // 切換後台表單時清掉前一個分頁留下的成功或錯誤訊息。
    if (section === activeSection || !editor.canLeave()) return;
    editor.close(false);
    setSelectedClubId(null);
    setSelectedEventId(null);
    setFormState(emptyClubForm);
    setEventFormState(emptyEventForm);
    setActiveSection(section);
    setMessage("");
    setErrorMessage("");
  }

  function handleSelectClub(club: FireDanceClub) {
    if (!editor.begin()) return;
    setSelectedClubId(club.id);
    setFormState(toClubFormState(club));
    setMessage("");
    setErrorMessage("");
  }

  function handleNewClub() {
    if (!editor.begin()) return;
    setSelectedClubId(null);
    setFormState(emptyClubForm);
    setMessage("");
    setErrorMessage("");
  }

  function closeClub() {
    editor.close();
    setSelectedClubId(null);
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

  async function handleSaveClub(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      // 是否有已選社團 ID，決定這次提交是編輯既有社團或新增社團。
      if (selectedClubId) {
        await updateClub(selectedClubId, formState);
        setMessage("社團資料已更新。");
      } else {
        await createClub(formState);
        setMessage("社團資料已新增。");
      }

      await loadClubs();
      closeClub();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "社團資料儲存失敗。");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchiveClub() {
    if (!selectedClubId || !window.confirm("確定封存這筆資料？封存後將停止公開顯示。")) {
      return;
    }

    setIsSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      await archiveClub(selectedClubId);
      await loadClubs();
      closeClub();
      setMessage("社團資料已封存。");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "社團資料封存失敗。");
    } finally {
      setIsSaving(false);
    }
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

  if (isLoading) {
    return (
      <main className="admin-shell">
        <p>後台載入中。</p>
      </main>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="admin-shell">
        <section className="admin-card">
          <h1>後台無法啟動</h1>
          <p>請先設定 Supabase 環境變數。</p>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="admin-shell">
        <section className="admin-login">
          <div className="site-brand">
            <img src={logoUrl} alt="Fire & Flow Donkey" />
            <div>
              <p>Fire & Flow</p>
              <strong>DONKEY</strong>
            </div>
          </div>
          <p className="eyebrow">Admin</p>
          <h1>管理員登入</h1>
          <form className="admin-form" onSubmit={handleLogin}>
            <label>
              Email
              <input
                autoComplete="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {errorMessage ? <p className="admin-error">{errorMessage}</p> : null}
            <button type="submit" disabled={isSaving}>
              {isSaving ? "登入中" : "登入"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>{adminTitle}</h1>
        </div>
        <button className="admin-secondary-button" type="button" disabled={isSaving} onClick={handleLogout}>
          登出
        </button>
      </header>

      <nav className="admin-section-tabs" aria-label="後台管理分類">
        <button
          className={activeSection === "clubs" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("clubs")}
        >
          社團
        </button>
        <button
          className={activeSection === "events" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("events")}
        >
          活動
        </button>
        <button
          className={activeSection === "learning" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("learning")}
        >
          教學與文章
        </button>
        <button
          className={activeSection === "online" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("online")}
        >
          網路活動
        </button>
      </nav>

      <div className="admin-layout" aria-busy={isSaving}>
        {activeSection === "clubs" ? (
          <>
            <section className="admin-card">
              <div className="admin-card__title">
                <h2>社團列表</h2>
                <button type="button" onClick={handleNewClub} disabled={isSaving}>
                  新增社團
                </button>
              </div>
              <div className="admin-list">
                {clubsByRegion.map((region) => (
                  <div className="admin-list-region" key={region.label}>
                    <h3>{region.label}</h3>
                    {region.clubs.map((club) => (
                      <button
                        className={
                          selectedClub?.id === club.id
                            ? "admin-list-item is-active"
                            : "admin-list-item"
                        }
                        type="button"
                        key={club.id}
                        onClick={() => handleSelectClub(club)}
                        disabled={isSaving}
                      >
                        <span>{club.clubName}</span>
                        <small>
                          {club.county} / {statusLabel(club.status)}
                        </small>
                      </button>
                    ))}
                  </div>
                ))}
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
              <h2>{selectedClub ? "編輯社團" : "新增社團"}</h2>
              <form className="admin-form" inert={isSaving} onChange={editor.markDirty} onSubmit={handleSaveClub}>
                <label>
                  社團名稱
                  <input
                    value={formState.clubName}
                    onChange={(event) =>
                      setFormState({ ...formState, clubName: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  學校名稱
                  <input
                    value={formState.schoolName}
                    onChange={(event) =>
                      setFormState({ ...formState, schoolName: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  縣市
                  <select
                    value={formState.county}
                    onChange={(event) =>
                      setFormState({ ...formState, county: event.target.value })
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
                  簡介
                  <textarea
                    rows={4}
                    value={formState.summary}
                    onChange={(event) =>
                      setFormState({ ...formState, summary: event.target.value })
                    }
                  />
                </label>
                <label>
                  Instagram URL
                  <input
                    type="url"
                    value={formState.instagramUrl}
                    onChange={(event) =>
                      setFormState({ ...formState, instagramUrl: event.target.value })
                    }
                  />
                </label>
                <label>
                  YouTube 頻道 URL
                  <input
                    type="url"
                    value={formState.youtubeUrl}
                    onChange={(event) =>
                      setFormState({ ...formState, youtubeUrl: event.target.value })
                    }
                  />
                </label>
                <label>
                  狀態
                  <select
                    value={formState.status}
                    onChange={(event) =>
                      setFormState({
                        ...formState,
                        status: event.target.value as ClubStatus,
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
                  {selectedClubId ? (
                    <button
                      className="admin-secondary-button"
                      type="button"
                      onClick={handleArchiveClub}
                      disabled={isSaving}
                    >
                      封存
                    </button>
                  ) : null}
                    <button
                      className="admin-secondary-button"
                      type="button"
                      onClick={() => { if (editor.canLeave()) { closeClub(); setErrorMessage(""); } }}
                      disabled={isSaving}
                    >
                      {selectedClubId ? "取消編輯" : "取消新增"}
                  </button>
                </div>
              </form>
            </section>
            )}
          </>
        ) : activeSection === "events" ? (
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
                    <option value="">預設藍色</option>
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
        ) : activeSection === "learning" ? (
          <AdminLearningContents editor={editor} />
        ) : (
          <AdminOnlineActivities editor={editor} />
        )}
      </div>
    </main>
  );
}

