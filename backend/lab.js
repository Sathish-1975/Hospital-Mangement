import {
  admitPatient,
  bookAppointment,
  dischargePatient,
  generateBill,
} from "./operations.js";

const demos = [
  {
    type: "triggers",
    title: "Admit and occupy",
    source:
      "CREATE TRIGGER occupy AFTER INSERT ON admissions WHEN NEW.discharged IS NULL\nBEGIN UPDATE beds SET status='Occupied' WHERE id=NEW.bed AND status='Available'; END;",
    sql: "INSERT INTO admissions(patient,bed) VALUES(45,29)",
    read: "select id,status from beds where id=29",
    action: (q) => q("insert into admissions(patient,bed) values(45,29)"),
  },
  {
    type: "triggers",
    title: "Discharge and release",
    source:
      "CREATE TRIGGER release_bed AFTER UPDATE ON admissions WHEN OLD.discharged IS NULL AND NEW.discharged IS NOT NULL\nBEGIN UPDATE beds SET status='Available' WHERE id=NEW.bed; END;",
    sql: "UPDATE admissions SET discharged=date('now') WHERE id=1",
    read: "select id,status from beds where id=1",
    action: (q) =>
      q("update admissions set discharged=date('now') where id=1"),
  },
  {
    type: "triggers",
    title: "Dispense two units",
    source:
      "CREATE TRIGGER reduce_stock AFTER INSERT ON medicine_dispensing\nBEGIN UPDATE medicines SET stock=stock-NEW.quantity WHERE id=NEW.medicine AND stock>=NEW.quantity AND expiry>=date('now'); END;",
    sql: "INSERT INTO medicine_dispensing(patient,medicine,quantity) VALUES(1,5,2)",
    read: "select id,stock from medicines where id=5",
    action: (q) =>
      q(
        "insert into medicine_dispensing(patient,medicine,quantity) values(1,5,2)",
      ),
  },
  {
    type: "triggers",
    title: "Audit an address edit",
    source:
      "CREATE TRIGGER audit_patient AFTER UPDATE ON patients\nBEGIN INSERT INTO audit_logs(patient,operation,actor) VALUES(NEW.id,'UPDATE',(SELECT actor FROM runtime_context WHERE id=1)); END;",
    sql: "UPDATE patients SET address='Lab Street' WHERE id=1",
    read: "select patient,operation,actor,created from audit_logs",
    action: (q) =>
      q("update patients set address='Lab Street' where id=1"),
  },
  {
    type: "triggers",
    title: "Audit appointment booking",
    source:
      "CREATE TRIGGER appointment_audit_insert AFTER INSERT ON appointments\nBEGIN INSERT INTO appointment_audit_logs(appointment_id,actor_role,actor_id,action,new_status,details) VALUES(NEW.id,(SELECT actor_type FROM runtime_context WHERE id=1),(SELECT actor_ref FROM runtime_context WHERE id=1),'BOOKED',NEW.status,NEW.reason); END;",
    sql: "INSERT INTO appointments(patient,doctor,slot,reason) VALUES(42,1,datetime('now','localtime','+90 days','start of day','+10 hours'),'ADBMS lab demo')",
    read: "select appointment_id,actor_role,action,new_status,details from appointment_audit_logs order by id desc limit 1",
    action: (q) => {
      const slot = labAppointmentSlot(q);
      q(
        "insert into appointments(patient,doctor,slot,reason) values(42,1,$1,'ADBMS lab demo')",
        [slot],
      );
    },
  },
  {
    type: "operations",
    title: "Admit a patient",
    source:
      "-- Validated operation in backend/operations.js\n-- Requires an active patient and available bed.",
    sql: "INSERT INTO admissions(patient,bed) VALUES(45,29)",
    read: "select id,status from beds where id=29",
    action: (q) => admitPatient(q, 45, 29),
  },
  {
    type: "operations",
    title: "Discharge a patient",
    source:
      "-- Validated operation in backend/operations.js\n-- Discharges only an active admission.",
    sql: "UPDATE admissions SET discharged=date('now') WHERE id=1",
    read: "select id,status from beds where id=1",
    action: (q) => dischargePatient(q, 1),
  },
  {
    type: "operations",
    title: "Reserve a visit",
    source:
      "-- Validated operation in backend/operations.js\n-- Partial unique indexes reject conflicting active slots.",
    sql: "INSERT INTO appointments(patient,doctor,slot) VALUES(42,1,datetime('now','+90 days'))",
    read: "select * from appointments where patient=42 order by id desc limit 1",
    action: (q) => {
      const slot = q(
        "select datetime('now','+90 days','start of day','+10 hours') as slot",
      ).rows[0].slot;
      bookAppointment(q, 42, 1, slot);
    },
  },
  {
    type: "operations",
    title: "Generate an invoice",
    source:
      "-- Validated operation in backend/operations.js\n-- Collects outstanding medicine and one unbilled stay.",
    sql: "INSERT INTO bills(patient,total,balance) VALUES(44,600,600)",
    read: "select id,total,balance from bills where patient=44 order by id desc",
    action: (q) => generateBill(q, 44, 500, 100),
  },
  {
    type: "transactions",
    title: "Commit payment",
    source:
      "BEGIN IMMEDIATE;\n-- Create the invoice through the validated backend operation.\nSAVEPOINT invoice;\nINSERT INTO payments(bill,amount) VALUES(:bill,100);\nUPDATE bills SET balance=balance-100 WHERE id=:bill;\nCOMMIT;",
    sql: "INSERT INTO payments(bill,amount) VALUES(:bill,100); UPDATE bills SET balance=balance-100 WHERE id=:bill;",
    amount: 100,
    read: "select id,balance,status,(select count(*) from payments where bill=bills.id) as payments from bills where patient=50 order by id desc limit 1",
  },
  {
    type: "transactions",
    title: "Roll back overpayment",
    source:
      "BEGIN IMMEDIATE;\n-- Create the invoice through the validated backend operation.\nSAVEPOINT invoice;\nINSERT INTO payments(bill,amount) VALUES(:bill,999999);\nUPDATE bills SET balance=balance-999999 WHERE id=:bill;\nROLLBACK TO invoice;\nROLLBACK;",
    sql: "INSERT INTO payments(bill,amount) VALUES(:bill,999999); UPDATE bills SET balance=balance-999999 WHERE id=:bill;",
    amount: 999999,
    read: "select id,balance,status,(select count(*) from payments where bill=bills.id) as payments from bills where patient=50 order by id desc limit 1",
  },
  {
    type: "transactions",
    title: "Commit appointment booking",
    source:
      "BEGIN IMMEDIATE;\nINSERT INTO appointments(patient,doctor,slot,reason) VALUES(42,1,:slot,'ADBMS transaction demo');\n-- Appointment audit trigger records the booking.\nCOMMIT;",
    sql: "INSERT INTO appointments(patient,doctor,slot,reason) VALUES(42,1,:slot,'ADBMS transaction demo')",
    operation: "appointment",
    read: "select a.id,a.patient,a.doctor,a.slot,a.status,l.action as audit_action from appointments a left join appointment_audit_logs l on l.appointment_id=a.id where a.slot=$1 order by a.id desc limit 1",
  },
  {
    type: "transactions",
    title: "Roll back duplicate appointment",
    source:
      "BEGIN IMMEDIATE;\nSAVEPOINT booking;\nINSERT INTO appointments(patient,doctor,slot,reason) VALUES(42,1,:slot,'ADBMS transaction demo');\n-- A second active booking for this doctor and slot violates a unique index.\nINSERT INTO appointments(patient,doctor,slot,reason) VALUES(43,1,:slot,'Expected conflict');\nROLLBACK TO booking;\nROLLBACK;",
    sql: "INSERT INTO appointments(patient,doctor,slot,reason) VALUES(42,1,:slot,'ADBMS transaction demo'); INSERT INTO appointments(patient,doctor,slot,reason) VALUES(43,1,:slot,'Expected conflict');",
    operation: "appointment",
    fail: true,
    read: "select a.id,a.patient,a.doctor,a.slot,a.status,l.action as audit_action from appointments a left join appointment_audit_logs l on l.appointment_id=a.id where a.slot=$1 order by a.id desc limit 1",
  },
];

function labAppointmentSlot(q) {
  for (let days = 90; days < 120; days++)
    for (const minutes of [9 * 60, 10 * 60, 11 * 60, 12 * 60, 14 * 60, 15 * 60, 16 * 60]) {
      const slot = q(
        "select datetime('now','localtime','+'||$1||' days','start of day','+'||$2||' minutes') as slot",
        [days, minutes],
      ).rows[0].slot;
      if (
        !q(
          "select id from appointments where status!='Cancelled' and replace(substr(slot,1,16),'T',' ')=substr($1,1,16) and (doctor=1 or patient=42)",
          [slot],
        ).rowCount
      )
        return slot;
    }
  throw Error("No free appointment slot is available for the lab demo");
}

export { demos };

export function run(q, id) {
  const demo = demos[id];
  if (!demo?.sql) throw Error("Unknown lab example");

  const initial = demo.operation === "appointment" ? [] : q(demo.read).rows;
  q("SAVEPOINT lab_example");
  if (demo.operation === "appointment") {
    const slot = labAppointmentSlot(q);
    q("SAVEPOINT appointment_booking");
    q(
      "insert into appointments(patient,doctor,slot,reason) values(42,1,$1,'ADBMS transaction demo')",
      [slot],
    );
    if (!demo.fail) {
      q("RELEASE appointment_booking");
      const after = q(demo.read, [slot]).rows;
      q("RELEASE lab_example");
      return {
        initial,
        before: [],
        after,
        result: "COMMIT · appointment and audit log persisted in the lab",
      };
    }

    q("SAVEPOINT duplicate_attempt");
    try {
      q(
        "insert into appointments(patient,doctor,slot,reason) values(43,1,$1,'Expected conflict')",
        [slot],
      );
    } catch (error) {
      if (
        !String(error.code).includes("CONSTRAINT_UNIQUE") &&
        !/UNIQUE constraint failed/i.test(String(error.message || ""))
      )
        throw error;
      q("ROLLBACK TO duplicate_attempt");
      q("RELEASE duplicate_attempt");
      const restored = q(demo.read, [slot]).rows;
      q("ROLLBACK TO appointment_booking");
      q("RELEASE appointment_booking");
      q("ROLLBACK TO lab_example");
      q("RELEASE lab_example");
      return {
        initial,
        before: restored,
        restored,
        after: q(demo.read, [slot]).rows,
        result:
          "Unique index rejected the second booking. ROLLBACK removed the first booking and its audit log.",
      };
    }
    throw Error("Duplicate appointment unexpectedly succeeded");
  }
  if (demo.type !== "transactions") {
    demo.action(q);
    const after = q(demo.read).rows;
    q("ROLLBACK TO lab_example");
    q("RELEASE lab_example");
    return {
      before: initial,
      after,
      result: "Success · captured before lab reset",
    };
  }

  generateBill(q, 50, 500, 0);
  const bill = q(
    "select id from bills where patient=50 order by id desc limit 1",
  ).rows[0].id;
  const before = q(demo.read).rows;
  q("SAVEPOINT invoice");
  try {
    q("insert into payments(bill,amount) values($1,$2)", [
      bill,
      demo.amount,
    ]);
    q("update bills set balance=balance-$1 where id=$2", [
      demo.amount,
      bill,
    ]);
  } catch (error) {
    if (demo.amount !== 999999) throw error;
    q("ROLLBACK TO invoice");
    q("RELEASE invoice");
    const restored = q(demo.read).rows;
    q("ROLLBACK TO lab_example");
    q("RELEASE lab_example");
    return {
      initial,
      before,
      restored,
      after: q(demo.read).rows,
      result:
        "Balance constraint rejected payment. ROLLBACK TO SAVEPOINT removed payment. ROLLBACK removed invoice.",
    };
  }
  q("RELEASE invoice");
  const after = q(demo.read).rows;
  q("RELEASE lab_example");
  return {
    initial,
    before,
    after,
    result: "COMMIT · payment saved in lab",
  };
}
