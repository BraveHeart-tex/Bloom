# Product

<!-- impeccable:product-schema 1 -->

What Bloom is and whom it serves, in brief, for design work. This file summarizes; it decides
nothing. Behavior and scope belong to [discovery](docs/discovery/README.md) and the
[specification](docs/spec/README.md), words to the [glossary](GLOSSARY.md) and looks to
[DESIGN.md](DESIGN.md). When this file disagrees with one of them, that one wins.

## Platform

web

An installed iPhone Home Screen PWA. Android is not a target
([supported platform](docs/spec/pwa.md#supported-platform)).

## Users

Any adult who tracks their own period, variable cycle timing included. They want to be prepared
for the next period and to remember their own patterns with little effort.

Access is limited to an email allowlist, at first about two people. That limits the rollout, not
the audience: do not design around the habits of particular people.

## Product Purpose

Bloom records periods and, when the evidence supports it, says when the next one is expected.
Success is preparedness and remembered patterns from period dates alone. Daily engagement is not a
goal. The [user stories](docs/spec/product.md#user-stories) hold the detail.

## Positioning

Private by design. The full health history stays on the phone, and the server holds only identity,
session and minimal upcoming reminder data. There are no advertising trackers, product analytics
or session replay, and operators have no way to read a health history.

That has a cost the product states plainly: no cloud backup and no sync between devices. Recovery
is a password-encrypted backup file the user saves
([ADR 0001](docs/adr/0001-local-health-history-and-minimal-reminder-data.md)).

Do not turn this into a broader claim. There is no separate app lock, so anyone holding the
unlocked phone may be able to open Bloom, and reminder schedules are still sensitive data.

## Operating Context

- One online sign-in, then viewing, logging and correcting history work offline.
- Three tabs: Today, Calendar and Insights. Settings opens from Today.
- One active reminder device per user. Reminders are off by default and generic by default.

## Capabilities and Constraints

- Core: period start and last day, history, and corrections.
- Optional: flow, spotting, symptoms, mood, energy, discharge, and a section for sexual activity,
  on by default and turned off in Settings (product-owner decision, #756, 2027-01-02). These
  describe; they never change forecast dates.
- Estimates: expected period, ovulation date, fertile window and cycle phase. Each stays off
  until its [validation gate](docs/spec/gates.md) passes, and says why when it is unavailable.
- Never: contraceptive guidance, pregnancy chances, diagnosis or confirmed ovulation. The full list
  is [Out of Scope](docs/spec/product.md#out-of-scope).
- The specification covers the whole MVP, which is still being built. Check the app or the open
  issues before saying that a feature exists.

## Brand Commitments

- The name is Bloom.
- UI copy is English: natural, polished and economical. The
  [copy rules](docs/spec/presentation.md#presentation-contracts) hold the punctuation and the
  banned claims.
- The visual direction, the companion character included, is approved and owned by
  [DESIGN.md](DESIGN.md). A look it does not cover needs a [design ticket](docs/agents/design.md).

## Evidence on Hand

- Cited research and policies for each estimate:
  [prediction policies](docs/spec/prediction-policies.md).
- Example estimates in every state:
  [prediction display examples](docs/discovery/prediction-display-examples.md).
- There are no testimonials, press, usage figures or accuracy results. Do not invent any. Screens
  and evidence use synthetic data only.

## Product Principles

1. **Privacy leads.** When a convenience would move health history off the phone, the convenience
   loses.
2. **Say what is known.** A recorded fact, an estimate and an unknown never look or read alike, and
   a blank is never treated as an answer.
3. **Period dates are enough.** Everything else is optional, without streaks or pressure to log.
4. **Unavailable beats invented.** When the data cannot support an estimate, show none and say why.
5. **The user decides.** Boundaries, corrections and pauses are theirs; Bloom never infers a period
   or a contraception status.

## Accessibility & Inclusion

Accessibility is mandatory for every UI change. The
[presentation contracts](docs/spec/presentation.md#presentation-contracts) set the measures: WCAG
2.2 AA contrast, 44×44 CSS px primary touch targets, keyboard and screen-reader support, reduced
motion, and no meaning carried by color alone.

Copy assumes neither a partner nor intercourse, and does not say how a phase should feel.
