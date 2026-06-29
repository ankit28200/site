# B2B PLG SaaS Monorepo (SiteGPT + Miliu Model)

This repository is structured as a dual-stack monorepo managing high-performance static marketing lead generation sites (Astro 4.x) and complex authenticated dashboards (Next.js 14).

## Project Structure

```text
/plg
├── config/
│   ├── global.css          # Central Vercel Geist design tokens variables
│   └── tailwind.config.ts  # Shared custom Tailwind configurations
├── shared/
│   ├── types/
│   │   └── index.ts        # Shared schema models for crawlers, reports, and leads
│   ├── lib/
│   │   └── firecrawl.ts    # Official Firecrawl SDK client wrapper (cache + mock fallbacks)
│   ├── package.json        # Workspace local package exports
│   └── index.ts            # Entrypoint exporter
├── marketing-astro/
│   ├── src/
│   │   ├── content/        # Content collections for batch tool generation
│   │   ├── layouts/        # Reusable BaseLayout (SEO schemas, fonts, layouts)
│   │   ├── components/     # React crawl/scanner wizard widgets
│   │   └── pages/          # Static SSG routes (index, robots, scans)
│   ├── astro.config.mjs    # Astro pipeline configurations
│   └── package.json
├── app-next/
│   ├── src/
│   │   ├── auth.ts         # Auth.js configurations boilerplate
│   │   └── app/            # Next.js App Router layout and dashboard screens
│   ├── next.config.mjs     # App transpiling settings
│   └── package.json
├── package.json            # Monorepo workspaces coordinator
├── tsconfig.json           # Shared base TS config
├── .eslintrc.json          # Shared ESLint parameters
└── .gitignore
```
## Architecture & Backend Systems

This project is built using a unified monorepo structure with central configurations and database schemas shared across workspaces.

### 1. Database Schema (Drizzle ORM + PostgreSQL + PGVector)
All schema configurations are defined in [schema.ts](file:///c:/Users/ankit.sethi/Downloads/experiments/plg/shared/db/schema.ts).
- `users`: Tracks registered users/tenants.
- `subscriptions`: Lemon Squeezy payment statuses (`active`, `past_due`, `cancelled`, `expired`) and plan tiers (`free_tier`, `growth_tier`, `scale_tier`).
- `knowledge_chunks`: Stores split RAG vector embeds using the `vector(1536)` PGVector extension.
- `deployed_agents`: Tracks distributed GPTs and search indexes.
- `api_usage_logs`: Records API tokens consumed, provider (OpenAI vs. Qwen), cost (USD), and response status for quota tracking.
- `leads`: Stores SEO Scanner conversion funnels leads (emails/WeChat IDs) gated by user plans.

Migrations are managed via Drizzle Kit configurations in [drizzle.config.ts](file:///c:/Users/ankit.sethi/Downloads/experiments/plg/shared/db/drizzle.config.ts) and generated inside the `shared/db/migrations` folder.

### 2. Public API Router Endpoints
- **Leads capture** ([submit-lead.ts](file:///c:/Users/ankit.sethi/Downloads/experiments/plg/marketing-astro/src/pages/api/submit-lead.ts)): Astro server endpoint for public form submissions. Applies CORS locks, client IP rate-limiting (max 5 requests/hour), validation, automatic admin fallbacks, and storage quota checks.
- **Lemon Squeezy Webhook Receiver** ([route.ts](file:///c:/Users/ankit.sethi/Downloads/experiments/plg/app-next/src/app/api/lemon-squeezy/webhook/route.ts)): Secure HMAC-SHA256 verified endpoint parsing Stripe-backed Lemon Squeezy subscription lifecycle notifications, syncing user roles instantly.

### 3. Verification & Build
To build the workspaces cleanly, run:
```bash
npm run build
```
This builds both workspaces:
- `marketing-astro` compiles statically into `dist/` with zero client-side scripts on the homepage, and `ScanWizard` optimized at **14.83 kB**.
- `app-next` compiles into a production Next.js build using App Router with Middleware route protection and Edge compatibility.

