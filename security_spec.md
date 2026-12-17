# Security Specification — Gold Desk by Mining Zimbabwe

## 1. Data Invariants
1. **Admin-Only Flyer Writes**: Only verified admin (`nyashasungiso@gmail.com` with `email_verified == true` or an entry in `/admins/{uid}`) may create, update, or delete documents in `/flyers/{flyerId}`.
2. **Verified Read Access on Published Flyers**: Only signed-in users with `email_verified == true` may read or list published flyers (`resource.data.published == true`).
3. **Immutable Ownership & Timestamps**: `createdAt`, `date`, `uid`, and `ownerId` cannot be altered after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **No Self-Assigned Admin Roles**: Standard users cannot write to `/admins/{uid}` or inject a `role` or `isAdmin` shadow field on `/users/{userId}`.
5. **Owner-Scoped Personal Alerts**: Alert documents under `/users/{userId}/alerts/{alertId}` require an existing parent `/users/{userId}` document and `ownerId == request.auth.uid`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Unverified email spoofing `nyashasungiso@gmail.com` (`email_verified: false`) writing `/flyers/2026-12-17`. -> **DENIED**
2. Non-admin verified user creating `/flyers/2026-12-17`. -> **DENIED**
3. Non-admin verified user deleting `/flyers/2026-12-17`. -> **DENIED**
4. Non-admin verified user listing unpublished `/flyers` (`published: false`). -> **DENIED**
5. Admin flyer write with ghost field `{ isVerified: true }` (Shadow Update). -> **DENIED**
6. Admin flyer write with empty `items: []` or oversized `items.size() > 25`. -> **DENIED**
7. Flyer write with mismatched `date` vs `flyerId` or 1.5KB junk `flyerId`. -> **DENIED**
8. User creating `/users/{otherUid}` with spoofed `uid`. -> **DENIED**
9. User updating `/users/{uid}` with ghost `role: "admin"` field. -> **DENIED**
10. User creating `/admins/{uid}` to escalate privileges. -> **DENIED**
11. User reading `/users/{otherUid}/alerts/{alertId}` or listing alerts for another UID. -> **DENIED**
12. Flyer or Alert write forging backdated `createdAt` != `request.time`. -> **DENIED**
