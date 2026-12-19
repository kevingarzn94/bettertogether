-- Hogares independientes: cada persona está en un solo hogar (decisión de Kevin, HOJA_DE_RUTA «Hogares independientes»).
-- · crear_hogar falla si la persona ya tiene hogar (la app lo crea solo, una vez, después del asistente de perfil).
-- · aceptar_invitacion mueve a la persona: si estaba sola en su hogar, ese hogar se borra con su menú;
--   si su hogar tiene más integrantes, no la mueve y devuelve un error claro.
-- No pide confirmación: la app avisa antes («Vas a dejar tu hogar actual y su menú»).
-- Revisar en el chat antes de aplicar. No contiene datos reales.

-- Si alguien ya quedó en dos hogares, la restricción no se puede crear: se avisa con un mensaje claro.
do $$
begin
  if exists (select 1 from public.household_members group by user_id having count(*) > 1) then
    raise exception 'Hay personas en más de un hogar. Deja a cada una en un solo hogar y vuelve a aplicar esta migración.';
  end if;
end $$;

alter table public.household_members
  add constraint household_members_un_hogar_por_persona unique (user_id);

-- La restricción ya trae su índice por user_id: el anterior sobra.
drop index if exists public.household_members_user_id_idx;

create or replace function public.crear_hogar(nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if exists (select 1 from public.household_members m where m.user_id = auth.uid()) then
    raise exception 'Ya tienes un hogar';
  end if;
  insert into public.households (nombre, creado_por) values (nombre, auth.uid()) returning id into nuevo;
  insert into public.household_members (household_id, user_id, rol) values (nuevo, auth.uid(), 'admin');
  return nuevo;
end $$;

create or replace function public.aceptar_invitacion(codigo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv    public.invitations;
  actual uuid;
  otros  integer;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select * into inv from public.invitations
   where codigo_hash = encode(extensions.digest(codigo, 'sha256'), 'hex')
   for update;
  if inv.id is null or inv.usada_en is not null or inv.vence < now() then
    raise exception 'Invitación no válida o vencida';
  end if;

  select m.household_id into actual from public.household_members m where m.user_id = auth.uid();

  -- Ya está en ese hogar (por ejemplo, abrió dos veces el enlace): no cambia nada y la invitación sigue libre.
  if actual = inv.household_id then
    return actual;
  end if;

  if actual is not null then
    -- Bloquea la fila del hogar actual: quien intente entrar a él al mismo tiempo espera (la llave foránea de
    -- household_members necesita esa fila), así nadie queda dentro de un hogar que se está borrando.
    perform 1 from public.households h where h.id = actual for update;
    select count(*) into otros from public.household_members m
     where m.household_id = actual and m.user_id <> auth.uid();
    if otros > 0 then
      raise exception 'Tu hogar actual tiene más integrantes: no puedes cambiarte a otro hogar';
    end if;
    -- Estaba sola: se borra su hogar. En cascada se van su membresía, su menú y sus invitaciones.
    delete from public.households where id = actual;
  end if;

  insert into public.household_members (household_id, user_id, rol) values (inv.household_id, auth.uid(), inv.rol);
  update public.invitations set usada_por = auth.uid(), usada_en = now() where id = inv.id;
  return inv.household_id;
end $$;

-- «create or replace» conserva los permisos de la migración 20261218000001; se repiten por claridad.
revoke execute on function public.crear_hogar(text), public.aceptar_invitacion(text) from public, anon;
grant execute on function public.crear_hogar(text), public.aceptar_invitacion(text) to authenticated;
