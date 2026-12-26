# Settings implementation contract

This maintained contract covers the imported legacy reference set in [85-settings](85-settings/README.md)
and [253-settings](253-settings/README.md). It is not a record of checks or an acceptance waiver.
Product behavior remains in [Presentation contracts](../docs/spec/presentation.md#presentation-contracts).

## State setup and scope

All three frames use synthetic data, an open local account, `/settings` and no tracking history.
Session here is the session-status response, not local account existence.

| Reference | Session response | Connection and action | Visual intent |
| --- | --- | --- | --- |
| `85·A-Settings` | `signed-in` | Online, no action | Base groups and rows; Sign out |
| `253·C-Settings-session-expired` | `signed-out` | Online, no action | Sign in again above Sign out; "Session ended. Tracking still works." |
| `253·C-Settings-sign-in-again-offline` | `signed-out` | Start online; go offline; tap the button named "Sign in again Session ended. Tracking still works." | "You need internet to sign in" alert with Close |

The implemented screen is [settings.tsx](../apps/web/src/app/settings.tsx). It currently has the
Your data group with session/sign-out actions. Estimates, Reminders, Sexual activity, backup,
restore and deletion rows in the legacy frames belong to later feature work. Their absence is
an explicit pilot scope difference, not a newly approved production visual difference. Do not
add them merely to make this import match the app.

## Components and tokens

| Reference element | Production source |
| --- | --- |
| Page, header, content, Back link | [Shared classes](../apps/web/src/app/class-names.ts), native router Link and BackIcon |
| Settings rows, including Sign in again | Existing Row in [settings.tsx](../apps/web/src/app/settings.tsx); preserve accessible button names |
| Offline sign-in alert and Close | [SignInAlert](../apps/web/src/app/sign-in-alert.tsx) and `#ui/button` with `secondary` / `icon` |
| Offline sign-out confirmation, outside the imported frame set | `#ui/drawer` and `#ui/button` in Settings |
| Colors, Nunito, radii, shadows, spacing/safe areas and motion | [app.css](../apps/web/src/app/app.css), [DESIGN.md](../DESIGN.md) and existing component variants |
| Switches drawn in legacy groups | Illustrative; select an owned/shadcn Base UI control when the owning feature is built |

Reuse the first suitable owned component before adding shadcn's Base UI version or styling a
Base UI primitive. Reference DOM, inline styles and export runtime code are never app code.
Keep semantic color aliases distinct even when their values coincide.

## State coverage and accessibility

- Default, expired-session and offline-error visuals are represented. Opening/loading is owned
  by OpeningScreen; the Settings frame itself has no data-loading placeholder. Empty tracking
  history does not hide these account actions.
- Disabled, pending, failed-sign-in, focus-visible, alert dismissal and offline sign-out states
  are not additional approved visuals in this imported set. Use the existing spec and component
  behavior; a new treatment needs its own design ticket. Do not infer disabled or loading
  appearances from missing examples.
- Back is a link. Actions are buttons with accessible names. Keep keyboard order consistent
  with visual order and focus visible/unobscured. Session expiry is described in text.
- The offline sign-in result is an alert, not a modal; it does not trap focus. Close must be
  keyboard operable and must not strand focus on a removed element.
- The offline sign-out confirmation is a real Base UI drawer: check initial focus, focus
  containment, dismissal and return to the invoking Sign out action in the app.
- Legacy switches are illustrations. Production targets remain at least 44x44 CSS px; labels,
  checked/disabled semantics, Space operation and non-color state cues need app verification.
  Saving/status announcements and error associations follow the owning feature's spec.
- Respect reduced motion. Prototype inertness proves no production keyboard or screen-reader
  behavior. Existing app and browser checks remain the proof for those responsibilities.

## Viewport and reference differences

Visual review remains 402x874 CSS px, in Safari and installed PWA. The imported artboard draws
phone chrome; the app does not. Use CSS safe-area variables rather than copied fixed offsets.
Safari keeps content order and omits installed-app insets. Wide windows use a centered
`max-w-2xl` column, without a separate desktop design. Preserve scrolling and keep final actions
clear of overlays; use the existing short-viewport behavior where applicable.

The exports have four 52x32 switch drawings and legacy literal styles, including shadows and
the deletion icon fill that differ from current tokens. Those source properties are preserved
for provenance, not adopted as production exemptions. Generated static references embed only
the exported Latin Nunito subset, sufficient for their English synthetic copy; wider language
coverage requires an explicit asset revision. Frame hashes identify that exact projection.
