# A simple timesheet app

Track time by client and turn it into invoices.

## Features

- Manage clients with default hourly rates
- Log time entries against clients (with optional per-entry rate overrides)
- Generate and export invoices as PDF
- Dashboard with uninvoiced hours, outstanding, and paid totals

## Stack

- **Server**: Express, SQLite
- **Client**: React, Vite, Tailwind CSS

## Getting started

```bash
npm run install:all
npm run dev
```

This runs the API server and the Vite dev client concurrently.

## Docker

```bash
docker build -t timesheet .
docker run -p 3001:3001 -p 5173:5173 -v timesheet-data:/data timesheet
```

## Backup, restore and moving servers

A backup is one JSON file holding every client, time entry and invoice with their
original ids, so invoice numbers and links between records come back unchanged.
Invoice PDFs are generated from this data, so nothing else needs copying.

- **In the app:** the **Backup** page downloads a backup, or restores one.
- **From the command line** (uses the same `DB_PATH` as the server):

  ```bash
  npm run backup                  # writes to the backups folder next to the database
  npm run backup -- my-file.json  # writes to a file you name
  npm run restore -- my-file.json # replaces ALL data with the file's contents
  ```

Restore replaces everything, all in one transaction: if the file has a problem,
nothing changes. Before every restore, the current data is saved to
`backups/pre-restore-<time>.json` next to the database (under `/data/backups` in
Docker; set `BACKUP_DIR` to change it).

To move to another server: download a backup on the old one, set up and start
the app on the new one, then restore the file there (on the Backup page, or with
`npm run restore`). Check the counts it reports against the old server.
