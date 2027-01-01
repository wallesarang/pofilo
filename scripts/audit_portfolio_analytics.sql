-- READ ONLY. Run against the production project selected by the deployment URL.
-- No visitor IP addresses, browser details, API keys or passwords are returned.
SELECT current_database() AS database_name, now() AS checked_at;

SELECT count(*) AS raw_stored_visits,
       min(created_at) AS earliest_visit,
       max(created_at) AS latest_visit
FROM public.visits;

-- to_jsonb tolerates older schemas where enrichment columns do not exist.
WITH records AS (SELECT to_jsonb(v) AS row FROM public.visits v)
SELECT count(*) FILTER (WHERE row->>'city' IS NULL) AS missing_city,
       count(*) FILTER (WHERE row->>'country' IS NULL) AS missing_country,
       count(*) FILTER (WHERE row->>'source' IS NULL) AS missing_source,
       count(*) FILTER (WHERE row->>'referrer' IS NULL) AS missing_referrer
FROM records;

SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS india_date,
       count(*) AS stored_visits
FROM public.visits
GROUP BY 1 ORDER BY 1 DESC LIMIT 30;

SELECT CASE
         WHEN page ILIKE '%qrwalla.in%' THEN 'qrwalla'
         WHEN page ILIKE '%whape%' OR page ILIKE '%5175%' OR
              page ILIKE '%wapi%' OR page ILIKE '%wacapi%' THEN 'whape'
         ELSE 'portfolio'
       END AS site, count(*) AS stored_visits
FROM public.visits GROUP BY 1;

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'visits'
ORDER BY ordinal_position;

SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'public' AND tablename = 'visits';
-- Deletion/reset attribution additionally requires the provider's audit logs,
-- deployment/env history and backups. Row counts cannot establish a compromise.
