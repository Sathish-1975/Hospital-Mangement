-- SQLite transaction examples. Run each block against a fresh lab database.

BEGIN;
INSERT INTO admissions(patient,bed) VALUES(45,29);
SELECT status FROM beds WHERE id=29;
ROLLBACK;

BEGIN;
INSERT INTO medicine_dispensing(patient,medicine,quantity) VALUES(1,5,2);
SELECT stock FROM medicines WHERE id=5;
ROLLBACK;

BEGIN;
INSERT INTO bills(patient,total,balance) VALUES(50,600,600);
SAVEPOINT invoice;
INSERT INTO payments(bill,amount) VALUES((SELECT max(id) FROM bills WHERE patient=50),100);
UPDATE bills SET balance=balance-100 WHERE id=(SELECT max(id) FROM bills WHERE patient=50);
COMMIT;

BEGIN;
INSERT INTO bills(patient,total,balance) VALUES(50,600,600);
SAVEPOINT invoice;
INSERT INTO payments(bill,amount) VALUES((SELECT max(id) FROM bills WHERE patient=50),999999);
UPDATE bills SET balance=balance-999999 WHERE id=(SELECT max(id) FROM bills WHERE patient=50);
ROLLBACK TO invoice;
SELECT balance FROM bills WHERE id=(SELECT max(id) FROM bills WHERE patient=50);
ROLLBACK;
