-- CP-03a · Comprados sin pisarse, historial de peso y foto de perfil.
-- Marcar o desmarcar un producto no reescribe el meal_plans completo: agrega o quita un solo ítem de «comprados»
-- en una sola sentencia (atómica), así dos personas pueden marcar a la vez en el mercado sin perder cambios.
-- Revisar en el chat antes de aplicar. No contiene datos reales.

create or replace function public.marcar_comprado(plan uuid, item text, comprado boolean)
returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  hogar uuid;
  resultado text[];
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if item is null or length(item) not between 1 and 80 then raise exception 'Ítem no válido'; end if;

  select household_id into hogar from public.meal_plans where id = plan;
  if hogar is null or not public.puede_editar_hogar(hogar) then
    raise exception 'Sin permiso para editar este mercado';
  end if;

  update public.meal_plans
     set comprados = case
           when comprado then (case when item = any(comprados) then comprados else array_append(comprados, item) end)
           else array_remove(comprados, item)
         end,
         actualizado_por = auth.uid()
   where id = plan
  returning comprados into resultado;

  return resultado;
end $$;

revoke execute on function public.marcar_comprado(uuid, text, boolean) from public, anon;
grant execute on function public.marcar_comprado(uuid, text, boolean) to authenticated;

-- ───────────── Historial de peso ─────────────
-- Un registro por persona y día: si se repite el día, se actualiza (upsert por user_id, fecha).
create table public.weight_entries (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade,
  fecha    date not null check (fecha >= date '1900-01-01'),
  peso_kg  numeric(5,1) not null check (peso_kg between 25 and 350),
  nota     text check (length(nota) <= 200),
  creado   timestamptz not null default now(),
  unique (user_id, fecha)
);

-- profiles.peso_kg y peso_fecha quedan como «último peso»: los mantiene este trigger con el registro más reciente.
-- Si se borran todos los registros, el perfil conserva el último valor conocido.
create or replace function public.actualizar_ultimo_peso() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  dueno uuid := coalesce(new.user_id, old.user_id);
  ultimo record;
begin
  select w.fecha, w.peso_kg into ultimo
    from public.weight_entries w where w.user_id = dueno
   order by w.fecha desc limit 1;
  if found then
    update public.profiles set peso_kg = ultimo.peso_kg, peso_fecha = ultimo.fecha where user_id = dueno;
  end if;
  return null;
end $$;

create trigger weight_entries_ultimo_peso
  after insert or update or delete on public.weight_entries
  for each row execute function public.actualizar_ultimo_peso();

alter table public.weight_entries enable row level security;
create policy pesos_leer   on public.weight_entries for select to authenticated using (user_id = auth.uid() or public.me_comparte(user_id));
create policy pesos_crear  on public.weight_entries for insert to authenticated with check (user_id = auth.uid());
create policy pesos_editar on public.weight_entries for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pesos_borrar on public.weight_entries for delete to authenticated using (user_id = auth.uid());

revoke all on public.weight_entries from anon, authenticated;
grant select, insert, update, delete on public.weight_entries to authenticated;
revoke execute on function public.actualizar_ultimo_peso() from public, anon, authenticated;

-- ───────────── Foto de perfil ─────────────
-- Ruta fija por persona: avatars/<uid>/avatar.webp. Así los miembros del hogar la encuentran sin leer el perfil.
alter table public.profiles add column avatar_path text
  check (avatar_path is null or (length(avatar_path) <= 200 and avatar_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]+$'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ¿Puedo ver la carpeta de esta persona? La mía o la de alguien de mi hogar. Compara como texto: una carpeta
-- con nombre raro simplemente no coincide (no hay conversión a uuid que pueda fallar).
create or replace function public.avatar_visible(carpeta text) returns boolean
language sql stable security definer set search_path = '' as $$
  select carpeta = auth.uid()::text
      or exists (select 1 from public.household_members x
                 join public.household_members y on y.household_id = x.household_id
                 where x.user_id = auth.uid() and y.user_id::text = carpeta)
$$;
revoke execute on function public.avatar_visible(text) from public, anon;
grant execute on function public.avatar_visible(text) to authenticated;

create policy avatars_leer on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and public.avatar_visible((storage.foldername(name))[1]));
create policy avatars_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
