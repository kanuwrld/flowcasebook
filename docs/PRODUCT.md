# Product specification

## Problem

Workflow exports can contain data that should not appear in a public portfolio:

- credential names and IDs;
- webhook paths and URLs;
- emails, phone numbers, and customer identifiers;
- API keys or tokens accidentally stored in node parameters;
- internal project, company, and environment names.

Manually documenting and sanitizing every workflow is slow and error-prone.

## User

Freelancers, consultants, and internal automation teams using n8n who need a
reviewable technical case study without exposing client data.

## Public interface

```text
flowcasebook build <workflow.json> --out <directory> [--policy <policy.json>]
flowcasebook check <workflow.json> [--format text|json] [--policy <policy.json>]
```

`build` produces:

- `workflow.sanitized.json`
- `workflow.mmd`
- `CASE_STUDY.md`
- `privacy-report.json`

`check` reports sensitive findings without printing raw sensitive values. Exit
code `1` means findings exist. Exit code `2` means input is invalid.

Version 0.2 adds local policies with exact JSON paths, case-insensitive key
globs, and literal value patterns. Policies cannot run code, load remote files,
or interpolate environment variables.

## Evidence boundary

Workflow structure can prove nodes, connections, integrations, and technical
safeguards. It cannot prove time saved, revenue earned, conversion lift, or
customer satisfaction. Generated documents must leave those outcomes blank.

## Out of scope

- connecting to a live n8n instance;
- executing or modifying workflows;
- uploading generated artifacts;
- AI-written marketing claims;
- reversible encryption or secret storage.
