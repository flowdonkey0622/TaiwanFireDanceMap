import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { isAdminLocation } from "./lib/routes";
import App from "./App";
import "./styles/global.css";

const AdminApp = lazy(async () => ({ default: (await import("./components/AdminApp")).AdminApp }));
const isAdminRoute = isAdminLocation(window.location);

if (isAdminRoute) {
  document.querySelector('meta[name="robots"]')?.setAttribute("content", "noindex,follow");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* 後台獨立於公開頁切換之外，方便自己管理登入與 session 狀態。 */}
    {isAdminRoute ? <Suspense fallback="後台載入中…"><AdminApp /></Suspense> : <App />}
  </StrictMode>,
);

if (import.meta.env.PROD && !isAdminRoute && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(console.warn);
}
