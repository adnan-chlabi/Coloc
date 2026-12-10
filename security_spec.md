# Security Specification — La Coloc Court

## 1. Data Invariants
1. A user preference document under `/users/{userId}` can only be read or written by the authenticated user with `uid == userId`.
2. An invite code under `/invites/{inviteCode}` can be read only via exact `get` (never `list`) by a verified signed-in user, and created/deleted only by the coloc `ownerId`.
3. A coloc document under `/colocs/{colocId}` can only be read (`get`/`list`) by users whose `request.auth.uid` is in `memberUids`.
4. All subcollections (`/members`, `/chores`, `/expenses`, `/cases`, `/penalties`) require parent coloc membership (`request.auth.uid in get(/databases/$(database)/documents/colocs/$(colocId)).data.memberUids`).
5. Every created document enforces `createdBy == request.auth.uid` (or `ownerId == request.auth.uid`), strict key whitelisting (`hasAll` + `hasOnly`), string length bounds, numeric bounds, array size bounds (`<= 20`), and server-enforced `request.time` timestamps.
6. Closed court cases (`status == 'closed'`) and completed penalties (`status == 'completed'`) are locked against further updates.

## 2. The Dirty Dozen Adversarial Payloads
1. **Unauthenticated read/write**: Request without `request.auth` to `/colocs/{colocId}` -> `PERMISSION_DENIED`.
2. **Unverified email spoofing**: Authenticated user with `email_verified: false` attempting write -> `PERMISSION_DENIED`.
3. **List scraping on invites**: `list` query on `/invites` -> `PERMISSION_DENIED`.
4. **Shadow field injection**: Creating a `CourtCase` with extra field `isRigged: true` -> `PERMISSION_DENIED` (`hasOnly` check).
5. **Identity spoofing on creation**: Creating a `Chore` with `createdBy: 'other-uid'` -> `PERMISSION_DENIED`.
6. **Immutable field tampering**: Updating `ownerId` or `createdAt` on `/colocs/{colocId}` -> `PERMISSION_DENIED`.
7. **Timestamp spoofing**: Creating an `Expense` with fake client `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. **ID poisoning**: Document ID exceeding 128 chars or containing invalid characters (`../bad`) -> `PERMISSION_DENIED` (`isValidId`).
9. **Denial of wallet photo blob**: Chore `proofPhoto` exceeding 150,000 chars -> `PERMISSION_DENIED`.
10. **Negative or astronomical expense**: Expense `amount <= 0` or `> 100000` -> `PERMISSION_DENIED`.
11. **Terminal state bypass**: Modifying `votes` or `verdict` on a `CourtCase` whose `status == 'closed'` -> `PERMISSION_DENIED`.
12. **Non-member subcollection access**: Authenticated user not in `coloc.memberUids` reading `/colocs/{colocId}/cases/{caseId}` -> `PERMISSION_DENIED`.
