import test from "node:test";
import assert from "node:assert/strict";
import { openDatabase } from "../scripts/database.js";
import app from "../dist/server/index.js";
import { readReference } from "../src/services/github.js";

const origin = "https://fieldnotes.test";
function journal() {
  const env = { DB: openDatabase(), ADMIN_PASSWORD: crypto.randomUUID() };
  function get(path, cookie = "") {
    return app.fetch(new Request(origin + path, { headers: { Cookie: cookie } }), env);
  }
  function post(path, data, cookie = "", from = origin) {
    const request = new Request(origin + path, { method: "POST", body: new URLSearchParams(data),
      headers: { Origin: from, Cookie: cookie } });
    return app.fetch(request, env);
  }
  async function login() {
    const response = await post("/admin/login", { password: env.ADMIN_PASSWORD });
    assert.equal(response.status, 303);
    return response.headers.get("Set-Cookie").split(";")[0];
  }
  return { get, post, login };
}

test("Главная и ссылка на выбранную схему работают до запуска React", async () => {
  const site = journal();
  const html = await (await site.get("/?plate=02")).text();
  assert.match(html, /<h3>Матрица доступа<\/h3>/);
  assert.match(html, /Курс по безопасности ОС и БД просмотрен/);
  assert.equal((await site.get("/unknown")).status, 404);
});

test("Сообщение попадает во входящие, остаётся приватным и отмечается прочитанным", async () => {
  const site = journal();
  const message = { name: "Пример", email: "", body: "Проверка <заметка>" };
  assert.equal((await site.post("/feedback", { ...message, name: "" })).status, 422);
  assert.equal((await site.post("/feedback", message)).status, 303);
  assert.doesNotMatch(await (await site.get("/")).text(), /Проверка &lt;заметка/);
  assert.doesNotMatch(await (await site.get("/admin")).text(), /Проверка/);
  const cookie = await site.login();
  assert.match(await (await site.get("/admin", cookie)).text(), /Проверка &lt;заметка&gt;/);
  await site.post("/admin/read", { id: "1" }, cookie);
  assert.match(await (await site.get("/admin", cookie)).text(), /Прочитано/);
});

test("Админ создаёт и редактирует новость. После выхода сессия закрыта", async () => {
  const site = journal();
  const item = { title: "Лабораторная", body: "Короткая запись", date: "2026-11-18" };
  assert.equal((await site.post("/admin/news", item)).status, 401);
  assert.equal((await site.post("/admin/login", { password: "ошибка" })).status, 401);
  const cookie = await site.login();
  assert.equal((await site.post("/admin/news", { ...item, date: "2026-02-31" }, cookie)).status, 422);
  assert.equal((await site.post("/admin/news", item, cookie)).status, 303);
  assert.match(await (await site.get("/")).text(), /Короткая запись/);
  await site.post("/admin/news", { ...item, id: "os-db", title: "Уточнённая запись" }, cookie);
  const result = await (await site.get("/")).text();
  assert.match(result, /Уточнённая запись/);
  assert.doesNotMatch(result, /Курс по безопасности ОС и БД просмотрен/);
  await site.post("/admin/logout", {}, cookie);
  assert.equal((await site.post("/admin/news", item, cookie)).status, 401);
});

test("Сервер проверяет метод, адрес отправителя и лимит входа", async () => {
  const site = journal();
  assert.equal((await site.get("/feedback")).status, 405);
  assert.equal((await site.post("/feedback", {}, "", "https://elsewhere.test")).status, 403);
  for (let i = 0; i < 8; i++) await site.post("/admin/login", { password: "ошибка" });
  assert.equal((await site.post("/admin/login", { password: "ошибка" })).status, 429);
});

test("Клиент GitHub читает версию памятки и обрабатывает ошибку API", async () => {
  const sha = "1234567890abcdef1234567890abcdef12345678";
  const revision = await readReference(async (url, options) => {
    assert.equal(new URL(url).pathname, "/repos/OWASP/CheatSheetSeries/contents/cheatsheets/Authorization_Cheat_Sheet.md");
    assert.equal(options.headers.Accept, "application/vnd.github+json");
    return Response.json({ sha });
  });
  assert.equal(revision, sha);
  await assert.rejects(readReference(async () => new Response(null, { status: 503 })));
  await assert.rejects(readReference(async () => Response.json({})));
});

test("Ошибки формы сохраняют текст, а некорректный тип запроса даёт 415", async () => {
  const site = journal();
  const response = await site.post("/feedback", { name: "Олег", body: "Текст <пример>", email: "пример" });
  assert.equal(response.status, 422);
  assert.match(await response.text(), /Текст &lt;пример&gt;/);
  const request = new Request(origin + "/feedback", {
    method: "POST", body: "name=test", headers: {
      Origin: origin, "Content-Type": "application/x-www-form-urlencoded-invalid"
    }
  });
  assert.equal((await app.fetch(request, {})).status, 415);
});

test("Редакция отклоняет неверные номера сообщений и несуществующие даты", async () => {
  const site = journal();
  const cookie = await site.login();
  for (const id of ["", "abc", "-1", "1.5"]) {
    assert.equal((await site.post("/admin/read", { id }, cookie)).status, 422);
  }
  const news = { date: "0000-01-01", title: "Тест", body: "Текст" };
  assert.equal((await site.post("/admin/news", news, cookie)).status, 422);
});

test("На HTTPS сессия ограничена редакцией, встраивание страницы запрещено", async () => {
  const site = journal();
  const env = { DB: openDatabase(), ADMIN_PASSWORD: crypto.randomUUID() };
  const request = new Request(origin + "/admin/login", {
    method: "POST", headers: { Origin: origin }, body: new URLSearchParams({ password: env.ADMIN_PASSWORD })
  });
  const result = await app.fetch(request, env);
  const cookie = result.headers.get("set-cookie");
  for (const flag of ["HttpOnly", "SameSite=Strict", "Secure", "Path=/admin"]) {
    assert.ok(cookie.split("; ").includes(flag));
  }
  const login = await site.get("/admin");
  assert.match(login.headers.get("content-security-policy"), /frame-ancestors 'none'/);
});

test("Маршрут сверки отдаёт только редакцию и сообщает о сбое GitHub", async t => {
  const sha = "a".repeat(40);
  const api = t.mock.method(globalThis, "fetch", async () => Response.json({ sha, content: "данные файла" }));
  const site = journal();
  const response = await site.get("/api/reference");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { revision: sha });
  api.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  const unavailable = await site.get("/api/reference");
  assert.equal(unavailable.status, 502);
  assert.equal(unavailable.headers.get("cache-control"), "no-store");
});
