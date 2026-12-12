const reject = (message) => {
  throw Object.assign(Error(message), { code: "P0001" });
};

export function localDate(date = new Date()) {
  const part = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

export function makeSlot(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    reject("Choose a valid appointment date and time");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const parsed = new Date(year, month - 1, day, hour, minute);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day ||
    parsed.getHours() !== hour ||
    parsed.getMinutes() !== minute
  )
    reject("Choose a valid appointment date and time");
  if (parsed <= new Date()) reject("Choose a future appointment time");
  const minuteOfDay = hour * 60 + minute;
  if (
    minute % 30 ||
    !(
      (minuteOfDay >= 9 * 60 && minuteOfDay <= 12 * 60 + 30) ||
      (minuteOfDay >= 14 * 60 && minuteOfDay <= 16 * 60 + 30)
    )
  )
    reject("Choose an available 30-minute slot");
  return `${date} ${time}:00`;
}

export function ensureAvailableSlot(
  q,
  { patientId, doctorId, date, time, excludeId = -1 },
) {
  const slot = makeSlot(date, time);
  if (
    !q("select id from patients where id=$1 and archived=0", [patientId])
      .rowCount
  )
    reject("Patient account is inactive");
  if (
    !q("select id from doctors where id=$1 and available=1", [doctorId])
      .rowCount
  )
    reject("Doctor is unavailable");
  if (
    q(
      "select id from appointments where status!='Cancelled' and replace(substr(slot,1,16),'T',' ')=substr($1,1,16) and (doctor=$2 or patient=$3) and id!=$4",
      [slot, doctorId, patientId, excludeId],
    ).rowCount
  )
    reject("That time slot is already booked");
  return slot;
}

export function availableSlots(q, doctorId, patientId, date) {
  const [year, month, day] = (date || "").split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date || "") ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  )
    reject("Choose a valid date");
  if (date < localDate()) reject("Choose today or a future date");
  if (
    !q("select id from doctors where id=$1 and available=1", [doctorId])
      .rowCount
  )
    reject("Doctor is unavailable");

  const busy = new Set(
    q(
      "select substr(slot,1,16) as slot from appointments where status!='Cancelled' and (doctor=$1 or patient=$2)",
      [doctorId, patientId],
    ).rows.map((row) => row.slot.replace("T", " ")),
  );
  const slots = [];
  for (const [start, end] of [
    [9 * 60, 12 * 60 + 30],
    [14 * 60, 16 * 60 + 30],
  ])
    for (let minute = start; minute <= end; minute += 30) {
      const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
      const slot = `${date} ${time}`;
      if (
        (date !== localDate() ||
          new Date(`${date}T${time}:00`) > new Date()) &&
        !busy.has(slot)
      )
        slots.push(time);
    }
  return slots;
}

export { reject as rejectAppointmentOperation };
