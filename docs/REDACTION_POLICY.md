# Custom redaction policies

Built-in detectors cannot know every client name, project codename, tenant field,
or internal business term. A local policy adds deterministic rules without
changing Flowcasebook source code.

```bash
flowcasebook check workflow.json --policy workflow.policy.local.json
flowcasebook build workflow.json --out case-study --policy workflow.policy.local.json
```

## Schema

```json
{
  "schemaVersion": 1,
  "rules": [
    {
      "category": "identifier",
      "paths": ["$.nodes[0].parameters.clientName"],
      "keyPatterns": ["client*", "tenant?d"],
      "valuePatterns": ["Fictional Northstar GmbH"]
    }
  ]
}
```

Each rule needs one supported category and at least one matcher:

- `paths`: exact JSON paths from a privacy report; a container path redacts all
  scalar descendants while preserving JSON structure;
- `keyPatterns`: case-insensitive key globs where `*` matches any characters and
  `?` matches one character;
- `valuePatterns`: case-sensitive literal substrings.

Supported categories: `contact`, `credential`, `identifier`, `secret`, and
`url`. Longer overlapping value patterns run first. When multiple rules match
the same full value, first rule in file wins.

## Privacy boundary

Policy processing is local. Schema rejects executable fields, remote imports,
and unsupported options. Flowcasebook does not interpolate environment
variables. Errors and privacy reports never include matched originals.

A real policy can itself contain private client terms. Keep it outside a public
repository or name it `*.policy.local.json`; that pattern is ignored by this
repository. Commit only fictional examples such as
[`examples/redaction-policy.example.json`](../examples/redaction-policy.example.json).
