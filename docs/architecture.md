# Architecture and usage

Run `bun install`, then `bun run src/cli.ts plan article.md https://example.com/article devto EDITOR.md`. Set OPENAI_API_KEY and PWT_MODEL first. This sends the article and editorial guide to the configured OpenAI model. Do not use confidential content. Review the resulting ID with `preview ID`, approve with `approve ID`, and publish with `publish ID` after setting DEVTO_API_KEY. Use `status` to inspect the registry. Manual drafts are for human submission only.

The agent has no tools and receives no publishing credentials in its request. The CLI fixes destination and canonical URL independently of model output. The SQLite registry binds approval to a content hash and reserves the destination before sending. A timeout leaves the row in sending state; inspect the remote platform before any manual reconciliation. There is no automatic retry or reconciliation command yet. The local database is trusted; anyone with write access to it can bypass local approval. Do not expose the CLI as a service.

This MVP supports DEV and generic manual drafts only. Crosspost integration, community-specific rules, scheduling, discovery, updates, remote reconciliation and additional adapters remain future work. No live API calls have been tested.
