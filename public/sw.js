// Only handle page navigation. Never store admin, session or API responses.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.mode !== "navigate" || request.method !== "GET" ||
      url.origin !== self.location.origin || url.pathname.startsWith("/admin")) return;

  event.respondWith(fetch(request).catch(() => new Response(
    `<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>FlowDonkey · 連線中斷</title>
    <body style="text-align:center;background:#fff0d2;color:#2d2418;padding:20vh 1rem;font-family:system-ui">
    <strong>FlowDonkey</strong><h1>目前無法連線</h1>
    <p>請確認網路連線後再試一次。</p>
    <button style="font:inherit;padding:12px 24px" onclick="location.reload()">重新載入</button></body></html>`,
    {status: 503, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store"}}
  )));
});
