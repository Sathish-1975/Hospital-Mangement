const reject = (message) => {
  throw Object.assign(Error(message), { code: "P0001" });
};

export function admitPatient(q, patient, bed) {
  const p = q("select id from patients where id=$1 and archived=0", [
    patient,
  ]).rows[0];
  if (!p) reject("Inactive patient");
  if (
    !q("select id from beds where id=$1 and status='Available'", [bed])
      .rowCount
  )
    reject("Bed unavailable");
  q("insert into admissions(patient,bed) values($1,$2)", [patient, bed]);
}

export function dischargePatient(q, admission) {
  if (
    !q(
      "update admissions set discharged=date('now') where id=$1 and discharged is null",
      [admission],
    ).rowCount
  )
    reject("No active admission");
}

export function bookAppointment(q, patient, doctor, slot) {
  if (
    !q("select id from patients where id=$1 and archived=0", [patient])
      .rowCount
  )
    reject("Inactive patient");
  if (
    !q("select id from doctors where id=$1 and available=1", [doctor])
      .rowCount
  )
    reject("Doctor unavailable");
  if (
    q(
      "select id from appointments where (doctor=$1 or patient=$2) and slot=$3 and status!='Cancelled'",
      [doctor, patient, slot],
    ).rowCount
  )
    reject("Slot already booked");
  q(
    "insert into appointments(patient,doctor,slot) values($1,$2,$3)",
    [patient, doctor, slot],
  );
}

export function generateBill(q, patient, consultation, treatment) {
  const p = q("select id from patients where id=$1", [patient]).rows[0];
  if (!p) reject("Patient missing");

  const medicine = Number(
    q(
      "select coalesce(sum(x.quantity*y.price),0) as amount from medicine_dispensing x join medicines y on y.id=x.medicine where x.patient=$1 and x.bill is null",
      [patient],
    ).rows[0].amount,
  );
  const room = q(
    "select a.id as admission, r.rate * max(1, cast(julianday(a.discharged)-julianday(a.created) as integer)) as amount from admissions a join beds b on b.id=a.bed join rooms r on r.id=b.room where a.patient=$1 and a.discharged is not null and not exists(select 1 from bill_items where admission=a.id) order by a.id limit 1",
    [patient],
  ).rows[0];
  const consultationAmount = Number(consultation);
  const treatmentAmount = Number(treatment);
  const roomAmount = Number(room?.amount || 0);
  const total = consultationAmount + treatmentAmount + medicine + roomAmount;
  if (!Number.isFinite(total) || total <= 0) reject("Check amounts");

  const bill = q(
    "insert into bills(patient,total,balance) values($1,$2,$2) returning id",
    [patient, total],
  ).rows[0];
  for (const [category, amount, admission] of [
    ["Consultation", consultationAmount, null],
    ["Treatment", treatmentAmount, null],
    ["Medicine", medicine, null],
    ["Room", roomAmount, room?.admission ?? null],
  ])
    q(
      "insert into bill_items(bill,category,amount,admission) values($1,$2,$3,$4)",
      [bill.id, category, amount, admission],
    );
  q("update medicine_dispensing set bill=$1 where patient=$2 and bill is null", [
    bill.id,
    patient,
  ]);
}
