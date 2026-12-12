# Nexora Medical

An academic hospital-management demo for fictional data. It includes role-based access, patient and hospital operations, billing workflows, and a database lab. Use it only with fictional data on a private computer. Demo passwords are visible in the interface, and billing is simulated; no real payments are processed.

## Implemented so far

- **Patient management:** demographics, archive status, medical records, prescriptions, and audit history.
- **Hospital operations:** doctor and department directory, appointment booking, rooms, beds, admissions, and discharge.
- **Pharmacy and billing:** medicine inventory, dispensing, invoice generation, payment recording, and printable invoice details.
- **Role-based access:** administrator, doctor, and receptionist views backed by JWT authentication and bcrypt password hashes.
- **Patient portal:** patient registration and login, private profile and dashboard, appointment booking, appointment status tracking, cancellation, and rescheduling.
- **Appointment workflow:** patient requests start Pending; administrators and receptionists can approve, reject with a reason, or reschedule; assigned doctors can complete confirmed appointments.
- **Dashboard:** operational data and summaries for the signed-in role.
- **ADBMS Lab:** trigger demonstrations, validated operations, appointment audit logging, duplicate-booking prevention, and commit/rollback examples.
- **Local persistence:** the main application and isolated lab use separate SQLite database files. No PostgreSQL server or Docker installation is required.

SQLite does not support stored procedures. Admission, discharge, appointment booking, and billing rules are implemented as validated backend operations and run in transactions. Appointment changes also write trigger-generated audit history.

## Technology and project layout

- **Frontend:** React, TypeScript, Vite, and Tailwind CSS.
- **Backend:** Express, JWT, bcrypt, and Node.js built-in SQLite support.
- **Database:** `database/nexora.sqlite` for application data and `database/lab.sqlite` for lab examples. Both files are generated locally and excluded from version control.
- **Database scripts:** schema, triggers, seed data, and transaction examples are in `database/`.
- **Documentation:** design notes, ER diagram, project report, and viva questions are in `docs/`.

## Windows installation and first run

1. Install Node.js 22.15 or newer with npm. SQLite is included with Node.js. Open PowerShell in the project folder.
2. Create local configuration and generate a JWT secret:

~~~powershell
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
notepad .env
~~~

Paste the generated value after `JWT_SECRET=` in `.env` and save it. Keep `.env` private; it is not committed.

3. Install dependencies, initialize both databases, build the frontend, and start the app. Use `npm.cmd` if PowerShell blocks `npm.ps1`.

~~~powershell
npm.cmd ci
npm.cmd run setup
npm.cmd run build
npm.cmd start
~~~

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in Chrome or Edge. Run `npm.cmd run setup` only once for a database file; it creates the schema, triggers, fictional fixtures, and demo accounts. To restart an initialized app, run `npm.cmd start`. Rebuild after frontend changes. Stop the server with Ctrl+C in the terminal running it.

The default database paths can be changed with `DATABASE_FILE` and `LAB_DATABASE_FILE` in `.env`. The parent directories must already exist. On startup, the server applies safe, additive SQLite migrations to both initialized database files. Do not rerun setup for an existing database; migration preserves existing records, and the lab file remains isolated.

## Demo logins

Choose the matching role tab. All accounts use the demo password `Nexora@123`.

| Account | Access |
|---|---|
| `administrator@nexora.test` | All modules and the ADBMS Lab |
| `doctor@nexora.test` | Assigned patient charts, visits and prescriptions, doctor and department directory |
| `receptionist@nexora.test` | Registration, admission, appointments, simulated billing and operational lookup |
| Patient | Choose the **Patient** tab and register with your own email and password |

These are shared demonstration credentials, not production accounts.

## Using the application

Use the top-left menu to open modules. Select a table row to view details and available actions.

1. Register or select a patient.
2. Book an appointment with an available doctor.
3. Record treatment before adding a prescription.
4. Dispense medicine from a pharmacy row; dispensing updates stock.
5. Discharge an active admission before invoicing.
6. Generate a bill from consultation and treatment fees, outstanding dispensed medicines, and one discharged stay. Print it from the invoice details.

Appointments use unzoned local date/time values. Refresh to see updates made in another session.

### Patient registration and appointment booking

1. Select **Patient** on the login screen, then choose **Create a patient account**. Registration creates a new patient record linked only to that account; existing records are never linked by matching contact details or names.
2. Sign in and open **Book appointment**. Choose a department, available doctor, future date and available 30-minute slot, then enter the reason and optional symptoms or notes.
3. Confirm the request. It appears as **Pending** under **My appointments** until an administrator or receptionist approves it. The patient dashboard and appointment list show status updates, rejection reasons, medical records, prescriptions, and bills for the signed-in patient only.
4. Administrators and receptionists use **Appointments** to view requests, approve, reject with a reason, or reschedule. Approved appointments appear in the assigned doctor's schedule. The assigned doctor can complete a confirmed visit and record diagnosis, treatment, and prescriptions.
5. Patients can cancel or request a new slot for eligible upcoming appointments. Rescheduled requests return to Pending for staff approval. Active bookings are protected by SQLite unique indexes and transactional checks.

Patient routes are `/patient/register`, `/patient/dashboard`, `/patient/book-appointment`, `/patient/appointments`, and `/patient/profile`. Registration and patient API routes do not accept a patient ID from the browser as an identity source; the server resolves the linked patient from the signed-in account.

## ADBMS Lab

Sign in as administrator and open **ADBMS Lab**. Choose a trigger or validated operation and compare its before/after result. Appointment examples demonstrate trigger-generated audit logs, a committed booking, and a duplicate booking rejected by a unique index and rolled back. Payment transaction examples demonstrate commit and overpayment rollback.

The lab has its own SQLite file. Successful transaction examples persist in that lab database; other demonstrations roll back after capturing results. SQL examples and additional discussion are in `database/` and `docs/`.

## Build and verification

~~~powershell
npm.cmd run build
~~~

The automated integration suite creates temporary seeded SQLite files and removes them when finished; it does not modify the configured application databases:

~~~powershell
npm.cmd test
~~~

The suite covers registration, login, patient privacy, duplicate and concurrent bookings, approval, rejection and released slots, cancellation, patient/staff rescheduling, doctor completion and chart entry, audit logs, SQLite persistence, and staff access. To exercise the existing desktop, tablet, and mobile UI checks, run `npx.cmd playwright install chromium`, then run `npm.cmd run ui` against port 3000. The UI script saves `login.png` and `dash.png` locally; `CHROME_PATH` can select an installed Chromium browser.

## Limitations

- This is an academic demonstration, not a clinical system. Do not use real patient information.
- Demo passwords are intentionally shared and visible. Change authentication and account provisioning before any real deployment.
- Billing is simulated; the app does not process payments.
- SQLite is suitable for this lightweight local demo. The app does not implement PostgreSQL stored procedures or a multi-server database deployment.

## Attribution

The portrait is a stock illustration of a fictional doctor, from [Pexels](https://www.pexels.com/photo/5215024/). The interface reference was supplied by the project author, Nexora Medical by One Week Wonders. No affiliation is implied.
