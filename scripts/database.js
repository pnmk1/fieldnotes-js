import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

// В Sites тот же SQL выполняет D1. Этот адаптер даёт локальной SQLite такой же интерфейс.
export function openDatabase(filename = ":memory:") {
  const sqlite = new DatabaseSync(filename);
  if (!sqlite.prepare("PRAGMA user_version").get().user_version) {
    const schema = readFileSync(new URL("../drizzle/0000_journal.sql", import.meta.url), "utf8");
    sqlite.exec("BEGIN;" + schema + "PRAGMA user_version=1; COMMIT;");
  }
  return {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      function query(...args) {
        return {
          all: () => ({ results: statement.all(...args) }),
          first: () => statement.get(...args),
          run: () => statement.run(...args)
        };
      }
      return { ...query(), bind: query };
    }
  };
}
