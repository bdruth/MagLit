export function getBaseUrl() {
  const url = new URL(process.env.MAGLIT_BASE_URL || "http://localhost:3000/");
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.href;
}
