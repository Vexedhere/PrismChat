# Prism Chat Security Specification

## 1. Data Invariants
1. **Identity Isolation (PII Split)**: Public user profiles (`/users_public/{userId}`) never contain `email` or private settings. Private data (`/users_private/{userId}`) is strictly readable and writable only by `request.auth.uid == userId`.
2. **Verified Users Only**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Chat Membership Master Gate**: Reading or writing `/chats/{chatId}/messages/{messageId}` requires the parent chat to exist AND the user to be an active member in `/chats/{chatId}/members/{request.auth.uid}` (or the chat to be a public `channel` for read access).
4. **Author & Ownership Integrity**: Every created document (`users_public`, `users_private`, `chats`, `messages`, `stories`, `posts`, `comments`, `calls`) enforces `authorId == request.auth.uid` (or `ownerId`/`senderId`/`callerId == request.auth.uid`).
5. **Immutable Origins & Server Timestamps**: `createdAt`, `id`, `ownerId`, `senderId`, `authorId`, and `callerId` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Bounded Arrays & Strings**: Every string has `.size()` limits and every array (`memberIds`, `likedBy`, `savedBy`, `viewedBy`, `reactions`, `pollOptions`, `pollVotes`, `waveform`, `isStarredBy`, `viewOnceOpenedBy`) has explicit `.size() <= MAX` limits.
7. **Terminal State Locking**: Once a `CallRecord` reaches `status == 'ended'` or `'missed'`, no further mutations are permitted. Once a `Message` has `isDeleted == true`, its content cannot be restored.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **PII Cross-Read**: User B attempts `get(/users_private/userA)` -> MUST FAIL (`PERMISSION_DENIED`).
2. **Shadow Field Injection on Profile**: User A creates `/users_public/userA` with `{ ..., role: 'superadmin' }` -> MUST FAIL (`keys().hasOnly(...)`).
3. **Identity Spoofing on Message**: User B writes `/chats/chat1/messages/msg1` with `senderId: 'userA'` -> MUST FAIL (`senderId == request.auth.uid`).
4. **Client Timestamp Forgery**: User A creates a message with `createdAt: Timestamp(2020-01-01)` -> MUST FAIL (`createdAt == request.time`).
5. **Non-Member Message Snooping**: User C (not in `/chats/chat1/members/userC`) attempts `list(/chats/chat1/messages)` -> MUST FAIL.
6. **Oversized ID Poisoning**: User A writes `/chats/${'a'.repeat(300)}` -> MUST FAIL (`isValidId` <= 128 chars).
7. **Unverified Email Bypass**: User with `email_verified: false` attempts to post a story or message -> MUST FAIL.
8. **Post Hijack via Update**: User B updates User A's post `caption` -> MUST FAIL (non-owners can only update `likedBy`, `savedBy`, or `commentsCount` via bounded action branch).
9. **Terminal Call Mutation**: User A updates a `CallRecord` whose existing `status == 'ended'` back to `'connected'` -> MUST FAIL.
10. **Unbounded Array Exhaustion**: User A creates a chat with 50 `memberIds` -> MUST FAIL (`memberIds.size() <= 20`).
11. **Chat Query Scraping**: User C attempts `list(/chats)` without being in `resource.data.memberIds` (on non-channel chats) -> MUST FAIL (`allow list` checks `resource.data`).
12. **Comment Orphan Creation**: User A creates `/posts/nonexistent_post/comments/c1` -> MUST FAIL (`exists(/posts/nonexistent_post)` check).
