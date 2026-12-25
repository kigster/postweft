# Architecture and usage

Run `bun install`, then `bun run src/cli.ts plan article.md https://example.com/article devto EDITOR.md`. Set OPENAI_API_KEY and PWT_MODEL first. This sends the article and editorial guide to the configured OpenAI model. Do not use confidential content. Review the resulting ID with `preview ID`, approve with `approve ID`, and publish with `publish ID` after setting DEVTO_API_KEY. Use `status` to inspect the registry. Manual drafts are for human submission only.

The agent has no tools and receives no publishing credentials in its request. The CLI fixes destination and canonical URL independently of model output. The SQLite registry binds approval to a content hash and reserves the destination before sending. A timeout leaves the row in sending state; inspect the remote platform before any manual reconciliation. There is no automatic retry or reconciliation command yet. The local database is trusted; anyone with write access to it can bypass local approval. Do not expose the CLI as a service.

This MVP supports DEV and generic manual drafts only. Crosspost integration, community-specific rules, scheduling, discovery, updates, remote reconciliation and additional adapters remain future work. No live API calls have been tested.

## Development secrets

Use Sopsy to encrypt the development dotenv file as `.env.encrypted`. Copy `.env.example` to a private local `.env`, fill in credentials, and use your Sopsy recipient configuration to encrypt it. Remove the plaintext file after encryption. Commit only ciphertext and public recipient configuration. With direnv installed, run `direnv allow` to load secrets using `sopsy dotenv decrypt`; `.envrc` checks decryption success before evaluating exports. Alternatively use `sopsy dotenv run -- 'bun run src/cli.ts status'` to scope secrets to a command. Never commit private keys or plaintext credentials. No encrypted file is supplied until a developer configures recipients and credentials.

## Publishing preferences

`config/targets.json` lists only implemented automatic publishing adapters. Each target has a preferred weekday and local 24-hour time in `America/Los_Angeles` (including daylight saving transitions). These are editorial preferences, not enforced schedules or measured optimal times. Add targets only when their publishing adapters exist. Manual submissions are excluded. Scheduling and holiday overrides are not implemented yet.

## Social adapters (experimental)

Bluesky uses a hosted bsky.social account and an app password. Mastodon requires an HTTPS instance origin and a token with write:statuses. Hashnode requires a personal access token and publication ID. LinkedIn requires an OAuth access token with w_member_social (or authorized organization posting permissions) and the author URN; token acquisition and refresh are external. Its legacy UGC endpoint requires live compatibility verification. All values belong in the Sopsy-managed dotenv environment. Social adapters append the canonical URL to the approved body. DEV and Hashnode publish full articles. No live requests or automated scheduling have been tested. Do not republish articles already manually syndicated; existing-publication import is not yet implemented.
