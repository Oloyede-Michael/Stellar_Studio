# Stellar Studio frontend

The Next.js app serves the Studio dashboard at `/dashboard` and the Stellar tools at `/dashboard/tools`. The shared wallet picker uses Stellar Wallets Kit. Transaction submission and contract deployment use Stellar Testnet.

Follow the [repository setup](../README.md#run-studio-with-a-hosted-backend) to configure the workspace API and start the frontend. Run `npm run build` from this directory to check the production build.

## Optional account sign-in

Studio supports guest workspaces with the existing workspace cookie. To enable accounts on Vercel, add these server-side environment variables:

- `BETTER_AUTH_SECRET` is a random secret of at least 32 characters.
- `BETTER_AUTH_URL` is the public Studio origin, such as `https://stellar-studio-psi.vercel.app`.
- `BETTER_AUTH_DATABASE_URL` is the connection string for a persistent PostgreSQL database.

Run `npm run auth:migrate` from this directory with the same database connection configured in the terminal or in `.env.local` before enabling sign-in. Account-linked projects require the current workspace API on Modal. For local development, set `BETTER_AUTH_SECRET` and omit the database URL to use `auth.db`, then run the same migration command.
