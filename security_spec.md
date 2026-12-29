# Cantoon Firestore Security Specification

## Phase 1: Collection Inventory & Master Source of Truth
Master Source of Truth: `/users/{userId}` where `data.ownerId == request.auth.uid`.
No admin role exists in the current app; all data is strictly owner-isolated.

| Collection Path | Entity | Purpose |
| --- | --- | --- |
| `/users/{userId}` | `UserProfile` | Non-PII preferences, goal, streak, editor settings |
| `/users/{userId}/private/{docId}` | `UserPrivateInfo` | Isolated PII (`email`), restricted to `docId == 'info'` |
| `/users/{userId}/concepts/{conceptId}` | `ConceptProgress` | Per-concept mastery state & review schedule |
| `/users/{userId}/lessons/{lessonId}` | `LessonProgress` | Per-lesson completion & step progress |
| `/users/{userId}/projects/{projectDocId}` | `ProjectMilestone` | Saved milestone code & verification flags |
| `/users/{userId}/xpLedger/{entryId}` | `XpLedgerEntry` | Append-only auditable XP ledger entries |
| `/users/{userId}/dailyMinutes/{dateKey}` | `DailyMinutes` | Daily active practice minutes |
| `/users/{userId}/unitSkips/{unitId}` | `UnitSkip` | Unit skip check records |
| `/users/{userId}/events/{eventId}` | `LearningEvent` | Append-only learning history events |

## Data Invariants
1. **Default Deny**: Any unmatched path (including `/test/connection`) denies all reads and writes.
2. **Owner Isolation**: Users may only read or write inside `/users/{request.auth.uid}` and subcollections where the parent `/users/{userId}` document exists and has `ownerId == request.auth.uid`.
3. **PII Isolation**: Email is never stored on `/users/{userId}`. It lives exclusively in `/users/{userId}/private/info` and `list` is explicitly denied.
4. **Verified Writes**: All standard writes require `request.auth.token.email_verified == true`.
5. **Strict Keys & No Ghost Fields**: Every `create` checks `hasAll` and `hasOnly`. Every `update` validates the full schema via `isValid[Entity]()` and restricts mutable keys via `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
6. **Immutable Ownership & Timestamps**: `ownerId`, entity IDs, and `createdAt` cannot change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **Append-Only History**: `xpLedger` and `events` forbid `update` entirely.
8. **Secure Queries**: Every `allow list` verifies `resource.data.ownerId == request.auth.uid` on the server.
9. **Path Hardening**: All document IDs enforce `^[a-zA-Z0-9_\-]+$` and `size() <= 128`.

## Phase 0: The "Dirty Dozen" Adversarial Payloads
1. **Cross-user profile read**: Authenticated as `userB`, `get /users/userA` -> `PERMISSION_DENIED`.
2. **Cross-user PII peek**: Authenticated as `userB`, `get /users/userA/private/info` -> `PERMISSION_DENIED`.
3. **Unverified email write (Email Spoofing)**: Authenticated with `email_verified: false`, `set /users/userA` -> `PERMISSION_DENIED`.
4. **Identity spoofing on create**: Authenticated as `userA`, create `/users/userA/concepts/var` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow / ghost field injection**: Authenticated as `userA`, create `/users/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Ghost field on update**: Authenticated as `userA`, update `/users/userA` adding `role: "superadmin"` -> `PERMISSION_DENIED`.
7. **Orphaned subcollection write**: Authenticated as `userA` before `/users/userA` exists, create `/users/userA/lessons/py-u1-l1` -> `PERMISSION_DENIED`.
8. **Tampering with XP ledger**: Authenticated as `userA`, `update /users/userA/xpLedger/xp-1` setting `amount: 500` -> `PERMISSION_DENIED`.
9. **Oversized XP amount / invalid type**: Authenticated as `userA`, create `/users/userA/xpLedger/xp-big` with `amount: 99999` -> `PERMISSION_DENIED`.
10. **Client-forged timestamp**: Authenticated as `userA`, create `/users/userA/events/ev-1` with `createdAt` != `request.time` -> `PERMISSION_DENIED`.
11. **Path ID poisoning**: Authenticated as `userA`, create `/users/userA/concepts/<150-char-junk>` -> `PERMISSION_DENIED`.
12. **Blanket list scraping**: Authenticated as `userB`, `list /users/userA/projects` without owner match -> `PERMISSION_DENIED`.

## Phase 5: Red Team Audit Summary
- **Identity Spoofing**: Closed via `ownerId == request.auth.uid` on create and `incoming().ownerId == existing().ownerId` on update.
- **Shadow Update / Ghost Fields**: Closed via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` + `isValid[Entity](incoming())` on update.
- **Email Spoofing**: Closed via `isVerifiedUser()` checking `request.auth.token.email_verified == true`.
- **PII Blanket Read**: Closed by isolating `email` in `/users/{userId}/private/info` with `isOwner(userId)` on `get` and `allow list: if false`.
- **Query Trust**: Closed by evaluating `resource.data.ownerId == request.auth.uid` on every `allow list`.
- **Value Poisoning**: Closed by wrapping every `update` with `isValid[Entity](incoming())` enforcing strict types, enums, numeric bounds, and string `.size()` limits.
