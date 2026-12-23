import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import Gallery from "./Gallery.jsx";

function GitHubUpdate({ savedRevision }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    try {
      const response = await fetch("/api/reference");
      if (!response.ok) throw new Error("Сверка недоступна");
      const { revision } = await response.json();
      const label = revision === savedRevision ? "Редакция совпадает" : "Доступна другая редакция";
      setMessage(label + ". GitHub вернул " + revision.slice(0, 8) + ".");
    } catch {
      setMessage("Не удалось сверить файл. Выше указана сохранённая редакция. Повтори попытку позже.");
    } finally {
      setBusy(false);
    }
  }
  return <><button className="quiet" disabled={busy} onClick={check}>{busy ? "Проверяем…" : "Сверить с GitHub ↗"}</button><p role="status">{message}</p></>;
}

const gallery = document.getElementById("gallery");
const items = JSON.parse(gallery.dataset.items);
createRoot(gallery).render(<Gallery items={items} initialIndex={Number(gallery.dataset.index)} />);
const github = document.getElementById("github");
createRoot(github).render(<GitHubUpdate savedRevision={github.dataset.revision} />);
