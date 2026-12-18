# CDOE Sri Sri University — Result Portal

Students log in with **Registration No. + Date of Birth + Programme**, see their published result and download the
official **Semester Grade Card** PDF (the layout of `Docs/Grade Card.docx`). The examination office imports the COE
marks sheets, uploads students' dates of birth, reviews and publishes.

Stack: Next.js 16 (App Router) · React 19 · PostgreSQL via Prisma · PDFKit · SheetJS.

---

## Publishing a result (admin)

Admin console: `https://<your-domain>/admin`

1. **Upload Results** — upload the COE marks sheet exactly as received
   (e.g. `Aug 2025 Batch - 1st Sem BBA Marks - January 2026 Exam (Final) - For COE.xlsx`).
   Programme, semester, exam session, batch and backlog flag are read from the sheet title; check them, enter the
   **academic session** and each course's **credits** (not in the sheet), then validate.
   Errors (typos, totals that don't add up, marks above the maximum, duplicate students, blank marks) must be fixed in
   the Excel file and re-uploaded. Importing creates a **draft** batch; students can't see it yet.
2. **Students & DOB** — the COE sheets have no date of birth, which is the students' password. Upload a sheet with
   `Enrollment No. / Registration No.` and `Date of Birth` columns (`public/templates/SSU_Student_Details_Template.xlsx`,
   also linked on that page; DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY or real Excel dates). Upload it **after** the marks are
   imported, because students are created from the marks sheet. A preview shows what will change before you save.
3. **Publish / Batches** — the batch list shows how many students still lack a DOB. Preview any grade card (Students page →
   PDF), then **Publish**. The result declaration date on the grade cards is the publish date. **Unpublish** hides a batch again.

Re-uploading a programme/semester/academic session that already has results asks before replacing them.

### Marks sheet format

The COE sheets are read as they are. Per course, the row above the column headers holds `CODE : Course Title`
(merged across the course's columns), and the columns are any of:

| Layout | Columns per course |
|---|---|
| Standard | Assignment Submitted (Yes/No) · Marks Out of 100 · Marks Out of 30 · End Term Exam Appeared (Yes/No) · Marks Out of 70 · Total Out of 100 |
| Without Yes/No | Marks Out of 100 · Marks Out of 30 · Marks Out of 70 · Total Out of 100 |
| Other maxima | e.g. … Out of 20 · … Out of 70 · Out of 30 · Total Out of 50, or … Out of 50 · … · Out of 100 · Total Out of 150 |
| Internal only | Internal Marks Out of 50 (e.g. UHPC 101). Left out if no student has marks. |

Cell values: marks, `ABS` / `AB` / `No` (absent / not submitted), `NS`, `IA`, `RW`, `ZERO`. A backlog sheet with
"FOR REFERENCE" and "FOR RESULT PUBLICATION" blocks takes blank publication cells from the reference block.
A template is at `public/templates/SSU_COE_Marks_Template.xlsx`. An optional `Date of Birth` column is also read.

### Grading rules (from the official grade card)

- Assignment, end-term and final grades use the card's scale on percentages: ≥90 O (10), ≥80 A+ (9), ≥70 A (8),
  ≥60 B+ (7), ≥55 B (6), ≥50 C (5), ≥40 D (4), below 40 F (0). The final grade is on the course total.
- Assignment not submitted → `NS`; absent in end-term → `AB`; either one → course status `IA`, no final grade or grade point.
- Semester: any `RW` → Withheld; any `IA` → Incomplete (no SGPA); otherwise SGPA = Σ(credits × grade point) / Σ credits,
  Fail if any course is F.

These rules live in `src/lib/grading.ts`. If the university applies a different rule (e.g. a minimum end-term mark to
pass), change it there.

---

## Going live

### 1. Prerequisites

- A Linux server (2 vCPU / 2 GB RAM is plenty) with Docker, **or** any host that runs Node.js ≥ 20.9.
- A PostgreSQL database: the bundled one in `docker-compose.yml`, or Supabase (use the **Session pooler**
  connection string, port 5432).
- A domain with HTTPS (nginx / Caddy / Cloudflare in front of the app).

### 2. Configure

Copy `.env.example` to `.env` on the server and fill in:

```bash
JWT_SECRET=$(openssl rand -base64 48)      # required, ≥ 32 chars
POSTGRES_PASSWORD=$(openssl rand -base64 24) # docker-compose database only
DATABASE_URL=...                           # only when not using the bundled database
ADMIN_EMAIL=coe@srisriuniversity.edu.in
ADMIN_PASSWORD=...                         # ≥ 8 chars (longer is better)
TRUSTED_PROXY_COUNT=1                      # number of proxies in front (nginx = 1, Cloudflare + nginx = 2)
```

Never commit `.env`.

### 3a. Deploy with Docker (recommended)

```bash
docker compose up -d --build                 # applies the database schema on start
docker compose exec app node_modules/.bin/tsx prisma/seed.ts   # creates the admin account + programmes
```

The app listens on `127.0.0.1:3000`; point the reverse proxy at it, e.g. Caddy:

```
results.srisriuniversity.edu.in {
  reverse_proxy 127.0.0.1:3000
}
```

To use Supabase instead of the bundled database, set `DATABASE_URL` in the `app` service and remove the `postgres`
service.

### 3b. Deploy without Docker

```bash
npm ci
npx prisma db push          # creates / updates the ssu_results schema
npm run prisma:seed         # admin account + programmes (reads ADMIN_EMAIL / ADMIN_PASSWORD)
npm run build
cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/
cd .next/standalone && node server.js     # run under systemd or pm2; PORT defaults to 3000
```

Set `GRADE_CARD_STORAGE_PATH` to a persistent, writable folder (grade card PDFs are cached there).

### 3c. Deploy on Vercel + Supabase
- Supabase: copy the **Session pooler** (port 5432) and **Transaction pooler** (port 6543) strings from *Connect*.
  The direct `db.<ref>.supabase.co` address is IPv6-only and usually unreachable from an office network.
- From your own machine, with the session pooler URL: `DATABASE_URL=<session> npx prisma db push`, then
  `DATABASE_URL=<session> ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run prisma:seed`.
- Vercel environment variables: `DATABASE_URL` = transaction pooler URL + `?pgbouncer=true&connection_limit=1`,
  `JWT_SECRET` (`openssl rand -base64 48`), `TRUSTED_PROXY_COUNT=1`. Grade cards are cached in `/tmp` automatically.
- Set the Vercel function region to the one nearest the database. `.vercelignore` keeps `Docs`, `.env*` and test files out.

### 4. Before result day

1. Log in at `/admin`, check **Programmes** (names should match the sheet titles; add any missing).
2. Import one real sheet, upload its DOBs, publish, log in as a student and download the grade card. Compare it with
   the university's expectations.
3. Back up the database (Supabase: automatic; Docker: `docker compose exec postgres pg_dump -U ssu_user ssu_results > backup.sql`).

### Updating

`git pull && docker compose up -d --build` (schema changes are applied on start; a change that would delete data is
refused instead of applied).

---

## Development and tests

```bash
npm ci && cp .env.example .env    # point DATABASE_URL at a local database
npx prisma db push
SEED_SAMPLE_DATA=true npm run prisma:seed   # sample students for local testing only
npm run dev
```

End-to-end suite (refuses to run against a hosted database):

```bash
DATABASE_URL=postgresql://...local... JWT_SECRET=... ADMIN_PASSWORD=... BASE=http://127.0.0.1:4310 \
  COE_DIR="path/to/folder/with/COE/sheets" node review-deck/tests/e2e.mjs
```

Security: HttpOnly SameSite=Strict session cookies, bcrypt admin passwords, per-account lockout after repeated wrong
passwords / dates of birth (works across IPs), per-IP rate limits sized for shared campus networks, strict ownership
checks on every download, audit log of admin actions.
