# House of Jewelux HQ Staff

Staff portal. Phase 1: sign-in with mandatory 2FA, 12 roles, staff management, audit log.

## Set up
1. Create a PostgreSQL database and a Clerk application for **staff only** (enable two-step verification).
2. Copy `.env.example` to `.env.local` and fill it in.
3. `npm install`
4. Set `DATABASE_URL` in the shell, then `npm run migrate -- owner@yourdomain.com` (creates the tables and the first owner).
   To copy the storefront products in once: `node scripts/import-content.mjs`.
5. `npm run dev`, sign in with that email, turn on two-step verification, sign in again.

Tests (no database or keys needed): `npm test`.

## Deploy (owner approval required)
Separate Vercel project with root directory `hq`, the same environment variables, and Node 22.
