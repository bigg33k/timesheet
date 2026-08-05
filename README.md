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
