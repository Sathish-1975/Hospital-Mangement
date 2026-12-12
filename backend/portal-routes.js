import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import {
  availableSlots,
  ensureAvailableSlot,
  localDate,
} from "./appointment-operations.js";

const reject = (message) => {
  throw Object.assign(Error(message), { code: "P0001" });
};
const text = (value) => (typeof value === "string" ? value.trim() : "");
const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};
const localTimestamp = () => {
  const date = new Date();
  const part = (value) => String(value).padStart(2, "0");
  return `${localDate(date)} ${part(date.getHours())}:${part(date.getMinutes())}:${part(date.getSeconds())}`;
};

function authenticate(secret) {
  return (req, res, next) => {
    try {
      req.user = jwt.verify(req.headers.authorization?.split(" ")[1], secret);
      next();
    } catch {
      res.sendStatus(401);
    }
  };
}

function allow(...roles) {
  return (req, res, next) =>
    roles.includes(req.user.role) ? next() : res.sendStatus(403);
}

function transact(db, user, operation) {
  const q = (sql, values) => db.query(sql, values);
  db.exec("BEGIN IMMEDIATE");
  try {
    q(
      "update runtime_context set actor=$1,actor_type=$2,actor_ref=$3 where id=1",
      [
        user.role === "Patient" ? null : user.id,
        user.role,
        user.role === "Patient" ? user.accountId : user.id,
      ],
    );
    const result = operation(q);
    q(
      "update runtime_context set actor=null,actor_type=null,actor_ref=null where id=1",
    );
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function sendError(res, error) {
  if (error.code === "P0001")
    return res.status(400).send(error.message);
  const message = String(error.message || "");
  if (
    String(error.code).includes("CONSTRAINT_UNIQUE") ||
    String(error.code).includes("CONSTRAINT_PRIMARYKEY") ||
    /UNIQUE constraint failed|PRIMARY KEY constraint failed/i.test(message)
  )
    return res.status(409).send("That account or appointment slot already exists");
  if (String(error.code).includes("CONSTRAINT"))
    return res.status(400).send("Check the supplied details or appointment slot");
  console.error(error.message);
  return res.status(500).send("Unable to complete the request");
}

function patientToken(account, secret) {
  const payload = {
    id: account.account_id,
    accountId: account.account_id,
    patientId: account.patient_id,
    email: account.email,
    name: account.name,
    role: "Patient",
  };
  return { ...payload, token: jwt.sign(payload, secret, { expiresIn: "6h" }) };
}

function appointmentDetails(q, id) {
  return q(
    "select a.id,a.patient,a.doctor,a.slot,a.status,a.reason,a.symptoms,a.notes,a.rejection_reason,a.created,a.updated,d.name as doctor_name,d.specialization,dp.name as department from appointments a join doctors d on d.id=a.doctor join departments dp on dp.id=d.department where a.id=$1",
    [id],
  ).rows[0];
}

function getPatientAppointments(q, patientId) {
  return q(
    "select a.id,a.doctor,a.slot,a.status,a.reason,a.symptoms,a.notes,a.rejection_reason,a.created,a.updated,d.name as doctor_name,d.specialization,dp.name as department from appointments a join doctors d on d.id=a.doctor join departments dp on dp.id=d.department where a.patient=$1 order by a.slot desc,a.id desc",
    [patientId],
  ).rows;
}

function requireUpcomingAppointment(appointment) {
  if (!appointment) reject("Appointment not found");
  if (!["Pending", "Confirmed"].includes(appointment.status))
    reject("Only pending or confirmed appointments can be changed");
  if (new Date(appointment.slot.replace(" ", "T")) <= new Date())
    reject("Past appointments cannot be changed");
}

function appointmentInput(body) {
  const reason = text(body.reason);
  const symptoms = text(body.symptoms);
  const notes = text(body.notes);
  if (!reason || reason.length > 160) reject("Enter a reason (up to 160 characters)");
  if (symptoms.length > 1000 || notes.length > 1000)
    reject("Symptoms and notes must be 1000 characters or fewer");
  return { reason, symptoms, notes };
}

export function registerPortalRoutes(app, db, secret) {
  const auth = authenticate(secret);
  const patientOnly = allow("Patient");
  const staffOnly = allow("Administrator", "Receptionist");

  app.post("/api/patient/register", async (req, res) => {
    const body = req.body || {};
    const name = text(body.name);
    const email = text(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const confirmation =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";
    const phone = text(body.phone);
    const birth = text(body.birth);
    const gender = text(body.gender);
    const blood = text(body.blood);
    const address = text(body.address);
    const emergency = text(body.emergency);

    if (!name || name.length > 160) return res.status(400).send("Enter your full name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
      return res.status(400).send("Enter a valid email address");
    if (password.length < 8 || password.length > 128)
      return res.status(400).send("Password must be 8–128 characters");
    if (password !== confirmation)
      return res.status(400).send("Passwords do not match");
    if (!/^\+?[0-9 -]{7,18}$/.test(phone))
      return res.status(400).send("Enter a valid mobile number");
    if (!validDate(birth) || birth > localDate())
      return res.status(400).send("Enter a valid date of birth");
    if (!["Female", "Male", "Other"].includes(gender))
      return res.status(400).send("Choose a valid gender");
    if (!["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].includes(blood))
      return res.status(400).send("Choose a valid blood group");
    if (!address || address.length > 500)
      return res.status(400).send("Enter an address (up to 500 characters)");
    if (!/^\+?[0-9 -]{7,18}$/.test(emergency))
      return res.status(400).send("Enter a valid emergency contact");

    const passwordHash = await bcrypt.hash(password, 10);
    try {
      const account = transact(db, { role: "Patient", accountId: null }, (q) => {
        if (
          q(
            "select email from users where lower(email)=$1 union all select email from patient_accounts where lower(email)=$1 limit 1",
            [email],
          ).rowCount
        )
          reject("An account with that email already exists");
        const patient = q(
          "insert into patients(name,birth,gender,blood,phone,address,emergency) values($1,$2,$3,$4,$5,$6,$7) returning id",
          [name, birth, gender, blood, phone, address, emergency],
        ).rows[0];
        const created = q(
          "insert into patient_accounts(patient_id,email,password_hash) values($1,$2,$3) returning id",
          [patient.id, email, passwordHash],
        ).rows[0];
        return { account_id: created.id, patient_id: patient.id, email, name };
      });
      res.status(201).json(patientToken(account, secret));
    } catch (error) {
      sendError(res, error);
    }
  });

  app.post("/api/patient/login", async (req, res) => {
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const account = db.query(
      "select pa.id as account_id,pa.patient_id,pa.email,pa.password_hash,p.name from patient_accounts pa join patients p on p.id=pa.patient_id where lower(pa.email)=$1 and p.archived=0",
      [email],
    ).rows[0];
    if (!account || !(await bcrypt.compare(password, account.password_hash)))
      return res.status(401).send("Invalid email or password");
    res.json(patientToken(account, secret));
  });

  app.get("/api/patient/profile", auth, patientOnly, (req, res) => {
    const profile = db.query(
      "select p.id,p.name,pa.email,p.birth,p.gender,p.blood,p.phone,p.address,p.emergency,p.created from patients p join patient_accounts pa on pa.patient_id=p.id where p.id=$1 and p.archived=0",
      [req.user.patientId],
    ).rows[0];
    if (!profile) return res.sendStatus(404);
    res.json(profile);
  });

  app.get("/api/patient/departments", auth, patientOnly, (req, res) => {
    res.json(
      db.query(
        "select id,name from departments order by name",
      ).rows,
    );
  });

  app.get("/api/patient/doctors", auth, patientOnly, (req, res) => {
    const departmentId = Number(req.query.department_id);
    if (!Number.isInteger(departmentId) || departmentId < 1)
      return res.status(400).send("Choose a department");
    res.json(
      db.query(
        "select d.id,d.name,d.specialization,d.available,dp.name as department from doctors d join departments dp on dp.id=d.department where d.department=$1 and d.available=1 order by d.name",
        [departmentId],
      ).rows,
    );
  });

  app.get("/api/patient/available-slots", auth, patientOnly, (req, res) => {
    try {
      const doctorId = Number(req.query.doctor_id);
      if (!Number.isInteger(doctorId) || doctorId < 1)
        reject("Choose an available doctor");
      const date = text(req.query.date);
      res.json({
        date,
        slots: availableSlots(
          (sql, values) => db.query(sql, values),
          doctorId,
          req.user.patientId,
          date,
        ),
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get("/api/patient/appointments", auth, patientOnly, (req, res) => {
    res.json(getPatientAppointments(db.query.bind(db), req.user.patientId));
  });

  app.get("/api/patient/dashboard", auth, patientOnly, (req, res) => {
    const q = (sql, values) => db.query(sql, values);
    const patientId = req.user.patientId;
    const profile = q(
      "select p.id,p.name,pa.email,p.birth,p.gender,p.blood,p.phone,p.address,p.emergency,p.created from patients p join patient_accounts pa on pa.patient_id=p.id where p.id=$1 and p.archived=0",
      [patientId],
    ).rows[0];
    if (!profile) return res.sendStatus(404);
    const appointments = getPatientAppointments(q, patientId);
    const prescriptions = q(
      "select pr.id,pr.created,m.name as medicine,pi.dosage,mr.diagnosis,d.name as doctor_name from prescriptions pr join medical_records mr on mr.id=pr.record join doctors d on d.id=mr.doctor join prescription_items pi on pi.prescription=pr.id join medicines m on m.id=pi.medicine where mr.patient=$1 order by pr.id desc limit 8",
      [patientId],
    ).rows;
    const records = q(
      "select mr.id,mr.symptoms,mr.diagnosis,mr.treatment,mr.notes,mr.followup,mr.created,d.name as doctor_name from medical_records mr join doctors d on d.id=mr.doctor where mr.patient=$1 order by mr.id desc limit 8",
      [patientId],
    ).rows;
    const bills = q(
      "select id,total,balance,status,created from bills where patient=$1 order by id desc limit 8",
      [patientId],
    ).rows;
    res.json({
      profile,
      appointments,
      prescriptions,
      records,
      bills,
      stats: {
        total: appointments.length,
        pending: appointments.filter((row) => row.status === "Pending").length,
        confirmed: appointments.filter((row) => row.status === "Confirmed").length,
        completed: appointments.filter((row) => row.status === "Completed").length,
        cancelled: appointments.filter((row) => row.status === "Cancelled").length,
      },
    });
  });

  app.post("/api/patient/appointments", auth, patientOnly, (req, res) => {
    try {
      const body = req.body || {};
      const doctorId = Number(body.doctor_id);
      if (!Number.isInteger(doctorId) || doctorId < 1)
        reject("Choose an available doctor");
      const { reason, symptoms, notes } = appointmentInput(body);
      const appointment = transact(db, req.user, (q) => {
        const slot = ensureAvailableSlot(q, {
          patientId: req.user.patientId,
          doctorId,
          date: text(body.date),
          time: text(body.time),
        });
        const row = q(
          "insert into appointments(patient,doctor,slot,status,reason,symptoms,notes,updated) values($1,$2,$3,'Pending',$4,$5,$6,$7) returning id",
          [req.user.patientId, doctorId, slot, reason, symptoms, notes, localTimestamp()],
        ).rows[0];
        return appointmentDetails(q, row.id);
      });
      res.status(201).json(appointment);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.patch(
    "/api/patient/appointments/:id/cancel",
    auth,
    patientOnly,
    (req, res) => {
      try {
        const appointment = transact(db, req.user, (q) => {
          const current = q(
            "select id,slot,status from appointments where id=$1 and patient=$2",
            [req.params.id, req.user.patientId],
          ).rows[0];
          requireUpcomingAppointment(current);
          q(
            "update appointments set status='Cancelled',updated=$1 where id=$2",
            [localTimestamp(), current.id],
          );
          return appointmentDetails(q, current.id);
        });
        res.json(appointment);
      } catch (error) {
        sendError(res, error);
      }
    },
  );

  app.patch(
    "/api/patient/appointments/:id/reschedule",
    auth,
    patientOnly,
    (req, res) => {
      try {
        const body = req.body || {};
        const appointment = transact(db, req.user, (q) => {
          const current = q(
            "select id,patient,doctor,slot,status from appointments where id=$1 and patient=$2",
            [req.params.id, req.user.patientId],
          ).rows[0];
          requireUpcomingAppointment(current);
          const doctorId = Number(body.doctor_id || current.doctor);
          if (!Number.isInteger(doctorId) || doctorId < 1)
            reject("Choose an available doctor");
          const slot = ensureAvailableSlot(q, {
            patientId: current.patient,
            doctorId,
            date: text(body.date),
            time: text(body.time),
            excludeId: current.id,
          });
          q(
            "update appointments set doctor=$1,slot=$2,status='Pending',rejection_reason=NULL,updated=$3 where id=$4",
            [doctorId, slot, localTimestamp(), current.id],
          );
          return appointmentDetails(q, current.id);
        });
        res.json(appointment);
      } catch (error) {
        sendError(res, error);
      }
    },
  );

  app.patch(
    "/api/appointments/:id/approve",
    auth,
    staffOnly,
    (req, res) => {
      try {
        const appointment = transact(db, req.user, (q) => {
          const current = q(
            "select id,status from appointments where id=$1",
            [req.params.id],
          ).rows[0];
          if (!current) reject("Appointment not found");
          if (current.status !== "Pending")
            reject("Only pending appointments can be approved");
          q(
            "update appointments set status='Confirmed',rejection_reason=NULL,updated=$1 where id=$2",
            [localTimestamp(), current.id],
          );
          return appointmentDetails(q, current.id);
        });
        res.json(appointment);
      } catch (error) {
        sendError(res, error);
      }
    },
  );

  app.patch(
    "/api/appointments/:id/reject",
    auth,
    staffOnly,
    (req, res) => {
      try {
        const reason = text(req.body?.reason);
        if (!reason || reason.length > 500)
          reject("Enter a rejection reason (up to 500 characters)");
        const appointment = transact(db, req.user, (q) => {
          const current = q(
            "select id,status from appointments where id=$1",
            [req.params.id],
          ).rows[0];
          if (!current) reject("Appointment not found");
          if (current.status !== "Pending")
            reject("Only pending appointments can be rejected");
          q(
            "update appointments set status='Cancelled',rejection_reason=$1,updated=$2 where id=$3",
            [reason, localTimestamp(), current.id],
          );
          return appointmentDetails(q, current.id);
        });
        res.json(appointment);
      } catch (error) {
        sendError(res, error);
      }
    },
  );

  app.patch(
    "/api/appointments/:id/reschedule",
    auth,
    staffOnly,
    (req, res) => {
      try {
        const body = req.body || {};
        const appointment = transact(db, req.user, (q) => {
          const current = q(
            "select id,patient,doctor,slot,status from appointments where id=$1",
            [req.params.id],
          ).rows[0];
          requireUpcomingAppointment(current);
          const doctorId = Number(body.doctor_id || current.doctor);
          if (!Number.isInteger(doctorId) || doctorId < 1)
            reject("Choose an available doctor");
          const slot = ensureAvailableSlot(q, {
            patientId: current.patient,
            doctorId,
            date: text(body.date),
            time: text(body.time),
            excludeId: current.id,
          });
          q(
            "update appointments set doctor=$1,slot=$2,rejection_reason=NULL,updated=$3 where id=$4",
            [doctorId, slot, localTimestamp(), current.id],
          );
          return appointmentDetails(q, current.id);
        });
        res.json(appointment);
      } catch (error) {
        sendError(res, error);
      }
    },
  );

  app.patch(
    "/api/appointments/:id/complete",
    auth,
    allow("Doctor"),
    (req, res) => {
      try {
        const appointment = transact(db, req.user, (q) => {
          const current = q(
            "select id,status from appointments where id=$1 and doctor=$2",
            [req.params.id, req.user.doctor],
          ).rows[0];
          if (!current) reject("Appointment not found for this doctor");
          if (current.status !== "Confirmed")
            reject("Only confirmed appointments can be completed");
          q(
            "update appointments set status='Completed',updated=$1 where id=$2",
            [localTimestamp(), current.id],
          );
          return appointmentDetails(q, current.id);
        });
        res.json(appointment);
      } catch (error) {
        sendError(res, error);
      }
    },
  );
}
