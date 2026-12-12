import { DatabaseSync } from "node:sqlite";
import path from "node:path";

export function databasePath(kind) {
  const configured =
    kind === "main"
      ? process.env.DATABASE_FILE
      : process.env.LAB_DATABASE_FILE;
  const fallback = `database/${kind === "main" ? "nexora" : "lab"}.sqlite`;
  return path.resolve(process.cwd(), configured || fallback);
}

export function openDatabase(file) {
  const database = new DatabaseSync(file);
  database.exec("PRAGMA foreign_keys = ON");

  return {
    query(sql, values = []) {
      const params = [];
      const preparedSql = sql.replace(/\$(\d+)/g, (_, index) => {
        const value = values[Number(index) - 1];
        if (value === undefined)
          throw Error(`Missing value for SQL parameter $${index}`);
        params.push(value);
        return "?";
      });
      const statement = database.prepare(preparedSql);
      const bindings = params.map((value) =>
        typeof value === "boolean" ? Number(value) : value,
      );
      if (
        /^\s*(SELECT|PRAGMA|EXPLAIN)\b/i.test(preparedSql) ||
        /\bRETURNING\b/i.test(preparedSql)
      ) {
        const rows = statement.all(...bindings);
        return { rows, rowCount: rows.length };
      }
      const result = statement.run(...bindings);
      return {
        rows: [],
        rowCount: Number(result.changes),
        lastInsertRowid: Number(result.lastInsertRowid),
      };
    },
    exec(sql) {
      database.exec(sql);
    },
    close() {
      database.close();
    },
  };
}
