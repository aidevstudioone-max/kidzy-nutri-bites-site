# Kidzy Nutri Bites: setup and handover

## How it fits together

| Part | Where | What it does |
|---|---|---|
| Website | GitHub Pages (later Vercel or the client's domain) | The shop customers see |
| Database | Supabase (free plan) | Products, prices, photos, settings, reviews, orders, visit counts |
| Admin panel | `yoursite/admin/` | Owner logs in, edits the shop, sees orders and analytics |
| Orders | WhatsApp | Customer fills the cookie jar, taps send, WhatsApp opens with the order. The order is also saved for the admin's order history. |

| Path | What it is |
|---|---|
| `index.html`, `assets/app.js` | The shop |
| `assets/config.js` | Supabase project URL + publishable key (both public by design) + admin usernames |
| `admin/` | Admin panel |
| `supabase/setup.sql` | Creates the tables, security rules and starting content |
| `content/site.json` | Backup copy of the shop content, used only if the database can't be reached |
| `vendor/` | Supabase's browser library (pinned version, served from this site) |

## 1. Create the database (about 10 minutes)

1. Go to **supabase.com**, sign up (free), and click **New project**.
   - Name: `kidzy-nutri-bites` · Region: **Mumbai** (closest to customers) · set a database password and keep it safe.
2. When the project is ready, open **SQL Editor → New query**, paste everything from `supabase/setup.sql`, and click **Run**. It should finish with "Success".
3. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up". Only accounts you add yourself can then exist.
4. **Authentication → Users → Add user → Create new user**: enter the admin email and a password, and tick **Auto Confirm User**.
   Supabase does not accept passwords shorter than 6 characters; use 8 or more.
5. Back in **SQL Editor**, run this line with that email to make the account an admin:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'ADMIN-EMAIL-HERE';
   ```
6. **Authentication → URL Configuration**:
   - Site URL: `https://aidevstudioone-max.github.io/kidzy-nutri-bites-site/admin/`
   - Redirect URLs: add the same address. (Update both when the site moves to Vercel or a domain.)
7. **Project Settings → API Keys**: copy the **Project URL** and the **Publishable key** (starts with `sb_publishable_`).
   **Never** copy the *secret* / *service_role* key anywhere.

## 2. Connect the site

Put the two values from step 7 into `assets/config.js`, and map the short username to the admin email:

```js
supabaseUrl: 'https://xxxx.supabase.co',
publishableKey: 'sb_publishable_...',
usernames: { admin: 'ADMIN-EMAIL-HERE' }
```

Commit, wait a minute for GitHub Pages, then open `yoursite/admin/`.

## What the owner can do in /admin

- **Analytics**: orders, sales, average order, jars sold, visitors, best sellers, busiest days and times, top areas, where visitors come from, and a list of ideas to grow sales based on those numbers.
- **Traffic**: visitors by **state**, with a city picker for each state (India only; visitors from abroad are counted as "Outside India"), visitors and page views (compared with the period before), returning visitors, where visitors come from (Instagram, Google, WhatsApp…), how many visitors add a cookie, open the jar and send an order, the most-added cookies, busiest visiting times and devices. It also lists ready-made **tracked links** (Instagram bio, story sticker, DM replies, WhatsApp status, WhatsApp chats, Google profile). Use these instead of the plain address so each source shows up separately.
- **Sales** also shows **orders and sales by state** and **top cities by sales**, plus ideas when one state dominates or sends many visitors but few orders.
- **Orders**: every order from the website, with status (New → Confirmed → Delivered / Cancelled), private notes, search, and CSV download.
- **Cookies**: add, edit, reorder, delete, change prices and photos, mark sold out.
- **Shop settings**: WhatsApp number, pause orders, notice banner, laddu section, main photos.
- **Reviews**: add, edit, delete.
- **Account**: change password, change login email.
- **Forgot password?** on the login screen emails a reset link.

## Handover to the client

1. In `/admin` → **Account**, change the login email to the client's email (they confirm it from their inbox), or add a new user for them in Supabase (step 1.4–1.5) and delete the test user.
2. In `assets/config.js`, change `usernames` to the client's chosen username → their email.
3. The client sets their own password with **Forgot password?**, or in **Account**.
4. In **Shop settings**, change the WhatsApp number to the client's.
5. In **Orders**, delete the test orders.
6. Transfer the Supabase project to the client's own Supabase organisation (Project Settings → General → Transfer project) and the GitHub repo to their account, or keep both under Thikaana if you maintain the site.
7. If the site moves (Vercel or a domain), update the Site URL and Redirect URLs in step 1.6.

## Security notes

- Every table has Row Level Security. Visitors can only read shop content. They cannot read orders or visit logs, or change anything. Orders go through `place_order()`, which recalculates prices on the server, limits quantities to 20 a cookie, and rejects orders when ordering is paused.
- Only accounts listed in `public.admins` can edit, upload photos or see orders. New sign-ups are switched off.
- Both pages use a strict Content Security Policy. The Supabase library is served from this site, not a third-party CDN.
- **Visitor location** is looked up in the visitor's browser by GeoJS (get.geojs.io), a free service that turns the visitor's internet address into an approximate country, state and city. Only those three are saved; the internet address is never sent to the database. State is usually right; city can be off, especially on mobile data. If GeoJS is unreachable the visit is still counted, just without a location.
- Visit and action counting (page visits, cookie added, jar opened, order sent, WhatsApp tapped) stores no IP addresses, names or contact details: only the referring website or link tag, device type and a random browser ID.
- The publishable key in `config.js` is meant to be public. The secret key must never appear in this repo.
- Turn on two-factor login for the GitHub and Supabase accounts.
- Free Supabase projects pause after a week with very little activity. Normal shop traffic keeps it active; if it ever pauses, restore it from the Supabase dashboard, or upgrade to Pro for a shop that must never pause.
- Supabase's built-in email sender is limited to a few emails per hour, which is fine for password resets. For more, connect your own email service under Authentication → SMTP.
