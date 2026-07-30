# Contributing

## Development

Requirements: Node.js 20 or 22 and npm.

```bash
npm ci
npm run check
npm run smoke
```

Contribution rules:

1. Open or claim an issue before large changes.
2. Keep every pull request focused on one user-visible capability.
3. Add behavior-focused tests.
4. Never commit real workflow credentials or customer payloads.
5. Use fictional `.invalid` domains in fixtures.

## Pull requests

Describe:

- problem solved;
- behavior changed;
- privacy impact;
- validation performed.

Maintainers may close changes that add network calls, hidden telemetry, or
unverifiable business claims.
