import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { seoPages, shareImage, siteUrl } from "./src/seo";

function escapeMarkup(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function generateSeoPages(): Plugin {
  return {
    name: "generate-seo-pages",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const index = bundle["index.html"];
      if (!index || index.type !== "asset" || typeof index.source !== "string") {
        throw new Error("Missing built index.html");
      }

      const template = index.source;
      const seoBlock = /<!-- page-seo:start -->[\s\S]*?<!-- page-seo:end -->/;
      if (!seoBlock.test(template)) {
        throw new Error("Missing SEO template block");
      }

      for (const page of seoPages) {
        const title = escapeMarkup(page.title);
        const description = escapeMarkup(page.description);
        const url = escapeMarkup(siteUrl + page.path);
        const html = template.replace(seoBlock, () => [
          `<title>${title}</title>`,
          `<meta name="description" content="${description}">`,
          `<link rel="canonical" href="${url}">`,
          `<meta property="og:title" content="${title}">`,
          `<meta property="og:description" content="${description}">`,
          `<meta property="og:url" content="${url}">`,
          `<meta property="og:image" content="${shareImage}">`,
          '<meta name="robots" content="index,follow">',
        ].join("\n    "));

        if (page.path === "/") {
          index.source = html;
        } else {
          this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}index.html`, source: html });
        }
      }

      this.emitFile({
        type: "asset",
        fileName: "admin/index.html",
        source: template.replace(seoBlock, '<title>管理後台</title><meta name="robots" content="noindex,follow">'),
      });

      const locations = seoPages.map((page) => `  <url><loc>${escapeMarkup(siteUrl + page.path)}</loc></url>`);
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...locations, "</urlset>", ""].join("\n"),
      });
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`,
      });
    },
  };
}

export default defineConfig({
  base: "/",
  build: {
    rollupOptions: {
      output: { manualChunks: { supabase: ["@supabase/supabase-js"] } },
    },
  },
  plugins: [react(), generateSeoPages()],
});
