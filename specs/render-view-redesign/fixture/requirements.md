# Spec — Invoice reminders

> Synthetic example for the render-view fixture. Invoice #1042 illustrates the product rules in the techspec.

## Customer promise

A customer with an outstanding invoice should receive a reminder on day 7 and an overdue notice
on day 14. Count days from the invoice's sent date. A customer who has paid should never receive
a reminder. A void invoice must also be excluded.

## What the customer receives

| Invoice #1042 | Day 7 | Day 14 |
|---|---|---|
| Unpaid throughout | Reminder | Overdue notice |
| Paid between the two dates | Reminder | No email |
| Voided before day 7 | No email | No email |

Send at most one email per invoice per day. A late start still counts as the same day's run.
Use the customer's locale when available, with English as the fallback.

## Exceptions

Log a bounced email as failed and retry once. The spec leaves the interaction between the retry
and the daily limit unresolved. Alert the owner when a run fails.

## Open questions

- Does a credit note count as payment?
- Which timezone should appear in the email?

## Acceptance

Check invoice status at the time of the send decision. In particular, test a payment that arrives
after the daily list is prepared but before the email is sent. The expected outcome is no email.
See the [technical design](techspec.md#data-flow) and the [decision round](decisions_walkthrough.md#walkthrough--2026-11-14-round-1).
