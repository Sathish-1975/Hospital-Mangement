import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Activity,
  ArrowRight,
  Bone,
  Brain,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LogOut,
  Eye,
  HeartPulse,
  Moon,
  Pill,
  RefreshCw,
  Sun,
  Stethoscope,
  UserRound,
} from "lucide-react";

type PatientUser = {
  token: string;
  role: "Patient";
  patientId: number;
  email: string;
  name: string;
};
type Department = { id: number; name: string };
type Doctor = {
  id: number;
  name: string;
  specialization: string;
  department: string;
};
type PatientAppointment = {
  id: number;
  doctor: number;
  doctor_name: string;
  specialization: string;
  department: string;
  slot: string;
  status: string;
  reason: string;
  symptoms: string;
  notes: string;
  rejection_reason: string | null;
};
type PatientProfile = {
  id: number;
  name: string;
  email: string;
  birth: string;
  gender: string;
  blood: string;
  phone: string;
  address: string;
  emergency: string;
};

const api = axios.create({ baseURL: "/api" });
const localDate = () => {
  const date = new Date();
  const part = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
};
const isUpcoming = (slot: string) =>
  new Date(slot.replace(" ", "T")) > new Date();
const statusClass = (status: string) =>
  `status-pill ${status.toLowerCase()}`;

async function request<T>(
  user: PatientUser,
  path: string,
  notify: (message: string) => void,
  logout: () => void,
  method = "GET",
  data?: unknown,
): Promise<T | null> {
  try {
    const response = await api.request<T>({
      url: path,
      method,
      data,
      headers: { Authorization: `Bearer ${user.token}` },
    });
    return response.data;
  } catch (error) {
    const failure = error as {
      response?: { status?: number; data?: unknown };
    };
    if (failure.response?.status === 401) logout();
    notify(String(failure.response?.data || "Unable to connect"));
    return null;
  }
}

export function PatientRegistration({
  busy,
  notify,
  onRegistered,
}: {
  busy: boolean;
  notify: (message: string) => void;
  onRegistered: (user: PatientUser) => void;
}) {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.password !== values.confirmPassword) {
      notify("Passwords do not match");
      return;
    }
    setSaving(true);
    try {
      const response = await api.post<PatientUser>(
        "/patient/register",
        values,
      );
      onRegistered(response.data);
      navigate("/patient/dashboard");
    } catch (error) {
      const failure = error as { response?: { data?: unknown } };
      notify(String(failure.response?.data || "Unable to create account"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="patient-auth">
      <section className="patient-auth-card">
        <Link className="patient-brand" to="/login">
          <Activity /> Nexora Medical
        </Link>
        <h1>Create your patient account</h1>
        <p>Register to manage your appointments and health information.</p>
        <form className="patient-form" onSubmit={submit}>
          <label>
            Full name
            <input name="name" autoComplete="name" maxLength={160} required />
          </label>
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <div className="patient-form-grid">
            <label>
              Password
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
              />
            </label>
            <label>
              Confirm password
              <input
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
              />
            </label>
          </div>
          <button
            className="text-button"
            type="button"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? "Hide passwords" : "Show passwords"}
          </button>
          <div className="patient-form-grid">
            <label>
              Mobile number
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={18}
                required
              />
            </label>
            <label>
              Date of birth
              <input name="birth" type="date" max={localDate()} required />
            </label>
            <label>
              Gender
              <select name="gender" defaultValue="" required>
                <option value="" disabled>
                  Select gender
                </option>
                {["Female", "Male", "Other"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Blood group
              <select name="blood" defaultValue="" required>
                <option value="" disabled>
                  Select blood group
                </option>
                {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map(
                  (item) => (
                    <option key={item}>{item}</option>
                  ),
                )}
              </select>
            </label>
          </div>
          <label>
            Address
            <textarea name="address" maxLength={500} required />
          </label>
          <label>
            Emergency contact
            <input
              name="emergency"
              type="tel"
              maxLength={18}
              autoComplete="tel"
              required
            />
          </label>
          <button className="primary patient-submit" disabled={saving || busy}>
            {saving ? "Creating account…" : "Create account"}
            <ArrowRight />
          </button>
        </form>
        <p className="patient-auth-switch">
          Already registered? <Link to="/login?role=Patient">Patient login</Link>
        </p>
      </section>
    </div>
  );
}

export function PatientPortal({
  page,
  user,
  logout,
  notify,
}: {
  page: string;
  user: PatientUser;
  logout: () => void;
  notify: (message: string) => void;
}) {
  const [dark, setDark] = useState(localStorage.dark === "true");
  useEffect(() => {
    document.body.classList.toggle("dark", dark);
    localStorage.dark = String(dark);
  }, [dark]);

  let content;
  if (page === "patient/book-appointment")
    content = <BookingPage user={user} logout={logout} notify={notify} />;
  else if (page === "patient/appointments")
    content = <AppointmentsPage user={user} logout={logout} notify={notify} />;
  else if (page === "patient/profile")
    content = <ProfilePage user={user} logout={logout} notify={notify} />;
  else content = <PatientDashboard user={user} logout={logout} notify={notify} />;

  return (
    <div className="patient-portal">
      <header className="patient-header">
        <Link className="patient-brand" to="/patient/dashboard">
          <Activity /> Nexora Medical
        </Link>
        <nav className="patient-nav">
          <Link to="/patient/dashboard">Overview</Link>
          <Link to="/patient/book-appointment">Book appointment</Link>
          <Link to="/patient/appointments">My appointments</Link>
          <Link to="/patient/profile">My profile</Link>
        </nav>
        <div className="patient-header-actions">
          <button
            aria-label="Switch theme"
            onClick={() => setDark((value) => !value)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button aria-label="Logout" onClick={logout}>
            <LogOut />
            <span>Logout</span>
          </button>
        </div>
      </header>
      <main className="patient-main">{content}</main>
    </div>
  );
}

function PatientDashboard({
  user,
  logout,
  notify,
}: {
  user: PatientUser;
  logout: () => void;
  notify: (message: string) => void;
}) {
  const [data, setData] = useState<{
    profile: PatientProfile;
    appointments: PatientAppointment[];
    prescriptions: Array<Record<string, string | number>>;
    records: Array<Record<string, string | number>>;
    bills: Array<Record<string, string | number>>;
    stats: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    void request<typeof data>(
      user,
      "/patient/dashboard",
      notify,
      logout,
    ).then((value) => value && setData(value));
  }, [user.token]);

  if (!data) return <PatientLoading />;
  const upcoming = data.appointments
    .filter(
      (appointment) =>
        isUpcoming(appointment.slot) &&
        ["Pending", "Confirmed"].includes(appointment.status),
    )
    .sort((a, b) => a.slot.localeCompare(b.slot))
    .slice(0, 4);

  return (
    <>
      <div className="patient-page-heading">
        <div>
          <p className="eyebrow">PATIENT PORTAL</p>
          <h1>Welcome, {data.profile.name}</h1>
          <p>Manage your appointments and keep track of your care.</p>
        </div>
        <Link className="primary patient-cta" to="/patient/book-appointment">
          <CalendarDays /> Book appointment
        </Link>
      </div>
      <div className="patient-stat-grid">
        {[
          ["Total appointments", data.stats.total, "total"],
          ["Pending", data.stats.pending, "pending"],
          ["Confirmed", data.stats.confirmed, "confirmed"],
          ["Completed", data.stats.completed, "completed"],
          ["Cancelled", data.stats.cancelled, "cancelled"],
        ].map(([label, count, key]) => (
          <Link
            className="patient-stat-card"
            key={String(key)}
            to="/patient/appointments"
          >
            <span>{label}</span>
            <strong>{count}</strong>
          </Link>
        ))}
      </div>
      <section className="patient-section">
        <div className="patient-section-heading">
          <div>
            <h2>Upcoming appointments</h2>
            <p>Your next scheduled visits</p>
          </div>
          <Link to="/patient/appointments">View all</Link>
        </div>
        {upcoming.length ? (
          <div className="patient-card-grid">
            {upcoming.map((appointment) => (
              <AppointmentCard key={appointment.id} appointment={appointment} />
            ))}
          </div>
        ) : (
          <EmptyState text="No upcoming appointments." />
        )}
      </section>
      <div className="patient-content-grid">
        <DataSection
          title="Recent prescriptions"
          icon={<Pill />}
          rows={data.prescriptions}
          empty="No prescriptions yet."
          render={(row) => (
            <div className="patient-list-row" key={row.id}>
              <div>
                <strong>{row.medicine}</strong>
                <span>{row.dosage}</span>
              </div>
              <small>{row.doctor_name}</small>
            </div>
          )}
        />
        <DataSection
          title="My medical records"
          icon={<ClipboardList />}
          rows={data.records}
          empty="No medical records yet."
          render={(row) => (
            <div className="patient-list-row" key={row.id}>
              <div>
                <strong>{row.diagnosis}</strong>
                <span>{row.treatment}</span>
              </div>
              <small>{row.doctor_name}</small>
            </div>
          )}
        />
        <DataSection
          title="My bills"
          icon={<Activity />}
          rows={data.bills}
          empty="No bills yet."
          render={(row) => (
            <div className="patient-list-row" key={row.id}>
              <div>
                <strong>Invoice #{row.id}</strong>
                <span>
                  ₹{Number(row.balance).toLocaleString("en-IN")} due of ₹
                  {Number(row.total).toLocaleString("en-IN")}
                </span>
              </div>
              <span className={statusClass(String(row.status))}>
                {row.status}
              </span>
            </div>
          )}
        />
        <article className="patient-card patient-profile-summary">
          <div className="patient-section-heading">
            <div>
              <h2>My profile</h2>
              <p>Personal and emergency contact details</p>
            </div>
            <UserRound />
          </div>
          <p>{data.profile.email}</p>
          <p>{data.profile.phone}</p>
          <Link to="/patient/profile">View profile</Link>
        </article>
      </div>
    </>
  );
}

function BookingPage({
  user,
  logout,
  notify,
}: {
  user: PatientUser;
  logout: () => void;
  notify: (message: string) => void;
}) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [date, setDate] = useState(localDate());
  const [slots, setSlots] = useState<string[]>([]);
  const [time, setTime] = useState("");
  const [reason, setReason] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    void request<Department[]>(
      user,
      "/patient/departments",
      notify,
      logout,
    ).then((value) => value && setDepartments(value));
    void request<PatientProfile>(
      user,
      "/patient/profile",
      notify,
      logout,
    ).then((value) => value && setProfile(value));
  }, [user.token]);

  useEffect(() => {
    if (departmentId === null) {
      setDoctors([]);
      return;
    }
    void request<Doctor[]>(
      user,
      `/patient/doctors?department_id=${departmentId}`,
      notify,
      logout,
    ).then((value) => value && setDoctors(value));
  }, [departmentId, user.token]);

  useEffect(() => {
    if (doctorId === null) {
      setSlots([]);
      return;
    }
    let active = true;
    setLoadingSlots(true);
    api
      .get<{ slots: string[] }>("/patient/available-slots", {
        params: { doctor_id: doctorId, date },
        headers: { Authorization: `Bearer ${user.token}` },
      })
      .then(({ data }) => active && setSlots(data.slots))
      .catch((error) => {
        if (error.response?.status === 401) logout();
        if (active) {
          setSlots([]);
          if (error.response?.status !== 400)
            notify(String(error.response?.data || "Unable to load time slots"));
        }
      })
      .finally(() => active && setLoadingSlots(false));
    return () => {
      active = false;
    };
  }, [doctorId, date, user.token]);

  const selectedDepartment = departments.find((item) => item.id === departmentId);
  const selectedDoctor = doctors.find((item) => item.id === doctorId);
  const steps = ["Department", "Doctor", "Date & time", "Details", "Review"];

  async function confirm() {
    if (!doctorId || !time || !profile) return;
    setSaving(true);
    const appointment = await request<PatientAppointment>(
      user,
      "/patient/appointments",
      notify,
      logout,
      "POST",
      { doctor_id: doctorId, date, time, reason, symptoms, notes },
    );
    setSaving(false);
    if (appointment) {
      notify(`Appointment #${appointment.id} booked and awaiting approval.`);
      navigate("/patient/appointments");
    }
  }

  return (
    <section className="patient-card booking-card">
      <div className="patient-page-heading">
        <div>
          <p className="eyebrow">PATIENT PORTAL</p>
          <h1>Book an appointment</h1>
          <p>Choose a department, doctor, and available time.</p>
        </div>
        <Link to="/patient/appointments">My appointments</Link>
      </div>
      <ol className="booking-stepper">
        {steps.map((label, index) => (
          <li className={step >= index + 1 ? "active" : ""} key={label}>
            <span>{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 1 && (
        <div>
          <h2>Select a department</h2>
          <div className="booking-choice-grid">
            {departments.map((department) => (
              <button
                className="booking-choice"
                key={department.id}
                onClick={() => {
                  setDepartmentId(department.id);
                  setDoctorId(null);
                  setTime("");
                  setStep(2);
                }}
              >
                <span className="choice-icon">
                  <DepartmentIcon name={department.name} />
                </span>
                <strong>{department.name}</strong>
                <ChevronRight />
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <h2>Select a doctor</h2>
          <p>{selectedDepartment?.name}</p>
          {doctors.length ? (
            <div className="booking-choice-grid">
              {doctors.map((doctor) => (
                <button
                  className="booking-doctor"
                  key={doctor.id}
                  onClick={() => {
                    setDoctorId(doctor.id);
                    setTime("");
                    setStep(3);
                  }}
                >
                  <span className="doctor-avatar">
                    {doctor.name
                      .split(" ")
                      .slice(1)
                      .map((part) => part[0])
                      .join("")}
                  </span>
                  <strong>{doctor.name}</strong>
                  <span>{doctor.specialization}</span>
                  <span className="availability"><i /> Available</span>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState text="No available doctors in this department." />
          )}
        </div>
      )}

      {step === 3 && (
        <div>
          <h2>Choose date and time</h2>
          <p>
            {selectedDoctor?.name} · 30-minute visits · local hospital time
          </p>
          <label className="booking-date">
            Appointment date
            <input
              type="date"
              min={localDate()}
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setTime("");
              }}
            />
          </label>
          {loadingSlots ? (
            <PatientLoading />
          ) : slots.length ? (
            <div className="booking-slots">
              {slots.map((slot) => (
                <button
                  className={time === slot ? "selected" : ""}
                  key={slot}
                  onClick={() => setTime(slot)}
                >
                  {slot}
                </button>
              ))}
            </div>
          ) : (
            <EmptyState text="No time slots are available for this date." />
          )}
          <div className="booking-actions">
            <button onClick={() => setStep(2)}>
              <ChevronLeft /> Back
            </button>
            <button
              className="primary"
              disabled={!time}
              onClick={() => setStep(4)}
            >
              Appointment details <ArrowRight />
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setStep(5);
          }}
        >
          <h2>Appointment details</h2>
          <div className="patient-detail-summary">
            <span>Booking for</span>
            <strong>{profile?.name || user.name}</strong>
            <span>{profile?.email || user.email}</span>
          </div>
          <label>
            Reason for appointment
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={160}
              required
            />
          </label>
          <label>
            Symptoms
            <textarea
              value={symptoms}
              onChange={(event) => setSymptoms(event.target.value)}
              maxLength={1000}
            />
          </label>
          <label>
            Additional notes
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={1000}
            />
          </label>
          <div className="booking-actions">
            <button type="button" onClick={() => setStep(3)}>
              <ChevronLeft /> Back
            </button>
            <button className="primary">
              Review appointment <ArrowRight />
            </button>
          </div>
        </form>
      )}

      {step === 5 && (
        <div>
          <h2>Review and confirm</h2>
          <div className="booking-review">
            <div><span>Patient</span><strong>{profile?.name || user.name}</strong></div>
            <div><span>Department</span><strong>{selectedDepartment?.name}</strong></div>
            <div><span>Doctor</span><strong>{selectedDoctor?.name}</strong></div>
            <div><span>Date</span><strong>{date}</strong></div>
            <div><span>Time</span><strong>{time}</strong></div>
            <div><span>Reason</span><strong>{reason}</strong></div>
            {symptoms && <div><span>Symptoms</span><strong>{symptoms}</strong></div>}
            {notes && <div><span>Notes</span><strong>{notes}</strong></div>}
          </div>
          <p className="patient-info">
            Your appointment will be marked Pending until the hospital approves it.
          </p>
          <div className="booking-actions">
            <button onClick={() => setStep(4)}>
              <ChevronLeft /> Back
            </button>
            <button
              className="primary"
              disabled={saving}
              onClick={() => void confirm()}
            >
              {saving ? "Booking…" : "Confirm appointment"}
              <Check />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function AppointmentsPage({
  user,
  logout,
  notify,
}: {
  user: PatientUser;
  logout: () => void;
  notify: (message: string) => void;
}) {
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState(localDate());
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [time, setTime] = useState("");
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    const rows = await request<PatientAppointment[]>(
      user,
      "/patient/appointments",
      notify,
      logout,
    );
    if (rows) setAppointments(rows);
    setLoading(false);
  }
  useEffect(() => {
    void refresh();
  }, [user.token]);
  useEffect(() => {
    if (rescheduleId === null) {
      setSlots([]);
      return;
    }
    const appointment = appointments.find((row) => row.id === rescheduleId);
    if (!appointment) return;
    let active = true;
    api
      .get<{ slots: string[] }>("/patient/available-slots", {
        params: { doctor_id: appointment.doctor, date },
        headers: { Authorization: `Bearer ${user.token}` },
      })
      .then(({ data }) => active && setSlots(data.slots))
      .catch((error) => {
        if (error.response?.status === 401) logout();
        if (active) {
          setSlots([]);
          notify(String(error.response?.data || "Unable to load time slots"));
        }
      });
    return () => {
      active = false;
    };
  }, [rescheduleId, date, appointments, user.token]);

  const visible = useMemo(
    () =>
      appointments.filter((appointment) => {
        const matchesStatus = status === "All" || appointment.status === status;
        const query = search.toLowerCase();
        const matchesQuery =
          !query ||
          [
            appointment.doctor_name,
            appointment.department,
            appointment.reason,
            appointment.slot,
          ].some((value) => String(value || "").toLowerCase().includes(query));
        return matchesStatus && matchesQuery;
      }),
    [appointments, status, search],
  );

  async function cancel(appointment: PatientAppointment) {
    if (!window.confirm(`Cancel appointment #${appointment.id}?`)) return;
    const result = await request(
      user,
      `/patient/appointments/${appointment.id}/cancel`,
      notify,
      logout,
      "PATCH",
      {},
    );
    if (result) {
      notify("Appointment cancelled");
      await refresh();
    }
  }

  async function reschedule(appointment: PatientAppointment) {
    if (!time) return;
    const result = await request(
      user,
      `/patient/appointments/${appointment.id}/reschedule`,
      notify,
      logout,
      "PATCH",
      { date, time },
    );
    if (result) {
      notify("Reschedule request sent for approval");
      setRescheduleId(null);
      setTime("");
      await refresh();
    }
  }

  return (
    <>
      <div className="patient-page-heading">
        <div>
          <p className="eyebrow">PATIENT PORTAL</p>
          <h1>My appointments</h1>
          <p>View, cancel, or request a new time for an upcoming visit.</p>
        </div>
        <button onClick={() => void refresh()} disabled={loading}>
          <RefreshCw /> Refresh
        </button>
      </div>
      <div className="patient-appointment-filters">
        <input
          aria-label="Search appointments"
          placeholder="Search doctor, department, reason…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          {["All", "Pending", "Confirmed", "Completed", "Cancelled"].map(
            (item) => <option key={item}>{item}</option>,
          )}
        </select>
      </div>
      {loading ? (
        <PatientLoading />
      ) : visible.length ? (
        <div className="patient-card-grid">
          {visible.map((appointment) => (
            <article className="appointment-card" key={appointment.id}>
              <div className="appointment-card-top">
                <span>Appointment #{appointment.id}</span>
                <span className={statusClass(appointment.status)}>
                  {appointment.status}
                </span>
              </div>
              <h2>{appointment.doctor_name}</h2>
              <p>{appointment.specialization} · {appointment.department}</p>
              <p className="appointment-time">
                <CalendarDays /> {appointment.slot.replace("T", " ").slice(0, 16)}
              </p>
              <p><strong>Reason:</strong> {appointment.reason}</p>
              {appointment.rejection_reason && (
                <p className="rejection-note">
                  Hospital note: {appointment.rejection_reason}
                </p>
              )}
              <details className="appointment-details">
                <summary>View details</summary>
                <p><strong>Symptoms:</strong> {appointment.symptoms || "—"}</p>
                <p><strong>Additional notes:</strong> {appointment.notes || "—"}</p>
              </details>
              {isUpcoming(appointment.slot) &&
                ["Pending", "Confirmed"].includes(appointment.status) && (
                  <div className="appointment-actions">
                    <button onClick={() => void cancel(appointment)}>
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        setRescheduleId(
                          rescheduleId === appointment.id ? null : appointment.id,
                        );
                        setDate(localDate());
                        setTime("");
                      }}
                    >
                      Reschedule
                    </button>
                  </div>
                )}
              {rescheduleId === appointment.id && (
                <div className="patient-reschedule">
                  <label>
                    New date
                    <input
                      type="date"
                      min={localDate()}
                      value={date}
                      onChange={(event) => {
                        setDate(event.target.value);
                        setTime("");
                      }}
                    />
                  </label>
                  {slots.length ? (
                    <div className="booking-slots">
                      {slots.map((slot) => (
                        <button
                          className={time === slot ? "selected" : ""}
                          key={slot}
                          onClick={() => setTime(slot)}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p>No available times for this date.</p>
                  )}
                  <button
                    className="primary"
                    disabled={!time}
                    onClick={() => void reschedule(appointment)}
                  >
                    Request reschedule
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState text="No appointments match this filter." />
      )}
    </>
  );
}

function ProfilePage({
  user,
  logout,
  notify,
}: {
  user: PatientUser;
  logout: () => void;
  notify: (message: string) => void;
}) {
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  useEffect(() => {
    void request<PatientProfile>(
      user,
      "/patient/profile",
      notify,
      logout,
    ).then((value) => value && setProfile(value));
  }, [user.token]);
  if (!profile) return <PatientLoading />;
  return (
    <>
      <div className="patient-page-heading">
        <div>
          <p className="eyebrow">PATIENT PORTAL</p>
          <h1>My profile</h1>
          <p>Your personal and emergency contact details.</p>
        </div>
      </div>
      <article className="patient-card">
        <div className="profile-heading">
          <span className="profile-avatar"><UserRound /></span>
          <div><h2>{profile.name}</h2><p>{profile.email}</p></div>
        </div>
        <div className="patient-profile-grid">
          {[
            ["Date of birth", profile.birth],
            ["Gender", profile.gender],
            ["Blood group", profile.blood],
            ["Mobile number", profile.phone],
            ["Address", profile.address],
            ["Emergency contact", profile.emergency],
          ].map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{value || "—"}</strong>
            </div>
          ))}
        </div>
        <p className="patient-info">
          Contact reception if your profile details need to be updated.
        </p>
      </article>
    </>
  );
}

function AppointmentCard({ appointment }: { appointment: PatientAppointment }) {
  return (
    <article className="appointment-card compact-appointment">
      <div className="appointment-card-top">
        <span>#{appointment.id}</span>
        <span className={statusClass(appointment.status)}>{appointment.status}</span>
      </div>
      <h2>{appointment.doctor_name}</h2>
      <p>{appointment.department} · {appointment.specialization}</p>
      <p className="appointment-time">
        <CalendarDays /> {appointment.slot.replace("T", " ").slice(0, 16)}
      </p>
      <p>{appointment.reason}</p>
    </article>
  );
}

function DataSection<T>({
  title,
  icon,
  rows,
  empty,
  render,
}: {
  title: string;
  icon: React.ReactNode;
  rows: T[];
  empty: string;
  render: (row: T) => React.ReactNode;
}) {
  return (
    <article className="patient-card">
      <div className="patient-section-heading">
        <h2>{title}</h2>
        {icon}
      </div>
      {rows.length ? rows.map(render) : <p>{empty}</p>}
    </article>
  );
}

function DepartmentIcon({ name }: { name: string }) {
  const department = name.toLowerCase();
  if (/cardio|heart/.test(department)) return <HeartPulse />;
  if (/neuro|brain/.test(department)) return <Brain />;
  if (/orth|bone/.test(department)) return <Bone />;
  if (/eye|ophthalm/.test(department)) return <Eye />;
  return <Stethoscope />;
}

function PatientLoading() {
  return <div className="patient-loading"><span /> Loading your information…</div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="patient-empty">{text}</div>;
}
