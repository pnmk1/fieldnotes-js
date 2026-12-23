// Публичное описание файла в GitHub. Ключ, логин и пароль не требуются.
export async function readReference(fetcher = fetch) {
  const url = "https://api.github.com/repos/OWASP/CheatSheetSeries/contents/cheatsheets/Authorization_Cheat_Sheet.md";
  const response = await fetcher(url, {
    headers: { "User-Agent": "Fieldnotes-JS", Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("GitHub не вернул данные");
  const file = await response.json();
  if (!/^[0-9a-f]{40}$/.test(file.sha)) throw new Error("Нет идентификатора редакции");
  return file.sha;
}
