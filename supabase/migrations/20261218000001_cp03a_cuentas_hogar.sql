-- CP-03a · Cuentas, hogar y datos personales con RLS.
-- Revisar en el chat antes de aplicar. No contiene datos reales.
-- Reglas:
--   · Lo individual (perfil, salud, hábitos) solo lo ve su dueño, salvo que él lo comparta (share_grants).
--   · Compartir es decisión de cada persona, nunca del administrador; solo con alguien de su mismo hogar.
--   · Lo del hogar (menú, mercado) lo ven sus miembros; lo editan admin e integrantes; los invitados solo leen.
--   · Todo hogar ve de cada miembro una «tarjeta» mínima (nombre, color, lo que no come, factor de porción)
--     para que el menú compartido funcione aunque no haya nada compartido.
--   · El proyecto no da acceso automático: los permisos van explícitos, solo para «authenticated».

-- ───────────── Utilidades ─────────────
create or replace function public.tocar_actualizado() returns trigger
language plpgsql set search_path = '' as $$
begin new.actualizado := now(); return new; end $$;

-- ───────────── Tablas ─────────────
create table public.profiles (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  nombre            text not null check (length(nombre) between 1 and 60),
  apellido          text not null default '' check (length(apellido) <= 60),
  celular           text check (celular ~ '^\+[0-9]{7,15}$'),
  nacimiento        date check (nacimiento between date '1900-01-01' and current_date),
  sexo              text not null default 'unspecified' check (sexo in ('female','male','unspecified')),
  estatura_cm       numeric(5,1) check (estatura_cm between 100 and 250),
  peso_kg           numeric(5,1) check (peso_kg between 25 and 350),
  peso_fecha        date,
  peso_objetivo_kg  numeric(5,1) check (peso_objetivo_kg between 25 and 350),
  actividad         text not null default 'light' check (actividad in ('sedentary','light','moderate','high','very_high')),
  objetivo          text not null default 'bienestar' check (objetivo in ('bajar','mantener','subir','fuerza','movilidad','resistencia','bienestar')),
  premio            text check (length(premio) <= 120),
  no_como           text[] not null default '{}',
  factor_porcion    numeric(3,2) check (factor_porcion between 0.6 and 1.8),
  ocultar_numeros   boolean not null default false,
  color             text not null default '#ff9aa8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  creado            timestamptz not null default now(),
  actualizado       timestamptz not null default now()
);

create table public.health_notes (
  user_id                     uuid primary key references auth.users(id) on delete cascade,
  condicion_especial          boolean not null default false,
  notas                       text check (length(notas) <= 4000),
  indicaciones_profesionales  text check (length(indicaciones_profesionales) <= 4000),
  actualizado                 timestamptz not null default now()
);

create table public.households (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (length(nombre) between 1 and 60),
  creado_por  uuid not null references auth.users(id) on delete cascade,
  creado      timestamptz not null default now()
);

create table public.household_members (
  household_id  uuid not null references public.households(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  rol           text not null default 'integrante' check (rol in ('admin','integrante','invitado')),
  unido         timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index on public.household_members (user_id);

create table public.invitations (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households(id) on delete cascade,
  codigo_hash   text not null unique,             -- sha256 del código; el código solo se muestra una vez
  correo        text,                             -- opcional: a quién se le envió (no se valida contra la cuenta)
  rol           text not null default 'integrante' check (rol in ('integrante','invitado')),
  creada_por    uuid not null references auth.users(id) on delete cascade,
  vence         timestamptz not null default now() + interval '7 days',
  usada_por     uuid references auth.users(id) on delete set null,
  usada_en      timestamptz
);
create index on public.invitations (household_id);

create table public.share_grants (
  de_user       uuid not null references auth.users(id) on delete cascade,
  para_user     uuid not null references auth.users(id) on delete cascade,
  incluye_salud boolean not null default false,  -- perfil y hábitos siempre; salud solo si se marca
  creado        timestamptz not null default now(),
  primary key (de_user, para_user),
  check (de_user <> para_user)
);
create index on public.share_grants (para_user);

create table public.meal_plans (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households(id) on delete cascade,
  inicio           date not null,
  ciclo            text not null default 'semanal' check (ciclo in ('semanal','quincenal','mensual')),
  menu             jsonb not null,                -- misma forma que Menu de libs/core/menu.ts
  comprados        text[] not null default '{}',
  actualizado_por  uuid references auth.users(id) on delete set null,
  actualizado      timestamptz not null default now(),
  unique (household_id, inicio)
);

create table public.habit_logs (
  user_id  uuid not null references auth.users(id) on delete cascade,
  fecha    date not null,
  habitos  text[] not null default '{}'
           check (habitos <@ array['verduras','casa','movimiento','agua','descanso']::text[]),
  primary key (user_id, fecha)
);

create table public.consents (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  tipo       text not null check (tipo in ('privacidad','compartir_perfil','compartir_salud','subir_datos_locales')),
  otorgado   boolean not null,
  fecha      timestamptz not null default now()
);
create index on public.consents (user_id);

create trigger profiles_actualizado     before update on public.profiles     for each row execute function public.tocar_actualizado();
create trigger health_notes_actualizado before update on public.health_notes for each row execute function public.tocar_actualizado();
create trigger meal_plans_actualizado   before update on public.meal_plans   for each row execute function public.tocar_actualizado();

-- ───────────── Funciones de acceso (security definer, sin recursión de RLS) ─────────────
create or replace function public.es_miembro(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m where m.household_id = h and m.user_id = auth.uid())
$$;

create or replace function public.puede_editar_hogar(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = h and m.user_id = auth.uid() and m.rol in ('admin','integrante'))
$$;

create or replace function public.es_admin(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = h and m.user_id = auth.uid() and m.rol = 'admin')
$$;

-- Solo pregunta por quien llama: nadie puede sondear si otros dos usuarios comparten hogar.
create or replace function public.comparto_hogar_con(otro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.household_members x
                 join public.household_members y on y.household_id = x.household_id
                 where x.user_id = auth.uid() and y.user_id = otro)
$$;

-- ¿El dueño me comparte sus datos? (y además seguimos en el mismo hogar)
create or replace function public.me_comparte(dueno uuid, salud boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.share_grants g
                 where g.de_user = dueno and g.para_user = auth.uid()
                   and (not salud or g.incluye_salud))
     and public.comparto_hogar_con(dueno)
$$;

-- Tarjeta mínima de cada miembro, para menú y porciones del hogar.
create or replace function public.tarjetas_del_hogar(h uuid)
returns table (user_id uuid, nombre text, color text, rol text, no_como text[], factor_porcion numeric)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.nombre, p.color, m.rol, p.no_como, p.factor_porcion
  from public.household_members m
  left join public.profiles p on p.user_id = m.user_id
  where m.household_id = h and public.es_miembro(h)
$$;

-- Crear hogar: quien lo crea queda como admin.
create or replace function public.crear_hogar(nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  insert into public.households (nombre, creado_por) values (nombre, auth.uid()) returning id into nuevo;
  insert into public.household_members (household_id, user_id, rol) values (nuevo, auth.uid(), 'admin');
  return nuevo;
end $$;

-- Invitar: devuelve el código una sola vez; en la base solo queda su huella.
create or replace function public.crear_invitacion(h uuid, correo text default null, rol text default 'integrante') returns text
language plpgsql security definer set search_path = '' as $$
declare codigo text;
begin
  if not public.es_admin(h) then raise exception 'Solo el administrador del hogar invita'; end if;
  if rol not in ('integrante','invitado') then raise exception 'Rol no válido'; end if;
  codigo := encode(extensions.gen_random_bytes(18), 'base64');
  codigo := translate(codigo, '+/=', '-_');
  insert into public.invitations (household_id, codigo_hash, correo, rol, creada_por)
  values (h, encode(extensions.digest(codigo, 'sha256'), 'hex'), correo, rol, auth.uid());
  return codigo;
end $$;

create or replace function public.aceptar_invitacion(codigo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invitations;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select * into inv from public.invitations
   where codigo_hash = encode(extensions.digest(codigo, 'sha256'), 'hex')
   for update;
  if inv.id is null or inv.usada_en is not null or inv.vence < now() then
    raise exception 'Invitación no válida o vencida';
  end if;
  insert into public.household_members (household_id, user_id, rol)
  values (inv.household_id, auth.uid(), inv.rol) on conflict do nothing;
  update public.invitations set usada_por = auth.uid(), usada_en = now() where id = inv.id;
  return inv.household_id;
end $$;

-- ───────────── RLS ─────────────
alter table public.profiles          enable row level security;
alter table public.health_notes      enable row level security;
alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.invitations       enable row level security;
alter table public.share_grants      enable row level security;
alter table public.meal_plans        enable row level security;
alter table public.habit_logs        enable row level security;
alter table public.consents          enable row level security;

-- Perfil
create policy perfil_leer   on public.profiles for select to authenticated using (user_id = auth.uid() or public.me_comparte(user_id));
create policy perfil_crear  on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy perfil_editar on public.profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy perfil_borrar on public.profiles for delete to authenticated using (user_id = auth.uid());

-- Salud
create policy salud_leer   on public.health_notes for select to authenticated using (user_id = auth.uid() or public.me_comparte(user_id, true));
create policy salud_crear  on public.health_notes for insert to authenticated with check (user_id = auth.uid());
create policy salud_editar on public.health_notes for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy salud_borrar on public.health_notes for delete to authenticated using (user_id = auth.uid());

-- Hogar (se crea con crear_hogar)
create policy hogar_leer   on public.households for select to authenticated using (public.es_miembro(id));
create policy hogar_editar on public.households for update to authenticated using (public.es_admin(id)) with check (public.es_admin(id));
create policy hogar_borrar on public.households for delete to authenticated using (public.es_admin(id));

-- Miembros (se entra con crear_hogar o aceptar_invitacion)
create policy miembros_leer   on public.household_members for select to authenticated using (public.es_miembro(household_id));
create policy miembros_rol    on public.household_members for update to authenticated using (public.es_admin(household_id)) with check (public.es_admin(household_id));
create policy miembros_salir  on public.household_members for delete to authenticated using (user_id = auth.uid() or public.es_admin(household_id));

-- Invitaciones (se crean con crear_invitacion)
create policy invitaciones_leer   on public.invitations for select to authenticated using (public.es_admin(household_id));
create policy invitaciones_borrar on public.invitations for delete to authenticated using (public.es_admin(household_id));

-- Compartir: cada quien decide lo suyo, y solo con alguien de su hogar
create policy compartir_leer   on public.share_grants for select to authenticated using (de_user = auth.uid() or para_user = auth.uid());
create policy compartir_crear  on public.share_grants for insert to authenticated with check (de_user = auth.uid() and public.comparto_hogar_con(para_user));
create policy compartir_editar on public.share_grants for update to authenticated using (de_user = auth.uid()) with check (de_user = auth.uid() and public.comparto_hogar_con(para_user));
create policy compartir_borrar on public.share_grants for delete to authenticated using (de_user = auth.uid());

-- Menú y mercado del hogar
create policy menu_leer   on public.meal_plans for select to authenticated using (public.es_miembro(household_id));
create policy menu_crear  on public.meal_plans for insert to authenticated with check (public.puede_editar_hogar(household_id));
create policy menu_editar on public.meal_plans for update to authenticated using (public.puede_editar_hogar(household_id)) with check (public.puede_editar_hogar(household_id));
create policy menu_borrar on public.meal_plans for delete to authenticated using (public.es_admin(household_id));

-- Hábitos
create policy habitos_leer   on public.habit_logs for select to authenticated using (user_id = auth.uid() or public.me_comparte(user_id));
create policy habitos_crear  on public.habit_logs for insert to authenticated with check (user_id = auth.uid());
create policy habitos_editar on public.habit_logs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy habitos_borrar on public.habit_logs for delete to authenticated using (user_id = auth.uid());

-- Consentimientos: solo el dueño; no se editan, se agrega uno nuevo
create policy consent_leer  on public.consents for select to authenticated using (user_id = auth.uid());
create policy consent_crear on public.consents for insert to authenticated with check (user_id = auth.uid());

-- ───────────── Permisos explícitos ─────────────
revoke all on public.profiles, public.health_notes, public.households, public.household_members,
              public.invitations, public.share_grants, public.meal_plans, public.habit_logs, public.consents
  from anon, authenticated;

grant select, insert, update, delete on public.profiles, public.health_notes, public.share_grants,
                                        public.meal_plans, public.habit_logs to authenticated;
grant select, update, delete on public.households, public.household_members to authenticated;
grant select, delete on public.invitations to authenticated;
grant select, insert on public.consents to authenticated;

revoke execute on function public.es_miembro(uuid), public.puede_editar_hogar(uuid), public.es_admin(uuid),
  public.comparto_hogar_con(uuid), public.me_comparte(uuid, boolean), public.tarjetas_del_hogar(uuid),
  public.crear_hogar(text), public.crear_invitacion(uuid, text, text), public.aceptar_invitacion(text),
  public.tocar_actualizado() from public, anon;
grant execute on function public.es_miembro(uuid), public.puede_editar_hogar(uuid), public.es_admin(uuid),
  public.comparto_hogar_con(uuid), public.me_comparte(uuid, boolean), public.tarjetas_del_hogar(uuid),
  public.crear_hogar(text), public.crear_invitacion(uuid, text, text), public.aceptar_invitacion(text)
  to authenticated;
