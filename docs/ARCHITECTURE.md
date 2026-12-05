# Architecture

## One record across modules

Each entry has a stable ID, primary module, optional module associations, tags and timestamps. The dashboard, module collections and Cortex all read the same snapshot. The Cortex includes every entry. A module includes records created there and records explicitly associated with it. Counts use the same membership rule as the collections.

The active module registry supplies navigation, collection names, default types and record actions. Templates define each domain's fields, categories and statuses. Legacy module IDs remain valid in storage. Collection membership maps Culture Intelligence to The Taste Archive with the Culture filter, The Laboratory and Command Centre to Strategist OS, and Worldbuilding Engine to The Cortex. Old routes redirect to those collections. The mapping leaves entry IDs, metadata and connections intact and applies equally to stored records and restored backups.

## Connections

An edge records its source, target and relationship type. An entry detail lists both outgoing edges and incoming backlinks. Existing universe memberships are retained as `part-of` edges. Free-text universe labels remain visible on the records that contain them. Removing a record removes all edges touching it in the same database transaction.

## Persistence and concurrency

The client hook loads IndexedDB after hydration. The adapter reads all three stores in one transaction, so the library and its relationships come from the same snapshot. Writes wait for the commit before the UI reports success. The adapter checks endpoints during relationship creation and checks the original modification time during entry edits. Tabs notify one another after successful writes. Refocusing the window also refreshes the view.

## Restore and evolution

Version-one JSON contains every record type and the workspace settings. Image uploads and clipboard images are resized to fit within 1400 pixels per side and stored as raster data URLs in IndexedDB. They travel with the JSON backup. The parser validates values, duplicate IDs and endpoints before confirmation. Replacement clears and repopulates every store atomically. The welcome flag and startup theme cache use localStorage. The backed-up theme preference is authoritative once the workspace opens.

Link capture displays the source domain immediately. The local Next.js server fetches page metadata from public sites, subject to address, redirect, response size and time limits. An available cover can be saved as a remote image URL. Backups include that URL while uploaded images are embedded.
