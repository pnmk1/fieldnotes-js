import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import app from "../dist/server/index.js";
import { openDatabase } from "./database.js";

mkdirSync(".local", { recursive: true });
const passwordFile = ".local/admin-password.txt";
if (!process.env.ADMIN_PASSWORD && !existsSync(passwordFile)) {
  writeFileSync(passwordFile, randomBytes(18).toString("base64url"), { mode: 0o600 });
}
const env = {
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || readFileSync(passwordFile, "utf8").trim(),
  DB: openDatabase(".local/journal.sqlite")
};
const types = { css: "text/css", js: "text/javascript", webp: "image/webp", svg: "image/svg+xml", woff: "font/woff" };
env.ASSETS = {
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (!/^\/(art\/[a-z]+\.webp|style\.css|app\.js|icon\.svg|arrows\.woff)$/.test(path)) return new Response(null, { status: 404 });
    const file = resolve("dist/client", "." + path);
    if (!existsSync(file)) return new Response(null, { status: 404 });
    return new Response(readFileSync(file), { headers: { "Content-Type": types[path.split(".").pop()] } });
  }
};

const portFlag = process.argv.indexOf("--port");
const port = Number(process.env.PORT || (portFlag >= 0 && process.argv[portFlag + 1]) || 3000);
const server = createServer(async (incoming, outgoing) => {
  try {
    const parts = [];
    let size = 0;
    for await (const part of incoming) {
      size += part.length;
      if (size > 32768) { outgoing.writeHead(413).end(); return; }
      parts.push(part);
    }
    // В локальном режиме адрес клиента определяет TCP-соединение.
    const headers = new Headers(incoming.headers);
    headers.set("CF-Connecting-IP", incoming.socket.remoteAddress);
    const request = new Request("http://" + incoming.headers.host + incoming.url, {
      method: incoming.method, headers, body: size && incoming.method === "POST" ? Buffer.concat(parts) : undefined
    });
    const response = await app.fetch(request, env);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error.message);
    outgoing.writeHead(500).end("Не удалось обработать запрос");
  }
});
server.listen(port, process.env.HOST || "127.0.0.1", () => {
  console.log("Журнал: http://localhost:" + port);
  if (!process.env.ADMIN_PASSWORD) console.log("Локальный пароль администратора: " + resolve(passwordFile));
});
