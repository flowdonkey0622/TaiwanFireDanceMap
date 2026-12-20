import { useState } from "react";
import { usePublishedEvents } from "../hooks/usePublishedEvents";
import { eventTypeLabels } from "../services/events";
import type { FireDanceEvent } from "../types";
import "./videos.css";

function Card({ event }: { event: FireDanceEvent }) {
  const links = event.videoLinks ?? [];
  const first = links[0];
  const id = first && new URL(first.url).searchParams.get("v");
  const title = event.videoTitle || event.title;
  const info = <>
    <small>{event.date.replaceAll("-", ".")}　{event.county} · {event.videoSeason}</small>
    <h3>{title}</h3>
    <span>{event.clubName || event.calendarTitle}</span>
  </>;
  if (!first) return null;
  return <article className="record">
    <a href={first.url} target="_blank" rel="noreferrer" aria-label={title + "・" + first.kind + "，在 YouTube 觀看"}>
      <div className="still">
        {id && <img key={id} src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy"
          onError={e => e.currentTarget.hidden = true} />}
        <b>{first.kind}</b><i aria-hidden="true">▶</i>
      </div>
      <div className="caption">{info}</div>
    </a>
    {links.length > 1 && <details>
      <summary>全部影片（{links.length}）</summary>
      {links.map((link, i) => <a key={i} href={link.url} target="_blank" rel="noreferrer">
        {String(i+1).padStart(2,"0")}　{link.kind} ↗
      </a>)}
    </details>}
  </article>;
}

const initial = { query: "", year: "", type: "", season: "", county: "", kind: "" };
export function VideosPage() {
  const { events, eventsLoadState, eventsErrorMessage } = usePublishedEvents();
  const [filters, set] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const extraCount = [filters.season, filters.county, filters.kind].filter(Boolean).length;
  const [list, showList] = useState(false);
  if (eventsLoadState === "error") return <p role="alert">{eventsErrorMessage}</p>;
  if (eventsLoadState !== "success") return <p role="status">載入表演影片中…</p>;
  const all = events.filter(e => e.videoSeason && e.videoLinks?.length);
  const norm = (s:string) => s.trim().toLowerCase().replaceAll("臺","台");
  const matches = all.filter(e =>
    (!filters.year || e.date.startsWith(filters.year)) &&
    (!filters.type || eventTypeLabels[e.type] === filters.type) &&
    (!filters.season || e.videoSeason === filters.season) &&
    (!filters.county || e.county === filters.county) &&
    norm([e.title,e.videoTitle,e.clubName,e.calendarTitle,e.county].join(" ")).includes(norm(filters.query)));
  const ready = matches.filter(e => e.videoLinks?.length &&
    (!filters.kind || e.videoLinks.some(v => v.kind === filters.kind))).map(e => filters.kind ? {...e,videoLinks:e.videoLinks?.filter(v=>v.kind===filters.kind)} : e);
  const results = ready.sort((a,b) =>
    (b.videoDate || b.date).localeCompare(a.videoDate || a.date));
  function select(field: keyof typeof initial, label: string, values: string[]) {
    return <select aria-label={label} value={filters[field]} onChange={e => set({...filters,[field]:e.target.value})}>
      <option value="">全部{label}</option>
      {[...new Set(values)].map(v => <option key={v}>{v}</option>)}
    </select>;
  }
  return <div className="cinema">
    <header><h2>表演影片</h2>
      <div>{["影片牆","列表"].map((label,i) => <button key={label} aria-pressed={list === !!i}
        onClick={() => showList(!!i)}>{label}</button>)}</div>
    </header>
    <div className="film-filters">
      <input type="search" aria-label="搜尋社團或成發名稱" placeholder="搜尋社團、學校或成發名稱" value={filters.query}
        onChange={e => set({...filters, query:e.target.value})}/>
      {select("year","年份",all.map(e=>e.date.slice(0,4)).sort().reverse())}
      {select("type","活動類型",Object.values(eventTypeLabels))}
      <button className="film-toggle" aria-label={`進階篩選，已套用 ${extraCount} 項`}
        aria-expanded={expanded} aria-controls="film-extra" onClick={()=>setExpanded(!expanded)}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M3 4h18l-7 8v6l-4 2v-8z"/>
        </svg>
        {extraCount > 0 && <span>{extraCount}</span>}
      </button>
      <div id="film-extra" hidden={!expanded}>
        {select("season","季別",all.map(e=>e.videoSeason!))}
        {select("county","縣市",all.map(e=>e.county))}
        {select("kind","影片類型",all.flatMap(e=>e.videoLinks?.map(v=>v.kind) ?? []))}
      </div>
      {Object.values(filters).some(Boolean) && <button className="film-clear" onClick={()=>set(initial)}>清除篩選</button>}
    </div>
    <header>
      <strong aria-live="polite">可觀看 {results.length} 場</strong>
      <small>依影片發布日排序，未填時採活動日期</small>
    </header>
    <div className={list ? "films rows" : "films"}>
      {results.map(event=><Card key={event.id} event={event} />)}
    </div>
    {!results.length && <p role="status">沒有符合條件的場次。</p>}
  </div>;
}
