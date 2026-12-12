import "dotenv/config";
import bcrypt from "bcrypt";
import fs from "node:fs";
import { databasePath, openDatabase } from "./db.js";
import { migrateDatabase } from "./migrations.js";
import { generateBill } from "./operations.js";

const script = (name) =>
  fs.readFileSync(new URL(`../database/${name}.sql`, import.meta.url), "utf8");

function seedBills(q) {
  for (let patient = 1; patient <= 30; patient++) {
    generateBill(q, patient, 500, patient * 90);
    if (patient % 4 === 0) continue;

    const bill = q(
      "select id,total from bills where patient=$1 order by id desc limit 1",
      [patient],
    ).rows[0];
    const created = new Date(
      Date.now() - ((patient * patient) % 160) * 86400000,
    )
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    q("insert into payments(bill,amount,created) values($1,$2,$3)", [
      bill.id,
      bill.total,
      created,
    ]);
    q("update bills set balance=0,created=$1 where id=$2", [created, bill.id]);
  }
}

async function initialize(kind) {
  const file = databasePath(kind);
  const db = openDatabase(file);
  const q = (sql, values) => db.query(sql, values);
  let inTransaction = false;
  try {
    if (
      q(
        "select name from sqlite_master where type='table' and name not like 'sqlite_%'",
      ).rowCount
    )
      throw Error(`${file} is already initialized; use a new database file.`);

    db.exec("BEGIN");
    inTransaction = true;
    db.exec(script("schema"));
    db.exec(script("triggers"));
    db.exec(script("seed"));

    for (const role of ["Administrator", "Doctor", "Receptionist"]) {
      q("insert into users(email,hash,role,doctor) values($1,$2,$3,$4)", [
        role.toLowerCase() + "@nexora.test",
        await bcrypt.hash("Nexora@123", 10),
        role,
        role === "Doctor" ? 1 : null,
      ]);
    }

    seedBills(q);
    db.exec("COMMIT");
    inTransaction = false;
    migrateDatabase(db);
    console.log(`Initialized ${kind} database at ${file}`);
  } catch (error) {
    if (inTransaction) db.exec("ROLLBACK");
    throw error;
  } finally {
    db.close();
  }
}

await initialize("main");
await initialize("lab");
