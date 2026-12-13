# Security Specification: Deutsch Vokab

This document defines the security boundaries, data invariants, and tests for the Firestore security rules protecting user profile metadata, statistics, and game records.

## 1. Data Invariants

1. **Identity Integrity**: A user profile document mapped under `/users/{userId}` is strictly private and must only be structured or touched by the authenticated user whose `request.auth.uid` matches the document's `{userId}` path parameter exactly.
2. **Access-to-Read Partitioning**: Fetching a player's statistics (`get`) is restricted to the owner of that exact profile.
3. **Bulk Ingress Prevention (Anti-Scraping / Collection Blocking)**: Blanket `list` operations on the `/users` collection are strictly denied of all client SDKs to prevent players from scraping/mining usernames, high scores, or potentially sensitive information.
4. **Finite Range Constraints**:
   - `level` must be an integer between `1` and `20`.
   - `xp`, `score`, and `highScore` must be non-negative integers (`>= 0`).
   - `totalQuestions`, `correctAnswers`, `totalShots`, `correctShots`, `maxCombo`, and `playTime` must be non-negative integers.
5. **Anti-Update-Gap / Extra-Field Hardening**: Shadow modifications containing extra properties (e.g. `isAdmin: true` or `role: 'editor'`) must be blocked by verifying fields match our defined blueprint properties.
6. **Immortal Field Guarding**: The `isGuest` property MUST be `false` (since guest games are local only), and the `uid` property is completely immutable after creation.
7. **Temporal Integrity**: The `updatedAt` timestamp must equal the server's execution date-time (`request.time`).
8. **No Client Deletes**: Submitting client-side deletion commands is completely forbidden; profiles may never be deleted directly.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following payloads represent targeted attacks attempting to break the rules' invariants. Each must return a hard `PERMISSION_DENIED`:

### Payload 1: The Identity Theft
* **Objective**: User A (`auth.uid == "userA"`) attempts to write or overwrite User B's (`"userB"`) profile.
* **Target Path**: `/users/userB`
```json
{
  "username": "SilentGhost",
  "level": 1,
  "xp": 100,
  "score": 50
}
```

### Payload 2: The Guest Spoof
* **Objective**: Authenticated user attempts to write a cloud document with `isGuest: true` (which is prohibited for cloud storage).
* **Target Path**: `/users/userA`
```json
{
  "uid": "userA",
  "username": "ImpostorGuest",
  "isGuest": true,
  "level": 1,
  "xp": 0,
  "score": 0,
  "totalQuestions": 0,
  "correctAnswers": 0,
  "totalShots": 0,
  "correctShots": 0,
  "maxCombo": 0,
  "playTime": 0
}
```

### Payload 3: The Level Poisoning Max Limit
* **Objective**: Player attempts to skip levels or input invalid bounds (e.g., Level `99`).
* **Target Path**: `/users/userA`
```json
{
  "uid": "userA",
  "username": "CheaterMax",
  "isGuest": false,
  "level": 99,
  "xp": 1000,
  "score": 5000,
  "totalQuestions": 10,
  "correctAnswers": 10,
  "totalShots": 10,
  "correctShots": 10,
  "maxCombo": 10,
  "playTime": 10
}
```

### Payload 4: The Level Poisoning Min Limit
* **Objective**: Player attempts to write an invalid level (e.g., Level `0`).
* **Target Path**: `/users/userA`
```json
{
  "uid": "userA",
  "username": "CheaterMin",
  "isGuest": false,
  "level": 0,
  "xp": 0,
  "score": 0,
  "totalQuestions": 0,
  "correctAnswers": 0,
  "totalShots": 0,
  "correctShots": 0,
  "maxCombo": 0,
  "playTime": 0
}
```

### Payload 5: The Negative XP Attack
* **Objective**: User attempts to break experience calculations with negative integers.
* **Target Path**: `/users/userA`
```json
{
  "uid": "userA",
  "username": "AntimatterXP",
  "isGuest": false,
  "level": 1,
  "xp": -500,
  "score": 0,
  "totalQuestions": 0,
  "correctAnswers": 0,
  "totalShots": 0,
  "correctShots": 0,
  "maxCombo": 0,
  "playTime": 0
}
```

### Payload 6: The Unauthenticated Injection
* **Objective**: Client makes a call to create a profile without carrying an auth credentials packet.
* **Target Path**: `/users/someUser`
```json
{
  "username": "UnauthenticatedSlayer",
  "level": 1,
  "xp": 0,
  "score": 50
}
```

### Payload 7: The Shadow Field Injection (Ghost Fields)
* **Objective**: User attempts to elevate privileges or bypass verification by injecting unauthorized schema fields (e.g. `isVerified: true`).
* **Target Path**: `/users/userA`
```json
{
  "uid": "userA",
  "username": "PrivilegeCheater",
  "isGuest": false,
  "level": 1,
  "xp": 200,
  "score": 100,
  "totalQuestions": 0,
  "correctAnswers": 0,
  "totalShots": 0,
  "correctShots": 0,
  "maxCombo": 0,
  "playTime": 0,
  "isVerified": true,
  "isAdmin": true
}
```

### Payload 8: The Long String Exploit (DOS)
* **Objective**: User attempts to write an huge username string of size `200KB` to cause Denial of Wallet.
* **Target Path**: `/users/userA`
```json
{
  "uid": "userA",
  "username": "SUPER_LONG_STRING_REPEATED_MULTIPLY_TIMES_...', // > 200 characters
  "isGuest": false,
  "level": 1,
  "xp": 0,
  "score": 0,
  "totalQuestions": 0,
  "correctAnswers": 0,
  "totalShots": 0,
  "correctShots": 0,
  "maxCombo": 0,
  "playTime": 0
}
```

### Payload 9: Immortal Field Override (Immutable uid)
* **Objective**: User attempts to update their document by mutating the immutable `uid` property to target someone else.
* **Target Path**: `/users/userA`
```json
{
  "uid": "userB",
  "username": "IdentityHijacker",
  "isGuest": false,
  "level": 1,
  "xp": 0,
  "score": 0
}
```

### Payload 10: Bulk User Directory Scraper
* **Objective**: Malicious agent tries to execute `getDocs(collection(db, "users"))` to harvest the high score registry.
* **Target Path**: `/users` (list/query action)
```json
{}
```

### Payload 11: The Deletion Sabotage
* **Objective**: Rogue script attempts to delete a profile document.
* **Target Path**: `/users/userA` (delete action)
```json
{}
```

### Payload 12: Anonymous User Write
* **Objective**: Player tries to perform writes while logged in as an unverified/anonymous account when the system mandates full Google email verified authorization.
* **Target Path**: `/users/userA`
```json
{
  "uid": "userA",
  "username": "AnonymousSpammer",
  "isGuest": false,
  "level": 1,
  "xp": 0,
  "score": 0
}
```

---

## 3. The Rules Integrity Validation

These payloads must fail synchronously at the Security Rules engine level. In Phase 5, the ruleset will be fully evaluated against this spec to confirm complete security integrity.
