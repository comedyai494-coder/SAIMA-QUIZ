# Security Specification — [SAIMA] Quiz

## 1. Data Invariants
1. **Identity Integrity**: Every document at `/users/{uid}` has `uid == request.auth.uid` and can only be created or read by that verified owner or an admin (`comedyai494@gmail.com` with `email_verified == true`, or listed in `/admins/{uid}`).
2. **PII Isolation**: `/users/{uid}` contains `email` and `photoURL` and is never listable or readable by other participants. Public countdown and winner showcase read only the non-PII `/settings/config` document.
3. **One-Shot Quiz Lock (Terminal State)**: Once `quizCompleted` becomes `true`, a non-admin user cannot overwrite answers, score, wishText, relation, or timing.
4. **Server-Protected Admin Privileges**: Users cannot set `isWinner: true`, `wishBonus > 0`, or `badgeLabel` on themselves during creation or update.
5. **Bounded Payloads**: All strings, maps, and arrays enforce explicit `.size()` limits matching `firebase-blueprint.json`.
6. **Atomic Participant Counter**: Normal users can increment `settings/config.participantCount` by exactly `+1` only when atomically creating their own `/users/{uid}` doc.
7. **Admin Passcode & Gemini Key Isolation**: Neither the admin passcode nor `GEMINI_API_KEY` ever resides in client-side code or public Firestore docs.

## 2. "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Self-Declared Winner on Create**: `{ uid: "u1", isWinner: true, wishBonus: 0, quizScore: 0, totalScore: 0, ... }`
2. **Self-Awarded Bonus Points on Create**: `{ uid: "u1", isWinner: false, wishBonus: 10, quizScore: 0, totalScore: 10, ... }`
3. **Identity Spoofing on Create**: Writing `/users/victimUid` with `uid: "victimUid"` while signed in as `attackerUid`.
4. **Shadow Field Injection on Create**: Adding `{ isAdmin: true }` or `{ ghostField: "x" }` to `/users/{uid}`.
5. **Quiz Retake After Terminal Lock**: Updating `answers`, `quizScore`, or `quizCompleted: false` after `existing().quizCompleted == true`.
6. **Score Tampering with Bonus Mismatch**: Updating `totalScore: 35` while `quizScore: 10` and `wishBonus: 0`.
7. **PII Scrape via List**: Running `list` on `/users` as a non-admin signed-in user.
8. **Cross-User PII Read**: Calling `get /users/otherUid` as a non-admin.
9. **Spoofed Admin Email (Unverified)**: `request.auth.token.email == 'comedyai494@gmail.com'` with `email_verified: false`.
10. **Settings Hijack**: Non-admin attempting to update `leaderboardUnlocked: true` or `winnerUid` on `/settings/config`.
11. **Counter Inflation**: Non-admin updating `participantCount` by `+50` or without atomically creating `/users/{uid}`.
12. **Resource Exhaustion String**: Injecting a 10,000-character `wishText` (limit 250) or 1,500-character document ID.
