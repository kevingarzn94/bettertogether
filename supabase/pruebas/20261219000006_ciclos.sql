-- Escenarios de prueba de la migración 20261219000006 (ciclos de comida), con varias personas inventadas.
-- Para correr DESPUÉS de aplicar la migración, en el SQL Editor (rol postgres). Todo va en una transacción que
-- termina en ROLLBACK: no deja nada guardado. Si algo no se cumple, se detiene con «FALLA: …»; si todo pasa,
-- el último aviso es «✓ Escenarios de ciclos: todo en orden».
-- Personas (correos @example.com, nunca reales):
--   Lucía  · admin del hogar A        Tomás · integrante del hogar A
--   Ana    · invitada del hogar A     Bruno · admin del hogar B (otro hogar)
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

-- ───────────── Personas y hogares (como postgres) ─────────────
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
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000003a', 'invitado'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000001b', 'admin');

create temp table ids (nombre text primary key, id uuid);
grant select, insert, update on ids to authenticated;

-- ───────────── 1. Empezar un ciclo ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000002a');  -- Tomás (integrante)
insert into ids values ('a1', public.empezar_ciclo('aaaaaaaa-0000-4000-8000-00000000000a', 15, date '2026-12-21'));
select pg_temp.esperar((select estado = 'armando' and dias = 15 from public.meal_cycles where id = (select id from ids where nombre = 'a1')),
  'Tomás empieza un ciclo de 15 días y queda «armando»');

select pg_temp.como('a0000000-0000-4000-8000-00000000003a');  -- Ana (invitada)
select pg_temp.debe_fallar($$select public.empezar_ciclo('aaaaaaaa-0000-4000-8000-00000000000a', 7, date '2026-12-21')$$,
  'Ana (invitada) no puede empezar un ciclo');
select pg_temp.esperar((select count(*) = 1 from public.meal_cycles), 'Ana sí ve el ciclo de su hogar');

select pg_temp.como('b0000000-0000-4000-8000-00000000001b');  -- Bruno (otro hogar)
select pg_temp.esperar((select count(*) = 0 from public.meal_cycles), 'Bruno no ve ciclos de otro hogar');
select pg_temp.debe_fallar($$select public.empezar_ciclo('aaaaaaaa-0000-4000-8000-00000000000a', 7, date '2026-12-21')$$,
  'Bruno no puede empezar un ciclo en otro hogar');
select pg_temp.debe_fallar($$insert into public.meal_cycles (household_id, dias, inicio) values ('bbbbbbbb-0000-4000-8000-00000000000b', 7, current_date)$$,
  'Nadie crea ciclos directo en la tabla (solo con empezar_ciclo)');
select pg_temp.debe_fallar($$insert into public.cycle_meals (cycle_id, household_id, dia, comida, receta)
  values ((select id from ids where nombre = 'a1'), 'bbbbbbbb-0000-4000-8000-00000000000b', 1, 'cena', 'tacos-pollo')$$,
  'Bruno no puede colgar un plato de su hogar en el ciclo del hogar A');

-- ───────────── 2. Elegir los platos día por día ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000001a');  -- Lucía (admin)
insert into public.cycle_meals (cycle_id, household_id, dia, comida, receta, elegido_por)
select (select id from ids where nombre = 'a1'), 'aaaaaaaa-0000-4000-8000-00000000000a', d, c, 'pericos-arepa', 'a0000000-0000-4000-8000-00000000001a'
  from generate_series(1, 15) d, unnest(array['desayuno', 'almuerzo', 'cena']) c;
select pg_temp.esperar((select count(*) = 45 from public.cycle_meals), 'Lucía elige 45 platos (15 días × 3 comidas)');
select pg_temp.debe_fallar($$insert into public.cycle_meals (cycle_id, household_id, dia, comida, receta)
  values ((select id from ids where nombre = 'a1'), 'aaaaaaaa-0000-4000-8000-00000000000a', 16, 'cena', 'pasta-pollo')$$,
  'No se puede elegir plato para el día 16 de un ciclo de 15');
select pg_temp.debe_fallar($$update public.meal_cycles set dias = 7 where id = (select id from ids where nombre = 'a1')$$,
  'No se baja a 7 días si hay platos en los días 8 a 15');
select pg_temp.debe_fallar($$update public.meal_cycles set household_id = 'bbbbbbbb-0000-4000-8000-00000000000b' where id = (select id from ids where nombre = 'a1')$$,
  'Un ciclo no se puede pasar a otro hogar');

select pg_temp.como('a0000000-0000-4000-8000-00000000003a');  -- Ana (invitada)
-- En un UPDATE la RLS no da error: esconde las filas. Se comprueba que no cambió ninguna.
select pg_temp.esperar(pg_temp.filas($$update public.cycle_meals set receta = 'tacos-pollo' where dia = 1 and comida = 'cena'$$) = 0,
  'Ana (invitada) no cambia ningún plato');
select pg_temp.debe_fallar($$insert into public.cycle_meals (cycle_id, household_id, dia, comida, receta)
  values ((select id from ids where nombre = 'a1'), 'aaaaaaaa-0000-4000-8000-00000000000a', 1, 'cena', 'tacos-pollo')
  on conflict (cycle_id, dia, comida) do update set receta = excluded.receta$$,
  'Ana (invitada) no puede elegir platos');

select pg_temp.como('b0000000-0000-4000-8000-00000000001b');  -- Bruno
select pg_temp.esperar((select count(*) = 0 from public.cycle_meals), 'Bruno no ve los platos del hogar A');

-- ───────────── 3. Generar el mercado y comprar ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000002a');  -- Tomás
select pg_temp.esperar(pg_temp.filas($$update public.meal_cycles set estado = 'en_curso', mercado = '{"items":[]}'
  where id = (select id from ids where nombre = 'a1')$$) = 1, 'Tomás genera el mercado y el ciclo pasa a «en curso»');
select pg_temp.esperar((public.marcar_compra((select id from ids where nombre = 'a1'), 'huevo', 1500, true)) ? 'huevo',
  'Tomás marca 1500 g de huevo como comprados');

select pg_temp.como('a0000000-0000-4000-8000-00000000001a');  -- Lucía, a la vez
select public.marcar_compra((select id from ids where nombre = 'a1'), 'huevo', 1500, true);
select public.marcar_compra((select id from ids where nombre = 'a1'), 'tomate', 500, true);
select pg_temp.esperar((select gramos = 1500 from public.pantry_items where ingrediente = 'huevo'),
  'Marcar dos veces el mismo producto no suma dos veces (despensa: 1500 g de huevo)');
select public.marcar_compra((select id from ids where nombre = 'a1'), 'tomate', 0, false);
select pg_temp.esperar((select gramos = 0 from public.pantry_items where ingrediente = 'tomate'),
  'Desmarcar el tomate lo saca de la despensa');
select public.marcar_compra((select id from ids where nombre = 'a1'), 'tomate', 500, true);
select pg_temp.debe_fallar($$insert into public.cycle_purchases (cycle_id, household_id, ingrediente, gramos)
  values ((select id from ids where nombre = 'a1'), 'aaaaaaaa-0000-4000-8000-00000000000a', 'arroz', 1000)$$,
  'Las compras solo se marcan con marcar_compra');

select pg_temp.como('a0000000-0000-4000-8000-00000000003a');  -- Ana
select pg_temp.debe_fallar($$select public.marcar_compra((select id from ids where nombre = 'a1'), 'arroz', 1000, true)$$,
  'Ana (invitada) no puede marcar compras');
select pg_temp.esperar((select count(*) = 2 from public.cycle_purchases), 'Ana ve lo comprado');

-- ───────────── 4. Cocinar y deshacer ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000002a');  -- Tomás
select pg_temp.esperar(
  public.cocinar_plato((select id from ids where nombre = 'a1'), 1, 'desayuno', 'pericos-arepa', 2, date '2026-12-21',
                       '{"huevo": 200, "tomate": 80, "arepa": 160}') = '{"huevo": 200.0, "tomate": 80.0}'::jsonb,
  'Tomás cocina el desayuno del día 1 para 2: descuenta huevo y tomate; la arepa no estaba en la despensa');
select pg_temp.esperar((select gramos = 1300 from public.pantry_items where ingrediente = 'huevo'), 'Quedan 1300 g de huevo');

select pg_temp.como('a0000000-0000-4000-8000-00000000001a');  -- Lucía marca el mismo plato a la vez
select public.cocinar_plato((select id from ids where nombre = 'a1'), 1, 'desayuno', 'pericos-arepa', 2, date '2026-12-21', '{"huevo": 200}');
select pg_temp.esperar((select gramos = 1300 from public.pantry_items where ingrediente = 'huevo'),
  'Marcar «cocinado» dos veces no descuenta dos veces');
select pg_temp.esperar(
  public.cocinar_plato((select id from ids where nombre = 'a1'), 2, 'desayuno', 'pericos-arepa', 2, date '2026-12-22', '{"tomate": 9000}') = '{"tomate": 420.0}'::jsonb,
  'Nunca se descuenta más de lo que hay (pide 9000 g, hay 420 g)');
select pg_temp.esperar((select gramos = 0 from public.pantry_items where ingrediente = 'tomate'), 'El tomate queda en 0, no en negativo');
select public.deshacer_cocinado((select id from ids where nombre = 'a1'), 2, 'desayuno');
select pg_temp.esperar((select gramos = 420 from public.pantry_items where ingrediente = 'tomate'),
  'Deshacer devuelve exactamente lo descontado (420 g de tomate)');
select pg_temp.debe_fallar($$select public.cocinar_plato((select id from ids where nombre = 'a1'), 16, 'cena', 'pasta-pollo', 2, current_date, '{}')$$,
  'No se cocina el día 16 de un ciclo de 15');
select pg_temp.debe_fallar($$select public.cocinar_plato((select id from ids where nombre = 'a1'), 3, 'cena', 'pasta-pollo', 2, current_date, '{"Huevo; drop": 1}')$$,
  'Las cantidades con llaves raras se rechazan');
select pg_temp.debe_fallar($$select public.cocinar_plato((select id from ids where nombre = 'a1'), 3, 'cena', 'pasta-pollo', 2, current_date, '{"huevo": -50}')$$,
  'Las cantidades negativas se rechazan');

select pg_temp.como('a0000000-0000-4000-8000-00000000003a');  -- Ana
select pg_temp.debe_fallar($$select public.cocinar_plato((select id from ids where nombre = 'a1'), 3, 'cena', 'pericos-arepa', 2, current_date, '{}')$$,
  'Ana (invitada) no puede marcar un plato como cocinado');
select pg_temp.debe_fallar($$select public.deshacer_cocinado((select id from ids where nombre = 'a1'), 1, 'desayuno')$$,
  'Ana (invitada) no puede deshacer un plato cocinado');
select pg_temp.esperar((select count(*) = 1 from public.cooked_dishes), 'Ana ve el plato cocinado');
select pg_temp.esperar(pg_temp.filas($$update public.pantry_items set gramos = 99999$$) = 0, 'Ana (invitada) no cambia la despensa');

select pg_temp.como('b0000000-0000-4000-8000-00000000001b');  -- Bruno
select pg_temp.esperar((select count(*) = 0 from public.cooked_dishes) and (select count(*) = 0 from public.pantry_items),
  'Bruno no ve cocinados ni despensa del hogar A');
select pg_temp.debe_fallar($$select public.cocinar_plato((select id from ids where nombre = 'a1'), 3, 'cena', 'pericos-arepa', 1, current_date, '{}')$$,
  'Bruno no puede cocinar en el hogar A');
select pg_temp.debe_fallar($$select public.marcar_compra((select id from ids where nombre = 'a1'), 'huevo', 100, false)$$,
  'Bruno no puede tocar el mercado del hogar A');
select pg_temp.debe_fallar($$insert into public.pantry_items (household_id, ingrediente, gramos) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'arroz', 5)$$,
  'Bruno no puede escribir en la despensa del hogar A');

-- ───────────── 5. Se acabó / faltó ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000001a');  -- Lucía
select public.agregar_faltante('aaaaaaaa-0000-4000-8000-00000000000a', (select id from ids where nombre = 'a1'), 'huevo', 'se_acabo', 300, 'Con 2 personas el huevo no alcanzó');
select pg_temp.esperar((select gramos = 0 from public.pantry_items where ingrediente = 'huevo'), '«Se acabó» deja el huevo en 0 en la despensa');
select public.agregar_faltante('aaaaaaaa-0000-4000-8000-00000000000a', null, 'cilantro', 'falto', null, '  ');
select pg_temp.esperar((select nota is null from public.missing_items where ingrediente = 'cilantro'), 'Una nota en blanco se guarda vacía');
select pg_temp.debe_fallar($$select public.agregar_faltante('aaaaaaaa-0000-4000-8000-00000000000a', null, 'arroz', 'robado', null, null)$$,
  'Solo se aceptan los motivos «se acabó» y «faltó»');
select pg_temp.debe_fallar($$select public.agregar_faltante('aaaaaaaa-0000-4000-8000-00000000000a', null, 'arroz', 'falto', null, repeat('x', 201))$$,
  'La nota tiene máximo 200 caracteres');

select pg_temp.como('a0000000-0000-4000-8000-00000000003a');  -- Ana
select pg_temp.debe_fallar($$select public.agregar_faltante('aaaaaaaa-0000-4000-8000-00000000000a', null, 'arroz', 'falto', null, null)$$,
  'Ana (invitada) no puede agregar faltantes');
select pg_temp.esperar((select count(*) = 2 from public.missing_items), 'Ana ve los faltantes');

select pg_temp.como('b0000000-0000-4000-8000-00000000001b');  -- Bruno
select pg_temp.debe_fallar($$select public.agregar_faltante('bbbbbbbb-0000-4000-8000-00000000000b', (select id from ids where nombre = 'a1'), 'arroz', 'falto', null, null)$$,
  'Bruno no puede colgar un faltante de su hogar en un ciclo del hogar A');

-- ───────────── 6. Terminar y empezar otro ─────────────
select pg_temp.como('a0000000-0000-4000-8000-00000000002a');  -- Tomás
insert into ids values ('a2', public.empezar_ciclo('aaaaaaaa-0000-4000-8000-00000000000a', 7, date '2027-01-05'));
select pg_temp.esperar((select estado = 'terminado' and terminado is not null from public.meal_cycles where id = (select id from ids where nombre = 'a1')),
  'Empezar otro ciclo termina el anterior (con fecha de cierre)');
select pg_temp.esperar((select count(*) = 1 from public.meal_cycles where estado <> 'terminado'), 'Solo hay un ciclo abierto por hogar');
select pg_temp.debe_fallar($$update public.meal_cycles set estado = 'en_curso' where id = (select id from ids where nombre = 'a1')$$,
  'Un ciclo terminado no se vuelve a abrir');
select pg_temp.debe_fallar($$select public.cocinar_plato((select id from ids where nombre = 'a1'), 3, 'cena', 'pericos-arepa', 2, current_date, '{}')$$,
  'No se cocina en un ciclo terminado');
select pg_temp.esperar((select gramos = 420 from public.pantry_items where ingrediente = 'tomate'),
  'La despensa pasa al ciclo nuevo (420 g de tomate)');
select pg_temp.esperar(pg_temp.filas($$update public.missing_items set tenido_en_cuenta = (select id from ids where nombre = 'a2')
  where tenido_en_cuenta is null$$) = 2, 'El mercado del ciclo nuevo marca los faltantes como tenidos en cuenta');
select pg_temp.esperar(pg_temp.filas($$delete from public.meal_cycles where id = (select id from ids where nombre = 'a1')$$) = 0,
  'Tomás (integrante) no puede borrar un ciclo');

select pg_temp.como('a0000000-0000-4000-8000-00000000001a');  -- Lucía (admin)
select pg_temp.esperar(pg_temp.filas($$delete from public.meal_cycles where id = (select id from ids where nombre = 'a1')$$) = 1,
  'Lucía (admin) borra el ciclo viejo');
select pg_temp.esperar((select count(*) = 0 from public.cycle_meals where cycle_id = (select id from ids where nombre = 'a1'))
                   and (select count(*) = 0 from public.cooked_dishes) and (select count(*) = 0 from public.cycle_purchases),
  'Con el ciclo se van sus platos, compras y cocinados');
select pg_temp.esperar((select count(*) = 2 from public.missing_items where cycle_id is null),
  'Las notas de faltantes se quedan aunque se borre el ciclo');

-- ───────────── 7. anon no tiene nada ─────────────
select set_config('role', 'anon', true);
select pg_temp.debe_fallar($$select * from public.meal_cycles$$, 'anon no lee ciclos');
select pg_temp.debe_fallar($$select * from public.pantry_items$$, 'anon no lee la despensa');
select pg_temp.debe_fallar($$select public.empezar_ciclo('aaaaaaaa-0000-4000-8000-00000000000a', 7, current_date)$$, 'anon no ejecuta funciones');

-- Lo de antes sigue intacto: meal_plans y meal_checks no se tocaron.
reset role;
select pg_temp.esperar(to_regclass('public.meal_plans') is not null and to_regclass('public.meal_checks') is not null,
  'meal_plans y meal_checks siguen ahí');

do $$ begin raise notice '✓ Escenarios de ciclos: todo en orden'; end $$;
rollback;
