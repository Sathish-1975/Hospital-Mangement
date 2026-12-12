import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import axios from "axios";
import {
  LayoutGrid,
  Users,
  Stethoscope,
  CalendarDays,
  Building2,
  Bed,
  Hospital,
  ClipboardPlus,
  Pill,
  Receipt,
  FlaskConical,
  Settings,
  LogOut,
  Menu,
  Search,
  Moon,
  Sun,
  X,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Plus,
  Activity,
  Bell,
  ArrowRight,
  Eye,
  EyeOff,
  Check,
  Printer,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
} from "recharts";
import hljs from "highlight.js/lib/core";
import sql from "highlight.js/lib/languages/sql";
import "highlight.js/styles/github-dark.css";
import "@fontsource-variable/inter";
import { PatientPortal, PatientRegistration } from "./patient";
import "./style.css";
hljs.registerLanguage("sql", sql);
const icons = {
  dashboard: LayoutGrid,
  patients: Users,
  doctors: Stethoscope,
  appointments: CalendarDays,
  departments: Building2,
  rooms: Hospital,
  beds: Bed,
  admissions: ClipboardPlus,
  "medical-records": Activity,
  pharmacy: Pill,
  billing: Receipt,
  "adbms-lab": FlaskConical,
  settings: Settings,
};
const fields = {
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
};
const labels = {
  birth: "Date of birth",
  blood: "Blood group",
  emergency: "Emergency phone",
  slot: "Date & time",
  rate: "Daily rate",
  followup: "Follow-up date",
  record: "Medical record",
  "adbms-lab": "ADBMS Lab",
  billing: "Billing",
  dispensing: "Dispense medicine",
  pharmacy: "Pharmacy",
  treatment_fee: "Treatment charge",
};
const title = (s) =>
  labels[s] || s.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const foreign = {
  doctor: "doctors",
  patient: "patients",
  medicine: "pharmacy",
  department: "departments",
  room: "rooms",
  bed: "beds",
  record: "medical-records",
  bill: "billing",
};
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const sum = (arr, key) => arr.reduce((a, r) => a + Number(r[key]), 0);
const logo = (
  <strong className="brand">
    <i>
      <Activity size={25} />
    </i>
    Nexora Medical
  </strong>
);
const roles = ["Administrator", "Doctor", "Receptionist", "Patient"];
const api = axios.create({ baseURL: "/api" });
function Login({ login, busy }) {
  const location = useLocation(),
    [role, set] = state(
      new URLSearchParams(location.search).get("role") === "Patient"
        ? "Patient"
        : roles[0],
    ),
    [show, toggle] = state(false);
  return (
    <div className="login">
      <section>
        {logo}
        <form
          key={role}
          onSubmit={(e) => {
            e.preventDefault();
            login(Object.fromEntries(new FormData(e.currentTarget)), role);
          }}
        >
          <h1>Welcome back</h1>
          <p>Sign in to your hospital workspace.</p>
          <div className="tabs">
            {roles.map((r) => (
              <button
                type="button"
                key={r}
                className={role === r ? "on" : ""}
                onClick={() => set(r)}
              >
                {r}
              </button>
            ))}
          </div>
          <label>
            Email address
            <input
              type="email"
              name="email"
              required
              defaultValue={
                role === "Patient" ? "" : role.toLowerCase() + "@nexora.test"
              }
            />
          </label>
          <label>
            Password
            <div className="relative">
              <input
                name="password"
                type={show ? "text" : "password"}
                required
                defaultValue={role === "Patient" ? "" : "Nexora@123"}
              />
              <button
                type="button"
                className="eye"
                aria-label="Show password"
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight />
          </button>
          {role === "Patient" ? (
            <p className="login-register">
              New to Nexora?{" "}
              <Link to="/patient/register">Create a patient account</Link>
            </p>
          ) : (
            <small>Academic demo · Sample credentials filled in</small>
          )}
        </form>
        <p>© Nexora Medical</p>
      </section>
      <div className="visual">
        <img src="/doctor.jpg" />
        <div className="glass">
          <div className="flex items-center gap-3">
            <i>
              <Stethoscope />
            </i>
            <div>
              <b>Dr. Maya Lewis</b>
              <p>Cardiology</p>
            </div>
            <span className="badge">Available</span>
          </div>
        </div>
      </div>
    </div>
  );
}
function Lab({ call }) {
  const [list, set] = state([]),
    [idx, pick] = state(0),
    [out, put] = state(null);
  useEffect(() => {
    call("adbms-lab", null, set);
  }, []);
  if (!list.length) return <>Loading examples…</>;
  const { type, source, sql } = list[idx];
  const change = (i) => {
    pick(i);
    put(null);
  };
  return (
    <>
      <div className="tabs">
        {["triggers", "operations", "transactions"].map((t) => (
          <button
            key={t}
            className={type === t ? "on" : ""}
            onClick={() =>
              change(list.findIndex((example) => example.type === t))
            }
          >
            {title(t)}
          </button>
        ))}
      </div>
      <article>
        <h2>{title(type)}</h2>
        <p>
          {type === "triggers"
            ? "Triggers run automatically when a database event occurs."
            : type === "operations"
              ? "Validated application operations group related database changes in a transaction."
              : "Transactions group changes. Atomicity keeps the payment and balance together. Consistency prevents a negative balance. SQLite serializes writers, and committed changes persist in the local database file."}
        </p>
        <div className="flex gap-2 flex-wrap my-5">
          {list.map(
            (x, i) =>
              x.type === type && (
                <button
                  key={i}
                  className={i === idx ? "on" : ""}
                  onClick={() => change(i)}
                >
                  {x.title}
                </button>
              ),
          )}
        </div>
        <pre
          className="hljs"
          dangerouslySetInnerHTML={{
            __html: hljs.highlight(
              source + (type === "transactions" ? "" : "\n\n" + sql + ";"),
              { language: "sql" },
            ).value,
          }}
        />
        <button
          className="primary my-4"
          onClick={() => call("adbms-lab", { index: idx }, put)}
        >
          {type === "operations" ? "Run operation" : "Run demo"}
          <ArrowRight />
        </button>
        <p>
          Isolated lab database · Trigger and operation changes reset after
          capture.
        </p>
        {out && (
          <>
            <h3>{out.result}</h3>
            {Object.keys(out)
              .filter((k) => k !== "result")
              .map((k) => (
                <div key={k}>
                  <b>{title(k)}</b>
                  <Grid rows={out[k]} format={(k, v) => String(v)} />
                </div>
              ))}
          </>
        )}
      </article>
    </>
  );
}
function Grid({ rows, format, open = null }) {
  if (!rows.length) return <p className="py-5">No records found</p>;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {Object.keys(rows[0]).map((k) => (
              <th key={k}>{title(k)}</th>
            ))}
            {open && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              onClick={() => open?.(r)}
              className={open ? "cursor-pointer" : ""}
            >
              {Object.entries(r).map(([k, v]) => (
                <td key={k}>{format(k, v)}</td>
              ))}
              {open && (
                <td>
                  <button>
                    View <ChevronRight />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function App() {
  const [user, auth] = state(JSON.parse(sessionStorage.user || "null")),
    [d, load] = state(null),
    [dark, theme] = state(localStorage.dark === "true"),
    [menu, show] = state(false),
    [msg, tell] = state(""),
    [busy, wait] = state(false),
    [modal, pop] = state(null),
    [query, search] = state(""),
    [filter, setFilter] = state("");
  const nav = useNavigate(),
    path = useLocation().pathname.slice(1) || "dashboard";
  useEffect(() => {
    document.body.classList.toggle("dark", dark);
    localStorage.dark = String(dark);
  }, [dark]);
  useEffect(() => {
    if (msg) {
      let t = setTimeout(() => tell(""), 4000);
      return () => clearTimeout(t);
    }
  }, [msg]);
  useEffect(() => {
    show(false);
    pop(null);
    search("");
    setFilter("");
  }, [path]);
  function logout() {
    sessionStorage.clear();
    auth(null);
    load(null);
    nav("/");
  }
  async function call(k, b, done, method = b ? "POST" : "GET") {
    wait(true);
    try {
      const r = await api.request({
        url: k,
        method,
        data: b,
        headers: { Authorization: "Bearer " + user?.token },
      });
      done(r.data);
    } catch (e) {
      if (e.response?.status === 401) logout();
      tell(e.response?.data || "Connection failed");
    } finally {
      wait(false);
    }
  }
  const refresh = () => call("dashboard", null, load);
  useEffect(() => {
    if (user && user.role !== "Patient") refresh();
  }, [user]);
  const toast = (
    <>
      {msg && <div role="alert">{msg}</div>}
      {busy && <div className="loading" />}
    </>
  );
  if (!user)
    return (
      <>
        {toast}
        {path === "patient/register" ? (
          <PatientRegistration
            busy={busy}
            notify={tell}
            onRegistered={(u) => {
              sessionStorage.user = JSON.stringify(u);
              auth(u);
            }}
          />
        ) : (
          <Login
            busy={busy}
            login={(b, role) =>
              call(
                role === "Patient" ? "patient/login" : "auth",
                b,
                (u) => {
                  sessionStorage.user = JSON.stringify(u);
                  auth(u);
                  nav(
                    u.role === "Patient" ? "/patient/dashboard" : "/dashboard",
                  );
                },
              )
            }
          />
        )}
      </>
    );
  if (user.role === "Patient")
    return (
      <>
        {toast}
        <PatientPortal
          page={path.startsWith("patient/") ? path : "patient/dashboard"}
          user={user}
          logout={logout}
          notify={tell}
        />
      </>
    );
  if (!d)
    return (
      <>
        {toast}
        <button onClick={refresh}>Reload workspace</button>
      </>
    );
  const admin = user.role === roles[0],
    doc = user.doctor;
  const allowed = (k) =>
    ["dashboard", "settings"].includes(k) ||
    admin ||
    (!!d[k] && !(doc && k === "pharmacy"));
  const page = allowed(path) && Object.hasOwn(icons, path) ? path : "dashboard";
  const can = (k) =>
    admin ||
    (doc
      ? ["medical-records", "prescriptions"]
      : ["patients", "appointments", "admissions", "billing", "payments"]
    ).includes(k);
  const format = (k, v) =>
    v == null ? (
      "—"
    ) : foreign[k] ? (
      d[foreign[k]]?.find((x) => x.id == v)?.name || "#" + v
    ) : ["total", "balance", "amount", "price", "rate"].includes(k) ? (
      money(v)
    ) : typeof v === "boolean" ? (
      v ? (
        "Yes"
      ) : (
        "No"
      )
    ) : k === "status" ? (
      <span className={"badge " + v}>{v}</span>
    ) : (
      String(v).replace(/(\d\d:\d\d):\d\d.*$/, "$1")
    );
  const view = (k, r) => pop({ k, r });
  const form = (k, r = {}, edit = false) => pop({ k, r, form: true, edit });
  function save(k, b) {
    call(k, b, () => {
      pop(null);
      tell("Saved successfully");
      refresh();
    });
  }
  const link = (k) => {
    const Icon = icons[k];
    return (
      allowed(k) && (
        <Link
          key={k}
          onClick={() => show(false)}
          to={"/" + k}
          className={page === k ? "on" : ""}
        >
          <Icon />
          {title(k)}
        </Link>
      )
    );
  };
  const grid = (k, rows = d[k]) => (
    <Grid
      rows={rows}
      format={format}
      open={
        fields[k] ? (r) => view(k, d[k].find((x) => x.id === r.id) || r) : null
      }
    />
  );
  function panel() {
    const { k, r, edit } = modal;
    const opts = {
      gender: ["Female", "Male", "Other"],
      blood: ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"],
      available: ["true", "false"],
      status:
        k === "beds"
          ? ["Available", "Maintenance"]
          : ["Pending", "Confirmed", "Completed", "Cancelled"],
    };
    const history = (x, f) =>
      d[x] && (
        <div>
          <h3>{title(x)}</h3>
          {grid(
            x,
            d[x].filter((y) => y[f] === r.id),
          )}
        </div>
      );
    return (
      <div
        className="overlay"
        onMouseDown={(e) => e.target === e.currentTarget && pop(null)}
      >
        <article role="dialog">
          <div className="row">
            <h2>
              {modal.form ? (edit ? "Edit · " : "New · ") : ""}
              {title(k)} {edit || !modal.form ? "#" + (r.id || "") : ""}
            </h2>
            <button onClick={() => pop(null)}>
              <X />
            </button>
          </div>
          {modal.reschedule ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const slot = String(
                  new FormData(e.currentTarget).get("slot") || "",
                );
                const [date, time] = slot.split("T");
                call(
                  `appointments/${r.id}/reschedule`,
                  { date, time },
                  () => {
                    pop(null);
                    tell("Appointment rescheduled");
                    refresh();
                  },
                  "PATCH",
                );
              }}
            >
              <p>Choose a new future time for {format("doctor", r.doctor)}.</p>
              <label>
                New date and time
                <input
                  type="datetime-local"
                  name="slot"
                  defaultValue={r.slot?.replace(" ", "T").slice(0, 16)}
                  required
                />
              </label>
              <button className="primary mt-5" disabled={busy}>
                Request reschedule <Check />
              </button>
            </form>
          ) : modal.form ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save(
                  k + (edit ? "/" + r.id : ""),
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              {k === "billing" && (
                <p>
                  Includes unbilled medicines and the oldest unbilled discharged
                  stay at current rates.
                </p>
              )}
              {fields[k]
                .split(" ")
                .filter(
                  (f) =>
                    !(
                      (f === "status" && k === "appointments" && !edit) ||
                      (f === "doctor" && doc)
                    ),
                )
                .map((f) => {
                  const numeric = [
                    "stock",
                    "price",
                    "rate",
                    "amount",
                    "consultation",
                    "treatment_fee",
                    "quantity",
                  ].includes(f);
                  return (
                    <label key={f}>
                      {title(f)}
                      {numeric && !["stock", "quantity"].includes(f)
                        ? " (₹)"
                        : ""}
                      {foreign[f] || opts[f] ? (
                        <select
                          required
                          name={f}
                          defaultValue={String(r[f] ?? "")}
                        >
                          {foreign[f] ? (
                            <>
                              <option value="">Select {f}</option>
                              {d[foreign[f]]
                                .filter(
                                  (y) =>
                                    y.id == r[f] ||
                                    (f === "bed"
                                      ? y.status === "Available"
                                      : f === "patient"
                                        ? !y.archived
                                        : f === "doctor" && k === "appointments"
                                          ? y.available
                                          : f === "record" && doc
                                            ? y.doctor === doc
                                            : true),
                                )
                                .map((y) => (
                                  <option key={y.id} value={y.id}>
                                    #{y.id}{" "}
                                    {y.name ||
                                      format("patient", y.patient) +
                                        " · " +
                                        (y.diagnosis || money(y.balance))}
                                  </option>
                                ))}
                            </>
                          ) : (
                            opts[f].map((v) => (
                              <option key={v} value={v}>
                                {v === "true"
                                  ? "Yes"
                                  : v === "false"
                                    ? "No"
                                    : v}
                              </option>
                            ))
                          )}
                        </select>
                      ) : (
                        <input
                          required={f !== "followup"}
                          name={f}
                          type={
                            numeric
                              ? "number"
                              : f === "slot"
                                ? "datetime-local"
                                : ["birth", "expiry", "followup"].includes(f)
                                  ? "date"
                                  : "text"
                          }
                          min={numeric ? (f === "quantity" ? 1 : 0) : undefined}
                          step={
                            numeric && !["quantity", "stock"].includes(f)
                              ? ".01"
                              : undefined
                          }
                          defaultValue={
                            f === "slot" ? r[f]?.replace(" ", "T") : r[f]
                          }
                        />
                      )}
                    </label>
                  );
                })}
              <button disabled={busy} className="primary mt-5">
                Save <Check />
              </button>
            </form>
          ) : k === "alerts" ? (
            <>
              {!doc && (
                <section>
                  <h3>Pending appointment approvals</h3>
                  {grid(
                    "appointments",
                    d.appointments.filter((x) => x.status === "Pending"),
                  )}
                </section>
              )}
              {d.pharmacy &&
                admin &&
                grid(
                  "pharmacy",
                  d.pharmacy.filter((x) => x.stock <= 10),
                )}
              {grid("appointments", upcoming)}
            </>
          ) : (
            <>
              {k === "billing" && <h3>Nexora Medical · Invoice #{r.id}</h3>}
              <div className="details">
                {Object.keys(r).map((f) => (
                  <div key={f}>
                    <p>{title(f)}</p>
                    {format(f, r[f])}
                  </div>
                ))}
              </div>
              <div className="flex gap-2 flex-wrap">
                {can(k) &&
                  [
                    "patients",
                    "doctors",
                    "appointments",
                    "departments",
                    "beds",
                    "rooms",
                    "pharmacy",
                  ].includes(k) && (
                    <button onClick={() => form(k, r, true)}>Edit</button>
                  )}
                {k === "appointments" &&
                  ["Administrator", "Receptionist"].includes(user.role) &&
                  r.status === "Pending" && (
                    <>
                      <button
                        className="primary"
                        onClick={() =>
                          call(
                            `appointments/${r.id}/approve`,
                            {},
                            () => {
                              pop(null);
                              tell("Appointment approved");
                              refresh();
                            },
                            "PATCH",
                          )
                        }
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => {
                          const reason = window.prompt(
                            "Enter a reason for rejecting this appointment",
                          );
                          if (reason?.trim())
                            call(
                              `appointments/${r.id}/reject`,
                              { reason },
                              () => {
                                pop(null);
                                tell("Appointment rejected");
                                refresh();
                              },
                              "PATCH",
                            );
                        }}
                      >
                        Reject
                      </button>
                    </>
                  )}
                {k === "appointments" &&
                  ["Administrator", "Receptionist"].includes(user.role) &&
                  ["Pending", "Confirmed"].includes(r.status) &&
                  new Date(r.slot.replace(" ", "T")) > new Date() && (
                    <button
                      onClick={() =>
                        pop({ k: "appointments", r, reschedule: true })
                      }
                    >
                      Reschedule
                    </button>
                  )}
                {k === "appointments" &&
                  doc === r.doctor &&
                  r.status === "Confirmed" && (
                    <button
                      className="primary"
                      onClick={() =>
                        call(
                          `appointments/${r.id}/complete`,
                          {},
                          () => {
                            pop(null);
                            tell("Appointment marked completed");
                            refresh();
                          },
                          "PATCH",
                        )
                      }
                    >
                      Mark completed
                    </button>
                  )}
                {can(k) && k === "patients" && (
                  <button
                    onClick={() =>
                      save(k + "/" + r.id, { archived: !r.archived })
                    }
                  >
                    {r.archived ? "Restore" : "Archive"}
                  </button>
                )}
                {k === "admissions" && !r.discharged && (
                  <button onClick={() => save(k + "/" + r.id, {})}>
                    Discharge
                  </button>
                )}
                {k === "pharmacy" && (
                  <button
                    onClick={() => form("dispensing", { medicine: r.id })}
                  >
                    Dispense
                  </button>
                )}
                {k === "medical-records" && (!doc || doc === r.doctor) && (
                  <button
                    onClick={() => form("prescriptions", { record: r.id })}
                  >
                    Add prescription
                  </button>
                )}
                {k === "billing" && (
                  <>
                    {+r.balance > 0 && (
                      <button
                        onClick={() =>
                          form("payments", { bill: r.id, amount: r.balance })
                        }
                      >
                        Record payment
                      </button>
                    )}
                    <button onClick={() => window.print()}>
                      <Printer /> Print invoice
                    </button>
                  </>
                )}
              </div>
              {k === "patients" &&
                [
                  "appointments",
                  "admissions",
                  "medical-records",
                  "prescriptions",
                ].map((x) => (
                  <section key={x}>{history(x, "patient")}</section>
                ))}
              {k === "doctors" && history("appointments", "doctor")}
              {k === "departments" && history("doctors", "department")}
              {k === "rooms" && history("beds", "room")}
              {k === "medical-records" && history("prescriptions", "record")}
              {k === "billing" && (
                <>
                  {history("bill-items", "bill")}
                  {history("payments", "bill")}
                </>
              )}
            </>
          )}
        </article>
      </div>
    );
  }
  const upcoming = d.appointments
    .filter(
      (x) =>
        x.slot.slice(0, 10) >= d.today &&
        ["Pending", "Confirmed"].includes(x.status),
    )
    .sort((a, b) => a.slot.localeCompare(b.slot));
  const pendingAppointments = doc
    ? []
    : d.appointments.filter((appointment) => appointment.status === "Pending");
  const toggle = (
    <button aria-label="Switch theme" onClick={() => theme(!dark)}>
      {dark ? <Sun /> : <Moon />}
    </button>
  );
  function records() {
    let rows = d[page];
    if (page === "departments")
      rows = rows.map((r) => ({
        ...r,
        patients: new Set(
          d.appointments
            .filter(
              (a) =>
                a.status !== "Cancelled" &&
                d.doctors.some(
                  (y) => y.id === a.doctor && y.department === r.id,
                ),
            )
            .map((a) => a.patient),
        ).size,
      }));
    let field = [
      "status",
      "archived",
      "available",
      "gender",
      "department",
    ].find((f) => rows[0]?.[f] !== undefined);
    return (
      <article>
        <div className="row flex-wrap gap-2 mb-4">
          <input
            className="search"
            placeholder="Search records…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {field && (
            <select
              className="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All · {title(field)}</option>
              {Array.from(new Set(rows.map((x) => String(x[field])))).map(
                (v: string) => (
                  <option key={v} value={v}>
                    {field === "archived"
                      ? v === "true"
                        ? "Archived"
                        : "Active"
                      : v}
                  </option>
                ),
              )}
            </select>
          )}
        </div>
        {grid(
          page,
          rows.filter(
            (r) =>
              (!filter || String(r[field]) === filter) &&
              Object.keys(r).some((k) =>
                String(foreign[k] ? format(k, r[k]) : r[k])
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              ),
          ),
        )}
        {(
          {
            billing: ["payments"],
            pharmacy: ["dispensing"],
            "medical-records": ["prescriptions"],
          }[page] || []
        ).map((x) => (
          <section key={x}>
            <h3>{title(x)}</h3>
            {grid(x)}
          </section>
        ))}
      </article>
    );
  }
  return (
    <>
      {toast}
      <header>
        <div className="flex gap-3 items-center">
          <button aria-label="Menu" onClick={() => show(!menu)}>
            <Menu />
          </button>
          {logo}
        </div>
        <nav>
          {[
            "dashboard",
            "patients",
            "doctors",
            "appointments",
            "adbms-lab",
          ].map(link)}
        </nav>
        <div className="flex gap-2">
          <button
            aria-label="Search patients"
            onClick={() => {
              nav("/patients");
              setTimeout(
                () =>
                  document.querySelector<HTMLInputElement>(".search")?.focus(),
                100,
              );
            }}
          >
            <Search />
          </button>
          {toggle}
          <button
            aria-label={`Alerts${pendingAppointments.length ? `, ${pendingAppointments.length} pending appointments` : ""}`}
            onClick={() => view("alerts", {})}
          >
            <Bell />
            {pendingAppointments.length > 0 && (
              <span className="alert-count">{pendingAppointments.length}</span>
            )}
          </button>
          <button className="avatar" onClick={() => nav("/settings")}>
            {user.role[0]}
          </button>
        </div>
      </header>
      {menu && (
        <div className="shade" onClick={() => show(false)}>
          <aside>
            {Object.keys(icons).map(link)}
            <button onClick={logout}>
              <LogOut />
              Logout
            </button>
          </aside>
        </div>
      )}
      <main>
        {page === "dashboard" ? (
          <Dashboard {...{ d, view, format, grid, upcoming, doc, admin }} />
        ) : (
          <>
            <div className="row mb-5">
              <h1>{title(page)}</h1>
              {fields[page] && can(page) && (
                <button className="primary" onClick={() => form(page)}>
                  <Plus />
                  Add{" "}
                  {{
                    pharmacy: "medicine",
                    billing: "bill",
                    "medical-records": "record",
                  }[page] || page.slice(0, -1)}
                </button>
              )}
            </div>
            {page === "settings" ? (
              <article>
                <h2>{user.role}</h2>
                <p>{user.email}</p>
                <div className="flex items-center gap-3 my-5">
                  Appearance {toggle}
                </div>
                <button onClick={logout}>
                  <LogOut />
                  Logout
                </button>
              </article>
            ) : page === "adbms-lab" ? (
              <Lab call={call} />
            ) : (
              records()
            )}
          </>
        )}
      </main>
      {modal && panel()}
    </>
  );
}
function Dashboard({ d, view, format, grid, upcoming, doc, admin }) {
  const [idx, set] = state(0),
    [metric, choose] = state("Departments");
  const doctors = d.doctors
      .filter((r) => (doc ? r.id === doc : r.available))
      .sort((a, b) => a.id - b.id),
    dr = doctors[idx % doctors.length] || d.doctors[0];
  const patients = d.patients.filter((x) => !x.archived),
    pendingAppointments = d.appointments.filter(
      (appointment) => appointment.status === "Pending",
    ).length,
    today = d.appointments
      .filter((a) => a.slot.startsWith(d.today) && a.status !== "Cancelled")
      .sort((a, b) => a.slot.localeCompare(b.slot)),
    done = today.filter((x) => x.status === "Completed").length;
  const colors = [
    "#a2f32c",
    "#7275ff",
    "#cbcdd1",
    "#53cfc1",
    "#ffbc73",
    "#ec83aa",
    "#87a5ff",
    "#d8eb77",
  ];
  const group = (arr, key) =>
    Object.entries(
      arr.reduce((o, x) => {
        o[x[key]] = (o[x[key]] || 0) + 1;
        return o;
      }, {}),
    ).map(([name, value]) => ({ name, value }));
  const months = Array.from({ length: 6 }, (_, i) => {
    const t = new Date(d.today.slice(0, 7) + "-01");
    t.setUTCMonth(t.getUTCMonth() - 5 + i);
    const matches = (s) => s.startsWith(t.toISOString().slice(0, 7));
    return {
      name: t.toLocaleString("en", { month: "short", timeZone: "UTC" }),
      Patients: patients.filter((x) => matches(x.created)).length,
      Appointments: d.appointments.filter(
        (x) => matches(x.slot) && x.status !== "Cancelled",
      ).length,
      Admissions: d.admissions?.filter((x) => matches(x.created)).length,
      Revenue: sum(
        d.payments?.filter((x) => matches(x.created)) || [],
        "amount",
      ),
    };
  });
  const dept = d.departments.map((r) => {
    const a = d.appointments.filter(
      (x) =>
        x.status !== "Cancelled" &&
        d.doctors.some((y) => y.id === x.doctor && y.department === r.id),
    );
    return {
      name: r.name,
      Patients: new Set(a.map((x) => x.patient)).size,
      Appointments: a.length,
      Completed: a.filter((x) => x.status === "Completed").length,
    };
  });
  const chart = (data, keys, line = false) => (
    <div style={{ height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        {line ? (
          <AreaChart data={data}>
            <XAxis dataKey="name" />
            <Tooltip />
            <Area
              type="monotone"
              dataKey="Revenue"
              fill="#7275ff"
              stroke="#565bf9"
            />
          </AreaChart>
        ) : (
          <BarChart data={data} barGap={2}>
            <defs>
              <pattern
                id="stripe"
                width="5"
                height="5"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(30)"
              >
                <rect width="3" height="5" fill="#c9cacf" />
              </pattern>
            </defs>
            <CartesianGrid
              vertical={false}
              strokeDasharray="4 4"
              stroke="#8883"
            />
            <XAxis
              dataKey="name"
              tickFormatter={(v) => v.slice(0, 5)}
              axisLine={false}
              tickLine={false}
            />
            <YAxis width={28} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: "#8881" }} />
            {keys.map((key, i) => (
              <Bar
                key={key}
                dataKey={key}
                fill={i === 2 ? "url(#stripe)" : colors[i]}
                radius={[6, 6, 4, 4]}
                maxBarSize={30}
              />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
  const ring = (a, name) => (
    <article>
      <h2>{name}</h2>
      <div className="relative">
        <ResponsiveContainer width="100%" height={195}>
          <PieChart>
            <Pie
              data={a}
              dataKey="value"
              innerRadius={66}
              outerRadius={86}
              cornerRadius={4}
              paddingAngle={2}
            >
              {a.map((r, i) => (
                <Cell key={i} fill={colors[i % 8]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="center">
          {sum(a, "value")}
          <small>Total</small>
        </div>
      </div>
      <div className="legend">
        {a.map((r, i) => (
          <span key={i}>
            <em style={{ background: colors[i % 8] }} />
            {r.name} · {r.value}
          </span>
        ))}
      </div>
    </article>
  );
  const stat = (k, n, label, sub) => (
    <Link to={"/" + k} className="stat">
      <div className="row">
        <h2>{label}</h2>
        <ArrowUpRight />
      </div>
      <strong>{n}</strong>
      <p>{sub}</p>
    </Link>
  );
  const next = () =>
    doctors.length > 1 ? set((idx + 1) % doctors.length) : view("doctors", dr);
  return (
    <>
      <h1 className="greet">
        Good{" "}
        {new Date().getHours() < 12
          ? "morning"
          : new Date().getHours() < 18
            ? "afternoon"
            : "evening"}
        ,{" "}
        <span>
          {doc
            ? d.doctors.find((x) => x.id === doc).name
            : admin
              ? "Administrator"
              : "Receptionist"}
        </span>{" "}
        👋
      </h1>
      <div className="board">
        <div className="stack">
          <article className="profile">
            <div className="row">
              <h2>Doctor</h2>
              <button onClick={next} aria-label="Next doctor">
                <ChevronRight />
              </button>
            </div>
            {dr.id === 1 && dr.name === "Dr. Maya Lewis" ? (
              <img src="/doctor.jpg" />
            ) : (
              <div className="initials">
                {dr.name
                  .split(" ")
                  .slice(1)
                  .map((s) => s[0])}
              </div>
            )}
            <h2>{dr.name}</h2>
            <p>{dr.specialization} specialist</p>
            <div className="flex gap-2 justify-center mt-4">
              <button
                aria-label="Doctor details"
                onClick={() => view("doctors", dr)}
              >
                <Stethoscope />
              </button>
              <Link to="/appointments">
                <CalendarDays />
              </Link>
              <Link to="/doctors">
                <ArrowUpRight />
              </Link>
            </div>
          </article>
          {d["medical-records"]
            ? ring(
                group(d["medical-records"], "diagnosis"),
                "Patient diagnoses",
              )
            : ring(group(d.beds, "status"), "Bed occupancy")}
        </div>
        <div className="middle stack">
          <div className="stats">
            {stat(
              "patients",
              patients.length,
              "Total patients",
              patients.filter(
                (x) => x.created.slice(0, 7) === d.today.slice(0, 7),
              ).length + " registered this month",
            )}
            {stat(
              "appointments",
              today.length,
              "Appointments today",
              done + " completed today",
            )}
            {!doc &&
              stat(
                "appointments",
                pendingAppointments,
                "Pending approvals",
                "Patient requests to review",
              )}
            {stat(
              "doctors",
              d.doctors.length,
              "Total doctors",
              d.doctors.filter((x) => x.available).length + " available",
            )}
          </div>
          <div className="core">
            <div className="stack">
              <article>
                <div className="row mb-5">
                  <h2>
                    {metric === "Departments"
                      ? "Department overview"
                      : "Patient statistics"}
                  </h2>
                  <select
                    className="compact"
                    value={metric}
                    onChange={(e) => choose(e.target.value)}
                  >
                    <option>Departments</option>
                    <option>Monthly</option>
                  </select>
                </div>
                {chart(
                  metric === "Departments" ? dept : months,
                  metric === "Departments"
                    ? ["Patients", "Appointments", "Completed"]
                    : doc
                      ? ["Patients", "Appointments"]
                      : ["Patients", "Appointments", "Admissions"],
                )}
                <div className="legend">
                  {[
                    "Patients",
                    "Appointments",
                    metric === "Departments"
                      ? "Completed"
                      : doc
                        ? ""
                        : "Admissions",
                  ].map(
                    (k, i) =>
                      k && (
                        <span key={k}>
                          <em style={{ background: colors[i] }} />
                          {k}
                        </span>
                      ),
                  )}
                </div>
              </article>
              {!doc && (
                <div className="stats">
                  {stat(
                    "beds",
                    d.beds.filter((x) => x.status === "Available").length,
                    "Available beds",
                    d.beds.length + " beds total",
                  )}
                  {stat(
                    "admissions",
                    d.admissions.filter((x) => !x.discharged).length,
                    "Admitted patients",
                    "Active stays",
                  )}
                  {stat(
                    "billing",
                    money(sum(d.payments, "amount")),
                    "Total revenue",
                    "Payments received",
                  )}
                </div>
              )}
            </div>
            <article className="schedule">
              <div className="row">
                <h2>Today’s schedule</h2>
                <Link to="/appointments">
                  <ArrowUpRight />
                </Link>
              </div>
              <p>
                {new Date(d.today + "T12:00").toLocaleDateString("en-IN", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </p>
              <div className="track">
                <div
                  style={{ width: (100 * done) / (today.length || 1) + "%" }}
                />
              </div>
              <div className="row mb-4">
                <p>Completed visits</p>
                {done}/{today.length}
              </div>
              {today
                .filter((x) => x.status !== "Completed")
                .concat(upcoming.filter((x) => !today.includes(x)))
                .slice(0, 4)
                .map((a) => (
                  <button key={a.id} onClick={() => view("appointments", a)}>
                    <span className="row">
                      <b>{format("patient", a.patient)}</b>
                      <ArrowUpRight />
                    </span>
                    <p>{format("doctor", a.doctor)}</p>
                    <small>
                      {a.slot.startsWith(d.today)
                        ? a.slot.slice(11, 16)
                        : a.slot.slice(0, 16)}
                    </small>
                  </button>
                ))}
              {!upcoming.length && <p>No pending visits</p>}
            </article>
          </div>
        </div>
      </div>
      <div className="lower">
        {admin && ring(group(d.beds, "status"), "Bed occupancy")}
        {!doc && (
          <article>
            <h2>Revenue · ₹</h2>
            {chart(months, [], true)}
          </article>
        )}
        {admin && (
          <article>
            <h2>Low stock</h2>
            {grid(
              "pharmacy",
              d.pharmacy
                .filter((x) => x.stock <= 10)
                .map(({ id, name, stock }) => ({ id, name, stock })),
            )}
          </article>
        )}
      </div>
      <article>
        <h2>Recent patients</h2>
        {grid(
          "patients",
          [...patients]
            .sort((a, b) => b.created.localeCompare(a.created))
            .slice(0, 5),
        )}
      </article>
      <article className="mt-4">
        <h2>Recent activity</h2>
        {grid(
          "activity",
          [
            "appointments",
            "admissions",
            "payments",
            "audit-logs",
            "medical-records",
          ]
            .flatMap((k) =>
              (d[k] || []).map((x) => ({
                event: title(k) + " #" + x.id,
                created: x.created,
              })),
            )
            .sort((a, b) => b.created.localeCompare(a.created))
            .slice(0, 6),
        )}
      </article>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
