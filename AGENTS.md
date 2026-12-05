<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project conventions

This is a private, locally run creative workspace. Keep the editorial typography, restrained use of oxide red, structural borders and responsive layout. Use the existing CSS tokens for both themes. Use semantic controls, keyboard navigation and the workspace and system motion preferences.

Use the module registry for routes and navigation. Keep module fields and typed domain views in the templates layer. All modules share entries with The Cortex. Use a stable ID and a relationship when one record references another.

Keep browser storage operations behind the IndexedDB adapter. Wait for transaction completion before reporting success. Preserve version-one records and include every persistent type in a validated backup and a documented migration when changing the schema. Use confirmation for destructive actions. Surface storage failures where the user can act on them.

Use strict TypeScript and keep dependencies limited to what a feature needs. Display user-entered information and real counts. Keep the app and its data local.

Run `npm run typecheck`, `npm run lint` and `npm test` when changing application workflows. The browser suite uses a disposable profile and port 3321. Keep those tests separate from the user's workspace on port 3000.
