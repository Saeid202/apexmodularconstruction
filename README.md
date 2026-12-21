This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## House size options

When house size options are added, the main product's price, dimensions and photos
represent the default 20ft size. Add other sizes in the seller product form with a
per-unit CAD price, dimensions in millimetres and at least one photo each. An
explicit 20ft option overrides the main product details. Buyers can select a size
on the product page; its photos, price and dimensions update together. Stock
remains shared at the product level.

Run the focused checks with `npx tsx scripts/test-size-options.ts`.

## Project submissions

Apply `supabase/migrations/069_project_inquiry_documents.sql` after the existing
inquiries schema. It creates private document storage; submissions are unavailable
until the migration is applied and the server's Supabase service role is configured.
Admins can review submissions and download documents under **Inquiries**. The form
does not send email notifications. Run
`node --import tsx --test tests\project-submissions.test.ts` for focused checks.

Apply `supabase/migrations/071_project_submission_uploads.sql` after migrations 069
and 070 for resumable direct uploads. There is no application-level document-count
or combined-size limit; Supabase's global per-file and account limits still apply.
Set the global file-size limit in Supabase Storage settings as needed. Uploads use
private storage and must finish within the provider's resumable upload lifetime.

Set `CRON_SECRET` in Vercel's production environment before deploying. The scheduled
daily cleanup removes abandoned or cancelled uploads after 48 hours; production
submissions are disabled if the secret is missing. For non-Vercel hosting, schedule
the cleanup endpoint in `vercel.json` with `Authorization: Bearer <CRON_SECRET>`.

Apply `supabase/migrations/070_project_inquiry_assignments.sql` after migration 069
to enable seller assignments. In **Admin > Inquiries**, assign an active seller to a
project; that seller can then view it and download its documents under **Seller
Centre > Projects**. Existing submissions remain private until assigned. Each project
can have one seller, and removing or changing the assignment revokes access.
Previously issued document download links expire after 60 seconds.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
