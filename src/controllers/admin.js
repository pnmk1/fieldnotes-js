import { listNews, saveArticle, listMessages, markRead } from "../models/journal.js";
import { page, dateLabel, redirect } from "../views/render.js";
import { passwordMatches, signedIn, startSession, endSession, withinLimit } from "../services/access.js";

async function dashboard(request, env, draft, error = "") {
  const params = new URL(request.url).searchParams;
  const news = await listNews(env.DB);
  const messages = await listMessages(env.DB);
  const article = draft || news.find(item => item.id === params.get("edit")) || { date: new Date().toISOString().slice(0, 10) };
  return page("admin", "Редакция", {
    news, article, editing: Boolean(article.id), formTitle: article.id ? "Изменить новость" : "Новая новость",
    error, notice: params.has("saved") ? "Новость сохранена." : "",
    messages: messages.map(item => ({ ...item, state: item.is_read ? "Прочитано" : "Новое", dateLabel: dateLabel(item.received) }))
  }, error ? 422 : 200);
}

export async function admin(request, env) {
  const path = new URL(request.url).pathname;
  const get = request.method === "GET";
  if (path === "/admin/login" && !get) {
    if (!await withinLimit(request, env.DB, "login", 8)) {
      return page("login", "Вход", { error: "Лимит попыток. Попробуй через 15 минут." }, 429);
    }
    const form = await request.formData();
    if (!await passwordMatches(String(form.get("password") || ""), env.ADMIN_PASSWORD)) {
      return page("login", "Вход", { error: "Пароль не подошёл." }, 401);
    }
    return redirect("/admin", await startSession(request, env.DB));
  }
  if (!await signedIn(request, env.DB)) {
    return page("login", "Вход", {}, get ? 200 : 401);
  }
  if (get) return dashboard(request, env);
  if (path === "/admin/logout") return redirect("/admin", await endSession(request, env.DB));
  const form = await request.formData();
  if (path === "/admin/read") {
    const id = Number(form.get("id"));
    if (!Number.isSafeInteger(id) || id < 1) {
      return dashboard(request, env, null, "Неверный номер сообщения.");
    }
    await markRead(env.DB, id);
    return redirect("/admin#inbox");
  }
  const article = {
    id: String(form.get("id") || ""), title: String(form.get("title") || "").trim(),
    body: String(form.get("body") || "").trim(), date: String(form.get("date") || "")
  };
  const date = new Date(article.date);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(article.date) && date.getUTCFullYear() > 0 && !isNaN(date) && date.toISOString().startsWith(article.date);
  if (!article.title || article.title.length > 100 || !article.body || article.body.length > 1500 || !validDate) {
    return dashboard(request, env, article, "Заполни заголовок, текст и корректную дату.");
  }
  if (article.id && !(await listNews(env.DB)).some(item => item.id === article.id)) {
    return dashboard(request, env, article, "Запись не найдена.");
  }
  if (!article.id) article.id = crypto.randomUUID();
  await saveArticle(env.DB, article);
  return redirect("/admin?saved=1");
}
