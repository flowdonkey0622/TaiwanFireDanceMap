import { webArticles } from "./data/webArticles";

export const siteUrl = "https://flowdonkey.com";
export const siteName = "台灣火舞地圖＆資料庫";
export const shareImage = `${siteUrl}/flow-donkey-logo-circle.png`;

export const seoPages = [
  { path: "/", title: `${siteName} | Taiwan Fire Dance Map`, description: "全台火舞活動、練習場地與火舞團體資訊地圖。" },
  { path: "/calendar/", title: `活動日曆 | ${siteName}`, description: "查詢全台火舞工作坊、聚會、演出及活動日期。" },
  { path: "/videos/", title: `表演影片 | ${siteName}`, description: "瀏覽台灣火舞社團與成果發表的表演影片。" },
  { path: "/tutorials/", title: `教學影片 | ${siteName}`, description: "收錄火舞與 Flow Arts 道具教學、練習技巧及影片資源。" },
  { path: "/clubs/", title: `火舞社團 | ${siteName}`, description: "探索台灣各地火舞社團與交流資訊。" },
  { path: "/articles/", title: `文章連結 | ${siteName}`, description: "收錄火舞與 Flow Arts 相關的文章、概念與學習資源。" },
  ...webArticles.map((article) => ({
    path: `/articles/${encodeURIComponent(article.slug)}/`,
    title: `${article.title} | ${siteName}`,
    description: article.description,
  })),
];

export function getSeoPage(routePath: string) {
  const path = routePath.endsWith("/") ? routePath : `${routePath}/`;
  return seoPages.find((page) => page.path === path);
}
