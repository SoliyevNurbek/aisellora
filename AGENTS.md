# Sellora AI Repository Rules

## Project Overview
- `Sellora AI` is a multi-tenant Telegram AI sales assistant SaaS.
- Stack:
  - Backend: Node.js, TypeScript, Express, Prisma, PostgreSQL
  - Bot: Telegraf
  - Admin: Next.js App Router, TypeScript, Tailwind CSS
  - AI: OpenAI-compatible/Gemini provider integration on the backend only

## Monorepo Layout
- `apps/backend`: REST API, Prisma schema, auth, CRM logic, AI orchestration
- `apps/bot`: Telegram bot worker that talks to the backend API
- `apps/admin`: Seller dashboard and onboarding UI
- `packages/shared`: Shared types, constants, and Zod schemas

## Coding Standards
- Use strict TypeScript everywhere.
- Prefer small modules with single responsibility.
- Validate external input with `zod`.
- Never trust Telegram payloads, request bodies, params, query strings, or AI output.
- Keep business logic in services, not controllers.
- Keep seller isolation explicit in every database query.
- Avoid `any`. If unavoidable, confine and narrow it quickly.
- Use descriptive names over abbreviations.
- Default to server-side data fetching in Next.js unless client state is required.

## Security Rules
- Never expose `GEMINI_API_KEY`, database credentials, or JWT secrets to the frontend.
- Store secrets only in `.env` files or deployment secrets.
- Protect admin routes with JWT auth.
- Rate limit public API endpoints and bot-facing endpoints.
- Hash passwords with `bcrypt`.
- Scope every seller-facing resource by `sellerId`.
- Reject AI responses that fail schema validation and return a safe fallback.

## Run Commands
- Install all workspaces: `npm install`
- Backend dev: `npm run dev --workspace @sellora/backend`
- Bot dev: `npm run dev --workspace @sellora/bot`
- Admin dev: `npm run dev --workspace @sellora/admin`
- Prisma generate: `npm run prisma:generate --workspace @sellora/backend`
- Prisma migrate dev: `npm run prisma:migrate --workspace @sellora/backend`
- Build all: `npm run build`

## Project Rules
- Keep API responses typed and consistent.
- Prefer composition over inheritance.
- Put AI prompt construction behind `apps/backend/src/ai`.
- Do not call Gemini directly from controllers or the frontend.
- Conversation summaries, lead scoring, and CRM state must be persisted server-side.
- When seller data is missing, the assistant must say it is unavailable rather than inventing values.

## Definition Of Done
- Relevant code compiles in its workspace.
- Core flows are implemented end to end:
  - seller auth
  - seller onboarding/profile
  - product and FAQ CRUD
  - lead and conversation listing
  - Telegram message -> AI sales agent -> CRM persistence
- Environment variables are documented in `.env.example`.
- README explains local setup and deploy shape.
- No hardcoded secrets, placeholder tokens, or exposed private keys.
