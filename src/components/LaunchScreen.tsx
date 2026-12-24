import { useEffect } from "react";
import launchLogo from "../launch-logo.svg?inline";
import "../styles/launch.css";

export function shouldLaunch() {
  if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return false;
  try {
    return !sessionStorage.getItem("launchShown");
  } catch {
    return false;
  }
}

export function LaunchScreen({ finish }: { finish: (visible: false) => void }) {
  useEffect(() => {
    try {
      sessionStorage.setItem("launchShown", "1");
    } catch {
      finish(false);
    }
    const timer = window.setTimeout(() => finish(false), 3500);
    return () => window.clearTimeout(timer);
  }, [finish]);

  return (
    <div
      className="launch-screen"
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) finish(false);
      }}
    >
      <img src={launchLogo} alt="" onError={() => finish(false)} />
      <span className="launch-title">台灣火舞地圖＆資料庫</span>
    </div>
  );
}
