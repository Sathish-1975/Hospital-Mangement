# Nexora Medical · Advanced Database Management Systems

## Abstract and problem

Hospital staff share scarce beds, appointment slots and medicine stock. Conflicting updates can leave those resources inconsistent. This project demonstrates relational constraints, SQLite triggers, application-level transaction operations, access control and rollback using fictional data.

## Objectives and architecture

The objectives are to centralize admission and billing rules, automate dependent writes, enforce staff access and make rollback observable. A Vite React client renders data from authenticated Express responses. The server verifies JWTs, limits fields by operation and uses Node.js's built-in SQLite support. Main data and lab demonstrations use separate database files.

~~~mermaid
flowchart LR
 Staff -->|Sign in| React
 React -->|Credentials or JWT and request| Express
 Express -->|Role and field checks| Service
 Service -->|Transaction and parameterized SQL| SQLite
 SQLite -->|Trigger writes and constraints| SQLite
 SQLite -->|Rows or violation| Service
 Service -->|Commit or rollback result| React
 React -->|Chart or receipt| Staff
~~~

## Modules

Registration links demographics to visits, admissions and chart history by patient ID. The department directory groups doctors and counts distinct scheduled patients. Appointments reserve a timestamp for one doctor and patient. Wards track room rates, maintenance and occupancy. Charts connect diagnoses with prescriptions. Dispensing records drive inventory and invoicing. Payments reduce outstanding balances. The dashboard groups authorized rows by month, department and status. The lab runs fixed examples against a separate fictional database.

## Triggers and constraints

SQLite triggers keep bed occupancy and medicine stock synchronized with the source event. A failed trigger aborts its statement; the API rolls back the surrounding transaction. The audit trigger reads the current actor from runtime_context, which is set and cleared within each request transaction.

~~~sql
CREATE TRIGGER occupy AFTER INSERT ON admissions WHEN NEW.discharged IS NULL
BEGIN
 UPDATE beds SET status='Occupied' WHERE id=NEW.bed AND status='Available';
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'Bed unavailable') END;
END;

CREATE TRIGGER reduce_stock AFTER INSERT ON medicine_dispensing
BEGIN
 UPDATE medicines SET stock=stock-NEW.quantity
 WHERE id=NEW.medicine AND stock>=NEW.quantity AND expiry>=date('now');
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'Insufficient or expired stock') END;
END;
~~~

Partial unique indexes prevent multiple active admissions for one bed or patient and duplicate non-cancelled appointment slots. Generated columns derive admission and invoice status from current values.

## Application operations

SQLite does not support stored procedures. Admission, discharge, booking and billing are validated in backend/operations.js. Each operation participates in the API's transaction. Billing gathers outstanding dispensing rows and one unbilled discharged stay, records line items, then associates the dispensing rows with the invoice.

## Transactions and ACID

The API begins write requests with BEGIN IMMEDIATE. This serializes writers before they read and change shared values. A CHECK constraint prevents balances below zero or above the invoice total. Savepoints demonstrate partial recovery: a rejected overpayment removes the payment and the lab invoice, while a successful payment is committed only to the isolated lab database. SQLite persists committed data in the local database file and its transaction journal.

## Verification

Run npm run setup to create both databases, npm start to serve the app, and npm test against a disposable seeded instance. The integration checks cover authentication roles, lab rollback, concurrent slot booking, admission and discharge, stock reduction, billing and rejected overpayment.

## Conclusion and extensions

The database exercises show how constraints, triggers and transactions keep dependent updates synchronized on a lightweight local database. Further work could add shift calendars, price snapshots at service time, paginated reports and independently provisioned staff accounts. This project has no clinical validation or production security certification.
