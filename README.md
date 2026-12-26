# Delhomes

Property website with one owner account. Node 22.13 or newer, Express, and SQLite (built into Node). No build step.

    npm install
    ADMIN_PASSWORD='choose-a-long-one' npm start      # http://localhost:3000, admin at /admin

Without `ADMIN_PASSWORD`, a random password is printed once on first start. Change it later under Details.

| Setting | Purpose |
|---|---|
| `ADMIN_PASSWORD` | Password for the first start only |
| `DATA_DIR` | Where the database and uploaded photos live. On a host, point it outside the deployed folder so a new deploy never erases them, and back it up |
| `SITE_URL` | Public address, such as `https://delhomes.site`, used in search and sharing tags |
| `TRUST_PROXY` | Set to `1` behind a host's HTTPS proxy, so sign-in cookies are marked secure |
| `PORT` | Defaults to 3000 |

## Where things are
- `server.js`, `lib/validate.js`: API, sign-in, page tags, sitemap
- `public/js/app.js`: public pages. `admin.js`: dashboard. `store.js`: data access
- `public/brand`: logo (dark, white, square mark)
- `scripts/`: rebuilds the sample houses and photos

## Placeholders to replace
Phone, email, address and hours (Admin, Details); the four viewing answers in `public/js/app.js`; all sample houses (Admin, Details, Remove sample houses). Addresses and prices are invented. Sample photos come from Unsplash and Pexels, and interiors are not from the same house as the exterior in most listings.

New enquiries appear in the admin. They are not emailed.

## Hosting on Vercel

`lib/site.mjs` is a second version of `server.js` for Vercel, started by `api/index.mjs`. Change both when you change the API or page tags. Listings, enquiries, settings, purchases and uploaded photos live in a private Vercel Blob store, so a new deployment never erases them.

1. In Vercel, import this GitHub repository. `vercel.json` fills in the build settings.
2. Under Storage, create a **private** Blob store and connect it to the project.
3. Set `ADMIN_PASSWORD` for the first sign-in. After it is changed in the admin, the new password is used.
4. Set `SITE_URL` to the full address, and add the domain under Settings, Domains.

Visitors get pages up to a few minutes old, which keeps storage use low. The admin always reads the newest data.

## Purchases and payments

- Visitors press **Purchase** on a house. The request arrives in the admin under **Purchases**. No money is taken on the website.
- For each purchase the owner records the buyer, the agreed price and every payment. Paid and left are worked out from the payment lines.
- Each purchase has a private link for the buyer. It shows the balance and where to send the next payment. The owner can switch the payment details off for a buyer.
- On that page the buyer can press **I have sent this payment**. The purchase is then marked **Check payment** in the admin until the owner confirms or removes it.
- Buyers choose bank transfer, Cash App, PayPal or another way on the Purchase page, and see where to send the money. These details are edited at the top of **Details**.
- Starting payment details (`lib/samples.js`) only show on starting houses, and real ones only on houses with the owner's own photos (`payTo()` in `lib/purchases.js`). The signed-in owner sees both.
- A sold house stays in the list, marked as sold. Its page shows the buyer's name and the amount paid, unless the buyer or the owner switched that off.
- The text of the How to pay page is set under **Details**.
- Buyers, payments and bank accounts are never included in public pages. Bank accounts are set under **Details**.
- A house whose photos all come from `public/photos` counts as a starting house: it is kept out of search engines and purchase requests stay closed until the owner adds a photo.
- Sample house locations are in `scripts/places.mjs`. Example purchases are in `lib/samples.js`.
- The API lives twice, in `server.js` and `lib/site.mjs`. Change both.

## Descriptions

**Write it for me** fills the headline and description from the facts (`public/js/describe.js`), and the website does the same when either is left empty.
