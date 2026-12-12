# Relational design

The application uses Node.js's built-in SQLite support. The main database and demonstration lab are separate SQLite files, configured by DATABASE_FILE and LAB_DATABASE_FILE. Foreign-key enforcement is enabled for each connection. Setup applies [schema.sql](../database/schema.sql), [triggers.sql](../database/triggers.sql) and [seed.sql](../database/seed.sql) to both files.

Tables use integer primary keys and creation timestamps. Foreign keys preserve parent rows. Partial unique indexes allow historical admissions and cancelled appointments while preventing overlapping active beds, patients and time slots. Admission and bill statuses are generated columns. SQLite does not provide stored procedures; admission, discharge, appointment booking and billing rules live in [operations.js](../backend/operations.js) and run in a transaction.

The backend uses BEGIN IMMEDIATE for writes. This obtains SQLite's writer lock before checking values, while unique indexes and CHECK constraints remain the final safeguards. Database writes use bound parameters; the lab exposes only predefined operations and executes examples against its isolated file.

## Important constraints

~~~sql
CREATE UNIQUE INDEX doctor_slot ON appointments(doctor,slot)
WHERE status!='Cancelled';
CREATE UNIQUE INDEX patient_slot ON appointments(patient,slot)
WHERE status!='Cancelled';
CREATE UNIQUE INDEX one_bed ON admissions(bed) WHERE discharged IS NULL;
CREATE UNIQUE INDEX one_patient ON admissions(patient) WHERE discharged IS NULL;
~~~

Money fields use SQLite NUMERIC affinity. Demo values are stored as integers; production financial calculations should use integer minor units or a decimal library.
