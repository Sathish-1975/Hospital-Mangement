-- SQLite does not provide stored procedures. Validated application operations
-- are implemented in backend/operations.js and run within a database transaction.

-- Admission: active-patient and available-bed checks precede this insert.
INSERT INTO admissions(patient,bed) VALUES(45,29);

-- Discharge: the release_bed trigger reacts to this state transition.
UPDATE admissions SET discharged=date('now') WHERE id=1 AND discharged IS NULL;

-- Booking: application validation plus partial unique indexes protects slots.
INSERT INTO appointments(patient,doctor,slot) VALUES(42,1,datetime('now','+90 days'));

-- Billing: backend/operations.js calculates outstanding medicine and room charges.
