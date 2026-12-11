# Local Clerk Webhook Setup

Clerk cannot deliver webhooks directly to `http://localhost:3000`. Use an HTTPS tunnel (such as `ngrok`) during local development so Clerk's **Development** instance (`ins_3GOp1PsbkrPLRUl30Q1HOiX2ado`) can call your local Next.js webhook handler at `/api/webhooks/clerk`.

> **IMPORTANT:** Configure webhooks ONLY in the Clerk **Development** instance (`touched-hedgehog-43.clerk.accounts.dev`). Never point a production Clerk webhook at a local tunnel.

## 1. Start the local app

```bash
npm run dev
```

Confirm the app is listening on `http://localhost:3000`.

## 2. Expose port 3000 with ngrok

In a separate terminal:

```bash
npx ngrok http 3000
```

Copy the generated HTTPS forwarding URL (for example `https://a1b2-c3d4.ngrok-free.app`).
Your local webhook endpoint URL is:

```text
https://<your-ngrok-domain>/api/webhooks/clerk
```

## 3. Configure the Webhook Endpoint in Clerk Dashboard (Development)

1. Open the Clerk Dashboard and switch to the **Development** instance (`ins_3GOp1PsbkrPLRUl30Q1HOiX2ado`).
2. Go to **Configure -> Webhooks -> Add Endpoint**.
3. Paste `https://<your-ngrok-domain>/api/webhooks/clerk` as the Endpoint URL.
4. Subscribe to **all** of the following event families:
   - **`user.*`**:
     - `user.created` — provisions user identity fields and grants invited role ONLY if a `PENDING`, unexpired `Invitation` exists in Postgres AND the user's primary email is verified in Clerk.
     - `user.updated` — idempotently syncs Clerk-owned identity fields (`firstName`, `lastName`, `username`, primary email + `emailVerified`, `phone`, `imageUrl`, `banned`, `locked`), ignoring stale events older than `lastSyncedAt`.
     - `user.deleted` — idempotently anonymizes the user record and cleans up private assets.
   - **`organization.*`**:
     - `organization.created` — upserts `University` by `clerkOrgId` (orgs created in Clerk Dashboard start unverified: `isVerified = false`).
     - `organization.updated` — updates `name`, `slug`, and `logoUrl` ONLY when values differ and event is newer than `lastSyncedAt`.
     - `organization.deleted` — soft-archives the university (`archivedAt` set, `isActive = false`), never hard-deletes.
   - **`organizationMembership.*`**:
     - `organizationMembership.created` — records membership in `OrganizationMembership` for display ONLY (never grants or changes `User.role`).
     - `organizationMembership.updated` — updates display membership role ONLY (never changes `User.role`).
     - `organizationMembership.deleted` — revokes display membership (`status = 'revoked'`).
5. Save the endpoint and copy its **Signing Secret** (`whsec_...`).

## 4. Set `CLERK_WEBHOOK_SECRET` locally

Add the signing secret to `.env.local` (which is gitignored and loaded automatically by Next.js):

```env
CLERK_WEBHOOK_SECRET=whsec_...
```

Restart `npm run dev` so Next.js picks up the updated `.env.local`.

## 5. Verify delivery

- In Clerk Dashboard -> **Webhooks -> Testing**, send a test `user.updated` or `organization.updated` event.
- Confirm the ngrok inspector (`http://127.0.0.1:4040`) shows `POST /api/webhooks/clerk` returning `200 OK`.
- Never commit `.env.local` or share `CLERK_WEBHOOK_SECRET`.
