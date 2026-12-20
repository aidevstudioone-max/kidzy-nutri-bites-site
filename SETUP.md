# Kidzy Nutri Bites: going live

## What's in this folder

| Path | What it is |
|---|---|
| `index.html` | The website |
| `assets/app.js` | The site's script (cookie jar, animations, loading content) |
| `content/site.json` | **All editable content**: products, prices, photos, stock, WhatsApp number, reviews |
| `images/` | Photos |
| `.pages.yml` | Admin panel setup for Pages CMS |
| `admin/` | Owner login page at `yoursite/admin` (username + password, forgot-password and change-login screens) |
| `content/admin.json` | The /admin username and password code (SHA-256, never the plain password) |

There is no database and no server. The site is plain files. The owner's edits change `content/site.json` and `images/`, and the site reads them on every visit.

## 1. Put it on GitHub Pages (about 10 minutes)

1. Create a new **public** repository (GitHub Pages on a free account needs a public repo; nothing secret is in these files).
2. Upload everything in this folder, including the hidden `.pages.yml`.
3. Repository → **Settings → Pages** → Source: *Deploy from a branch* → `main` / `(root)` → Save.
4. After a minute the site is live at `https://<account>.github.io/<repo>/`.
5. Optional: add the client's own domain under Settings → Pages → Custom domain, and tick **Enforce HTTPS**.

## 2. Turn on the admin panel (Pages CMS)

1. Go to **https://app.pagescms.org** and sign in with the GitHub account that owns the repo.
2. Open the repository. Pages CMS reads `.pages.yml` and shows a form called **Shop, products and prices**.
3. Invite the owner **by email** (Collaborators). They don't need a GitHub account or access to the code.
4. The owner goes to **yoursite/admin**, taps *Open the admin panel*, logs in, edits prices, swaps photos, marks items sold out, and clicks **Save**.
5. Each save updates the repo. GitHub Pages redeploys automatically, usually within a minute or two (check the repo's **Actions** tab).

## 3. Switch the WhatsApp number from testing to the owner

The number is currently the test number **919022683699**.
In the admin panel change **WhatsApp number for orders** to the owner's number (country code + number, digits only, e.g. `919555611935`) and save.

## 4. Security checklist before launch

- [ ] Turn on **two-factor authentication** on the GitHub account that owns the repo, and on every account with write access.
- [ ] Keep repo collaborators to the minimum (only you). The owner gets access via Pages CMS email invite only.
- [ ] Settings → Branches → add a protection rule on `main` blocking force-pushes and deletion.
- [ ] Settings → Pages → **Enforce HTTPS** ticked.
- [ ] Never put passwords, API keys or payment details in this repo; it is public.

## How the site protects itself

- No server, login page, database or payment form on the public site, so there is nothing there to break into.
- A Content Security Policy only allows scripts from the site itself, and images from the site itself.
- Everything from `site.json` is shown as plain text, never as code. Photo paths must point inside `images/`. Prices, quantities (max 20 per item) and the phone number are checked before use.
- Orders are a pre-filled WhatsApp message. A customer can edit that message before sending, so the owner should always confirm the price in the WhatsApp chat before dispatching.

## Admin login (/admin)

- Testing login: username `admin`, password set by Thikaana for testing.
- **Forgot password?** on the login screen tells the owner to contact the person named in *Who to contact for a forgotten password*.
- **At handover:** sign in at /admin, choose **Change username or password**, enter the client's new username and a password of 10+ characters, then paste the two values it shows into **Admin login** in Pages CMS and save. Also update *Who to contact*.
- This screen is a front door only. The site has no server, so it cannot truly lock anything; editing is protected by the Pages CMS sign-in behind it. Don't reuse this password anywhere else.
