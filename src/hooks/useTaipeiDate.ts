import { useEffect, useState } from "react";

const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" });

export function taipeiDate(now = new Date()) {
  return formatter.format(now);
}

export function useTaipeiDate() {
  const [date, setDate] = useState(() => taipeiDate());

  useEffect(() => {
    let timer: number;
    function refresh() {
      const today = taipeiDate();
      setDate(today);
      window.clearTimeout(timer);
      const midnight = Date.parse(today + "T00:00:00+08:00") + 86400000;
      timer = window.setTimeout(refresh, midnight - Date.now());
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  return date;
}
