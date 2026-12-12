import "dotenv/config";
import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { databasePath, openDatabase } from "./db.js";
import { migrateDatabase } from "./migrations.js";
import {
  admitPatient,
  bookAppointment,
  dischargePatient,
  generateBill,
} from "./operations.js";
import { demos, run } from "./lab.js";
import { registerPortalRoutes } from "./portal-routes.js";

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw Error("Set a strong JWT_SECRET");

const mainDb = openDatabase(databasePath("main"));
const labDb = openDatabase(databasePath("lab"));
for (const [name, db] of [
  ["main", mainDb],
  ["lab", labDb],
])
  if (
    !db.query(
      "select name from sqlite_master where type='table' and name='users'",
    ).rowCount
  )
    throw Error(`Missing ${name} database; run npm run setup first.`);
migrateDatabase(mainDb);
migrateDatabase(labDb);

const app = express();
app.use(express.json({ limit: "50kb" }));
registerPortalRoutes(app, mainDb, secret);

app.post("/api/auth", async (req, res) => {
  const u = mainDb.query("select * from users where email=$1", [
    String(req.body.email),
  ]).rows[0];
  if (!u || !(await bcrypt.compare(String(req.body.password), u.hash)))
    return res.status(401).send("Invalid login");
  const { hash, ...user } = u;
  res.json({ ...user, token: jwt.sign(user, secret, { expiresIn: "6h" }) });
});

const tables = {
  patients: "name birth gender blood phone address emergency",
  doctors: "name department specialization available",
  appointments: "patient doctor slot status",
  departments: "name",
  rooms: "name rate",
  beds: "room name status",
  admissions: "patient bed",
  "medical-records":
    "patient doctor symptoms diagnosis treatment notes followup",
  prescriptions: "record medicine dosage",
  pharmacy: "name stock price expiry",
  billing: "patient consultation treatment_fee",
  payments: "bill amount",
  dispensing: "patient medicine quantity",
  "bill-items": "",
  "audit-logs": "",
};
const table = (key) =>
  ({
    billing: "bills",
    pharmacy: "medicines",
    dispensing: "medicine_dispensing",
  })[key] || key.replace("-", "_");
const reject = (message) => {
  throw Object.assign(Error(message), { code: "P0001" });
};

app.all("/api/:key{/:id}", (req, res) => {
  let user;
  try {
    user = jwt.verify(req.headers.authorization?.split(" ")[1], secret);
  } catch {
    return res.sendStatus(401);
  }
  if (!["Administrator", "Doctor", "Receptionist"].includes(user.role))
    return res.sendStatus(403);

  const { key, id } = req.params;
  const body = req.body || {};
  const admin = user.role === "Administrator";
  const doctor = user.doctor;
  const allowed = Object.keys(tables).filter(
    (item) =>
      admin ||
      (doctor
        ? [
            "patients",
            "appointments",
            "doctors",
            "departments",
            "medical-records",
            "prescriptions",
          ].includes(item)
        : !["medical-records", "prescriptions", "audit-logs"].includes(item)),
  );
  const write = req.method !== "GET";

  if (
    !(
      allowed.includes(key) ||
      (key === "dashboard" && !write) ||
      (key === "adbms-lab" && admin)
    )
  )
    return res.sendStatus(403);
  if (
    write &&
    ((!admin &&
      !(
        doctor
          ? ["medical-records", "prescriptions"]
          : ["patients", "appointments", "admissions", "billing", "payments"]
      ).includes(key)) ||
      ["audit-logs", "bill-items"].includes(key) ||
      (id &&
        ![
          "patients",
          "doctors",
          "appointments",
          "rooms",
          "beds",
          "pharmacy",
          "admissions",
          "departments",
        ].includes(key)))
  )
    return res.sendStatus(403);

  const selectedDb = key === "adbms-lab" ? labDb : mainDb;
  const q = (sql, values) => selectedDb.query(sql, values);
  let inTransaction = false;
  try {
    q("BEGIN IMMEDIATE");
    inTransaction = true;
    q(
      "UPDATE runtime_context SET actor=$1,actor_type=$2,actor_ref=$3 WHERE id=1",
      [user.id, user.role, user.id],
    );

    let result = {};
    if (key === "adbms-lab") result = write ? run(q, body.index) : demos;
    else if (!write) {
      for (const item of key === "dashboard" ? allowed : [key]) {
        let sql =
          item === "prescriptions"
            ? "select p.*,i.medicine,i.dosage,r.patient,r.doctor from prescriptions p join prescription_items i on p.id=i.prescription join medical_records r on p.record=r.id"
            : "select * from " + table(item);
        let values = [];
        if (
          doctor &&
          [
            "patients",
            "appointments",
            "medical-records",
            "prescriptions",
          ].includes(item)
        ) {
          if (item === "patients") {
            sql +=
              " where id in(select patient from appointments where doctor=$1 and status!='Cancelled')";
          } else {
            sql +=
              " where " +
              (item === "prescriptions" ? "r." : "") +
              "doctor=$1";
          }
          values = [doctor];
        }
        result[item] = q(sql + " order by 1 desc", values).rows;
      }
      result.today = q("select date('now') as d").rows[0].d;
      if (doctor)
        result.pharmacy = q("select id,name from medicines").rows;
    } else {
      if (doctor) body.doctor = doctor;
      if (key === "admissions" && id) {
        dischargePatient(q, id);
      } else if (key === "patients" && id && typeof body.archived === "boolean") {
        q("update patients set archived=$1 where id=$2", [
          body.archived,
          id,
        ]);
      } else {
        const fields = tables[key].split(" ");
        if (key === "appointments" && !id) fields.pop();
        const values = fields.map((field) => {
          if (field === "followup" && !body[field]) return null;
          if (
            !["string", "number", "boolean"].includes(typeof body[field]) ||
            !String(body[field]).trim() ||
            String(body[field]).length > 500
          )
            reject("Check " + field);
          if (
            ["phone", "emergency"].includes(field) &&
            !/^\+?[0-9 -]{7,18}$/.test(body[field])
          )
            reject("Check contact number");
          if (
            field === "birth" &&
            (!/^\d{4}-\d{2}-\d{2}$/.test(body[field]) ||
              body[field] > new Date().toISOString().slice(0, 10))
          )
            reject("Check birth date");
          return typeof body[field] === "string"
            ? body[field].trim()
            : body[field];
        });

        if (
          doctor &&
          key === "medical-records" &&
          !q(
            "select id from appointments where doctor=$1 and patient=$2 and status!='Cancelled'",
            [doctor, body.patient],
          ).rowCount
        )
          reject("Unassigned patient");
        if (
          key === "appointments" &&
          id &&
          body.status !== "Cancelled" &&
          !q(
            "select a.id from doctors d,patients p,appointments a where d.id=$1 and p.id=$2 and a.id=$3 and ((d.available=1 and p.archived=0) or (a.doctor=d.id and a.patient=p.id and a.slot=$4 and a.status!='Cancelled'))",
            [body.doctor, body.patient, id, body.slot],
          ).rowCount
        )
          reject("Unavailable doctor or patient");
        if (
          key === "beds" &&
          (body.status === "Occupied" ||
            (id &&
              q(
                "select id from beds where id=$1 and status='Occupied'",
                [id],
              ).rowCount))
        )
          reject("Discharge patient first");

        if (key === "prescriptions") {
          if (
            doctor &&
            !q(
              "select id from medical_records where doctor=$1 and id=$2",
              [doctor, body.record],
            ).rowCount
          )
            reject("Unassigned record");
          const prescription = q(
            "insert into prescriptions(record) values($1) returning id",
            [values[0]],
          ).rows[0];
          q(
            "insert into prescription_items(prescription,medicine,dosage) values($1,$2,$3)",
            [prescription.id, values[1], values[2]],
          );
        } else if (key === "payments") {
          q("insert into payments(bill,amount) values($1,$2)", values);
          q("update bills set balance=balance-$2 where id=$1", values);
        } else if (!id && key === "admissions") {
          admitPatient(q, values[0], values[1]);
        } else if (!id && key === "appointments") {
          bookAppointment(q, values[0], values[1], values[2]);
        } else if (!id && key === "billing") {
          generateBill(q, values[0], values[1], values[2]);
        } else {
          const target = table(key);
          const sql = id
            ? "update " +
              target +
              " set " +
              fields.map((field, index) => field + "=$" + (index + 1)) +
              " where id=$" +
              (values.push(id), values.length)
            : "insert into " +
              target +
              "(" +
              fields.join(",") +
              ") values(" +
              fields.map((_, index) => "$" + (index + 1)).join(",") +
              ")";
          if (!q(sql, values).rowCount) reject("Record missing");
        }
      }
    }

    q(
      "UPDATE runtime_context SET actor=NULL,actor_type=NULL,actor_ref=NULL WHERE id=1",
    );
    q("COMMIT");
    inTransaction = false;
    res.json(result);
  } catch (error) {
    if (inTransaction) {
      try {
        q("ROLLBACK");
      } catch (rollbackError) {
        console.error("Database rollback failed:", rollbackError.message);
        return res.status(500).send("Database transaction failed");
      }
    }
    console.error(error.message);
    const message =
      error.code === "P0001"
        ? error.message
        : String(error.code).includes("CONSTRAINT_UNIQUE") ||
            String(error.code).includes("CONSTRAINT_PRIMARYKEY") ||
            /UNIQUE constraint failed|PRIMARY KEY constraint failed/i.test(
              String(error.message || ""),
            )
          ? "Duplicate entry or conflicting booking"
          : String(error.code).includes("CONSTRAINT_CHECK")
            ? "Check amounts, balance or dates"
            : "Check the supplied values";
    res.status(400).send(message);
  }
});

app.use(express.static("frontend/dist"));
app.get("/{*path}", (req, res) =>
  res.sendFile("frontend/dist/index.html", { root: process.cwd() }),
);
app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(500).send("Service unavailable");
});

const port = process.env.PORT || 3000;
app.listen(port, "127.0.0.1", () =>
  console.log(`Nexora Medical running at http://127.0.0.1:${port}`),
);
