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

## Cloudflare (optional hosting)
`cloudflare/worker.js` is a second version of `server.js` that runs on Cloudflare Workers. Change both when you change the API or page tags. Listings, enquiries, settings and uploaded photos live in the Worker's Durable Object storage, so a redeploy does not erase them; deleting the Worker does.

    npx wrangler deploy                      # publish code or design changes
    npx wrangler secret put ADMIN_PASSWORD   # used only before the first start
    ADMIN_PASSWORD='...' node cloudflare/upload-photos.mjs https://the-site   # sample photos, once on a new site
