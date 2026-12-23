import Mustache from "../../vendor/mustache.cjs";
import layout from "./layout.mustache";
import home from "./home.mustache";
import login from "./login.mustache";
import admin from "./admin.mustache";
import statusPage from "./status.mustache";

const templates = { home, login, admin, status: statusPage };
export function page(template, title, data = {}, status = 200) {
  const content = Mustache.render(templates[template], data);
  const html = Mustache.render(layout, { title, content });
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    }
  });
}

export function redirect(location, cookie) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return new Response(null, { status: 303, headers });
}

export function dateLabel(value) {
  return new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(value));
}
