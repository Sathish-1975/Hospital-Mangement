INSERT INTO departments(name) VALUES
('Cardiology'),('Neurology'),('Orthopedics'),('Pediatrics'),
('Dermatology'),('General Medicine'),('Emergency'),('Gynecology');

INSERT INTO doctors(name,department,specialization,available) VALUES
('Dr. Maya Lewis',1,'Cardiology',1),('Dr. Arun Rao',2,'Neurology',1),
('Dr. Leena Dev',3,'Orthopedics',1),('Dr. Sonia Shah',4,'Pediatrics',0),
('Dr. Milan Roy',5,'Dermatology',1),('Dr. Pia Singh',6,'General Medicine',1),
('Dr. Rishi Das',7,'Emergency',1),('Dr. Tara Kumar',8,'Gynecology',0),
('Dr. Alex Tan',1,'Cardiology',1),('Dr. Samir Sen',2,'Neurology',1),
('Dr. Anita Jain',3,'Orthopedics',1),('Dr. Rahul Bose',4,'Pediatrics',0),
('Dr. Reva Rao',5,'Dermatology',1),('Dr. Tina Raj',6,'General Medicine',1),
('Dr. Iqbal Ali',7,'Emergency',1);

WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<50)
INSERT INTO patients(name,birth,gender,blood,phone,address,emergency,created)
SELECT
  CASE (i-1)%10 WHEN 0 THEN 'Nisha' WHEN 1 THEN 'Rohan' WHEN 2 THEN 'Meera'
    WHEN 3 THEN 'Arjun' WHEN 4 THEN 'Kavya' WHEN 5 THEN 'Dev'
    WHEN 6 THEN 'Riya' WHEN 7 THEN 'Kabir' WHEN 8 THEN 'Anya' ELSE 'Jay' END
  ||' '||
  CASE CAST((i-1)/10 AS INTEGER) WHEN 0 THEN 'Shah' WHEN 1 THEN 'Rao'
    WHEN 2 THEN 'Sen' WHEN 3 THEN 'Kapoor' ELSE 'Patel' END,
  date('2004-01-01',printf('-%d days',i*287)),
  CASE WHEN i%2=0 THEN 'Male' ELSE 'Female' END,
  CASE i%3 WHEN 1 THEN 'A+' WHEN 2 THEN 'B+' ELSE 'O+' END,
  '90000000'||printf('%02d',i),i||' Lake Road, Pune',
  '80000000'||printf('%02d',i),
  datetime('now',printf('-%d days',(i*i*11)%160))
FROM seq;

WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<10)
INSERT INTO rooms(name,rate)
SELECT 'Room '||(100+i),500+i*100 FROM seq;

WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<30)
INSERT INTO beds(name,room)
SELECT 'Bed '||i,CAST((i-1)/3 AS INTEGER)+1 FROM seq;

WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<20)
INSERT INTO admissions(patient,bed,created,discharged)
SELECT i,i,datetime('now',printf('-%d days',i)),
  CASE WHEN i>12 THEN date('now','-1 day') END
FROM seq;

WITH RECURSIVE seq(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i<75)
INSERT INTO appointments(patient,doctor,slot,status)
SELECT 1+(i-1)%50,
  CASE (i-1)%23 WHEN 0 THEN 1 WHEN 1 THEN 2 WHEN 2 THEN 3 WHEN 3 THEN 5
    WHEN 4 THEN 6 WHEN 5 THEN 7 WHEN 6 THEN 9 WHEN 7 THEN 10
    WHEN 8 THEN 11 WHEN 9 THEN 13 WHEN 10 THEN 14 WHEN 11 THEN 15
    WHEN 12 THEN 1 WHEN 13 THEN 1 WHEN 14 THEN 1 WHEN 15 THEN 5
    WHEN 16 THEN 6 WHEN 17 THEN 6 WHEN 18 THEN 7 WHEN 19 THEN 10
    WHEN 20 THEN 2 WHEN 21 THEN 13 ELSE 14 END,
  datetime('now',printf('%+d days',
    CASE WHEN i<=8 THEN 0 WHEN i<=15 THEN 1 ELSE -((i*7%151)+1) END),
    printf('+%d hours',8+(i%10))),
  CASE WHEN i>15 OR i<=3 THEN 'Completed' ELSE 'Confirmed' END
FROM seq;

INSERT INTO medicines(name,stock,price,expiry) VALUES
('Paracetamol',3,4,date('now','+300 days')),
('Ibuprofen',6,8,date('now','+300 days')),
('Cetirizine',9,12,date('now','+300 days')),
('Metformin',12,16,date('now','+300 days')),
('Aspirin',15,20,date('now','+300 days')),
('Amoxicillin',18,24,date('now','+300 days')),
('Loratadine',21,28,date('now','+300 days')),
('Atorvastatin',24,32,date('now','+300 days')),
('Omeprazole',27,36,date('now','+300 days')),
('Salbutamol',30,40,date('now','+300 days')),
('Doxycycline',33,44,date('now','+300 days')),
('Folic acid',36,48,date('now','+300 days')),
('Vitamin D',39,52,date('now','+300 days')),
('Iron',42,56,date('now','+300 days')),
('Calcium',45,60,date('now','+300 days')),
('Zinc',48,64,date('now','+300 days')),
('B12',51,68,date('now','+300 days')),
('Magnesium',54,72,date('now','+300 days')),
('Insulin',57,76,date('now','+300 days')),
('Naproxen',60,80,date('now','+300 days')),
('Diclofenac',63,84,date('now','+300 days')),
('Losartan',66,88,date('now','+300 days')),
('Amlodipine',69,92,date('now','+300 days')),
('Prednisone',72,96,date('now','+300 days')),
('Hydrocortisone',75,100,date('now','+300 days')),
('Azithromycin',78,104,date('now','+300 days')),
('ORS',81,108,date('now','+300 days')),
('Antacid',84,112,date('now','+300 days')),
('Pantoprazole',87,116,date('now','+300 days')),
('Levothyroxine',90,120,date('now','+300 days'));

INSERT INTO medical_records(patient,doctor,symptoms,diagnosis,treatment,notes,followup)
SELECT patient,doctor,'Fatigue',
  CASE id%5 WHEN 1 THEN 'Allergy' WHEN 2 THEN 'Anemia' WHEN 4 THEN 'Flu' ELSE 'Migraine' END,
  'Review','Routine visit',date('now','+14 days')
FROM appointments WHERE id BETWEEN 16 AND 45;
INSERT INTO prescriptions(record) SELECT id FROM medical_records;
INSERT INTO prescription_items(prescription,medicine,dosage)
SELECT id,id,'See demo chart' FROM prescriptions;
