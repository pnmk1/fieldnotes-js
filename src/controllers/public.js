import { readReference } from "../services/github.js";
import gallery from "../../data/gallery.json";
import { listNews, saveMessage } from "../models/journal.js";
import { dateLabel, page, redirect } from "../views/render.js";
import reference from "../../data/reference.json";
import { withinLimit } from "../services/access.js";

export async function showHome(request, env, fields = {}, status = 200) {
  const params = new URL(request.url).searchParams;
  const index = Math.max(0, gallery.findIndex(item => item.number === params.get("plate")));
  const news = await listNews(env.DB);
  return page("home", "Главная", {
    reference, shortRevision: reference.revision.slice(0, 8), checkedLabel: dateLabel(reference.checked),
    gallery, count: gallery.length, index, selected: gallery[index], galleryJSON: JSON.stringify(gallery),
    news: news.map(item => ({ ...item, dateLabel: dateLabel(item.date) })),
    sent: params.get("sent") === "1", ...fields
  }, status);
}

export async function receiveFeedback(request, env) {
  const form = await request.formData();
  const name = String(form.get("name") || "").trim();
  const email = String(form.get("email") || "").trim();
  const body = String(form.get("body") || "").trim();
  const validEmail = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!name || name.length > 60 || body.length < 3 || body.length > 1500 || email.length > 150 || !validEmail) {
    return showHome(request, env, { name, email, body, error: "Проверь имя, почту и текст сообщения (от 3 до 1500 символов)." }, 422);
  }
  if (!await withinLimit(request, env.DB, "feedback", 12)) {
    return showHome(request, env, { name, email, body, error: "Слишком много сообщений. Попробуй через 15 минут." }, 429);
  }
  await saveMessage(env.DB, name, email, body);
  return redirect("/?sent=1#contact");
}

export async function checkReference() {
  try {
    const revision = await readReference();
    return Response.json({ revision }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return Response.json({ error: "Не удалось получить редакцию файла" }, {
      status: 502, headers: { "Cache-Control": "no-store" }
    });
  }
}
