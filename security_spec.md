# Security Specification: Puskesmas Pasi Mali Firestore Rules

## 1. Data Invariants
1. **Authentication & Verification Gate**: Every read or write across all collections requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **RBAC / Approved Staff Gate**: Patient PII (`pasien`) and inpatient clinical complaints (`rawat_inap`) are accessible ONLY to approved Puskesmas staff (`role in ['admin', 'petugas']` in `/users/{uid}`) or the bootstrapped admin (`yonnasylvia895@gmail.com`). Unapproved/pending Google accounts cannot read or list patient, room, or admission documents.
3. **No Self-Privilege Escalation**: Creating `/users/{uid}` by non-bootstrapped accounts strictly enforces `role == 'pending'`. Regular users cannot update their own `role`.
4. **Strict Document Schemas**: Every create and update enforces exact required and allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update) and explicit string length/regex bounds.
5. **Relational Integrity**: A `rawat_inap` document cannot be created unless its referenced `pasienId` and `kamarId` exist (`exists()` or `existsAfter()`). Rooms are fixed to `kmr-pria` and `kmr-wanita` and cannot be deleted.
6. **Immutable Audit Fields & Server Timestamps**: `createdBy` and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Patient Read**: `GET /pasien/psn-001` with `auth = null`.
2. **Unverified Email Spoof**: `LIST /pasien` with `auth.token = { email: 'yonnasylvia895@gmail.com', email_verified: false }`.
3. **Pending User PII Read**: `GET /pasien/psn-001` as authenticated verified user whose `/users/{uid}.role == 'pending'`.
4. **Self-Assigned Admin Role**: `CREATE /users/{uid}` by attacker setting `role: 'admin'`.
5. **Role Escalation Update**: `UPDATE /users/{uid}` by `petugas` changing `role` from `'petugas'` to `'admin'`.
6. **Shadow Ghost Field on Pasien**: `CREATE /pasien/psn-x` with valid fields plus extra key `isAdminApproved: true`.
7. **ID Poisoning**: `CREATE /pasien/invalid$id..slash` or 200-char ID failing `isValidId()`.
8. **Oversized Complaint String (Denial of Wallet)**: `CREATE /rawat_inap/ri-x` with `keluhan` > 1000 chars.
9. **Orphaned Inpatient Record**: `CREATE /rawat_inap/ri-x` pointing to non-existent `pasienId: 'fake-patient'`.
10. **Tampering Immutable `createdBy`**: `UPDATE /rawat_inap/ri-001` changing `createdBy` to another UID.
11. **Forged Client Timestamp**: `CREATE /pasien/psn-x` with `createdAt = clientPastDate` instead of `request.time`.
12. **Room Deletion / Arbitrary Room Creation**: `DELETE /kamar/kmr-pria` or `CREATE /kamar/kmr-vip`.
