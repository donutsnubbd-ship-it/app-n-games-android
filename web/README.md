# App N Games Web

React + Vite application for the App N Games official studio library.

## Local development

1. Copy `.env.example` to `.env`.
2. Add the Supabase project URL and publishable key.
3. Run `npm install` and `npm run dev`.

## Cloudflare Pages

- Root directory: `web`
- Build command: `npm run build`
- Build output directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`

The browser only uses the Supabase publishable key. Never add a service-role key to this project.

File uploads go directly from the browser to Supabase Storage, not through a large JSON/Base64 request. Public catalogue rows are read-only for visitors; authenticated Owner/Admin roles manage releases through row-level security.
