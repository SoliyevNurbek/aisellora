# Sellora AI

Sellora AI is a multi-tenant Telegram AI sales assistant SaaS. It gives each seller an isolated workspace for profile data, products, FAQs, leads, and conversations while keeping AI orchestration and CRM persistence on the backend.

## Stack
- Backend: Node.js, TypeScript, Express, Prisma, PostgreSQL
- Bot: Telegraf
- Admin: Next.js App Router, TypeScript, Tailwind CSS
- Shared: shared types and Zod schemas in `packages/shared`
- AI: OpenAI-compatible provider integration on the backend

## Monorepo structure
```text
.
├── apps
│   ├── admin
│   ├── backend
│   └── bot
├── packages
│   └── shared
├── scripts
├── .env.example
└── README.md
```

## Core capabilities
- Seller registration and JWT login
- Seller onboarding and business profile management
- Product CRUD
- FAQ CRUD
- Telegram inbound message handling
- Seller-aware AI sales replies
- Lead scoring, intent detection, and conversation summaries
- Lead and conversation listing in the admin panel
- Strict seller scoping across backend data access

## Request flow
```text
Telegram user
  -> Telegram bot
  -> Backend API
  -> Seller data loader
  -> AI sales agent
  -> Zod validation
  -> CRM persistence
  -> Telegram reply
```

## Environment variables
The project reads environment variables from the repository root `.env`.

1. Copy the example file:
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Fill in the required secrets and local URLs.

Important variables:
- `DATABASE_URL`: PostgreSQL connection string for Prisma
- `JWT_SECRET`: secret used to sign admin JWTs
- `AI_API_KEY`: primary AI provider key used by the backend
- `AI_MODEL`: model name for the AI provider
- `AI_BASE_URL`: OpenAI-compatible base URL
- `TELEGRAM_BOT_TOKEN`: Telegram bot token
- `BOT_API_BASE_URL`: backend bot endpoint base URL, usually `http://localhost:4000/api`
- `NEXT_PUBLIC_API_BASE_URL`: admin-facing backend API base URL

Compatibility notes:
- `AI_API_KEY`, `AI_MODEL`, and `AI_BASE_URL` are the primary variables.
- `GEMINI_API_KEY`, `GEMINI_MODEL`, and `OPENAI_BASE_URL` are still accepted as fallback aliases.

## Local development
### Prerequisites
- Node.js 20+
- npm 10+
- PostgreSQL 14+

### Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env` from `.env.example`.
3. Update `DATABASE_URL` and application secrets.
4. Generate Prisma client:
   ```bash
   npm run prisma:generate --workspace @sellora/backend
   ```
5. Run database migrations:
   ```bash
   npm run prisma:migrate --workspace @sellora/backend
   ```
6. Start the backend:
   ```bash
   npm run dev --workspace @sellora/backend
   ```
7. Start the admin app:
   ```bash
   npm run dev --workspace @sellora/admin
   ```
8. Start the Telegram bot:
   ```bash
   npm run dev --workspace @sellora/bot
   ```

Default local URLs:
- Admin: `http://localhost:3000`
- Backend: `http://localhost:4000`

## Workspace commands
- Install all workspaces: `npm install`
- Run all services together: `npm run dev`
- Build all workspaces: `npm run build`
- Typecheck all workspaces: `npm run typecheck`
- Backend only: `npm run dev --workspace @sellora/backend`
- Admin only: `npm run dev --workspace @sellora/admin`
- Bot only: `npm run dev --workspace @sellora/bot`

## Main backend endpoints
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/profile`
- `PUT /api/profile`
- `GET /api/products`
- `POST /api/products`
- `PUT /api/products/:id`
- `DELETE /api/products/:id`
- `GET /api/faqs`
- `POST /api/faqs`
- `PUT /api/faqs/:id`
- `DELETE /api/faqs/:id`
- `GET /api/leads`
- `GET /api/conversations`
- `GET /api/dashboard`
- `POST /api/bot/inbound`

## Security notes
- Keep `.env` private and never commit real secrets.
- Do not expose AI keys, database credentials, or JWT secrets to the frontend.
- All seller-facing resources must stay scoped by `sellerId`.
- AI output must be validated before it is persisted or returned.

## Deployment shape
- `apps/backend`: deploy as an API service with PostgreSQL access
- `apps/bot`: deploy as a separate worker process
- `apps/admin`: deploy as a Next.js web app

Recommended production setup:
- Managed PostgreSQL
- HTTPS for admin and backend
- Distinct production secrets
- Separate process or service for the bot worker

## GitHub readiness checklist
- `.env` stays ignored and contains no real production secrets
- `.env.example` documents all required variables
- `README.md` explains setup, commands, and deployment shape
- Prisma migrations are applied before backend startup
- No hardcoded private keys or tokens are committed
