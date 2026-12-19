-- CP-04b · Comida y mercado por ciclos.
-- Revisar en el chat antes de aplicar. No contiene datos reales. Escenarios de prueba: supabase/pruebas/20261219000006_ciclos.sql
--
-- El hogar arma un ciclo de 7, 15 o 30 días: elige día por día desayuno, almuerzo y cena, genera el mercado de esos días,
-- compra, cocina y, al terminar, empieza otro. Todo es del hogar (no de cada persona):
--   · meal_cycles     el ciclo: días, fecha de inicio, estado (armando → en_curso → terminado) y la lista de mercado generada.
--   · cycle_meals     el plato elegido para cada día y comida del ciclo.
--   · cycle_purchases lo que se marcó como comprado de la lista; al marcarlo entra a la despensa.
--   · cooked_dishes   los platos que se cocinaron (uno por día y comida, para todo el hogar). Aparte de meal_checks,
--                     que es la porción que cada persona dice haber comido.
--   · pantry_items    la despensa: cuántos gramos quedan de cada ingrediente. Sube al comprar y baja al cocinar.
--   · missing_items   lo que se acabó antes o faltó, con una nota; el siguiente mercado lo tiene en cuenta.
--
-- Reglas (las mismas del hogar, migración 20261218000001):
--   · Leen los miembros del hogar; escriben admin e integrantes; los invitados solo leen. El borrado de un ciclo es del admin.
--   · Comprar y cocinar cambian la despensa: se hacen con funciones (una sola transacción), así dos personas pueden marcar
--     a la vez sin descuadrar los gramos. Por eso cycle_purchases y cooked_dishes no tienen permiso de escritura directa.
--   · Permisos explícitos solo para «authenticated»; «anon» no tiene nada.
-- Aditiva: no toca meal_plans ni meal_checks. El menú semanal de antes queda guardado; la app puede usarlo para el primer ciclo.

-- ───────────── Tablas ─────────────
create table public.meal_cycles (
  id               uuid primary key default gen_random_uuid(),
  household_id     uuid not null references public.households(id) on delete cascade,
  dias             smallint not null check (dias in (7, 15, 30)),
  inicio           date not null check (inicio >= date '2020-01-01'),
  estado           text not null default 'armando' check (estado in ('armando', 'en_curso', 'terminado')),
  -- Foto de la lista de mercado al generarla (misma forma que MercadoCiclo de libs/core/ciclo.ts). null hasta generarla.
  mercado          jsonb check (mercado is null or (jsonb_typeof(mercado) = 'object' and octet_length(mercado::text) <= 200000)),
  creado_por       uuid references auth.users(id) on delete set null,
  creado           timestamptz not null default now(),
  actualizado_por  uuid references auth.users(id) on delete set null,
  actualizado      timestamptz not null default now(),
  terminado        timestamptz,
  unique (id, household_id),                                   -- para las llaves compuestas de abajo
  check ((estado = 'terminado') = (terminado is not null))
);
-- Un solo ciclo abierto (armando o en curso) por hogar.
create unique index meal_cycles_uno_abierto on public.meal_cycles (household_id) where estado <> 'terminado';
create index meal_cycles_hogar_inicio on public.meal_cycles (household_id, inicio desc);

-- La llave compuesta (cycle_id, household_id) garantiza que la fila es del mismo hogar que su ciclo,
-- y deja que la RLS mire household_id sin consultar el ciclo.
create table public.cycle_meals (
  cycle_id      uuid not null,
  household_id  uuid not null,
  dia           smallint not null check (dia between 1 and 30),      -- 1 = fecha de inicio del ciclo
  comida        text not null check (comida in ('desayuno', 'almuerzo', 'cena')),
  receta        text not null check (receta ~ '^[a-z0-9-]{1,60}$'),
  elegido_por   uuid references auth.users(id) on delete set null,
  actualizado   timestamptz not null default now(),
  primary key (cycle_id, dia, comida),
  foreign key (cycle_id, household_id) references public.meal_cycles(id, household_id) on delete cascade
);
create index cycle_meals_hogar on public.cycle_meals (household_id);

create table public.cycle_purchases (
  cycle_id      uuid not null,
  household_id  uuid not null,
  ingrediente   text not null check (ingrediente ~ '^[a-z0-9-]{1,40}$'),
  gramos        numeric(8,1) not null check (gramos > 0 and gramos <= 100000),  -- lo que entró a la despensa
  comprado_por  uuid references auth.users(id) on delete set null,
  creado        timestamptz not null default now(),
  primary key (cycle_id, ingrediente),
  foreign key (cycle_id, household_id) references public.meal_cycles(id, household_id) on delete cascade
);
create index cycle_purchases_hogar on public.cycle_purchases (household_id);

create table public.cooked_dishes (
  cycle_id      uuid not null,
  household_id  uuid not null,
  dia           smallint not null check (dia between 1 and 30),
  comida        text not null check (comida in ('desayuno', 'almuerzo', 'cena')),
  receta        text not null check (receta ~ '^[a-z0-9-]{1,60}$'),
  personas      smallint not null check (personas between 1 and 20),
  fecha         date not null check (fecha >= date '2020-01-01'),
  -- Gramos que de verdad salieron de la despensa (nunca más de lo que había). «Deshacer» devuelve exactamente esto.
  descontado    jsonb not null default '{}' check (jsonb_typeof(descontado) = 'object'),
  cocinado_por  uuid references auth.users(id) on delete set null,
  creado        timestamptz not null default now(),
  primary key (cycle_id, dia, comida),
  foreign key (cycle_id, household_id) references public.meal_cycles(id, household_id) on delete cascade
);
create index cooked_dishes_hogar on public.cooked_dishes (household_id);

create table public.pantry_items (
  household_id     uuid not null references public.households(id) on delete cascade,
  ingrediente      text not null check (ingrediente ~ '^[a-z0-9-]{1,40}$'),
  gramos           numeric(8,1) not null default 0 check (gramos between 0 and 1000000),
  actualizado_por  uuid references auth.users(id) on delete set null,
  actualizado      timestamptz not null default now(),
  primary key (household_id, ingrediente)
);

create table public.missing_items (
  id                uuid primary key default gen_random_uuid(),
  household_id      uuid not null references public.households(id) on delete cascade,
  cycle_id          uuid,                                   -- ciclo en que pasó (si se borra el ciclo, la nota se queda)
  ingrediente       text not null check (ingrediente ~ '^[a-z0-9-]{1,40}$'),
  motivo            text not null check (motivo in ('se_acabo', 'falto')),
  gramos            numeric(8,1) check (gramos is null or gramos between 1 and 100000),  -- cuánto más hace falta, si se sabe
  nota              text check (length(nota) <= 200),
  tenido_en_cuenta  uuid,                                   -- ciclo cuyo mercado ya lo sumó; null = pendiente
  creado_por        uuid references auth.users(id) on delete set null,
  creado            timestamptz not null default now(),
  foreign key (cycle_id, household_id) references public.meal_cycles(id, household_id) on delete set null (cycle_id),
  foreign key (tenido_en_cuenta, household_id) references public.meal_cycles(id, household_id) on delete set null (tenido_en_cuenta)
);
create index missing_items_hogar on public.missing_items (household_id, creado desc);

create trigger meal_cycles_actualizado  before update on public.meal_cycles  for each row execute function public.tocar_actualizado();
create trigger cycle_meals_actualizado  before update on public.cycle_meals  for each row execute function public.tocar_actualizado();
create trigger pantry_items_actualizado before update on public.pantry_items for each row execute function public.tocar_actualizado();

-- ───────────── Reglas del ciclo (triggers) ─────────────
-- · No cambia de hogar. · Un ciclo terminado ya no cambia. · Al terminar se anota cuándo.
-- · Los días solo cambian mientras se arma, y nunca por debajo de un día que ya tiene platos.
create or replace function public.validar_ciclo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.household_id <> old.household_id then raise exception 'Un ciclo no cambia de hogar'; end if;
  if old.estado = 'terminado' then raise exception 'Este ciclo ya terminó: empieza uno nuevo'; end if;
  if new.dias <> old.dias then
    if old.estado <> 'armando' then raise exception 'Los días del ciclo solo cambian mientras se arma'; end if;
    if exists (select 1 from public.cycle_meals c where c.cycle_id = new.id and c.dia > new.dias) then
      raise exception 'Quita primero los platos de los días que sobran';
    end if;
  end if;
  if new.estado = 'terminado' and old.estado <> 'terminado' then new.terminado := now(); end if;
  return new;
end $$;
create trigger meal_cycles_validar before update on public.meal_cycles for each row execute function public.validar_ciclo();

-- Un plato solo va en un día que exista en el ciclo y en un ciclo abierto.
-- security definer: la RLS de cycle_meals ya decidió si la persona puede escribir; aquí solo se lee el ciclo.
create or replace function public.validar_plato_ciclo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select dias, estado into c from public.meal_cycles where id = new.cycle_id;
  if c.estado = 'terminado' then raise exception 'Este ciclo ya terminó'; end if;
  if new.dia > c.dias then raise exception 'El ciclo tiene % días', c.dias; end if;
  return new;
end $$;
create trigger cycle_meals_validar before insert or update on public.cycle_meals for each row execute function public.validar_plato_ciclo();

-- ───────────── Funciones ─────────────
-- Gramos por ingrediente que manda la app: objeto { "ingrediente": gramos }, con llaves y cifras válidas.
create or replace function public.gramos_validos(x jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(x) = 'object'
     and (select count(*) from jsonb_object_keys(x)) <= 60
     and not exists (
       select 1 from jsonb_each(x) e
        where e.key !~ '^[a-z0-9-]{1,40}$'
           or jsonb_typeof(e.value) <> 'number'
           or (e.value)::numeric < 0 or (e.value)::numeric > 100000)
$$;

-- Empezar un ciclo: cierra el que esté abierto y crea el nuevo en «armando». Devuelve su id.
create or replace function public.empezar_ciclo(h uuid, dias integer, inicio date) returns uuid
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if not public.puede_editar_hogar(h) then raise exception 'Sin permiso para editar el menú de este hogar'; end if;
  -- Bloquea el hogar: si dos personas empiezan a la vez, la segunda espera y cierra el ciclo de la primera.
  perform 1 from public.households where id = h for update;
  update public.meal_cycles set estado = 'terminado', actualizado_por = auth.uid()
   where household_id = h and estado <> 'terminado';
  insert into public.meal_cycles (household_id, dias, inicio, creado_por, actualizado_por)
  values (h, empezar_ciclo.dias, empezar_ciclo.inicio, auth.uid(), auth.uid()) returning id into nuevo;
  return nuevo;
end $$;

-- Marcar o desmarcar un producto como comprado. Al marcarlo, sus gramos entran a la despensa; al desmarcarlo, salen
-- (sin bajar de cero). Devuelve lo comprado del ciclo: { ingrediente: gramos }.
create or replace function public.marcar_compra(ciclo uuid, ingrediente text, gramos numeric, comprado boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  hogar  uuid;
  estado text;
  g      numeric;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select c.household_id, c.estado into hogar, estado from public.meal_cycles c where c.id = ciclo;
  if hogar is null or not public.puede_editar_hogar(hogar) then raise exception 'Sin permiso para editar este mercado'; end if;
  if estado = 'terminado' then raise exception 'Este ciclo ya terminó'; end if;
  if marcar_compra.ingrediente is null or marcar_compra.ingrediente !~ '^[a-z0-9-]{1,40}$' then raise exception 'Ingrediente no válido'; end if;

  if comprado then
    if marcar_compra.gramos is null or marcar_compra.gramos <= 0 or marcar_compra.gramos > 100000 then raise exception 'Cantidad no válida'; end if;
    insert into public.cycle_purchases (cycle_id, household_id, ingrediente, gramos, comprado_por)
    values (ciclo, hogar, marcar_compra.ingrediente, round(marcar_compra.gramos, 1), auth.uid())
    on conflict do nothing
    returning cycle_purchases.gramos into g;
    if g is not null then  -- solo si no estaba marcado: marcar dos veces no suma dos veces
      insert into public.pantry_items as p (household_id, ingrediente, gramos, actualizado_por)
      values (hogar, marcar_compra.ingrediente, least(g, 1000000), auth.uid())
      on conflict (household_id, ingrediente)
      do update set gramos = least(p.gramos + excluded.gramos, 1000000), actualizado_por = auth.uid();
    end if;
  else
    delete from public.cycle_purchases cp where cp.cycle_id = ciclo and cp.ingrediente = marcar_compra.ingrediente
    returning cp.gramos into g;
    if g is not null then
      update public.pantry_items p set gramos = greatest(p.gramos - g, 0), actualizado_por = auth.uid()
       where p.household_id = hogar and p.ingrediente = marcar_compra.ingrediente;
    end if;
  end if;

  return coalesce((select jsonb_object_agg(cp.ingrediente, cp.gramos) from public.cycle_purchases cp where cp.cycle_id = ciclo), '{}'::jsonb);
end $$;

-- Marcar un plato como cocinado: queda para todo el hogar y descuenta de la despensa lo que pide la receta para las
-- porciones de todos (`pedido`, lo calcula la app). Nunca descuenta más de lo que hay. Si ya estaba cocinado no hace nada.
-- Devuelve lo que de verdad se descontó.
create or replace function public.cocinar_plato(ciclo uuid, dia integer, comida text, receta text, personas integer, fecha date, pedido jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  c         record;
  e         record;
  hay       numeric;
  sale      numeric;
  hecho     jsonb := '{}'::jsonb;
  insertado boolean;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select m.household_id, m.dias, m.estado into c from public.meal_cycles m where m.id = ciclo;
  if c.household_id is null or not public.puede_editar_hogar(c.household_id) then raise exception 'Sin permiso para cocinar en este hogar'; end if;
  if c.estado <> 'en_curso' then raise exception 'El ciclo no está en curso'; end if;
  if cocinar_plato.dia is null or cocinar_plato.dia < 1 or cocinar_plato.dia > c.dias then raise exception 'Día fuera del ciclo'; end if;
  if pedido is null or not public.gramos_validos(pedido) then raise exception 'Cantidades no válidas'; end if;

  insert into public.cooked_dishes (cycle_id, household_id, dia, comida, receta, personas, fecha, cocinado_por)
  values (ciclo, c.household_id, cocinar_plato.dia, cocinar_plato.comida, cocinar_plato.receta, cocinar_plato.personas, cocinar_plato.fecha, auth.uid())
  on conflict do nothing
  returning true into insertado;
  if insertado is null then
    return (select d.descontado from public.cooked_dishes d where d.cycle_id = ciclo and d.dia = cocinar_plato.dia and d.comida = cocinar_plato.comida);
  end if;

  for e in select key, (value)::numeric as g from jsonb_each(pedido) order by key loop  -- orden fijo: sin bloqueos cruzados
    select p.gramos into hay from public.pantry_items p
     where p.household_id = c.household_id and p.ingrediente = e.key for update;
    sale := round(least(coalesce(hay, 0), e.g), 1);
    if sale > 0 then
      update public.pantry_items p set gramos = p.gramos - sale, actualizado_por = auth.uid()
       where p.household_id = c.household_id and p.ingrediente = e.key;
      hecho := hecho || jsonb_build_object(e.key, sale);
    end if;
  end loop;

  update public.cooked_dishes d set descontado = hecho
   where d.cycle_id = ciclo and d.dia = cocinar_plato.dia and d.comida = cocinar_plato.comida;
  return hecho;
end $$;

-- Deshacer «cocinado»: borra el registro y devuelve a la despensa exactamente lo que se había descontado.
create or replace function public.deshacer_cocinado(ciclo uuid, dia integer, comida text) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  hogar   uuid;
  estado  text;
  volver  jsonb;
  e       record;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select m.household_id, m.estado into hogar, estado from public.meal_cycles m where m.id = ciclo;
  if hogar is null or not public.puede_editar_hogar(hogar) then raise exception 'Sin permiso para editar este hogar'; end if;
  if estado = 'terminado' then raise exception 'Este ciclo ya terminó'; end if;

  delete from public.cooked_dishes d where d.cycle_id = ciclo and d.dia = deshacer_cocinado.dia and d.comida = deshacer_cocinado.comida
  returning d.descontado into volver;
  if volver is null then return; end if;

  for e in select key, (value)::numeric as g from jsonb_each(volver) order by key loop
    insert into public.pantry_items as p (household_id, ingrediente, gramos, actualizado_por)
    values (hogar, e.key, least(e.g, 1000000), auth.uid())
    on conflict (household_id, ingrediente)
    do update set gramos = least(p.gramos + excluded.gramos, 1000000), actualizado_por = auth.uid();
  end loop;
end $$;

-- «Se acabó» o «faltó»: queda la nota para los siguientes mercados. Si se acabó, la despensa de ese ingrediente queda en 0.
create or replace function public.agregar_faltante(h uuid, ciclo uuid, ingrediente text, motivo text, gramos numeric, nota text)
returns uuid
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if not public.puede_editar_hogar(h) then raise exception 'Sin permiso para editar este hogar'; end if;
  -- Las validaciones de forma (ingrediente, motivo, gramos, nota, ciclo del mismo hogar) las hacen la tabla y sus llaves.
  insert into public.missing_items (household_id, cycle_id, ingrediente, motivo, gramos, nota, creado_por)
  values (h, ciclo, agregar_faltante.ingrediente, agregar_faltante.motivo, agregar_faltante.gramos, nullif(btrim(agregar_faltante.nota), ''), auth.uid())
  returning id into nuevo;
  if agregar_faltante.motivo = 'se_acabo' then
    update public.pantry_items p set gramos = 0, actualizado_por = auth.uid()
     where p.household_id = h and p.ingrediente = agregar_faltante.ingrediente;
  end if;
  return nuevo;
end $$;

-- ───────────── RLS ─────────────
alter table public.meal_cycles     enable row level security;
alter table public.cycle_meals     enable row level security;
alter table public.cycle_purchases enable row level security;
alter table public.cooked_dishes   enable row level security;
alter table public.pantry_items    enable row level security;
alter table public.missing_items   enable row level security;

-- Ciclo: se crea con empezar_ciclo; lo cambian admin e integrantes (estado y mercado); lo borra el admin.
create policy ciclos_leer   on public.meal_cycles for select to authenticated using (public.es_miembro(household_id));
create policy ciclos_editar on public.meal_cycles for update to authenticated
  using (public.puede_editar_hogar(household_id)) with check (public.puede_editar_hogar(household_id));
create policy ciclos_borrar on public.meal_cycles for delete to authenticated using (public.es_admin(household_id));

-- Platos elegidos para cada día.
create policy platos_ciclo_leer   on public.cycle_meals for select to authenticated using (public.es_miembro(household_id));
create policy platos_ciclo_crear  on public.cycle_meals for insert to authenticated with check (public.puede_editar_hogar(household_id));
create policy platos_ciclo_editar on public.cycle_meals for update to authenticated
  using (public.puede_editar_hogar(household_id)) with check (public.puede_editar_hogar(household_id));
create policy platos_ciclo_borrar on public.cycle_meals for delete to authenticated using (public.puede_editar_hogar(household_id));

-- Compras y platos cocinados: solo lectura directa; se escriben con marcar_compra, cocinar_plato y deshacer_cocinado.
create policy compras_leer    on public.cycle_purchases for select to authenticated using (public.es_miembro(household_id));
create policy cocinados_leer  on public.cooked_dishes   for select to authenticated using (public.es_miembro(household_id));

-- Despensa: además de comprar y cocinar, se puede corregir a mano («me quedan 200 g»).
create policy despensa_leer   on public.pantry_items for select to authenticated using (public.es_miembro(household_id));
create policy despensa_crear  on public.pantry_items for insert to authenticated with check (public.puede_editar_hogar(household_id));
create policy despensa_editar on public.pantry_items for update to authenticated
  using (public.puede_editar_hogar(household_id)) with check (public.puede_editar_hogar(household_id));
create policy despensa_borrar on public.pantry_items for delete to authenticated using (public.puede_editar_hogar(household_id));

-- Faltantes: se crean con agregar_faltante; se editan (nota, «tenido en cuenta») y se borran con permiso de edición.
create policy faltantes_leer   on public.missing_items for select to authenticated using (public.es_miembro(household_id));
create policy faltantes_editar on public.missing_items for update to authenticated
  using (public.puede_editar_hogar(household_id)) with check (public.puede_editar_hogar(household_id));
create policy faltantes_borrar on public.missing_items for delete to authenticated using (public.puede_editar_hogar(household_id));

-- ───────────── Permisos explícitos ─────────────
revoke all on public.meal_cycles, public.cycle_meals, public.cycle_purchases, public.cooked_dishes,
              public.pantry_items, public.missing_items from anon, authenticated;

grant select, update, delete on public.meal_cycles to authenticated;
grant select, insert, update, delete on public.cycle_meals, public.pantry_items to authenticated;
grant select on public.cycle_purchases, public.cooked_dishes to authenticated;
grant select, update, delete on public.missing_items to authenticated;

revoke execute on function public.validar_ciclo(), public.validar_plato_ciclo(), public.gramos_validos(jsonb),
  public.empezar_ciclo(uuid, integer, date), public.marcar_compra(uuid, text, numeric, boolean),
  public.cocinar_plato(uuid, integer, text, text, integer, date, jsonb), public.deshacer_cocinado(uuid, integer, text),
  public.agregar_faltante(uuid, uuid, text, text, numeric, text)
  from public, anon;
grant execute on function public.empezar_ciclo(uuid, integer, date), public.marcar_compra(uuid, text, numeric, boolean),
  public.cocinar_plato(uuid, integer, text, text, integer, date, jsonb), public.deshacer_cocinado(uuid, integer, text),
  public.agregar_faltante(uuid, uuid, text, text, numeric, text)
  to authenticated;
