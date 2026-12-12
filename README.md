# InteractUp Nexus

The deployable Next.js application is in [`client/`](./client/). The repository root contains project guidance; deploy `client/` as the Render service root.

## Run locally

From the repository root, run `npm run dev`. The root scripts forward development, build, and start commands to `client/`.

## Render

- **Root Directory:** `client`
- **Runtime:** Node
- **Build Command:** `corepack enable && pnpm install --frozen-lockfile && pnpm build`
- **Start Command:** `pnpm start`

See [`client/README.md`](./client/README.md) for local development and feature details.
