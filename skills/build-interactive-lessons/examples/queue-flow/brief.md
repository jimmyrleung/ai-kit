# Lesson Brief — Async Queues in Practice (opens: en-US, depth 1, 7 screens)

## 1. Observable outcome
Given a new slow endpoint scenario (for example, a 12-second report export when workers pause), the learner
can trace which component handles the request, predict the HTTP response timing, and explain where the job
waits.

## 2. Single running case
- Case: `POST /orders` creating order `#42`, which requires an `18 s` invoice PDF.
- Computed and verified results:
  - Synchronous API path: client waits `18 s` while 1 API slot stays locked.
  - Queued async path: API writes `#42` to the queue in `40 ms`, returns `HTTP 202 Accepted`, worker renders
    the PDF off-thread and writes `1 row` to the database.
  - Verified against RFC 9110 §15.3.3 (`202 Accepted` indicates request accepted for processing, not yet
    completed).

## 3. Hook moment
- Audience tone: technical (backend engineers and system learners).
- Concrete opening tension: an 18-second invoice job locks an API worker so incoming requests stall behind it.

## 4. Revelation
- Surprising concrete fact: the API does not wait for the PDF — it returns `202 Accepted` in `40 ms` with
  `status: "queued"`.
- Mock artifact showing it: `curl -i -X POST /orders` terminal simulation with verified HTTP/1.1 `202` header.

## 5. Real proof
- Evidence reproducing the mechanism: minimal Node-style endpoint handler (`codeCutaway`) enqueuing `#42` and
  returning `202` before the worker runs, backed by RFC 9110 `202 Accepted` semantics.
- Source IDs recorded in `sources.json`: `rfc9110-202`.

## 6. Variation and failure
- Variation: decoupling request acceptance (`40 ms`) from background work (`18 s`).
- Failure mode (tested in practice on fresh case `POST /reports #91`): worker goes offline for `30 s` —
  client still receives `202` immediately while `#91` stays safely buffered in the queue.

## 7. Boundary and simplifications
- Out of scope: dead-letter queues, retry backoff, idempotency keys, and message broker replication.
- Simplifications stated on screen: single queue and single worker shown in the diagram (screen 4, step 1).

## Dependency map
`API slot` -> `Queue` -> `Worker` -> `202 Accepted async handoff` -> `Worker downtime resilience`

## Visual direction
- Surface preset: `paper`
- Subject accent: teal (`#0B7A75` light / `#3C9591` dark)
- Role mapping: blue = client & API, amber = queue & active transfer, green = worker & database, red = stalled/blocked path
- Visual thesis: drafting-table system flow showing real packets (`POST`, `#42`, `202`, `INSERT`) moving between distinct component silhouettes.
