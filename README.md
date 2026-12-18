# St. Prosper College of Health Sciences

Responsive static website for St. Prosper College, with a separate Cloudflare Worker API and D1/R2-backed content management.

## Live links

- **Public website:** https://quranhub1.github.io/psnms/
- **Admin Portal:** https://quranhub1.github.io/psnms/admin.html
- **Admin page in this repository:** `admin.html`

The Admin Portal is a separate page and is not included in the public website navigation. Use the exact direct URL above to open it. Sign in with an authorised administrator account. Never commit passwords, access tokens, bootstrap tokens or other secrets to this repository.

## Hosting and architecture

The current deployment separates the frontend from the backend:

| Component | Hosting / service | Purpose |
| --- | --- | --- |
| Public website and Admin Portal | GitHub Pages | Serves the static HTML, CSS, JavaScript and public assets |
| Backend API | Cloudflare Worker: `prosper-shs-api` | Handles CMS, authentication, admissions, enquiries and administrative API requests |
| Structured data | Cloudflare D1 | Stores CMS and school-management records |
| Uploaded media | Cloudflare R2 | Stores website images and other uploaded media |

**Backend API base URL:** https://prosper-shs-api.kaigwaakram123.workers.dev

The Admin Portal URL can load while the backend is unavailable. If the Admin Portal displays **Offline**, this usually indicates that the frontend cannot successfully reach the Worker API; it does not mean the Admin Portal URL is incorrect.

### Offline/API connectivity checks

1. Confirm that the `prosper-shs-api` Worker is deployed and healthy in Cloudflare.
2. Open the Worker logs in Cloudflare and check for request errors while loading or signing in to the Admin Portal.
3. Check the browser Developer Tools → **Network** and **Console** for failed API requests, HTTP errors or CORS messages.
4. Confirm the Worker CORS/origin allowlist includes the exact website origin: `https://quranhub1.github.io`. If the site is moved to a custom domain, add its exact HTTPS origin (including `www` if it is used) to the allowlist.
5. Confirm the frontend API base URL still points to the deployed Worker URL above.
6. After any Worker or frontend configuration change, retest administrator sign-in, CMS reads/writes, application submission and media uploads.

Do not expose secrets, authentication tokens or private request headers when sharing logs or screenshots. A successful GitHub commit or Pages deployment does not by itself prove that the Worker API is reachable.

## Managed Contact page background

The Contact Us page header background is managed from **Admin Portal → Site Images → Contact page images → Contact page header background**. Upload or replace the photograph there; the public Contact page loads the published image from the Cloudflare CMS automatically. If no image has been uploaded, the header remains on its standard background.

## Admin Portal capabilities

The Admin Portal supports website content management, admissions notices, school location and map publishing, media uploads, and SEO/analytics tools. It also provides access to the internal school-management functions described in [SCHOOL-MANAGEMENT-GUIDE.md](SCHOOL-MANAGEMENT-GUIDE.md).

## First administrator setup

The first administrator is created through `POST /api/auth/setup`. This endpoint requires the Worker secret named `BOOTSTRAP_TOKEN`, supplied in the request header `X-Setup-Token`.

**Security: never put the actual `BOOTSTRAP_TOKEN` value in this README, source code, Git commits, screenshots, or other public files.** Store it only as a Cloudflare Worker secret:

1. In Cloudflare, open **Workers & Pages → prosper-shs-api → Settings → Variables and Secrets**.
2. Create or update `BOOTSTRAP_TOKEN` as a secret, not a plain-text variable.
3. Use that exact secret value in the Admin Portal's first-time setup form.
4. Keep the token private. Rotate it in Cloudflare if it is exposed.

The token is separate from the administrator username and password. A placeholder such as `<your BOOTSTRAP_TOKEN secret>` is documentation only, not a usable token. If setup fails, inspect the `prosper-shs-api` Worker logs and confirm that the configured secret matches the submitted value.

## Run locally

Open `index.html` in a browser or serve this folder with any static HTTP server. No frontend build step is required. Backend-dependent functions still require a reachable configured Worker API and its Cloudflare resources.

## Production checklist

- Use only the approved St. Prosper College logo and Prosper-owned or properly licensed photographs.
- Verify official telephone numbers, email, postal address and social accounts.
- Have school management verify mission, vision, programme status, durations, entry requirements, governance, office holders, fees and intake dates.
- Confirm enquiry and application forms are connected to the production backend.
- Verify the official domain, HTTPS, frontend API base URL, Worker CORS allowlist and Cloudflare Worker configuration after hosting changes.
- Keep administrator credentials and backend secrets outside source control.
- Test the public website and Admin Portal independently after each deployment; also verify the API connection and core backend operations.

The reference school's photographs, logo, personal identities, contact details and claims are not reused.

## SEO, analytics and image optimisation

See [SEO-AND-ANALYTICS.md](SEO-AND-ANALYTICS.md) for Google Search Console verification, sitemap submission, the admin analytics dashboard, image optimisation and Admin Portal connectivity notes.

## School management

See [SCHOOL-MANAGEMENT-GUIDE.md](SCHOOL-MANAGEMENT-GUIDE.md) for guidance on managing internal school records, publishing public information, audit logs, analytics and backups.

## Public service scope

The E-Library is a simple information page. Online learning/e-learning, online payments and the public student portal are not offered. Student and staff records, where enabled, are managed internally by authorised administrators.
