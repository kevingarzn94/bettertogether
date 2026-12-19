-- CP-04a · «Lo comí»: cada persona marca su propia porción de una comida del menú de hoy.
-- Con esto Inicio muestra la energía que queda y «faltan X g» de cada macro. Por ahora solo comidas del menú
-- (desayuno, almuerzo, cena); los extras fuera del menú quedan para después.
-- Revisar en el chat antes de aplicar. No contiene datos reales.

-- Se guarda una «foto» de lo que comió: la receta y los nutrientes de SU porción en ese momento.
-- Así el registro no cambia si después se cambia el plato del menú o se ajusta su meta (y con ella la porción).
-- Las cifras salen de datos USDA verificados; si a la receta le falta alguno, «incompleto» lo dice (se queda corto).
create table public.meal_checks (
  user_id          uuid not null references auth.users(id) on delete cascade,
  fecha            date not null check (fecha >= date '2020-01-01'),
  comida           text not null check (comida in ('desayuno','almuerzo','cena')),
  receta           text not null check (receta ~ '^[a-z0-9-]{1,60}$'),
  kcal             numeric(6,1) not null check (kcal between 0 and 5000),
  proteina_g       numeric(5,1) not null check (proteina_g between 0 and 500),
  carbohidratos_g  numeric(5,1) not null check (carbohidratos_g between 0 and 800),
  grasa_g          numeric(5,1) not null check (grasa_g between 0 and 400),
  fibra_g          numeric(5,1) not null check (fibra_g between 0 and 200),
  incompleto       boolean not null default false,
  creado           timestamptz not null default now(),
  primary key (user_id, fecha, comida)            -- una porción por comida y día: desmarcar = borrar la fila
);

-- Las mismas reglas que los hábitos: cada quien escribe solo lo suyo; lo ve su dueño y a quien se lo comparta.
alter table public.meal_checks enable row level security;
create policy comidas_leer   on public.meal_checks for select to authenticated using (user_id = auth.uid() or public.me_comparte(user_id));
create policy comidas_crear  on public.meal_checks for insert to authenticated with check (user_id = auth.uid());
create policy comidas_editar on public.meal_checks for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy comidas_borrar on public.meal_checks for delete to authenticated using (user_id = auth.uid());

revoke all on public.meal_checks from anon, authenticated;
grant select, insert, update, delete on public.meal_checks to authenticated;
