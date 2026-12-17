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

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Upload tool (`/upload`)

Drop images on `/upload` (or tap to pick, or paste), choose what they are, and each one is saved as a **draft** in Sanity for you to finish and publish in `/studio`.

- **Dispatch, "One a day" (the default):** each photo becomes a dispatch dated with the next free day after the last scheduled one. The site shows only dispatches dated today or earlier (Memphis time), so a big batch comes out one a day until the queue is empty. Use "Order by date taken" or the ↑/↓ arrows to set the order. To change an upcoming one, edit it in Studio; to move it, change its date.
- **Dispatch, "Save as drafts":** one draft per photo, dated when it was taken; publish them yourself.
- **Print Shop, Kee Edition, $1 More Drop:** one new draft per image. The title comes from the file name, and Dispatch's portrait/landscape setting is worked out from the image.
- **Essay, Project:** all images go into one draft, either a new one or an existing essay or project. Adding to a published one creates a draft of it, so the live page doesn't change until you publish.

Images over 4 MB are resized in the browser before upload, because of Vercel's request-size limit.

Setup (Vercel → Project → Settings → Environment Variables):

- `SANITY_API_WRITE_TOKEN`: from sanity.io/manage → API → Tokens, with **Editor** permissions
- `UPLOAD_PASSCODE`: any passphrase. The page asks for it once and remembers it on that device.
