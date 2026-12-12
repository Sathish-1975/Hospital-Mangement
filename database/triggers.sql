CREATE TRIGGER occupy AFTER INSERT ON admissions WHEN NEW.discharged IS NULL
BEGIN
 UPDATE beds SET status='Occupied' WHERE id=NEW.bed AND status='Available';
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'Bed unavailable') END;
END;

CREATE TRIGGER release_bed AFTER UPDATE ON admissions WHEN OLD.discharged IS NULL AND NEW.discharged IS NOT NULL
BEGIN
 UPDATE beds SET status='Available' WHERE id=NEW.bed;
END;

CREATE TRIGGER reduce_stock AFTER INSERT ON medicine_dispensing
BEGIN
 UPDATE medicines SET stock=stock-NEW.quantity WHERE id=NEW.medicine AND stock>=NEW.quantity AND expiry>=date('now');
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'Insufficient or expired stock') END;
END;

CREATE TRIGGER audit_patient AFTER UPDATE ON patients
WHEN OLD.name IS NOT NEW.name OR OLD.birth IS NOT NEW.birth OR OLD.gender IS NOT NEW.gender OR OLD.blood IS NOT NEW.blood OR OLD.phone IS NOT NEW.phone OR OLD.address IS NOT NEW.address OR OLD.emergency IS NOT NEW.emergency OR OLD.archived IS NOT NEW.archived
BEGIN
 INSERT INTO audit_logs(patient,operation,actor) VALUES(NEW.id,'UPDATE',(SELECT actor FROM runtime_context WHERE id=1));
END;
