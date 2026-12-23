import initialNews from "../../data/news.json";

// Стартовые записи доступны сразу. Изменения из БД заменяют их по id.
export async function listNews(db) {
  const stored = await db.prepare("SELECT id, title, body, date FROM news ORDER BY rowid DESC").all();
  const articles = new Map();
  for (const article of [...stored.results, ...initialNews]) {
    if (!articles.has(article.id)) articles.set(article.id, article);
  }
  return [...articles.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function saveArticle(db, article) {
  const sql = `INSERT INTO news (id, title, body, date) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title, body=excluded.body, date=excluded.date`;
  return db.prepare(sql).bind(article.id, article.title, article.body, article.date).run();
}

export function saveMessage(db, name, email, body) {
  const sql = "INSERT INTO feedback (name, email, body, received) VALUES (?, ?, ?, ?)";
  return db.prepare(sql).bind(name, email, body, new Date().toISOString()).run();
}

export async function listMessages(db) {
  const result = await db.prepare("SELECT * FROM feedback ORDER BY id DESC").all();
  return result.results;
}

export function markRead(db, id) {
  return db.prepare("UPDATE feedback SET is_read=1 WHERE id=?").bind(id).run();
}
