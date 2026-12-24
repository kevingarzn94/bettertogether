-- Escenarios de prueba de la migración 20261224000007 (entrenamiento), con personas inventadas.
-- Para correr DESPUÉS de aplicar la migración, en el SQL Editor (rol postgres). Todo va en una transacción que
-- termina en ROLLBACK: no deja nada guardado. Si algo no se cumple, se detiene con «FALLA: …»; si todo pasa,
-- el último aviso es «✓ Escenarios de entrenamiento: todo en orden».
--   Lucía y Tomás · mismo hogar; Lucía le comparte todo a Tomás. Ana · mismo hogar, recibe el perfil SIN salud. Bruno · otro hogar.
begin;

-- ───────────── Utilidades ─────────────
create function pg_temp.como(quien uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', quien, 'role', 'authenticated')::text, true);
end $$;

create function pg_temp.esperar(cond boolean, que text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FALLA: %', que; end if;
  raise notice 'ok · %', que;
end $$;

-- Ejecuta una sentencia que DEBE fallar (por permisos o por una regla); si no falla, es un error de la prueba.
create function pg_temp.debe_fallar(sentencia text, que text) returns void language plpgsql as $$
begin
  begin
    execute sentencia;
  exception when others then
    raise notice 'ok · % (%)', que, sqlerrm;
    return;
  end;
  raise exception 'FALLA: % (no falló)', que;
end $$;

-- Cuántas filas cambia una sentencia (la RLS esconde filas sin dar error).
create function pg_temp.filas(sentencia text) returns integer language plpgsql as $$
declare n integer;
begin
  execute sentencia;
  get diagnostics n = row_count;
  return n;
end $$;

grant execute on all functions in schema pg_temp to authenticated;

-- ───────────── Personas (como postgres) ─────────────
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000001a', 'lucia.prueba@example.com'),
  ('a0000000-0000-4000-8000-00000000002a', 'tomas.prueba@example.com'),
  ('a0000000-0000-4000-8000-00000000003a', 'ana.prueba@example.com'),
  ('b0000000-0000-4000-8000-00000000001b', 'bruno.prueba@example.com');
insert into public.households (id, nombre, creado_por) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'Hogar A (prueba)', 'a0000000-0000-4000-8000-00000000001a'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'Hogar B (prueba)', 'b0000000-0000-4000-8000-00000000001b');
insert into public.household_members (household_id, user_id, rol) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000001a', 'admin'),
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000002a', 'integrante'),
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000003a', 'integrante'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000001b', 'admin');
insert into public.share_grants (de_user, para_user, incluye_salud) values
  ('a0000000-0000-4000-8000-00000000001a', 'a0000000-0000-4000-8000-00000000002a', true),
  ('a0000000-0000-4000-8000-00000000001a', 'a0000000-0000-4000-8000-00000000003a', false);

-- ───────────── Lucía guarda lo suyo ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000001a');
insert into public.training_plans (user_id, plan) values ('a0000000-0000-4000-8000-00000000001a', '{"dias":[0,2,4],"cuidar":["rodillas"]}');
insert into public.training_plans (user_id, plan) values ('a0000000-0000-4000-8000-00000000001a', '{"dias":[1,3]}')
  on conflict (user_id) do update set plan = excluded.plan;
select pg_temp.esperar((select plan->'dias' = '[1,3]' from public.training_plans), 'Lucía guarda y cambia su plan');
insert into public.training_sessions (user_id, fecha, sesion) values ('a0000000-0000-4000-8000-00000000001a', '2026-12-21', '{"fecha":"2026-12-21","estado":"en_curso"}');
insert into public.training_sessions (user_id, fecha, sesion) values ('a0000000-0000-4000-8000-00000000001a', '2026-12-21', '{"fecha":"2026-12-21","estado":"hecha"}')
  on conflict (user_id, fecha) do update set sesion = excluded.sesion;
select pg_temp.esperar((select count(*) = 1 and bool_and(sesion->>'estado' = 'hecha') from public.training_sessions), 'Una sesión por día: se actualiza');

select pg_temp.debe_fallar($$insert into public.training_plans (user_id, plan) values ('a0000000-0000-4000-8000-00000000002a', '{"dias":[1]}')$$, 'Nadie crea el plan de otra persona');
select pg_temp.debe_fallar($$insert into public.training_sessions (user_id, fecha, sesion) values ('a0000000-0000-4000-8000-00000000001a', '2026-12-22', '{"fecha":"2026-12-23","estado":"hecha"}')$$, 'La fecha de la sesión debe coincidir');
select pg_temp.debe_fallar($$insert into public.training_sessions (user_id, fecha, sesion) values ('a0000000-0000-4000-8000-00000000001a', '2026-12-22', '{"fecha":"2026-12-22","estado":"otro"}')$$, 'Estado desconocido');
select pg_temp.debe_fallar($$insert into public.training_sessions (user_id, fecha, sesion) values ('a0000000-0000-4000-8000-00000000001a', '2026-12-22', '{}')$$, 'Sesión vacía');
select pg_temp.debe_fallar($$update public.training_plans set plan = '[]'$$, 'El plan debe ser un objeto');
select pg_temp.debe_fallar($$update public.training_plans set plan = '{}'$$, 'El plan debe traer días');
select pg_temp.debe_fallar($$update public.training_plans set plan = jsonb_build_object('dias', '[1]'::jsonb, 'x', repeat('a', 9000))$$, 'El plan no puede ser enorme');

-- ───────────── Quién lo ve ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000002a');
select pg_temp.esperar((select count(*) = 1 from public.training_plans) and (select count(*) = 1 from public.training_sessions), 'Tomás ve lo de Lucía: le comparte con salud');
select pg_temp.esperar(pg_temp.filas($$update public.training_plans set plan = '{"dias":[5]}'$$) = 0 and pg_temp.filas($$delete from public.training_sessions$$) = 0, 'Tomás no cambia ni borra lo de Lucía');
select pg_temp.como('a0000000-0000-4000-8000-00000000003a');
select pg_temp.esperar((select count(*) = 0 from public.training_plans) and (select count(*) = 0 from public.training_sessions), 'Ana no lo ve: comparte sin salud');
select pg_temp.como('b0000000-0000-4000-8000-00000000001b');
select pg_temp.esperar((select count(*) = 0 from public.training_plans) and (select count(*) = 0 from public.training_sessions), 'Bruno (otro hogar) no ve nada');
select set_config('role', 'anon', true);
select pg_temp.debe_fallar('select * from public.training_plans', 'Sin sesión no se lee el plan');
select pg_temp.debe_fallar('select * from public.training_sessions', 'Sin sesión no se leen sesiones');

select pg_temp.como('a0000000-0000-4000-8000-00000000001a');
select pg_temp.esperar(pg_temp.filas($$delete from public.training_sessions$$) = 1, 'Lucía borra su sesión');

reset role;
delete from auth.users where id = 'a0000000-0000-4000-8000-00000000001a';
select pg_temp.esperar((select count(*) = 0 from public.training_plans), 'Al borrar la cuenta se borra su plan');
do $$ begin raise notice '✓ Escenarios de entrenamiento: todo en orden'; end $$;
rollback;
