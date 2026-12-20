# Gate evidence ledger

One file per validation gate from the [spec](../spec/README.md#validation-gates-engineering-obligations):

| Gate | File           |
| ---- | -------------- |
| T1   | [T1.md](T1.md) |
| P1   | [P1.md](P1.md) |
| L1   | [L1.md](L1.md) |
| B1   | [B1.md](B1.md) |
| A1   | [A1.md](A1.md) |
| N1   | [N1.md](N1.md) |
| N2   | [N2.md](N2.md) |
| R1   | [R1.md](R1.md) |
| W1   | [W1.md](W1.md) |
| U1   | [U1.md](U1.md) |
| O1   | [O1.md](O1.md) |

## Status

Each gate file has one status line directly under its title: `Status: unpassed`, `Status: passed` or `Status: failed`.

- Every gate starts `unpassed`.
- A gate is `passed` only when every required-evidence item has at least one recorded entry with result `pass`, and a reviewer has signed the gate off with a date under **Sign-off**.
- A gate is `failed` when required evidence fails or cannot be obtained. Stop the work the gate blocks, record the failure as an entry and escalate as the gate file states.
- Tests written in advance never pass a gate, and a prototype never passes a production gate.

Tick a required-evidence item only when entries covering it have result `pass`. An item that lists several checks is covered only when entries cover every listed check. Reference the entry IDs next to the item.

Sign-off format: `- Signed off by <reviewer role or handle> on <YYYY-MM-DD>; entries <IDs>.`

## Entry protocol

Append entries under **Entries**, newest last. Never edit a recorded entry; correct it with a new entry that references the old one.

```markdown
### <GATE>-<NNN> <short title>

- Date: <YYYY-MM-DD>
- Who: <role or handle>
- Environment: <preview | staging | production>; release commit <full SHA>
- Device: <model>, iOS <version> (<build>), <installed Home Screen app | Safari>
- Steps: <numbered steps or the exact command>
- Expected: <expected result>
- Observed: <observed result>
- Result: <pass | fail | blocked>
- Artifacts: <links to CI runs, logs or screenshots>
- Review: <reviewer role or handle>, <YYYY-MM-DD>
```

Omit **Device** only when no device is involved. Number entries per gate, starting at `<GATE>-001`.

## Content rule

Evidence, fixtures, examples, traces and screenshots contain synthetic data only. Never record:

- health records or any real person's cycle, symptom or activity data;
- credentials, session cookies, tokens, destination IDs, backup passwords or keys;
- email addresses other than designated test accounts;
- any other sensitive value.

Screenshots show synthetic data only. Redaction is not a substitute: if an artifact captured a sensitive value, do not commit it; regenerate it with synthetic data.

## Synthetic fixture convention

Test fixtures are obviously synthetic and contain no personal health data or secret values. See [tests/README.md](../../tests/README.md).
