import { useTaipeiDate } from "../hooks/useTaipeiDate";
import { useEffect, useMemo, useState } from "react";
import {
  onlineActivities as staticOnlineActivities,
  type OnlineActivity,
} from "../data/onlineActivities";
import { isSupabaseConfigured } from "../lib/supabase";
import { getPublishedOnlineActivities } from "../services/onlineActivities";

type OnlineActivityDateFilter = "active" | "all" | "past";

function getActivityEndDate(period: string | undefined, todayKey: string): Date | null {
  if (!period) {
    return null;
  }

  const dates = Array.from(
    period.matchAll(/(?:(\d{4})[/-])?(\d{1,2})[/-](\d{1,2})/g),
  );
  const endDate = dates.at(-1);

  if (!endDate) {
    return null;
  }

  const [, yearText, monthText, dayText] = endDate;
  const year = yearText ? Number(yearText) : Number(todayKey.slice(0, 4));
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

function isActivityExpired(activity: OnlineActivity, todayKey: string): boolean {
  const endDate = getActivityEndDate(activity.period, todayKey);

  if (!endDate) {
    return false;
  }

  const today = new Date(todayKey + "T00:00:00");
  today.setHours(0, 0, 0, 0);
  return endDate < today;
}

export function OnlineActivities() {
  const [onlineActivities, setOnlineActivities] = useState<OnlineActivity[]>(
    isSupabaseConfigured ? [] : staticOnlineActivities,
  );
  const today = useTaipeiDate();
  const [state, setState] = useState(isSupabaseConfigured ? "loading" : "ready");
  const [dateFilter, setDateFilter] = useState<OnlineActivityDateFilter>("active");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadOnlineActivities() {
      if (state !== "loading") {
        return;
      }

      try {
        const nextActivities = await getPublishedOnlineActivities();
        if (isMounted) {
          setOnlineActivities(nextActivities);
          setState("ready");
        }
      } catch (error) {
        console.error(error);
        if (isMounted) setState("error");
      }
    }

    loadOnlineActivities();

    return () => {
      isMounted = false;
    };
  }, [state]);

  const filteredActivities = useMemo(() => {
    const normalizedSearchTerm = searchTerm.trim().toLocaleLowerCase();

    return onlineActivities.filter((activity) => {
      const isExpired = isActivityExpired(activity, today);
      const matchesDateFilter =
        dateFilter === "all" ||
        (dateFilter === "past" ? isExpired : !isExpired);
      const matchesSearch =
        !normalizedSearchTerm ||
        [activity.title, activity.description, activity.period]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
          .includes(normalizedSearchTerm);

      return matchesDateFilter && matchesSearch;
    });
  }, [dateFilter, onlineActivities, searchTerm, today]);

  return (
    <section className="online-section" aria-labelledby="online-title">
      <div className="online-intro">
        <p className="eyebrow">Online Events</p>
        <h2 id="online-title">網路活動分享</h2>
        <p>收錄不限定縣市的線上挑戰、影片招募與社群活動。</p>
      </div>

      <div className="online-filters" aria-label="篩選網路活動">
        <label>
          顯示活動
          <select
            value={dateFilter}
            onChange={(event) =>
              setDateFilter(event.target.value as OnlineActivityDateFilter)
            }
          >
            <option value="active">進行中與常設活動</option>
            <option value="all">全部活動</option>
            <option value="past">已結束活動</option>
          </select>
        </label>
        <label>
          搜尋活動
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="輸入活動名稱或關鍵字"
          />
        </label>
      </div>

      <div className="online-grid">
        {filteredActivities.map((activity) => (
          <article
            className={`online-card online-card--${activity.accent}`}
            key={activity.id}
          >
            <div>
              <h3>{activity.title}</h3>
              <p>{activity.description}</p>
            </div>

            {activity.period ? (
              <p className="online-card__period">{activity.period}</p>
            ) : null}

            {/* 外部活動連結集中在資料檔維護，元件只負責穩定呈現卡片。 */}
            <div className="online-card__actions">
              <a
                href={activity.primaryLink.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {activity.primaryLink.label}
              </a>
              {activity.secondaryLink ? (
                <a
                  href={activity.secondaryLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {activity.secondaryLink.label}
                </a>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      {state === "loading" ? <p role="status">正在載入網路活動…</p> : state === "error" ? (
        <p role="alert">網路活動讀取失敗。<button onClick={() => setState("loading")}>重新載入</button></p>
      ) : filteredActivities.length === 0 ? (
        <p className="empty-state">沒有符合篩選條件的網路活動。</p>
      ) : null}
    </section>
  );
}
