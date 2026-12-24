export function isAdminLocation({ pathname, hash, search }: Location | URL) {
  const fallback = new URLSearchParams(search).get("p");
  return /^\/admin\/?$/.test(pathname) || /^#\/admin\/?$/.test(hash) ||
    (pathname === "/" && /^\/admin\/?$/.test(fallback ?? ""));
}
