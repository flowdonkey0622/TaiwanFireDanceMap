import { useState } from "react";
import launchLogo from "../launch-logo.svg?inline";
import "../styles/launch.css";

export function LaunchScreen() {
  const [visible, setVisible] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  if (!visible) return null;

  return (
    <div
      className="launch-screen"
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setVisible(false);
      }}
    >
      <img src={launchLogo} alt="" onError={() => setVisible(false)} />
      <span className="launch-title">台灣火舞地圖＆資料庫</span>
    </div>
  );
}
