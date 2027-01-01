import { useId, useRef, useState } from "react";
import { taipeiDate } from "../hooks/useTaipeiDate";
import "../styles/activityPeriod.css";

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10).replaceAll("-", "/");
}

// Only preselect complete calendar ranges. Leave free-form periods untouched.
export function readPeriod(value: string): string[] {
  const match = value.trim().match(/^(\d{4}[/-]\d{1,2}[/-]\d{1,2})\s*[-~～至–—]\s*(\d{4}[/-]\d{1,2}[/-]\d{1,2})$/);
  if (!match) return [];
  const dates = match.slice(1).map((part) =>
    part.split(/[/-]/).map((n) => n.padStart(2, "0")).join("/")
  );
  for (const key of dates) {
    const [year, month, day] = key.split("/").map(Number);
    if (dateKey(new Date(Date.UTC(year, month - 1, day))) !== key) return [];
  }
  return dates.sort();
}

export function ActivityPeriod({ value, onChange }: {
  value: string;
  onChange: (period: string) => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [range, setRange] = useState<string[]>([]);
  const [month, setMonth] = useState(new Date());
  const today = taipeiDate().replaceAll("-", "/");
  const year = month.getUTCFullYear();
  const index = month.getUTCMonth();
  const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();

  function open() {
    const dates = readPeriod(value);
    const [y, m] = (dates[0] ?? today).split("/").map(Number);
    setMonth(new Date(Date.UTC(y, m - 1, 1)));
    setRange(dates);
    dialog.current?.showModal();
  }

  function move(offset: number) {
    setMonth(new Date(Date.UTC(year, index + offset, 1)));
  }

  return (
    <div className="activity-period">
      <label htmlFor={id}>期間</label>
      <div className="period-field">
        <input id={id} value={value} placeholder="手動輸入或選擇日期區間"
          onChange={(event) => onChange(event.target.value)} />
        <button type="button" aria-label="選擇日期區間" aria-haspopup="dialog" onClick={open}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M7 3v4m10-4v4M3 10h18M8 15h8" />
          </svg>
        </button>
      </div>
      <dialog ref={dialog} className="period-picker" aria-label="選擇日期區間">
        <strong>選擇活動期間</strong>
        <p aria-live="polite">{range[0] ?? "開始日期"} 至 {range[1] ?? "結束日期"}</p>
        <div className="period-month">
          <button type="button" aria-label="上個月" onClick={() => move(-1)}>‹</button>
          <strong aria-live="polite">{year} 年 {index + 1} 月</strong>
          <button type="button" aria-label="下個月" onClick={() => move(1)}>›</button>
        </div>
        <div className="period-days">
          {Array.from("日一二三四五六", (day) => <span key={day}>{day}</span>)}
          {Array.from({ length: days }, (_, i) => {
            const key = dateKey(new Date(Date.UTC(year, index, i + 1)));
            return (
              <button key={key} type="button" aria-label={key}
                style={i === 0 ? { gridColumnStart: month.getUTCDay() + 1 } : undefined}
                aria-current={key === today ? "date" : undefined}
                aria-pressed={range.includes(key)}
                className={range[0] < key && key < range[1] ? "in-range" : ""}
                onClick={() => setRange(range.length === 1 ? [range[0], key].sort() : [key])}>
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="period-actions">
          <button type="button" onClick={() => dialog.current?.close()}>取消</button>
          <button type="button" disabled={range.length !== 2} onClick={() => {
            onChange(range.join(" - "));
            dialog.current?.close();
          }}>套用</button>
        </div>
      </dialog>
    </div>
  );
}
