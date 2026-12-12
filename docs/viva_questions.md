# Viva questions and answers

1. **What is a trigger?** A database action fired automatically by a specified event.
2. **Why use AFTER INSERT for occupancy?** The admission row exists and its bed ID is available.
3. **What does NEW contain?** The proposed or inserted row for an insert or update.
4. **What does OLD contain?** The prior row on an update or delete.
5. **Why compare discharge dates?** The release should happen only once.
6. **How is negative stock prevented?** A conditional update checks quantity and a table check enforces zero as the lower bound.
7. **What happens when the trigger raises an exception?** The statement fails and the API rolls back.
8. **What identifies the editor?** A transaction-local runtime_context row receives the verified JWT user ID.
9. **Why set the actor in a transaction?** Rollback restores the context, so one request cannot leave another editor’s identity behind.
10. **What do OLD and NEW contain in SQLite triggers?** The row values before and after the triggering change.
11. **Does SQLite support stored procedures?** No. Validated admission, booking and billing operations are implemented in backend/operations.js.
12. **How does a trigger differ from an application operation?** Triggers run automatically on table events; application operations are explicitly called by the API.
13. **Where are validation and branching implemented?** In JavaScript operations that run their database statements within a transaction.
14. **How does the backend detect a missing row?** It checks the query result’s rowCount.
15. **How are conflicting bed claims prevented?** A transaction checks availability, a partial unique index allows only one active admission, and the trigger updates occupancy.
16. **Can two patients use one bed historically?** Yes. Uniqueness applies only to active stays.
17. **Can cancelled slots be reused?** Yes. Partial unique indexes exclude them.
18. **Why check duplicates twice?** Application validation gives a clear message and unique indexes close the concurrency race.
19. **How are repeat charges avoided?** Dispensing rows reference their invoice and each stay appears in at most one bill item.
20. **Why use numeric for money?** Decimal fractions can be represented exactly.
21. **What does BEGIN do?** Opens a transaction.
22. **What does COMMIT do?** Finalizes the transaction’s changes.
23. **What does ROLLBACK do?** Discards the current transaction’s uncommitted changes.
24. **What is a savepoint?** A named position for partial rollback.
25. **How is atomicity shown?** A rejected balance update removes the earlier payment insert.
26. **How is consistency shown?** Constraints reject invalid amounts and relationships.
27. **How is isolation shown?** SQLite serializes writers, and the API starts write transactions before reading values that it will update.
28. **How is durability supported?** SQLite commits changes to the local database file using its transaction journal.
29. **Why use one database connection for the request?** All statements in a transaction must run on the same connection.
30. **How is the lab isolated?** It uses a separate SQLite file and exposes only predefined examples.
