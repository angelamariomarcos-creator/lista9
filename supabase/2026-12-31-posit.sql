begin;

-- Cada pósit de Android lleva una clave propia que solo sirve para leer la cesta. Aquí se guarda su huella, no la clave.
create table public.posits (
  huella text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now(),
  visto_en timestamptz
);
alter table public.posits enable row level security;
revoke all on public.posits from anon, authenticated;

create function public.crear_posit() returns text
language plpgsql security definer set search_path = '' as $$
declare v_clave text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if public.es_familia() is not true then raise exception 'Sin permiso'; end if;
  insert into public.posits (huella, user_id) values (encode(sha256(v_clave::bytea), 'hex'), auth.uid());
  -- Como mucho cinco por persona: al enlazar otro, el más viejo deja de valer
  delete from public.posits where user_id = auth.uid() and huella not in (
    select huella from public.posits where user_id = auth.uid() order by creado_en desc, visto_en desc nulls first limit 5);
  return v_clave;
end $$;

-- Lo que falta por comprar, o nada si la clave no vale o quien la creó ya no es de la familia
create function public.posit_lista(p_clave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update public.posits x set visto_en = now()
  where x.huella = encode(sha256(p_clave::bytea), 'hex')
    and exists (select 1 from public.family_members f where f.user_id = x.user_id);
  if not found then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('nombre', p.nombre, 'emoji', p.emoji, 'categoria', p.categoria, 'cantidad', c.cantidad) order by p.nombre)
    from public.cesta c join public.products p on p.id = c.product_id where not c.comprado), '[]'::jsonb);
end $$;

revoke all on function public.crear_posit(), public.posit_lista(text) from public, anon, authenticated;
grant execute on function public.crear_posit() to authenticated;
grant execute on function public.posit_lista(text) to anon;

commit;
