export const videoKinds = ["完整版","直播回放","播放清單","分段影片","精華剪輯","第三方短片"];
export const seasons = ["春季","夏季","秋季","冬季","其他"];
export type Recording = { kind: string; url: string };

export function normalizeVideo(value: string) {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || !["www.youtube.com","youtube.com","m.youtube.com","youtu.be"].includes(u.host)) return "";
    const list = u.searchParams.get("list");
    const validList = list && /^[\w-]+$/.test(list);
    const base = "https://www.youtube.com/";
    if (u.pathname === "/playlist" && validList) return base + "playlist?list=" + list;
    const id = u.host === "youtu.be" ? u.pathname.slice(1)
      : u.pathname === "/watch" ? u.searchParams.get("v")
      : u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)\/?$/)?.[1];
    return id && /^[\w-]{11}$/.test(id)
      ? base + "watch?v=" + id + (validList ? "&list=" + list : "") : "";
  } catch { return ""; }
}
