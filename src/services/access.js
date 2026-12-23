const hour = 60 * 60;
const now = () => Math.floor(Date.now() / 1000);

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

export async function passwordMatches(attempt, secret) {
  if (!secret || !attempt) return false;
  const left = await digest(attempt);
  const right = await digest(secret);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

function sessionToken(request) {
  const cookie = request.headers.get("Cookie") || "";
  return cookie.match(/(?:^|;\s*)fieldnotes_session=([0-9a-f-]{36})(?:;|$)/)?.[1] || "";
}

export async function signedIn(request, db) {
  const sql = "SELECT token FROM sessions WHERE token=? AND expires>?";
  return Boolean(await db.prepare(sql).bind(sessionToken(request), now()).first());
}

function sessionCookie(request, token, seconds) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `fieldnotes_session=${token}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure}`;
}

export async function startSession(request, db) {
  await db.prepare("DELETE FROM sessions WHERE expires<=?").bind(now()).run();
  const token = crypto.randomUUID();
  await db.prepare("INSERT INTO sessions VALUES (?, ?)").bind(token, now() + 8 * hour).run();
  return sessionCookie(request, token, 8 * hour);
}

export async function endSession(request, db) {
  await db.prepare("DELETE FROM sessions WHERE token=?").bind(sessionToken(request)).run();
  return sessionCookie(request, "", 0);
}

// Счётчик на адрес и действие. Изменение счётчика атомарно даже для двух запросов сразу.
export async function withinLimit(request, db, action, max) {
  const address = request.headers.get("CF-Connecting-IP") || "local";
  const date = now();
  const bucket = [action, address, Math.floor(date / 900)].join("/");
  await db.prepare("DELETE FROM limits WHERE expires<=?").bind(date).run();
  const sql = `INSERT INTO limits VALUES (?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count`;
  const result = await db.prepare(sql).bind(bucket, date + 900).first();
  return result.count <= max;
}
