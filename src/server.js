import { showHome, receiveFeedback, checkReference } from "./controllers/public.js";
import { admin } from "./controllers/admin.js";
import { page } from "./views/render.js";

const routes = {
  "/": "GET", "/api/reference": "GET", "/feedback": "POST",
  "/admin": "GET", "/admin/login": "POST", "/admin/logout": "POST",
  "/admin/news": "POST", "/admin/read": "POST"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!Object.hasOwn(routes, path)) {
      if (env.ASSETS && (/^\/art\//.test(path) || ["/style.css", "/app.js", "/icon.svg", "/arrows.woff"].includes(path))) {
        return env.ASSETS.fetch(request);
      }
      return page("status", "Страница не найдена", { category: "404", heading: "Страница не найдена",
        detail: "В журнале нет такого адреса.", back: "/", label: "На главную" }, 404);
    }
    if (request.method !== routes[path]) return new Response("Метод не поддерживается", { status: 405, headers: { Allow: routes[path] } });
    if (request.method === "POST") {
      if (request.headers.get("Origin") !== url.origin) return new Response("Источник запроса не подтверждён", { status: 403 });
      if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") {
        return new Response("Ожидается HTML-форма", { status: 415 });
      }
    }
    if (path === "/api/reference") return checkReference();
    if (path.startsWith("/admin")) return admin(request, env);
    if (path === "/feedback") return receiveFeedback(request, env);
    return showHome(request, env);
  }
};
