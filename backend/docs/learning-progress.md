# S2-11 — Lesson completion, resume and dynamic progress

## API contracts

All paths are under `/api/v1`, use a live Bearer session, and require a current active
verified student with an active enrollment in a published course. Owner/admin review and
anonymous preview access never bypass enrollment. No query parameters are accepted.

`PUT /users/me/courses/:courseId/lessons/:lessonId/progress`, body `{completed:boolean}`:

```json
{
  "data": {
    "lessonProgress": {"lessonId":"507f1f77bcf86cd799439011","completed":true,"completedAt":"2026-10-04T10:00:00.000Z"},
    "enrollment": {"id":"507f1f77bcf86cd799439012","courseId":"507f1f77bcf86cd799439013","sourceOrderId":null,"status":"active","enrolledAt":"2026-10-01T10:00:00.000Z","completedAt":null,"revokedAt":null,"lastLessonId":null},
    "progress": {"totalLessons":2,"completedLessons":1,"percentage":50,"completedAt":null,"totalDurationSeconds":1800,"remainingDurationSeconds":600},
    "streak": {"studyDate":"2026-10-04","timezone":"Africa/Cairo","currentStreakDays":1,"longestStreakDays":1,"completedToday":true,"streakAtRisk":false,"dailyGoalMinutes":30,"todayCompletedLessons":1,"rewards":{"freezesAvailable":0,"lastFrozenDate":null,"earnedMilestones":[]}}
  }
}
```

`PUT /users/me/courses/:courseId/last-lesson`, body `{lessonId}`: returns
`{data:{enrollment,progress}}`, without a lessonProgress field. Setting resume position
does not mark completion. Completion writes do not advance resume automatically; only an
invalid/deleted/foreign existing resume reference is cleared as a repair.
Both endpoints return 200, including idempotent repeats. No client-owned enrollment IDs,
student IDs, timestamps, percentages, source orders or provider IDs are accepted.

Existing `GET /users/me/courses` adds progress to each available entry; missing/nonpublished
courses or revoked enrollments return progress=null. `GET /users/me/courses/:courseId`
adds top-level progress and completed/completedAt for each current lesson. Private provider
identifiers and media credentials remain excluded. Null lesson completion means incomplete.

Errors: 400 strict Zod validation, 401 invalid/inactive/unverified/current-session failure,
403 missing student role, 404 `ENROLLMENT_NOT_FOUND` for missing/revoked/non-owned enrollment,
404 `LEARNING_CONTENT_NOT_FOUND` for missing/foreign lesson, 409 `COURSE_UNAVAILABLE` for
an enrolled but unavailable course. All errors use the shared safe envelope.
Successes and errors are `Cache-Control: no-store`, including malformed JSON and CORS errors.

## Data and invariants

- LessonProgress: enrollmentId → Enrollment, lessonId → Lesson, completedAt nullable, timestamps.
  Both references are immutable. Unique `(enrollmentId,lessonId)` prevents duplicates;
  `(enrollmentId,completedAt)` supports completion queries. No TTL deletes learning history.
- true stores the first completion timestamp and preserves it on repeats. false writes null
  and is idempotent even without previous completion. Re-completion gets a new `completedAt`.
  `firstCompletedAt` persists across undo and re-completion for streak credit.
- Writes lock the current User, RefreshSession, Enrollment and published Course within one
  MongoDB transaction, then verify the lesson's section belongs to the same course. Hidden
  learning/progress revision counters fence concurrent suspension, role/version/session
  revocation, enrollment revocation, publication/curriculum changes, and overlapping writes.
  No provider I/O or financial record writes are involved. Mid-transaction failures roll back
  progress, resume/completion metadata, and revision writes together.
- Different lesson completions and completion/resume updates are serialized without losing
  either state. Contradictory concurrent writes have commit-order semantics, not guaranteed
  browser submission order; frontend should coordinate them and reload authoritative state.
- Revisions on shared User/Course documents deliberately favor correctness at MVP scale.
  High-volume learning workloads will need contention benchmarking before redesigning locks.

## Learning streak and finish estimate

`GET /users/me/streak` returns `{data:{streak}}` for the signed-in student. `PATCH /users/me/streak`
accepts `{dailyGoalMinutes}` with values 15, 30, 45 or 60. The default is 30 minutes.
The routes work before the student enrolls in a course.

The first completion of a lesson earns streak credit in the same transaction as the lesson write.
The browser supplies an optional IANA timezone on streak reads and lesson completion. The current
counted day stays in its original timezone until that day ends. Earlier date-only records preserve
their elapsed calendar days on the first change. `Africa/Cairo` is the initial fallback.
The current streak resets once missed days exceed the
available freezes. The personal best persists. Existing completion timestamps prevent duplicate credit for lessons
completed before the feature was introduced. The streak starts tracking new completions.

Every seventh study day in the current streak grants one freeze, up to two in reserve. One
freeze covers each missed day, starting with the earliest. Protected days preserve the streak
without adding study credit. Reads apply the elapsed days to the displayed balance, and the
next first completion settles that balance in the same transaction as the lesson write.
Badges for 3, 7, 14 and 30 study days are permanent. Existing personal bests unlock eligible
badges without invented award dates. Freeze grants apply when a milestone is reached on a new
completion.

`totalDurationSeconds` and `remainingDurationSeconds` use the current curriculum and estimate
unknown lesson durations at 600 seconds. The UI projects each course independently using the
saved daily minutes, starting with today's date in the effective study timezone. A duration too large to represent
as a safe JSON integer is returned as null.

## Instructor course analytics

`GET /instructor/courses/:courseId/analytics` returns aggregate results for a published course
owned by the signed-in instructor. Only active enrollments and lessons in the current curriculum
contribute. Reports contain lesson metadata and counts. The course, curriculum, and counts are read
in one snapshot.

- A learner starts the course by completing at least one current lesson. A learner is active if a
  current lesson completion falls within the last 30 days.
- The course average and lesson completion rates use the learners who started as the denominator.
  An empty denominator produces a null percentage.
- The transition sample consists of learners who finished the previous lesson at least 7 days ago.
  Continuation counts how many of the same learners also completed the featured lesson. Review flags
  require at least 20 eligible learners and a continuation rate below 70%.
- Completion is self-reported. Undoing a completion removes it from the analytics.

## Dynamic calculation

The denominator is **all existing lessons in the currently published course's existing
sections**, including previews. Temporary video readiness is not used to shrink the
denominator and incorrectly inflate completion. A provider-deleted video normally makes
the whole course unavailable through the existing video lifecycle; it grants no progress
write bypass. Completion is self-reported, not a proof of video watching.

The numerator joins this enrollment's nonnull completion records to existing lessons and
sections belonging to that exact course. Deleted lessons/sections, orphan records, records
from other courses or students are ignored. Counts and DTOs share one read snapshot.
Reads are batched aggregates rather than one progress query per library entry.

Percentage is `floor(completedLessons / totalLessons * 10000) / 100`; 2/3 is 66.66%, an
incomplete course cannot round to 100%, and zero lessons is 0%. completedAt is the latest
relevant lesson-completion date only when a nonempty current curriculum is fully completed.
Writes persist that value in Enrollment atomically. Reads derive it dynamically, overriding
a stale stored value if curriculum changed; they do not mutate data just to display it.
Read the percentage from progress, never infer it from Enrollment.completedAt or lastLessonId.
Publishing/editing new curriculum after publication remains Sprint 3's versioning policy;
these dynamic calculations do not authorize currently forbidden instructor edits.

## Request limits and verification

`learning-progress` is one user-wide bucket for completion and resume across every course/
lesson: `LEARNING_PROGRESS_RATE_LIMIT_MAX=60`, window=60000ms by default. It is separate
from `private-read` and learning-media access. Limits execute after auth but before expensive
validation/domain writes; rejected domain attempts still count. 429 returns `RATE_LIMITED`
and Retry-After; store failure returns safe 503 `RATE_LIMIT_UNAVAILABLE`, with no writes.
Use a shared namespaced store before multi-instance deployment; memory is single-instance only.

```powershell
node --import ./tests/setup-env.js --test --test-concurrency=1 tests/progress.integration.test.js tests/progress.unit.test.js
npm run verify
```

Tests cover idempotence, complete/uncomplete, zero/new/deleted/foreign/orphan lessons,
multiple students, snapshot reads, uniqueness/immutability, concurrency, rollback, live
authorization and quota isolation. Tests must use the explicitly isolated replica-set test
database, never development data. No backfill is required: missing records mean incomplete;
startup initializes the new model/indexes. Existing enrollments/references/hashes are preserved.

S2-12 must still prove the actual browser/provider flow: verified paid/free enrollment,
authorized playback/PDF access, progress writes, resume after reload, and denied writes
for revoked/suspended users. Automated tests do not replace that staging acceptance.

Local verification (2026-10-04): `npm run verify` passed lint, OpenAPI contract validation,
and **401 tests: 401 passed, 0 failed, 0 skipped** on the isolated replica-set test database.
S2-11 adds 26 integration and 4 unit tests. The local test replica set was restarted after
an initial connection failure; no development database or live provider was used.
