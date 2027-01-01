begin;

-- ---------- ¿Qué cenamos? ----------
create table public.platos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) between 2 and 40),
  emoji text not null default '🍽️',
  ultima_vez timestamptz,
  creado_en timestamptz not null default now()
);
create table public.plato_productos (
  plato_id uuid not null references public.platos (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  primary key (plato_id, product_id)
);
alter table public.platos enable row level security;
alter table public.plato_productos enable row level security;
create policy solo_familia on public.platos for all to authenticated using (public.es_familia()) with check (public.es_familia());
create policy solo_familia on public.plato_productos for all to authenticated using (public.es_familia()) with check (public.es_familia());
revoke all on public.platos, public.plato_productos from anon;
grant select, insert, update, delete on public.platos, public.plato_productos to authenticated;

-- Crear un plato o cambiarlo, con todos sus ingredientes de una vez
create function public.guardar_plato(p_id uuid, p_nombre text, p_emoji text, p_productos uuid[]) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if cardinality(p_productos) not between 1 and 30 then raise exception 'Ingredientes no válidos'; end if;
  if p_id is null then
    insert into public.platos (nombre, emoji) values (btrim(p_nombre), p_emoji) returning id into v_id;
  else
    update public.platos set nombre = btrim(p_nombre), emoji = p_emoji where id = p_id returning id into v_id;
    if v_id is null then raise exception 'Ese plato ya no existe'; end if;
    delete from public.plato_productos where plato_id = v_id;
  end if;
  insert into public.plato_productos (plato_id, product_id) select distinct v_id, unnest(p_productos);
  return v_id;
end $$;
revoke all on function public.guardar_plato(uuid, text, text, uuid[]) from public, anon;
grant execute on function public.guardar_plato(uuid, text, text, uuid[]) to authenticated;

insert into public.products (nombre, categoria, emoji, precio)
select 'Huevos', 'Despensa', '🥚', 2.20
where not exists (select 1 from public.products where lower(nombre) = 'huevos');

with recetas (nombre, emoji, productos) as (values
  ('Tortilla de patatas', '🍳', array['Huevos', 'Patatas', 'Cebollas', 'Aceite de oliva']),
  ('Macarrones con chorizo', '🍝', array['Pasta', 'Chorizo', 'Tomate frito', 'Queso rallado']),
  ('Salmón con verduras', '🐟', array['Salmón', 'Calabacín', 'Zanahorias', 'Limones']),
  ('Pollo asado con patatas', '🍗', array['Pollo entero', 'Patatas', 'Ajo', 'Limones']),
  ('Hamburguesas completas', '🍔', array['Hamburguesas', 'Pan de hamburguesa', 'Queso en lonchas', 'Lechuga', 'Tomates', 'Ketchup']),
  ('Crema de calabaza', '🎃', array['Calabaza', 'Patatas', 'Puerro', 'Nata para cocinar']),
  ('Fajitas de pollo', '🌮', array['Pechuga de pollo', 'Tortillas de trigo', 'Pimientos', 'Cebollas']),
  ('Gambas al ajillo', '🍤', array['Gambas', 'Ajo', 'Aceite de oliva', 'Chile', 'Pan de barra']),
  ('Lentejas', '🍲', array['Lentejas', 'Chorizo', 'Zanahorias', 'Patatas', 'Cebollas']),
  ('Ensalada con atún', '🥗', array['Lechuga', 'Tomates', 'Conservas de atún', 'Aceitunas', 'Huevos']),
  ('Arroz con pollo', '🍚', array['Arroz', 'Muslos de pollo', 'Pimientos', 'Tomate frito', 'Caldo de pollo']),
  ('Pizza de emergencia', '🍕', array['Pizza congelada'])
), nuevos as (
  insert into public.platos (nombre, emoji) select nombre, emoji from recetas returning id, nombre
)
insert into public.plato_productos (plato_id, product_id)
select n.id, (select p.id from public.products p where p.nombre = i.nombre order by p.id limit 1)
from nuevos n join recetas r using (nombre) cross join lateral unnest(r.productos) i (nombre)
where exists (select 1 from public.products p where p.nombre = i.nombre);

insert into public.frases_humor (contexto, texto)
select 'cenas', unnest(array[
  'La pregunta más temida del matrimonio. Respirad.',
  '«Lo que quieras» no es una receta. Lo he buscado.',
  'En mi época se cenaba al vecino. Habéis mejorado.',
  'Elegid rápido, que mirar la nevera abierta no alimenta.',
  'Cenar cereales también es cenar. No os juzgo. Bueno, sí.',
  'Yo cocino fatal, pero mando estupendamente.',
  'Prometo no decir pizza. Prometo intentarlo.',
  'Hoy cocina el que pregunte primero.',
  'Algo ligero, dijisteis. Ya, ya.',
  'Un plato, dos opiniones y ningún voluntario para fregar.',
  'Si hay hambre no hay debate. Si hay debate no hay hambre.',
  'Los brazos cortos me libran de pelar patatas.',
  'Decidid vosotros. O dadle al botón y echadme la culpa.',
  'El horno también existe. Os lo recuerdo por si acaso.',
  'Cena para dos, sobras para uno, discusión para ambos.',
  'Chef Rex a la escucha. Estrellas Michelin, cero. Entusiasmo, regular.'
]);

-- ---------- El pósit también tacha ----------
create function public.posit_dueno(p_clave text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posits x join public.family_members f on f.user_id = x.user_id
                 where x.huella = encode(sha256(p_clave::bytea), 'hex'))
$$;

-- Como posit_lista, pero con lo que ya está en el carro, para poder tacharlo y destacharlo
create function public.posit_todo(p_clave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.posit_dueno(p_clave) then return null; end if;
  update public.posits set visto_en = now() where huella = encode(sha256(p_clave::bytea), 'hex');
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', p.nombre, 'emoji', p.emoji, 'categoria', p.categoria, 'cantidad', c.cantidad, 'comprado', c.comprado) order by p.nombre)
    from public.cesta c join public.products p on p.id = c.product_id), '[]'::jsonb);
end $$;

create function public.posit_marcar(p_clave text, p_id uuid, p_comprado boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.posit_dueno(p_clave) then return false; end if;
  perform public.marcar_cesta(p_id, p_comprado);
  return true;
end $$;

revoke all on function public.posit_dueno(text), public.posit_todo(text), public.posit_marcar(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.posit_todo(text), public.posit_marcar(text, uuid, boolean) to anon;

commit;

select (select count(*) from public.platos) as platos, (select count(*) from public.plato_productos) as ingredientes, (select count(*) from public.frases_humor where contexto = 'cenas') as frases;
