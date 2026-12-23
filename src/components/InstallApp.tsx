import { useEffect, useRef, useState } from "react";

type InstallPrompt = Event & {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
};

const standalone = window.matchMedia("(display-mode: standalone)");
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export default function InstallApp() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState<InstallPrompt>();
  const [installed, setInstalled] = useState(standalone.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

  useEffect(() => {
    function ready(event: Event) {
      if (!window.matchMedia("(max-width: 768px), (pointer: coarse)").matches) return;
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }
    function finish() {
      dialog.current?.close();
      setInstalled(true);
    }
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", finish);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);

  async function install() {
    if (prompt) {
      setPrompt(undefined);
      try {
        if ((await prompt.prompt()).outcome === "accepted") setInstalled(true);
        return;
      } catch {
        // A browser can revoke a previously available prompt.
      }
    }
    dialog.current?.showModal();
  }

  if (installed) return null;
  return (
    <>
      <button className="install-app" onClick={install}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
        </svg>
        安裝 App
      </button>
      <dialog ref={dialog} className="install-guide" aria-labelledby="install-title">
        <h2 id="install-title">安裝 FlowDonkey</h2>
        {apple ? (
          <ol>
            <li>用 Safari 開啟這個頁面，點選「分享」。</li>
            <li>選擇「加入主畫面」。</li>
            <li>若有「作為網頁 App 打開」，請開啟，再點「新增」。</li>
          </ol>
        ) : (
          <ol>
            <li>用 Chrome 開啟這個頁面，點選右上角「⋮」。</li>
            <li>選擇「加到主畫面」或「安裝應用程式」。</li>
            <li>依畫面提示確認安裝。</li>
          </ol>
        )}
        <form method="dialog"><button>關閉</button></form>
      </dialog>
    </>
  );
}
