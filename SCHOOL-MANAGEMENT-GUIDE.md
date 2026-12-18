# St. Prosper College School Management Platform

## Deployment

The production deployment workflow applies every pending migration in `cloudflare/migrations` to the existing D1 database and then deploys the Worker. Merge the platform pull request into `main` to trigger that workflow. It requires the existing GitHub Actions secret `CLOUDFLARE_API_TOKEN`.

The new migration is `0004_school_management.sql`. It adds school records, student/staff portal accounts, portal sessions, audit logs and privacy-preserving page-view analytics.

## Administrator access

1. Open the Admin Portal directly: https://quranhub1.github.io/psnms/admin.html
2. Sign in with the existing authorised administrator account.
3. Select **School management** to open `management.html`.
4. The management page uses the same Worker authentication service.

The Admin Portal is a GitHub Pages frontend. Its CMS and management functions require the separate Cloudflare Worker API to be online and reachable. If the page opens but displays **Offline**, that indicates an API/connectivity issue rather than an incorrect Admin Portal URL. Check the Worker deployment, Worker logs, CORS allowlist and browser network response. Do not publish administrator credentials or Worker secrets in repository files.

## Student and staff records

For each student, create a **Students** record. Use a unique student reference in the Reference / ID field (for example, the school's own registration number). Add programme, intake, year, semester and contact details in the structured fields.

For each staff member, create a **Staff** record with the school's staff ID. Public profile fields are optional. Set **Show email publicly** or **Show phone publicly** to `yes` only when the staff member has approved publication.

Student and staff profiles remain available for internal administration. The public Student Portal and all portal sign-in/API routes are disabled. Portal accounts cannot be created or used.

## Academic and operational records

Use the relevant module to create courses, academic terms, enrolments, assessments, results, attendance, timetables, fee records, clinical placements, practical skills assessments, alumni profiles, events, documents and notices.

For a record that belongs to a particular student or staff member, enter that person's exact reference in **Linked student/staff reference**. That is how the portal associates the record with the correct account.

The additional details are stored as structured fields in D1. Enter only verified information. Do not put unnecessary sensitive medical or personal details into general notes.

## Public publishing

Records in the staff directory, alumni, events and public document centre appear only when their status is **published**.

- Staff contact details appear only when the relevant public-contact field is set to `yes`.
- Alumni contact information appears only when consent to contact is `yes`.
- Documents appear in the public Document Centre only when Access level is `public` and the URL is HTTPS.
- Published notices are shown in the public school information pages.

The E-Library remains a deliberately small landing page. It does not host copied or unlicensed textbooks. Add only links to resources the school is authorised to share.

## Audit, analytics and backups

The Audit trail records administrative changes to school records, admissions decisions and enquiries.

Website analytics count page views by page and day. They do not store visitor IP addresses, names or tracking cookies. Counts are approximate and rate-limited.

A scheduled Worker task creates a JSON data snapshot daily at 02:00 UTC in the existing private R2 bucket. Administrators can also create a snapshot immediately from the Backups panel. Backups are retained for 30 days and can be downloaded from **Backups** in the management dashboard. Snapshots include school records, admissions, enquiries, their status histories and page-view counts. They do not include uploaded media objects or password hashes. Keep a separate copy of downloaded backups.

## Important operational limits

- Fee records are for internal administrative tracking only. No online payment, mobile-money checkout, card gateway or payment collection is provided.
- Notices are published on the public website; automatic SMS, email and WhatsApp delivery is not configured.
- Student portal access is disabled. Administrator access remains available.
- The school must verify programme structures, fee schedules, grading rules, placement partners, staff publication permissions and retention policies before entering live records.

## Removed public services

Online learning and online tutorials have been removed from the public navigation and homepage. The old `e-learning.html` URL redirects to the homepage. The student portal page and API endpoints are deactivated; existing student/staff academic records remain in the administrator's internal school records. Online payments are not offered. The E-Library remains a simple information page.
