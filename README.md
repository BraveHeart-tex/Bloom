# Bloom

Private local-first wellness PWA.

- [Finalized discovery decisions](docs/discovery/README.md)
- [Technical architecture review and specification handoff](docs/architecture/README.md)
- [MVP implementation specification](docs/spec/README.md)
- [Domain glossary](GLOSSARY.md)
- [Architecture decisions](docs/adr/)

## Development

Requires Node.js 26.15.1 and pnpm 12.30.1 (see [dependencies](docs/dependencies.md)).

```sh
pnpm verify
```

`pnpm verify` is the single verification entry point, and CI runs exactly it on every pull request and on `main`. In order: frozen install, formatting check, strict type check, type-aware lint, unused file/export/dependency check, production build, tests.

Evidence is posted as comments on GitHub issues, never committed; see [evidence](docs/agents/evidence.md).
