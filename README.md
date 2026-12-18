# Prosper School of Nursing and Health Professionals

Responsive static website for Prosper SHS, structured around the public information architecture of the supplied reference website.

Pages: Home, About, Campus Gallery, Governance, Offices, Programmes, Admissions, Apply Now, Contact, Students Guild, Student Portal, Co-curricular Activities, E-Library, Tutorials, E-Learning, and News & Announcements.

## Run
Open index.html in a browser or serve this folder with any static HTTP server. No build step is required.

## Prosper SHS CMS administration

The public site uses the Cloudflare Worker API at `https://prosper-shs-api.kaigwaakram123.workers.dev`. The admin dashboard is available at `/admin.html` on the published site.

### First administrator setup

The first administrator is created through `POST /api/auth/setup`. This endpoint requires the Worker secret named `BOOTSTRAP_TOKEN`, supplied in the request header `X-Setup-Token`.

**Security: do not put the actual BOOTSTRAP_TOKEN value in this README, source code, Git commits, screenshots, or other public files.** The GitHub repository may be public. Store the token only as a Cloudflare Worker secret:

1. In Cloudflare, open **Workers & Pages → prosper-shs-api → Settings → Variables and Secrets**.
2. Create or update `BOOTSTRAP_TOKEN` as a secret (not a plain-text variable).
3. Use that exact secret value in the admin page's first-time setup form.
4. Keep the token private. Rotate it in Cloudflare if it is exposed.

The token is separate from the administrator username and password. A placeholder such as `<your BOOTSTRAP_TOKEN secret>` is documentation only; it is not a usable token. If setup returns an error, inspect the `prosper-shs-api` Worker logs and confirm that the configured secret matches the value submitted.

## Production checklist
- Replace the CSS identity mark with the approved Prosper SHS logo if supplied.
- Add only Prosper-owned or properly licensed photographs.
- Verify official telephone numbers, email, postal address and social accounts.
- Have management verify mission, vision, programme status, durations, entry requirements, governance, office holders, fees and intake dates.
- Connect enquiry forms to a verified school email or secure backend.
- Connect the real student portal and learning management system URLs.
- Add approved news, events, partners, testimonials and gallery captions.

The reference school's photographs, logo, personal identities, contact details and claims are not reused.
