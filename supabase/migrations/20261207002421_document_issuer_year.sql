-- Ahmed's review (2026-12-06): the public documents list shows who issued
-- each document and the year, beside its title (§6.12). Additive only: every
-- column is nullable, so the deployed code keeps working while this runs.
-- Limits match packages/shared: issuer ≤ 200 (MAX_SHORT_TEXT_LENGTH), year
-- 1950–2100 (DOCUMENT_YEAR_MIN/MAX).
-- RLS stays as it is: the same rows as before. authenticated reads columns
-- one by one (client_work), so the new ones get the same column grant.
-- service_role has the table-wide grant, which covers new columns. anon
-- reads nothing; the public list reads through the service client.

alter table public.documents
  add column issuer_ar text check (char_length(issuer_ar) between 1 and 200),
  add column issuer_en text check (char_length(issuer_en) between 1 and 200),
  add column year smallint check (year between 1950 and 2100);

grant select (issuer_ar, issuer_en, year) on table public.documents to authenticated;
