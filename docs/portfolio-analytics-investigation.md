# Portfolio analytics investigation — 2 January 2027 (India time)

The reported admin values were 107 visits, 0 today, 167 clicks, 3 reviews,
40 downloads, 0 active users, and a 107-visit weekly chart. A read-only request
to https://www.5araang.in/api/analytics/visit returned 136 total visits and 0
QRWALLA visits during this investigation. This is a public API result, not a
direct audited database count: the old API hides errors and does not identify
its Supabase project. It cannot establish where the earlier 10k views went.

## Confirmed code defects and local changes

- Negative filters on nullable enrichment fields excluded legacy visits. Filters
  now retain NULL fields while continuing to exclude explicitly marked dev visits.
- History pagination silently stopped at 10,000 rows and silently stopped on a
  query error. It now reads all pages and reports failed pages as an error.
- Count query errors previously appeared as zero counts. Admin and public APIs
  now return 503, and the portfolio UI preserves its last successful data and
  shows an error. No rows are changed by these reporting fixes.
- Date filters now consistently use India time, with input validation.
- Active Now now counts live heartbeat sessions rather than recent page views.
- Public visit writes report missing configuration with 503 instead of a
  misleading successful skip. Browser visit requests use keepalive.
- Portfolio admin login and shared admin token verification had hardcoded
  credential fallbacks. These were removed; configured ADMIN_PASSWORD and
  JWT_SECRET are required. Tokens must use HS256 and have the admin claim.

## Environment and production access

No root .env file or relevant process environment variables were available in
this checkout. This says nothing about the production deployment's environment.
Never put the service role key or admin password in NEXT_PUBLIC_* variables.
Check the production environment and every domain alias point to the intended
portfolio deployment and Supabase project. Compare recent deployment/env edits.

With Node 22+ check local values without printing secrets:

```sh
node --env-file-if-exists=.env --env-file-if-exists=.env.local scripts/check_portfolio_analytics_env.mjs
node --test tests/portfolio-analytics.test.mjs
```

Use scripts/audit_portfolio_analytics.sql for read-only counts, date coverage,
legacy NULLs, schema, and policies in the intended production project. Review
Supabase auth/audit logs, database logs, Vercel deployment history and backups
before attributing a discrepancy to deletion or unauthorized access. Compare
like-for-like metrics: database page views exclude some development traffic;
hosting/CDN requests and independent analytics tools measure other events.

The additive 20270102_analytics_schema_compatibility.sql migration is prepared
for projects using the old visits schema. It preserves records and copies old
user_agent/ip_address fields into the current names when needed. It has NOT
been applied to production. Inspect the schema first.

No production configuration, credentials, database records, backups or deployments
were changed in this investigation. The source fixes still need deployment.

## Browser observations

The signed-in portfolio admin page showed All Months / All Years selected and
107 visits. Its visible weekly chart contained only 29 December through
1 January entries (17, 34, 27 and 29 visits). This is not proof that earlier
rows were deleted; it confirms the date selectors were not narrowing the total.
The Vercel project visible in the signed-in browser is pofilo-xfjg; its production
deployment listed the portfolio domain. Production environment variable values
and their change history have not been verified. Browser state changed during
inspection, so no configuration was edited.

Validation: all 10 targeted regression tests pass. These use synthetic legacy
records and mocked Supabase requests; they do not establish the live row count
or recover missing historical visits.

The production build compiled the source successfully, then stopped during page
data collection because the existing /api/auth/otp/send module requires Supabase
credentials that are absent locally. Existing warnings include missing icon
exports in the about/contact pages and Edge-runtime warnings in jose. No real
credentials were invented or placed into the checkout to bypass this check.
