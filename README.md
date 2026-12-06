# The Creative Ecosystem

A personal workspace for creative reference collecting, brand research, strategic projects, and experiments. The Studio Desk shows recent work from The Taste Archive, Brand X-Ray, Strategist OS, and The Cortex.

## Open the workspace

Use Node.js 22 LTS or later and npm. From this repository (the folder containing `src`), run:

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Keep the server terminal open while using the app. In the enclosing Creative Ecosystem workspace, `npm run setup` installs the app dependencies and `npm run dev` starts the same server.

The server listens on Windows, macOS or Linux loopback. Use the same browser profile and the exact same URL each time. A different hostname or port has a separate IndexedDB database.

On Windows you can also double-click **Start Local App.cmd**. It checks for an existing workspace server, installs missing dependencies if needed, and starts the built app or the development server.

For a production build, stop the development server with Ctrl+C, then run:

```sh
npm run build
npm start
```

## Working with entries

Open Quick capture or paste an image or link directly into Overview. In the composer, drop an image, choose a file, paste from the clipboard, or write a reflection. An image, link, or reflection is enough to save. Use Ctrl+Enter or Cmd+Enter to save from the keyboard.

The Taste Archive filters entries by Visual, Culture, Typography, Campaign, or Note. Use **New experiment** in Strategist OS to access the experiment template. Open any entry to edit it or connect it to another record. The Cortex includes every entry, including older records and their connections.

Use Ctrl+K or Cmd+K to open the command palette. Search titles, content, tags, module names or template fields. Use the arrow keys and Enter to select a result, or Escape to dismiss the palette. Each module keeps its own filters.

## Data and backups

IndexedDB stores entries, relationships and preferences in this browser profile and origin. Clearing site data can remove them. **Export backup** in Settings downloads a JSON snapshot. **Import backup** validates it before showing a replacement confirmation. A confirmed restore replaces the workspace in one transaction.

The version-one backup format includes compressed uploads and pasted images. Covers from source links are stored as URLs and load when the remote image is available. **Replay Welcome Intro** is available in Settings.

## Development and checks

```sh
npm run typecheck
npm run lint
npm test
```

`npm test` builds the production app, launches a separate loopback server on port 3321, and runs Playwright tests in disposable browser contexts. `npm run test:e2e` uses an existing production build. Tests use installed Chrome on Windows. On other systems run `npx playwright install chromium` first. Set `PLAYWRIGHT_CHANNEL=msedge` to use installed Edge instead.

## Architecture and extensions

`src/lib/model.ts` defines the registry, core types, module membership and search. `src/lib/templates.ts` defines field choices and typed views for the specialist modules. The App Router builds module pages from the registry. The shared browser components call the IndexedDB adapter in `src/lib/database.ts`. See [the architecture notes](docs/ARCHITECTURE.md) and [contributor instructions](AGENTS.md).

To add a module, register its route, name, purpose and default entry type, define its template and navigation icon, and add its expected route and record workflow to the browser tests. If a change requires new persistent data, include it in the backup reader, writer and an explicit migration.

## Scope

Version 0.1 uses browser storage and manual JSON backups. The app server must be running to load or refresh the site. Search scans the local collection. Cross-device sync, collaboration and advanced graph queries are future work. [Roadmap](ROADMAP.md)

### Storyboards and backups

An entry can hold up to 12 ordered visual frames. The first still uses the original cover fields; additional frames are stored in the optional imageFrames field in version-1 backups. Older entries and backups need no migration. Export a fresh backup to include the full storyboard.
