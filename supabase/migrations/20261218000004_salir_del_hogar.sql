-- Cierre de CP-03a · «Salir del hogar» y «Ya estás en este hogar».
-- Revisar en el chat antes de aplicar. No contiene datos reales.

-- Salir del hogar: la persona queda en un hogar propio nuevo y vacío (cada persona está en un solo hogar).
-- · Si era la última integrante, se borra el hogar con su menú (la app lo avisa en la confirmación).
-- · Si quedan otras personas y no queda nadie que administre, administra quien lleva más tiempo (integrantes antes que invitados).
-- · Se borra lo compartido entre ella y quienes se quedan, en los dos sentidos: si algún día vuelve, nada revive solo.
create or replace function public.salir_del_hogar(nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  yo     uuid := auth.uid();
  actual uuid;
  nuevo  uuid;
begin
  if yo is null then raise exception 'Sin sesión'; end if;
  select m.household_id into actual from public.household_members m where m.user_id = yo;

  if actual is not null then
    -- Bloquea el hogar: nadie entra ni sale de él mientras tanto.
    perform 1 from public.households h where h.id = actual for update;

    delete from public.share_grants g
     where (g.de_user = yo and g.para_user in (select m.user_id from public.household_members m where m.household_id = actual))
        or (g.para_user = yo and g.de_user in (select m.user_id from public.household_members m where m.household_id = actual));

    if exists (select 1 from public.household_members m where m.household_id = actual and m.user_id <> yo) then
      delete from public.household_members m where m.household_id = actual and m.user_id = yo;
      if not exists (select 1 from public.household_members m where m.household_id = actual and m.rol = 'admin') then
        update public.household_members set rol = 'admin'
         where household_id = actual
           and user_id = (select m.user_id from public.household_members m where m.household_id = actual
                          order by (m.rol = 'invitado'), m.unido limit 1);
      end if;
    else
      delete from public.households where id = actual;  -- era la última: en cascada se van el menú y las invitaciones
    end if;
  end if;

  insert into public.households (nombre, creado_por) values (nombre, yo) returning id into nuevo;
  insert into public.household_members (household_id, user_id, rol) values (nuevo, yo, 'admin');
  return nuevo;
end $$;

-- ¿Esta invitación es de mi propio hogar? Para avisar «Ya estás en este hogar» antes de proponer un cambio.
-- Solo responde sí o no a quien tiene el código; no dice de qué hogar es ni si sigue vigente.
create or replace function public.invitacion_es_de_mi_hogar(codigo text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.invitations i
      join public.household_members m on m.household_id = i.household_id and m.user_id = auth.uid()
     where i.codigo_hash = encode(extensions.digest(codigo, 'sha256'), 'hex'))
$$;

revoke execute on function public.salir_del_hogar(text), public.invitacion_es_de_mi_hogar(text) from public, anon;
grant execute on function public.salir_del_hogar(text), public.invitacion_es_de_mi_hogar(text) to authenticated;
