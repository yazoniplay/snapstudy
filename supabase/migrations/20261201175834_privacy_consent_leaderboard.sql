-- Profile privacy, age and AI Coach consent fields.
-- IF NOT EXISTS keeps this schema snapshot safe when the live migration has already been applied.
alter table public.profiles
  add column if not exists birth_year integer,
  add column if not exists guardian_consent_at timestamptz,
  add column if not exists ai_coach_consent_at timestamptz,
  add column if not exists ai_coach_consent_version text,
  add column if not exists ai_coach_consent_accepted boolean not null default false,
  add column if not exists ai_coach_session_topics_opt_in boolean not null default false;

-- The existing owner-scoped INSERT, SELECT and UPDATE policies remain in force.
alter table public.profiles enable row level security;
