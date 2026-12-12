# Entity relationships

~~~mermaid
erDiagram
 departments ||--o{ doctors : employs
 doctors o|--o{ users : authenticates
 doctors ||--o{ appointments : sees
 patients ||--o{ appointments : books
 rooms ||--o{ beds : contains
 beds ||--o{ admissions : hosts
 patients ||--o{ admissions : enters
 patients ||--o{ medical_records : has
 doctors ||--o{ medical_records : authors
 medical_records ||--o{ prescriptions : supports
 prescriptions ||--o{ prescription_items : contains
 medicines ||--o{ prescription_items : specifies
 medicines ||--o{ medicine_dispensing : reduces
 patients ||--o{ medicine_dispensing : receives
 patients ||--o{ bills : owes
 bills o|--o{ medicine_dispensing : covers
 bills ||--o{ bill_items : details
 admissions o|--o| bill_items : charges
 bills ||--o{ payments : receives
 patients ||--o{ audit_logs : identifies
 users o|--o{ audit_logs : edits
~~~
