# AI Academy

A member workspace for practical AI education. The course hub brings together video lessons, field guides, reusable prompts, and workshop replays. Members can bookmark resources, track course completion, save a prompt, work through a monthly challenge, and add workshops to their calendars.

## Run the preview

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open [the learning desk](http://127.0.0.1:5173) or [the course hub](http://127.0.0.1:5173/videos). The standalone preview uses embedded PostgreSQL (PGlite) in `.data/preview`. A browser cookie identifies each preview workspace. The preview has no payment or email connections.

```sh
npm test
npm run build
npm run demo
```

`npm run demo` serves the compiled preview. With it running, use `npx playwright install chromium` and `npm run test:browser` for the desktop, mobile, and staff browser checks. Stop the development server before starting it on the same port.

## Member and staff workflows

- **Overview** features the monthly challenge, the next two live sessions, and a selection from the course hub.
- **Course hub** contains an original 38-second video, a workflow field guide, and an editable prompt builder. Members can filter by format, save resources, and move between lessons. Completing the three starter resources also completes the foundations challenge.
- **Live sessions** shows Helsinki time, calendar downloads, published join links, and available replays. The December 22, 2026 workshop and tentative January 6, 2027 clinic are seeded. Staff can change titles, timing, hosts, and links.
- **Staff** at `/staff` lets Academy staff publish or unpublish video lessons, schedule sessions, add replay URLs, and inspect membership records. YouTube, Vimeo, MP4, and WebM play inline. Other HTTPS recording links open at the provider. Use the video host’s own privacy controls for paid recordings.
- **Membership** shows the member’s access and billing period and links to the provider’s management page and receipt when supplied.

## Connect live services

The React client and Express API use a single origin. Use an HTTPS Node host with a persistent process or container. Production serves `dist/` and the starter video from `media/`. Keep those folders, `server/`, `db/`, and production dependencies in the release.

1. Copy `.env.example` to `.env`. Set `APP_URL` to the portal origin. Provide the Supabase project URL, publishable key, and a server-only PostgreSQL connection string for the Academy database. Use a TLS connection. Run `npm run db:setup` once with a database role allowed to create the private `academy` schema. The command can be run again without changing existing session records. Keep `academy` outside the Data API’s exposed schemas. The server role needs usage on this schema and read/write access to its tables.
2. Enable Supabase email authentication and email confirmation. Set the site URL to `APP_URL`. Configure Resend SMTP using a verified sending domain. Include `{{ .Token }}` in both the **Confirm signup** and **Magic link** templates. Members sign in using the emailed code. Only confirmed addresses with current orders receive course access. Staff access is assigned in trusted Supabase Auth **app_metadata** with `academy_admin` set to `true`.
3. Set up the Academy subscription in Digistore24. Configure the approved $49 monthly plan, first-month trial, and any extended winner offer there. Set `DIGISTORE_CHECKOUT_URL` to its hosted checkout, `DIGISTORE_PRODUCT_ID` to the corresponding main product, and `DIGISTORE_API_KEY` to a server-side key with `getPurchase` permission. Match the checkout email to the member’s sign-in email.
4. Configure a generic Digistore24 IPN for that product at `https://YOUR-PORTAL/api/billing/digistore`. Use SHA-512 with original lowercase parameter names, POST form encoding, and the same passphrase as `DIGISTORE_IPN_SECRET`. Enable signup, payment, missed payment, cancellation, resumption, refund, chargeback, and final-period events. Set `DIGISTORE_MODE=test` for test orders and `live` for live orders. The handler checks the signature, mode, product, subscription type, and current provider order before changing access. The billing period comes from the order or signed next-payment date. Cancellation and missed payment remove access. Each protected request checks membership and expiry.
5. Set `RESEND_API_KEY` and `RESEND_FROM` for the one-time welcome email. Digistore24 issues the billing documents. The portal displays the provider’s receipt or invoice link.
6. Run `npm run build` followed by `npm start`. Complete a provider test checkout, receive the welcome and sign-in messages, publish a lesson from a staff account, cancel the test subscription, and verify that the member loses access. Configure a live checkout only after that end-to-end test.

Local automated tests exercise the HTTP API against PostgreSQL semantics with provider fixtures. Live email delivery, vendor webhooks, and card processing require a configured test merchant and email domain.

See the [Supabase email OTP guide](https://supabase.com/docs/reference/javascript/auth-signinwithotp), [Resend’s Supabase SMTP guide](https://resend.com/docs/send-with-supabase-smtp), and [Digistore24 IPN events](https://dev.digistore24.com/hc/en-us/articles/32480561422353-Events) for provider configuration.
