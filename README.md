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

## Kee Edition checkout

Buyers press **Buy this print** on the current Kee Edition (homepage and Print Shop). The site sets one copy aside for 35 minutes and sends them to Stripe's checkout page (30 minutes). When they pay, Stripe calls `/api/stripe-webhook`, which records an order in Studio and adds one to the sold count. If they don't pay, the copy goes back on sale by itself. Payments go to the Stripe account of The Warmth Around You LLC.

Until the Stripe settings below are in Vercel, nothing changes on the site: the button still opens the contact form and the count is still the hand-typed **Remaining** number.

**Where things live**

| File | What it does |
| --- | --- |
| `app/api/checkout/route.ts` | Sets a copy aside, then opens Stripe's checkout page. Reads price and title from Sanity, never from the page. |
| `app/api/stripe-webhook/route.ts` | Turns a paid checkout into an order and a sale; gives the copy back when a checkout expires. Safe to repeat. |
| `app/lib/checkout/stock.ts` | How copies left are worked out (edition size − sold − holds still running). |
| `app/lib/checkout/store.ts` | Stock and order writes, each checked against the version it read (Sanity `ifRevisionID`), so the last copy can't go to two people. |
| `app/lib/checkout/config.ts` | All settings below. |
| `app/(site)/thanks/page.tsx` | The page buyers land on after paying. |
| `sanity/schemaTypes/stockType.ts`, `orderType.ts` | **Stock** and **Orders** in Studio. Both save without drafts, so publishing a Kee Edition can never undo a sale. |

Stock documents are `stock-<edition id>` (live) and `stock-test-<edition id>` (test), so test sales never touch the real count. Orders are `orders.<Stripe session id>` and `orders.test.<…>`: Sanity keeps ids with a dot private, so buyers' names and addresses never show on the public API.

The first live checkout for an edition starts its sold count from the Kee Edition's **Remaining** field (edition size − remaining). Set that to the real number before going live; after that, correct the count in **Stock** (for example after a refund).

**Settings (Vercel environment variables)**

| Setting | Test (Preview) | Live (Production) |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | `sk_test_…` | `sk_live_…` (checkout refuses a key from the wrong mode) |
| `STRIPE_WEBHOOK_SECRET` | the test webhook's `whsec_…` | the live webhook's `whsec_…` |
| `CHECKOUT_MODE` | `test` (or unset) | `live` |
| `NEXT_PUBLIC_SITE_URL` | optional; the preview address is used if unset | `https://www.kee.gallery` |
| `SANITY_API_WRITE_TOKEN` | already set | already set |
| `CHECKOUT_SHIP_TO` | optional (placeholder `US`) | required: country codes, e.g. `US` or `US,CA` |
| `CHECKOUT_SHIPPING_CENTS` | optional (placeholder `0`) | required: flat shipping in cents, `0` for free |
| `CHECKOUT_SHIPPING_LABEL` | optional | optional, e.g. `Flat-rate shipping` |
| `CHECKOUT_SALES_TAX` | optional (off) | required: `true` (Stripe Tax on) or `false` |
| `CHECKOUT_TURNAROUND` | optional (placeholder) | required: line above the Pay button, e.g. how long until it ships |
| `CHECKOUT_RETURNS_URL` | optional | required: https link to the returns and refunds policy |
| `CHECKOUT_PRIVACY_URL` | optional | optional (Stripe also shows the one in its Dashboard) |
| `CHECKOUT_STATEMENT_SUFFIX` | optional | optional; default `KEEGALLERY`, so card statements read `<TWAY prefix>* KEEGALLERY` |

In live mode, checkout stays closed (the button goes back to the contact form) until every required setting is there. `CHECKOUT_SALES_TAX=true` also needs a registration added in Stripe under Tax > Registrations.

**Testing with Stripe test mode**

1. Put the test key in `.env.local` and run `npm run dev`.
2. In a second terminal: `stripe listen --forward-to localhost:3000/api/stripe-webhook`, and put the `whsec_…` it prints in `.env.local` as `STRIPE_WEBHOOK_SECRET`.
3. Pay with card `4242 4242 4242 4242`, any future date, any 3 digits, any ZIP. A declined card: `4000 0000 0000 0002`.
4. Check: the count drops by 1 and an order shows in Studio under Orders; closing the tab before /thanks still records the order; an unpaid checkout shows "on hold" and comes back after it expires (or expire it early in the Stripe Dashboard); resending `checkout.session.completed` from the Dashboard doesn't change the count.

Stripe sends receipts for live payments only, not test ones.
