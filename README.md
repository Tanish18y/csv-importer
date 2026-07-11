# GrowEasy Smart CSV Importer

A responsive Next.js application that previews arbitrary CSV exports and converts valid leads into the GrowEasy CRM schema. It is designed to handle differing headers, common phone/date formats, multiple contact values, invalid rows, and CRM status/source normalization.

## Run locally

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## How it works

1. Upload or drag in a CSV. The browser parses it only for the preview.
2. Confirm the import. The CSV is sent to the server endpoint at `POST /api/import`.
3. The server parses rows, maps semantically similar field names, normalizes lead data, and skips rows lacking both email and a phone number.

The backend mapper is deliberately deterministic for a dependable out-of-the-box demo. The API is isolated in `app/api/import/route.ts`, ready for a batched LLM call using `OPENAI_API_KEY` in production.
