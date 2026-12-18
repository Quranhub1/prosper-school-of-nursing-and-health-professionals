# Prosper School of Nursing and Health Professionals

Responsive static website for Prosper SHS, with a Cloudflare Worker API and D1/R2-backed content management.

## Website

- **Public website:** https://quranhub1.github.io/psnms/
- **Admin Portal:** https://quranhub1.github.io/psnms/admin.html
- **Admin page in this repository:** `admin.html`

The Admin Portal is a separate page and is not part of the public website navigation. Use the direct URL above to open it. Sign in with the authorised administrator account; do not store passwords, access tokens or other secrets in this repository.

The Admin Portal supports website content management, admissions notices, school location and map publishing, media uploads, and SEO/analytics tools.

## Prosper SHS CMS administration

The public site uses the Cloudflare Worker API at `https://prosper-shs-api.kaigwaakram123.workers.dev`.

### First administrator setup

The first administrator is created through `POST /api/auth/setup`. This endpoint requires the Worker secret named `BOOTSTRAP_TOKEN`, supplied in the request header `X-Setup-Token`.

**Security: never put the actual BOOTSTRAP_TOKEN value in this README, source code, Git commits, screenshots, or other public files.** Store it only as a Cloudflare Worker secret:

1. In Cloudflare, open **Workers & Pages → prosper-shs-api → Settings → Variables and Secrets**.
2. Create or update `BOOTSTRAP_TOKEN` as a secret, not a plain-text variable.
3. Use that exact secret value in the admin page's first-time setup form.
4. Keep the token private. Rotate it in Cloudflare if it is exposed.

The token is separate from the administrator username and password. A placeholder such as `<your BOOTSTRAP_TOKEN secret>` is documentation only, not a usable token. If setup fails, inspect the `prosper-shs-api` Worker logs and confirm that the configured secret matches the submitted value.

## Run locally

Open `index.html` in a browser or serve this folder with any static HTTP server. No frontend build step is required.

## Production checklist

- Replace the CSS identity mark with the approved Prosper SHS logo if supplied.
- Add only Prosper-owned or properly licensed photographs.
- Verify official telephone numbers, email, postal address and social accounts.
- Have management verify mission, vision, programme status, durations, entry requirements, governance, office holders, fees and intake dates.
- Confirm enquiry and application forms are connected to the production backend.
- Verify the official domain, HTTPS, API CORS allowlist and Cloudflare Worker configuration after hosting changes.
- Keep administrator credentials and backend secrets outside source control.

The reference school's photographs, logo, personal identities, contact details and claims are not reused.

## SEO, analytics and image optimisation

See [SEO-AND-ANALYTICS.md](SEO-AND-ANALYTICS.md) for Google Search Console verification, sitemap submission, the admin analytics dashboard and image optimisation details.

## School management

See [SCHOOL-MANAGEMENT-GUIDE.md](SCHOOL-MANAGEMENT-GUIDE.md) for guidance on managing the website and its content.
