# MaggoCity Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: User email addresses and private preferences reside strictly in `/users/{userId}` and are readable/writable only by `request.auth.uid == userId` or verified admin (`tamankuliner.islamicity@gmail.com`). Public gamification data lives separately in `/leaderboard/{userId}` with zero PII fields.
2. **Ownership Integrity**: Every user-created document (`wasteReports`, `redemptions`, `transactions`, `notifications`, `maggotBatches`, `siklusKitaLogs`) must enforce `incoming().ownerId == request.auth.uid` on creation and immutability of `ownerId` and `createdAt` on update.
3. **Temporal Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time`.
4. **Strict Schema Enforcement**: Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on creation and `affectedKeys().hasOnly(...)` on action-scoped updates, blocking shadow fields.
5. **Terminal State Locking**: Once a `DigitalTransaction` reaches `status == 'Lunas'` or a `WasteReport` reaches `status == 'Diproses di Hub BSF'` or a `RewardRedemption` reaches `status == 'Ditukar'`, non-admin clients cannot mutate those records.
6. **Path ID Hardening**: All document IDs are validated against `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
7. **Secure List Queries**: No blanket `allow list: if isSignedIn();`. Every `allow list` validates `resource.data.ownerId == request.auth.uid`, explicit public flags (`resource.data.isPublic == true` / `resource.data.isSharedHub == true` / `resource.data.isSharedSync == true`), or `isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile**: Creating `/users/u1` with extra `isAdmin: true` -> Rejected by `hasOnly(...)`.
2. **Spoofed Owner on WasteReport**: User A creating `/wasteReports/r1` with `ownerId: "userB"` -> Rejected by `incoming().ownerId == request.auth.uid`.
3. **Unverified Email Admin Spoof**: Token claiming `email: "tamankuliner.islamicity@gmail.com"` with `email_verified: false` -> Rejected by `email_verified == true`.
4. **Oversized ID Poisoning**: Creating `/maggotBatches/<1500-char-id>` -> Rejected by `isValidId()`.
5. **Oversized String DoW**: Creating `/wasteReports/r2` with 20KB `zoneAddress` -> Rejected by `size() <= 140`.
6. **Negative Weight Manipulation**: Creating `/wasteReports/r3` with `weightKg: -50` -> Rejected by `weightKg > 0 && weightKg <= 10000`.
7. **Mutating Terminal Transaction**: Updating `/transactions/tx1` where `existing().status == 'Lunas'` -> Rejected by terminal lock.
8. **Mutating Immutable createdAt**: Updating `/maggotBatches/b1` with a different `createdAt` -> Rejected by `incoming().createdAt == existing().createdAt`.
9. **Client Timestamp Forgery**: Creating `/notifications/n1` with `createdAt: "2020-01-01"` instead of server timestamp -> Rejected by `incoming().createdAt == request.time`.
10. **PII Scraping List**: Non-admin running `collection('users')` list query -> Rejected by `allow list: if isAdmin();`.
11. **Array Type Poisoning on Badges**: Creating `/leaderboard/u1` with `badges: [12345]` or >10 items -> Rejected by `badges.size() <= 10` and element string check.
12. **Ghost Status Step on Pickup**: Updating `/wasteReports/r1` with an invalid status enum `'Hacked'` -> Rejected by `isValidWasteReport()`.
