-- CP-04c · Entrenamiento: plan y sesiones de cada persona.
-- Revisar en el chat antes de aplicar. No contiene datos reales. Escenarios de prueba: supabase/pruebas/20261224000007_entreno.sql
--
--   · training_plans     uno por persona: días, lugar, minutos, experiencia, logros, zonas por cuidar y ejercicios que quitó.
--   · training_sessions  una por persona y día: lo planeado, las series hechas, cómo se sintió y, si paró, por qué señal.
--
-- Reglas:
--   · Cada quien escribe solo lo suyo. Lee la dueña o el dueño, y quien reciba su permiso de compartir CON salud
--     (public.me_comparte(user_id, true)): las zonas por cuidar y las señales de dolor son datos de salud.
--   · Plan y sesión van en jsonb, con forma y tamaño limitados; la app valida el detalle al leer (libs/core/rutina.ts).
--   · Permisos explícitos solo para «authenticated»; «anon» no tiene nada.
-- Aditiva: no toca ninguna tabla existente.

create table public.training_plans (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  plan         jsonb not null check (jsonb_typeof(plan) = 'object' and coalesce(jsonb_typeof(plan->'dias') = 'array', false) and length(plan::text) <= 8000),
  creado       timestamptz not null default now(),
  actualizado  timestamptz not null default now()
);

create table public.training_sessions (
  user_id      uuid not null references auth.users(id) on delete cascade,
  fecha        date not null check (fecha between date '2026-01-01' and date '2100-01-01'),
  sesion       jsonb not null check (
                 jsonb_typeof(sesion) = 'object' and length(sesion::text) <= 20000
                 and coalesce(sesion->>'estado' in ('en_curso', 'hecha', 'detenida'), false)
                 and coalesce(sesion->>'fecha' = to_char(fecha, 'YYYY-MM-DD'), false)),
  creado       timestamptz not null default now(),
  actualizado  timestamptz not null default now(),
  primary key (user_id, fecha)
);

create trigger training_plans_actualizado    before update on public.training_plans    for each row execute function public.tocar_actualizado();
create trigger training_sessions_actualizado before update on public.training_sessions for each row execute function public.tocar_actualizado();

alter table public.training_plans    enable row level security;
alter table public.training_sessions enable row level security;

create policy planes_entreno_leer   on public.training_plans for select to authenticated using (user_id = auth.uid() or public.me_comparte(user_id, true));
create policy planes_entreno_crear  on public.training_plans for insert to authenticated with check (user_id = auth.uid());
create policy planes_entreno_editar on public.training_plans for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy planes_entreno_borrar on public.training_plans for delete to authenticated using (user_id = auth.uid());

create policy sesiones_entreno_leer   on public.training_sessions for select to authenticated using (user_id = auth.uid() or public.me_comparte(user_id, true));
create policy sesiones_entreno_crear  on public.training_sessions for insert to authenticated with check (user_id = auth.uid());
create policy sesiones_entreno_editar on public.training_sessions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy sesiones_entreno_borrar on public.training_sessions for delete to authenticated using (user_id = auth.uid());

revoke all on public.training_plans, public.training_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.training_plans, public.training_sessions to authenticated;
