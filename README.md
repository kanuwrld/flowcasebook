# Flowcasebook

Turn workflow exports into client-safe case studies — locally.

> Status: v0.1.0 is under active development.

Automation builders often need to show how a workflow works without publishing
customer data, webhook URLs, credential names, or internal identifiers.
Flowcasebook will turn an exported workflow into:

- a sanitized workflow JSON file;
- a Mermaid architecture diagram;
- a Markdown case-study draft;
- a machine-readable privacy report.

No workflow data leaves the machine. Generated case studies describe technical
facts only; business outcomes stay explicit placeholders until a human supplies
evidence.

## Planned v0.1.0

```bash
npx flowcasebook build workflow.json --out case-study
npx flowcasebook check workflow.json
```

Initial adapter: n8n workflow exports. Make and Zapier adapters belong on the
roadmap after the core privacy model is stable.

## Product principles

1. **Local by default** — no API key and no network request.
2. **No invented results** — never fabricate saved hours, revenue, or ROI.
3. **Safe artifacts** — redact sensitive fields and values before publishing.
4. **Useful output** — diagrams and prose should help clients understand the
   system, not decorate a repository.
5. **Automation-agnostic core** — adapters normalize platform exports into one
   internal graph.

## Roadmap

- [ ] n8n parser and graph normalization
- [ ] deterministic redaction
- [ ] Mermaid diagram generation
- [ ] Markdown case-study generation
- [ ] privacy verification command
- [ ] Make blueprint adapter
- [ ] custom redaction policies

See [product specification](docs/PRODUCT.md) for v0.1 scope.

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Security reports belong in a
private GitHub security advisory, not a public issue.

## License

[MIT](LICENSE)
