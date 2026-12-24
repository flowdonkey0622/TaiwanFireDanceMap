import { LaunchScreen, shouldLaunch } from "./components/LaunchScreen";
import InstallApp from "./components/InstallApp";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { logoUrl } from "./assets";
import { getSeoPage, siteUrl } from "./seo";
import { MapPage } from "./pages/MapPage";

const VideosPage = lazy(async () => ({ default: (await import("./pages/VideosPage")).VideosPage }));
const ArticleDetailPage = lazy(async () => ({ default: (await import("./pages/ArticleDetailPage")).ArticleDetailPage }));
const ArticlesPage = lazy(async () => ({ default: (await import("./pages/ArticlesPage")).ArticlesPage }));
const CalendarPage = lazy(async () => ({ default: (await import("./pages/CalendarPage")).CalendarPage }));
const ClubsPage = lazy(async () => ({ default: (await import("./pages/ClubsPage")).ClubsPage }));
const TutorialsPage = lazy(async () => ({ default: (await import("./pages/TutorialsPage")).TutorialsPage }));

type PublicRoute = "map" | "videos" | "calendar" | "tutorials" | "clubs" | "articles";

type NavItem = {
  route: PublicRoute;
  path: string;
  label: string;
};

const navItems: NavItem[] = [
  { route: "map", path: "/", label: "互動地圖" },
  { route: "calendar", path: "/calendar", label: "活動日曆" },
  { route: "videos", path: "/videos", label: "表演影片" },
  { route: "tutorials", path: "/tutorials", label: "教學影片" },
  { route: "clubs", path: "/clubs", label: "火舞社團" },
  { route: "articles", path: "/articles", label: "文章連結" },
];

const routeByPath = new Map(navItems.map((item) => [item.path, item.route]));

// 將直接連結、hash fallback、GitHub Pages 404 fallback 都正規化成同一套路徑 key。
function normalizeRoutePath(routePath: string) {
  const pathWithSlash = routePath.startsWith("/") ? routePath : `/${routePath}`;
  return pathWithSlash.length > 1 ? pathWithSlash.replace(/\/$/, "") : pathWithSlash;
}

function getFallbackRoutePath() {
  const fallbackRoutePath = new URLSearchParams(window.location.search).get("p");
  return fallbackRoutePath ? normalizeRoutePath(fallbackRoutePath) : null;
}

function getRoutePathFromLocation() {
  const fallbackRoutePath = getFallbackRoutePath();
  if (fallbackRoutePath) {
    return fallbackRoutePath;
  }

  if (window.location.hash.startsWith("#/")) {
    return normalizeRoutePath(window.location.hash.slice(1));
  }

  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  let routePath = window.location.pathname;

  if (basePath && routePath.startsWith(basePath)) {
    routePath = routePath.slice(basePath.length) || "/";
  }

  return normalizeRoutePath(routePath);
}

function getPublicRouteFromPath(routePath: string): PublicRoute {
  if (routePath.startsWith("/articles/")) {
    return "articles";
  }

  return routeByPath.get(routePath) ?? "map";
}

function getArticleSlugFromPath(routePath: string) {
  if (!routePath.startsWith("/articles/")) {
    return null;
  }

  const slug = routePath.slice("/articles/".length).trim();
  try {
    return slug ? decodeURIComponent(slug) : null;
  } catch {
    return null;
  }
}

function getRouteHref(path: string) {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  return path === "/" ? import.meta.env.BASE_URL : `${basePath}${path}/`;
}

// 404 fallback 會把 GitHub Pages 子路徑導到 /?p=/target。
// 應用載入後再把暫時網址替換回正式路徑。
function replaceFallbackRouteUrl() {
  const fallbackRoutePath = getFallbackRoutePath();

  if (fallbackRoutePath && getPublicRouteFromPath(fallbackRoutePath) !== "map") {
    window.history.replaceState(null, "", getRouteHref(fallbackRoutePath));
  }
}

function PublicPage({ articleSlug, route }: { articleSlug: string | null; route: PublicRoute }) {
  // 頁面檔負責各自的資料載入與組合，避免 App 承擔所有頁面細節。
  if (route === "videos") return <VideosPage />;

  if (route === "calendar") {
    return <CalendarPage />;
  }

  if (route === "tutorials") {
    return <TutorialsPage />;
  }

  if (route === "clubs") {
    return <ClubsPage />;
  }

  if (route === "articles") {
    if (articleSlug) {
      return <ArticleDetailPage slug={articleSlug} />;
    }

    return <ArticlesPage />;
  }

  return <MapPage />;
}

function App() {
  const copyrightYear = new Date().getFullYear();
  const [activeRoutePath, setActiveRoutePath] = useState(getRoutePathFromLocation);
  const [launching, setLaunching] = useState(() => activeRoutePath === "/" && shouldLaunch());
  const activeRoute = getPublicRouteFromPath(activeRoutePath);
  const activeArticleSlug = useMemo(
    () => getArticleSlugFromPath(activeRoutePath),
    [activeRoutePath],
  );
  const activeNavItem = useMemo(
    () => navItems.find((item) => item.route === activeRoute) ?? navItems[0],
    [activeRoute],
  );

  useEffect(() => {
    const page = getSeoPage(activeRoutePath);
    document.querySelector('meta[name="robots"]')?.setAttribute("content", page ? "index,follow" : "noindex,follow");
    if (!page) return;

    const url = siteUrl + page.path;
    document.title = page.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", page.description);
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", page.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", page.description);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", url);
  }, [activeRoutePath]);

  useEffect(() => {
    replaceFallbackRouteUrl();

    function handlePopState() {
      setActiveRoutePath(getRoutePathFromLocation());
    }

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("hashchange", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("hashchange", handlePopState);
    };
  }, []);

  return (
    <main className="app-shell">
      {launching && <LaunchScreen finish={setLaunching} />}
      <section className="map-section" inert={launching}>
        <div className="intro">
          <InstallApp />
          <div className="site-brand">
            <img
              src={logoUrl}
              alt="Fire & Flow Donkey"
            />
            <div>
              <p>Fire & Flow</p>
              <strong>DONKEY</strong>
            </div>
          </div>
          <p className="eyebrow">Fire Dance Taiwan</p>
          <h1>台灣火舞地圖＆資料庫</h1>
          <p>
            透過互動式台灣縣市地圖快速查看各地火舞工作坊、交流 Jam、演出與節慶資訊。
          </p>
        </div>

        <nav className="view-tabs" aria-label="火舞活動資訊檢視">
          {navItems.map((item) => (
            <a
              className={activeRoute === item.route ? "view-tab is-active" : "view-tab"}
              href={getRouteHref(item.path)}
              key={item.route}
              aria-current={activeRoute === item.route ? "page" : undefined}
              onClick={(event) => {
                // 保留瀏覽器預設行為，讓使用者可用新分頁/新視窗開啟或複製連結。
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                  return;
                }

                event.preventDefault();
                window.history.pushState(null, "", getRouteHref(item.path));
                setActiveRoutePath(item.path);
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <section aria-label={activeNavItem.label}>
          <Suspense fallback={<p role="status">載入中…</p>}>
            <PublicPage articleSlug={activeArticleSlug} route={activeRoute} />
          </Suspense>
        </section>
      </section>
      <footer className="site-footer" inert={launching}>
        <div className="site-footer__links" aria-label="Fire & Flow Donkey 社群連結">
          <a href="https://discord.gg/sDPXt8kupS" target="_blank" rel="noreferrer">
            Discord
          </a>
          <a
            href="https://www.youtube.com/@TaiwanFlowDonkey"
            target="_blank"
            rel="noreferrer"
          >
            YouTube
          </a>
          <a
            href="https://x.com/flow_donkey0622?t=TWKDYw_NCEKRR_-m6AProw&amp;s=09"
            target="_blank"
            rel="noreferrer"
          >
            X
          </a>
          <a href="https://www.instagram.com/flowdonkey0622/" target="_blank" rel="noreferrer">
            Instagram
          </a>
        </div>
        <p>此網頁透過 Codex 協助製作。</p>
        <p>Copyright © {copyrightYear} Fire &amp; Flow Donkey. All rights reserved.</p>
      </footer>
    </main>
  );
}

export default App;

