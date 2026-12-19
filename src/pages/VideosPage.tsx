import { useState } from "react";
import { usePublishedEvents } from "../hooks/usePublishedEvents";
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
  if (!first) return <article className="record pending">{info}</article>;
  return <article className="record">
    <a href={first.url} target="_blank" rel="noreferrer" aria-label={title + "・" + first.kind + "，在 YouTube 觀看"}>
      <div className="still">
        {id && <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy"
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

const initial = { query: "", year: "", season: "", county: "", kind: "" };
export function VideosPage() {
  const { events, eventsLoadState, eventsErrorMessage } = usePublishedEvents();
  const [filters, set] = useState(initial);
  const [pending, showPending] = useState(false);
  const [list, showList] = useState(false);
  if (eventsLoadState === "error") return <p role="alert">{eventsErrorMessage}</p>;
  if (eventsLoadState !== "success") return <p role="status">載入成發影片中…</p>;
  const all = events.filter(e => e.videoSeason);
  const norm = (s:string) => s.trim().toLowerCase().replaceAll("臺","台");
  const matches = all.filter(e =>
    (!filters.year || e.date.startsWith(filters.year)) &&
    (!filters.season || e.videoSeason === filters.season) &&
    (!filters.county || e.county === filters.county) &&
    norm([e.title,e.videoTitle,e.clubName,e.calendarTitle,e.county].join(" ")).includes(norm(filters.query)));
  const ready = matches.filter(e => e.videoLinks?.length &&
    (!filters.kind || e.videoLinks.some(v => v.kind === filters.kind))).map(e => filters.kind ? {...e,videoLinks:e.videoLinks?.filter(v=>v.kind===filters.kind)} : e);
  const waiting = matches.filter(e => !e.videoLinks?.length);
  const results = (pending ? waiting : ready).sort((a,b) =>
    (b.videoDate || b.date).localeCompare(a.videoDate || a.date));
  function select(field: keyof typeof initial, label: string, values: string[]) {
    return <select aria-label={label} value={filters[field]} onChange={e => set({...filters,[field]:e.target.value})}>
      <option value="">全部{label}</option>
      {[...new Set(values)].map(v => <option key={v}>{v}</option>)}
    </select>;
  }
  return <div className="cinema">
    <header><h2>成發影片</h2>
      <div>{["影片牆","列表"].map((label,i) => <button key={label} aria-pressed={list === !!i}
        onClick={() => showList(!!i)}>{label}</button>)}</div>
    </header>
    <div className="film-filters">
      <input type="search" aria-label="搜尋社團或成發名稱" placeholder="搜尋社團、學校或成發名稱" value={filters.query}
        onChange={e => set({...filters, query:e.target.value})}/>
      {select("year","年份",all.map(e=>e.date.slice(0,4)).sort().reverse())}
      {select("season","季別",all.map(e=>e.videoSeason!))}
      {select("county","縣市",all.map(e=>e.county))}
      {!pending && select("kind","類型",all.flatMap(e=>e.videoLinks?.map(v=>v.kind) ?? []))}
      <button onClick={()=>set(initial)}>清除篩選</button>
    </div>
    <header>
      <div aria-live="polite">
        <button aria-pressed={!pending} onClick={()=>showPending(false)}>可觀看 {ready.length}</button>
        <button aria-pressed={pending} onClick={()=>{showPending(true);set({...filters,kind:""})}}>待補 {waiting.length}</button>
      </div>
      <small>{pending ? "尚未收錄公開影片" : "依影片發布日排序，未填時採活動日期"}</small>
    </header>
    <div className={list || pending ? "films rows" : "films"}>
      {results.map(event=><Card key={event.id} event={event} />)}
    </div>
    {!results.length && <p role="status">沒有符合條件的場次。</p>}
  </div>;
}
