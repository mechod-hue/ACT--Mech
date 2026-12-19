# Security Specification — ACT Mechanical Engineering LMS Portal

## Data Invariants
1. Every authenticated write requires `request.auth != null && request.auth.token.email_verified == true`.
2. Users cannot escalate their own role in `/users/{userId}`; only the bootstrapped HOD (`mechod@act.edu.in`) or an existing `HOD` can assign or change privileged roles.
3. Confidential `/mentoring/{recordId}` records are readable and writable exclusively by `HOD` and `CLASS_ADVISOR`.
4. `/auditLogs/{logId}` is append-only (no update or delete) and readable only by `HOD` and `DEPT_ADMIN`.
5. Students can read only their own profile (`/users/{uid}`), their own `/students/{registerNumber}` record, and records scoped to their `linkedRegisterNumber`.
6. Every document ID path variable is validated by `isValidId()` (`^[a-zA-Z0-9_-]+$`, max length 128).
7. Every write validates timestamp integrity (`updatedAt == request.time`).

## Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/students/410122114001`.
2. Self-elevation: authenticated student creates `/users/{uid}` with `role: "HOD"`.
3. Role tampering: authenticated faculty updates `/users/{uid}` changing `role` to `"HOD"`.
4. Email spoofing: token with `email: "mechod@act.edu.in"` and `email_verified: false`.
5. Shadow field injection: creating `/users/{uid}` with unexpected `isSuperAdmin: true`.
6. ID poisoning: creating `/students/` with a 200-char ID or invalid characters (`../admin`).
7. Confidentiality breach: student or placement coordinator reading `/mentoring/MNT-001`.
8. Audit log tampering: updating or deleting an existing `/auditLogs/AUD-101` document.
9. Blanket student scraping: student issuing unconstrained `list` on `/students`.
10. Cross-role mark tampering: student updating `/marks/MRK-410122114001-ME3791`.
11. Unauthorized deletion: faculty deleting `/students/410122114001`.
12. Fake client timestamp: creating `/students/410122114099` with `updatedAt` != `request.time`.
