import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const root = process.cwd();
const temp = mkdtempSync(path.join(os.tmpdir(), `nexora-test-${process.pid}-`));
const databaseFile = path.join(temp, "nexora.sqlite");
const labDatabaseFile = path.join(temp, "lab.sqlite");
let server;
let serverOutput = "";
let database;

function freePort() {
  return new Promise((resolve, reject) => {
    const listener = createServer();
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", () => {
      const { port } = listener.address();
      listener.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

function dateAfter(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const part = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

function parseResponse(body) {
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

async function waitForServer(baseUrl) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null)
      throw Error(`Server exited during startup: ${serverOutput}`);
    try {
      const response = await fetch(`${baseUrl}/login`);
      if (response.ok) return;
    } catch {}
    await delay(100);
  }
  throw Error(`Server did not start: ${serverOutput}`);
}

try {
  const port = await freePort();
  const env = {
    ...process.env,
    DATABASE_FILE: databaseFile,
    LAB_DATABASE_FILE: labDatabaseFile,
    PORT: String(port),
    JWT_SECRET: randomBytes(48).toString("hex"),
  };
  const setup = spawnSync(
    process.execPath,
    [path.join(root, "backend", "setup.js")],
    { cwd: root, env, encoding: "utf8" },
  );
  assert.equal(
    setup.status,
    0,
    `Disposable database setup failed:\n${setup.stdout}\n${setup.stderr}`,
  );

  server = spawn(process.execPath, [path.join(root, "backend", "server.js")], {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (chunk) => (serverOutput += chunk.toString()));
  server.stderr.on("data", (chunk) => (serverOutput += chunk.toString()));
  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForServer(baseUrl);

  async function api(
    endpoint,
    { method = "GET", token, body, expected = 200, includeStatus = false } = {},
  ) {
    const response = await fetch(`${baseUrl}/api/${endpoint}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = parseResponse(await response.text());
    if (expected !== null)
      assert.equal(
        response.status,
        expected,
        `${method} /api/${endpoint}: ${String(data).slice(0, 250)}`,
      );
    return includeStatus
      ? { status: response.status, data }
      : response.ok
        ? data
        : response.status;
  }

  async function register(number) {
    return api("patient/register", {
      method: "POST",
      expected: 201,
      body: {
        name: `Portal Test Patient ${number}`,
        email: `portal-${number}-${Date.now()}@example.test`,
        password: "PortalTest@123",
        confirmPassword: "PortalTest@123",
        phone: `555010${String(number).padStart(2, "0")}`,
        birth: "1990-05-12",
        gender: number % 2 ? "Female" : "Male",
        blood: "O+",
        address: `${number} Test Street`,
        emergency: "55501999",
      },
    });
  }

  const administrator = await api("auth", {
    method: "POST",
    body: { email: "administrator@nexora.test", password: "Nexora@123" },
  });
  const receptionist = await api("auth", {
    method: "POST",
    body: { email: "receptionist@nexora.test", password: "Nexora@123" },
  });
  const doctor = await api("auth", {
    method: "POST",
    body: { email: "doctor@nexora.test", password: "Nexora@123" },
  });
  const staffDashboard = await api("dashboard", {
    token: administrator.token,
  });
  assert.ok(staffDashboard.appointments);
  assert.ok(staffDashboard.patients);
  assert.equal(
    await api("adbms-lab", { token: receptionist.token, expected: 403 }),
    403,
  );
  assert.equal(
    await api("billing", { token: doctor.token, expected: 403 }),
    403,
  );

  const patientA = await register(1);
  const patientB = await register(2);
  const patientC = await register(3);
  const profileA = await api("patient/profile", { token: patientA.token });
  assert.equal(profileA.id, patientA.patientId);
  assert.equal(profileA.email, patientA.email);
  assert.equal(
    await api("patient/register", {
      method: "POST",
      expected: 400,
      body: {
        name: "Duplicate Account",
        email: patientA.email,
        password: "PortalTest@123",
        confirmPassword: "PortalTest@123",
        phone: "55501011",
        birth: "1990-05-12",
        gender: "Female",
        blood: "O+",
        address: "Duplicate Street",
        emergency: "55501999",
      },
    }),
    400,
  );
  const patientLogin = await api("patient/login", {
    method: "POST",
    body: { email: patientA.email, password: "PortalTest@123" },
  });
  assert.equal(patientLogin.patientId, patientA.patientId);
  assert.equal(
    await api("dashboard", { token: patientA.token, expected: 403 }),
    403,
  );
  assert.equal(
    await api("patient/dashboard", {
      token: patientB.token,
      expected: 200,
    }).then((data) => data.profile.id),
    patientB.patientId,
  );
  assert.deepEqual(
    await api(
      `patient/appointments?patient_id=${patientA.patientId}`,
      { token: patientB.token },
    ),
    [],
  );

  const departments = await api("patient/departments", {
    token: patientA.token,
  });
  const doctors = [];
  for (const department of departments)
    doctors.push(
      ...(await api(
        `patient/doctors?department_id=${department.id}`,
        { token: patientA.token },
      )),
    );
  assert.ok(doctors.length > 1, "Seed data should include multiple doctors");
  const primaryDoctor = doctors.find((item) => item.id === 1);
  const otherDoctor = doctors.find((item) => item.id !== 1);
  assert.ok(primaryDoctor);

  const bookingDate = dateAfter(50);
  const initialSlots = (
    await api(
      `patient/available-slots?doctor_id=${primaryDoctor.id}&date=${bookingDate}`,
      { token: patientA.token },
    )
  ).slots;
  assert.ok(initialSlots.length > 2);

  const legacySlot = initialSlots[0];
  await api("appointments", {
    method: "POST",
    token: administrator.token,
    body: {
      patient: staffDashboard.patients[0].id,
      doctor: primaryDoctor.id,
      slot: `${bookingDate}T${legacySlot}`,
    },
  });
  const availableAfterStaffBooking = (
    await api(
      `patient/available-slots?doctor_id=${primaryDoctor.id}&date=${bookingDate}`,
      { token: patientA.token },
    )
  ).slots;
  assert.ok(!availableAfterStaffBooking.includes(legacySlot));

  const appointmentTime = availableAfterStaffBooking[0];
  const booking = {
    doctor_id: primaryDoctor.id,
    date: bookingDate,
    time: appointmentTime,
    reason: "Annual check-up",
    symptoms: "Mild headache",
    notes: "First visit",
  };
  const appointmentA = await api("patient/appointments", {
    method: "POST",
    token: patientA.token,
    body: booking,
    expected: 201,
  });
  assert.equal(appointmentA.status, "Pending");
  assert.equal(appointmentA.patient, patientA.patientId);
  assert.equal(
    await api("patient/appointments", {
      method: "POST",
      token: patientA.token,
      body: booking,
      expected: 400,
    }),
    400,
  );
  assert.equal(
    await api("patient/appointments", {
      method: "POST",
      token: patientB.token,
      body: booking,
      expected: 400,
    }),
    400,
  );
  assert.equal(
    await api(`patient/appointments/${appointmentA.id}/cancel`, {
      method: "PATCH",
      token: patientB.token,
      body: {},
      expected: 400,
    }),
    400,
  );
  assert.equal(
    await api(`appointments/${appointmentA.id}/approve`, {
      method: "PATCH",
      token: patientA.token,
      expected: 403,
    }),
    403,
  );

  const concurrentSlot = availableAfterStaffBooking.find(
    (slot) => slot !== appointmentTime,
  );
  const concurrentBody = {
    ...booking,
    time: concurrentSlot,
    reason: "Concurrent booking test",
  };
  const concurrentResults = await Promise.all([
    api("patient/appointments", {
      method: "POST",
      token: patientA.token,
      body: concurrentBody,
      expected: null,
      includeStatus: true,
    }),
    api("patient/appointments", {
      method: "POST",
      token: patientB.token,
      body: concurrentBody,
      expected: null,
      includeStatus: true,
    }),
  ]);
  assert.deepEqual(
    concurrentResults.map((item) => item.status).sort(),
    [201, 400],
  );

  const doctorDashboard = await api("dashboard", { token: doctor.token });
  assert.ok(
    doctorDashboard.patients.some((patient) => patient.id === patientA.patientId),
  );
  assert.equal(
    await api("medical-records", {
      method: "POST",
      token: doctor.token,
      body: {
        patient: patientC.patientId,
        symptoms: "Unauthorized",
        diagnosis: "Unauthorized",
        treatment: "Unauthorized",
        notes: "Unauthorized",
      },
      expected: 400,
    }),
    400,
  );

  const receptionistApproval = await api(
    `appointments/${appointmentA.id}/approve`,
    { method: "PATCH", token: receptionist.token },
  );
  assert.equal(receptionistApproval.status, "Confirmed");
  const confirmedAppointment = await api(
    `appointments/${appointmentA.id}/complete`,
    { method: "PATCH", token: doctor.token },
  );
  assert.equal(confirmedAppointment.status, "Completed");

  await api("medical-records", {
    method: "POST",
    token: doctor.token,
    body: {
      patient: patientA.patientId,
      symptoms: "Mild headache",
      diagnosis: "Routine check",
      treatment: "Rest and hydration",
      notes: "Follow up if symptoms continue",
      followup: null,
    },
  });
  const doctorAfterRecord = await api("dashboard", { token: doctor.token });
  const record = doctorAfterRecord["medical-records"].find(
    (item) => item.patient === patientA.patientId,
  );
  assert.ok(record);
  await api("prescriptions", {
    method: "POST",
    token: doctor.token,
    body: { record: record.id, medicine: 1, dosage: "Once daily" },
  });
  const patientDashboard = await api("patient/dashboard", {
    token: patientA.token,
  });
  assert.equal(patientDashboard.stats.completed, 1);
  assert.ok(patientDashboard.records.length);
  assert.ok(patientDashboard.prescriptions.length);

  const rejectionDate = dateAfter(51);
  const rejectionSlots = (
    await api(
      `patient/available-slots?doctor_id=${primaryDoctor.id}&date=${rejectionDate}`,
      { token: patientB.token },
    )
  ).slots;
  const rejectedBooking = await api("patient/appointments", {
    method: "POST",
    token: patientB.token,
    expected: 201,
    body: {
      doctor_id: primaryDoctor.id,
      date: rejectionDate,
      time: rejectionSlots[0],
      reason: "Needs review",
      symptoms: "",
      notes: "",
    },
  });
  const rejected = await api(`appointments/${rejectedBooking.id}/reject`, {
    method: "PATCH",
    token: receptionist.token,
    body: { reason: "Doctor is unavailable at this time" },
  });
  assert.equal(rejected.status, "Cancelled");
  assert.equal(rejected.rejection_reason, "Doctor is unavailable at this time");
  const releasedBooking = await api("patient/appointments", {
    method: "POST",
    token: patientA.token,
    expected: 201,
    body: {
      doctor_id: primaryDoctor.id,
      date: rejectionDate,
      time: rejectionSlots[0],
      reason: "Rebook released slot",
      symptoms: "",
      notes: "",
    },
  });

  const cancelDate = dateAfter(52);
  const cancelSlot = (
    await api(
      `patient/available-slots?doctor_id=${primaryDoctor.id}&date=${cancelDate}`,
      { token: patientB.token },
    )
  ).slots[0];
  const cancelledBooking = await api("patient/appointments", {
    method: "POST",
    token: patientB.token,
    expected: 201,
    body: {
      doctor_id: primaryDoctor.id,
      date: cancelDate,
      time: cancelSlot,
      reason: "Cancellation test",
      symptoms: "",
      notes: "",
    },
  });
  const cancelled = await api(
    `patient/appointments/${cancelledBooking.id}/cancel`,
    { method: "PATCH", token: patientB.token, body: {} },
  );
  assert.equal(cancelled.status, "Cancelled");
  const afterCancellation = await api("patient/appointments", {
    method: "POST",
    token: patientA.token,
    expected: 201,
    body: {
      doctor_id: primaryDoctor.id,
      date: cancelDate,
      time: cancelSlot,
      reason: "Book released slot",
      symptoms: "",
      notes: "",
    },
  });

  const rescheduleDate = dateAfter(53);
  const rescheduleSlots = (
    await api(
      `patient/available-slots?doctor_id=${primaryDoctor.id}&date=${rescheduleDate}`,
      { token: patientB.token },
    )
  ).slots;
  const patientReschedule = await api("patient/appointments", {
    method: "POST",
    token: patientB.token,
    expected: 201,
    body: {
      doctor_id: primaryDoctor.id,
      date: rescheduleDate,
      time: rescheduleSlots[0],
      reason: "Reschedule test",
      symptoms: "",
      notes: "",
    },
  });
  const nextDate = dateAfter(54);
  const nextTime = (
    await api(
      `patient/available-slots?doctor_id=${primaryDoctor.id}&date=${nextDate}`,
      { token: patientB.token },
    )
  ).slots[0];
  const rescheduled = await api(
    `patient/appointments/${patientReschedule.id}/reschedule`,
    {
      method: "PATCH",
      token: patientB.token,
      body: { date: nextDate, time: nextTime },
    },
  );
  assert.equal(rescheduled.status, "Pending");
  assert.equal(rescheduled.slot.slice(0, 10), nextDate);

  const staffRescheduleDate = dateAfter(55);
  const staffRescheduleTime = (
    await api(
      `patient/available-slots?doctor_id=${primaryDoctor.id}&date=${staffRescheduleDate}`,
      { token: patientA.token },
    )
  ).slots[0];
  const staffRescheduled = await api(
    `appointments/${releasedBooking.id}/reschedule`,
    {
      method: "PATCH",
      token: administrator.token,
      body: { date: staffRescheduleDate, time: staffRescheduleTime },
    },
  );
  assert.equal(staffRescheduled.slot.slice(0, 10), staffRescheduleDate);

  if (otherDoctor) {
    const otherDate = dateAfter(56);
    const otherSlots = (
      await api(
        `patient/available-slots?doctor_id=${otherDoctor.id}&date=${otherDate}`,
        { token: patientC.token },
      )
    ).slots;
    const otherAppointment = await api("patient/appointments", {
      method: "POST",
      token: patientC.token,
      expected: 201,
      body: {
        doctor_id: otherDoctor.id,
        date: otherDate,
        time: otherSlots[0],
        reason: "Doctor privacy test",
        symptoms: "",
        notes: "",
      },
    });
    const scopedDoctorDashboard = await api("dashboard", {
      token: doctor.token,
    });
    assert.ok(
      !scopedDoctorDashboard.patients.some(
        (patient) => patient.id === patientC.patientId,
      ),
    );
    assert.equal(
      await api(`appointments/${otherAppointment.id}/complete`, {
        method: "PATCH",
        token: doctor.token,
        expected: 400,
      }),
      400,
    );
  }

  const labExamples = await api("adbms-lab", {
    token: administrator.token,
  });
  const auditIndex = labExamples.findIndex(
    (example) => example.title === "Audit appointment booking",
  );
  const commitIndex = labExamples.findIndex(
    (example) => example.title === "Commit appointment booking",
  );
  const rollbackIndex = labExamples.findIndex(
    (example) => example.title === "Roll back duplicate appointment",
  );
  assert.ok(auditIndex >= 0 && commitIndex >= 0 && rollbackIndex >= 0);
  const auditDemo = await api("adbms-lab", {
    method: "POST",
    token: administrator.token,
    body: { index: auditIndex },
  });
  assert.equal(auditDemo.after[0].action, "BOOKED");
  const committedDemo = await api("adbms-lab", {
    method: "POST",
    token: administrator.token,
    body: { index: commitIndex },
  });
  assert.match(committedDemo.result, /COMMIT/);
  assert.equal(committedDemo.after.length, 1);
  const rollbackDemo = await api("adbms-lab", {
    method: "POST",
    token: administrator.token,
    body: { index: rollbackIndex },
  });
  assert.match(rollbackDemo.result, /ROLLBACK/);
  assert.deepEqual(rollbackDemo.after, []);

  if (server && server.exitCode === null) {
    const closed = new Promise((resolve) => server.once("close", resolve));
    server.kill();
    await closed;
  }
  database = new DatabaseSync(databaseFile);
  const storedPassword = database
    .prepare("select password_hash from patient_accounts where patient_id=?")
    .get(patientA.patientId).password_hash;
  assert.notEqual(storedPassword, "PortalTest@123");
  assert.ok(storedPassword.startsWith("$2"));
  assert.ok(
    database
      .prepare(
        "select id from appointment_audit_logs where appointment_id=? and action='APPROVED'",
      )
      .get(appointmentA.id),
  );
  assert.ok(
    database
      .prepare(
        "select id from appointment_audit_logs where appointment_id=? and action='REJECTED'",
      )
      .get(rejectedBooking.id),
  );
  database.close();
  database = null;

  console.log(
    "Disposable integration tests passed: patient auth/privacy, booking conflicts, staff approval/rejection/rescheduling, cancellation, doctor completion and records, appointment audit/rollback, SQLite persistence, and staff access.",
  );
} catch (error) {
  console.error(error);
  if (serverOutput) console.error(serverOutput);
  process.exitCode = 1;
} finally {
  if (database) database.close();
  if (server && server.exitCode === null) {
    server.kill();
    await Promise.race([
      new Promise((resolve) => server.once("close", resolve)),
      delay(5000),
    ]);
  }
  if (existsSync(temp)) rmSync(temp, { recursive: true, force: true });
}
