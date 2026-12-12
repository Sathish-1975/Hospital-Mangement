function addColumn(db, table, column, definition) {
  const columns = db.query(`PRAGMA table_info(${table})`).rows;
  if (!columns.some((entry) => entry.name === column))
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

export function migrateDatabase(db) {
  const q = (sql, values) => db.query(sql, values);
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  );
  const current =
    q("select coalesce(max(version),0) as version from schema_migrations")
      .rows[0].version || 0;
  if (current >= 1) return;

  db.exec("BEGIN IMMEDIATE");
  try {
    addColumn(db, "appointments", "reason", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "appointments", "symptoms", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "appointments", "notes", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "appointments", "rejection_reason", "TEXT");
    addColumn(db, "appointments", "updated", "TEXT");
    addColumn(db, "runtime_context", "actor_type", "TEXT");
    addColumn(db, "runtime_context", "actor_ref", "INTEGER");
    q("update appointments set updated=created where updated is null");

    db.exec(`
      CREATE TABLE IF NOT EXISTS patient_accounts(
        id INTEGER PRIMARY KEY,
        patient_id INTEGER NOT NULL UNIQUE REFERENCES patients(id),
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'Patient' CHECK(role='Patient'),
        created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS appointment_audit_logs(
        id INTEGER PRIMARY KEY,
        appointment_id INTEGER NOT NULL REFERENCES appointments(id),
        actor_role TEXT,
        actor_id INTEGER,
        action TEXT NOT NULL,
        old_status TEXT,
        new_status TEXT,
        details TEXT,
        created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS appointment_audit_history
        ON appointment_audit_logs(appointment_id,created);
      CREATE UNIQUE INDEX IF NOT EXISTS doctor_slot
        ON appointments(doctor,slot) WHERE status!='Cancelled';
      CREATE UNIQUE INDEX IF NOT EXISTS patient_slot
        ON appointments(patient,slot) WHERE status!='Cancelled';
      CREATE UNIQUE INDEX IF NOT EXISTS doctor_slot_normalized
        ON appointments(doctor,replace(substr(slot,1,16),'T',' '))
        WHERE status!='Cancelled';
      CREATE UNIQUE INDEX IF NOT EXISTS patient_slot_normalized
        ON appointments(patient,replace(substr(slot,1,16),'T',' '))
        WHERE status!='Cancelled';

      CREATE TRIGGER IF NOT EXISTS appointment_validate_insert
      BEFORE INSERT ON appointments
      BEGIN
        SELECT CASE WHEN NOT EXISTS(
          SELECT 1 FROM doctors WHERE id=NEW.doctor AND available=1
        ) THEN RAISE(ABORT,'Doctor unavailable') END;
        SELECT CASE WHEN datetime(NEW.slot)<=datetime('now','localtime')
          THEN RAISE(ABORT,'Appointment must be in the future') END;
        SELECT CASE WHEN NOT EXISTS(
          SELECT 1 FROM patients WHERE id=NEW.patient AND archived=0
        ) THEN RAISE(ABORT,'Patient inactive') END;
      END;

      CREATE TRIGGER IF NOT EXISTS appointment_validate_reschedule
      BEFORE UPDATE OF doctor,slot ON appointments
      WHEN NEW.doctor IS NOT OLD.doctor OR NEW.slot IS NOT OLD.slot
      BEGIN
        SELECT CASE WHEN NOT EXISTS(
          SELECT 1 FROM doctors WHERE id=NEW.doctor AND available=1
        ) THEN RAISE(ABORT,'Doctor unavailable') END;
        SELECT CASE WHEN datetime(NEW.slot)<=datetime('now','localtime')
          THEN RAISE(ABORT,'Appointment must be in the future') END;
        SELECT CASE WHEN NOT EXISTS(
          SELECT 1 FROM patients WHERE id=NEW.patient AND archived=0
        ) THEN RAISE(ABORT,'Patient inactive') END;
      END;

      CREATE TRIGGER IF NOT EXISTS appointment_audit_insert
      AFTER INSERT ON appointments
      BEGIN
        INSERT INTO appointment_audit_logs(
          appointment_id,actor_role,actor_id,action,new_status,details
        ) VALUES(
          NEW.id,
          (SELECT actor_type FROM runtime_context WHERE id=1),
          (SELECT actor_ref FROM runtime_context WHERE id=1),
          'BOOKED',NEW.status,NEW.reason
        );
      END;

      CREATE TRIGGER IF NOT EXISTS appointment_audit_update
      AFTER UPDATE ON appointments
      WHEN OLD.status IS NOT NEW.status OR OLD.slot IS NOT NEW.slot
        OR OLD.reason IS NOT NEW.reason
        OR OLD.rejection_reason IS NOT NEW.rejection_reason
      BEGIN
        INSERT INTO appointment_audit_logs(
          appointment_id,actor_role,actor_id,action,old_status,new_status,details
        ) VALUES(
          NEW.id,
          (SELECT actor_type FROM runtime_context WHERE id=1),
          (SELECT actor_ref FROM runtime_context WHERE id=1),
          CASE
            WHEN OLD.status IS NOT NEW.status AND NEW.status='Confirmed' THEN 'APPROVED'
            WHEN OLD.status IS NOT NEW.status AND NEW.status='Cancelled'
              AND NEW.rejection_reason IS NOT NULL THEN 'REJECTED'
            WHEN OLD.status IS NOT NEW.status AND NEW.status='Cancelled' THEN 'CANCELLED'
            WHEN OLD.slot IS NOT NEW.slot THEN 'RESCHEDULED'
            ELSE 'UPDATED'
          END,
          OLD.status,NEW.status,
          coalesce(NEW.rejection_reason,NEW.reason,'')
        );
      END;
    `);
    q("insert into schema_migrations(version) values(1)");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
