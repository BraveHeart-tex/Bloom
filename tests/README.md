# Cross-layer tests

Tests that span workspace modules, such as the API Worker serving the built web app. They run after `pnpm build` as part of `pnpm verify`.

## Synthetic fixture convention

Every fixture, in this folder and in any module's tests, is obviously synthetic:

- Use invented values that cannot be mistaken for real records, such as `test-account-a`, round reference dates and placeholder text.
- Never copy personal health data, exported backups or real device data into a fixture.
- Never include secret values: credentials, session cookies, tokens, destination IDs, backup passwords or keys. Generate throwaway values inside the test instead.
- Email addresses are designated test accounts only, on a reserved domain such as `example.com`.

The same rule covers evidence comments and screenshots; see the [evidence content rule](../docs/agents/evidence.md#content-rule).
