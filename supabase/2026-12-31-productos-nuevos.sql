begin;

-- Dar de alta un producto que no está en el catálogo. Si ya existe con otro acento o mayúsculas, devuelve ese.
create function public.crear_producto(p_nombre text, p_categoria text, p_precio numeric default null) returns public.products
language plpgsql security definer set search_path = '' as $$
declare
  v public.products;
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
  v_emoji text;
begin
  if public.es_familia() is not true then raise exception 'Sin permiso'; end if;
  if length(v_nombre) not between 2 and 40 then raise exception 'Nombre no válido'; end if;
  if p_precio < 0 or p_precio > 999 then raise exception 'Precio no válido'; end if;
  v_emoji := case p_categoria
    when 'Frutería' then '🍎' when 'Verdura' then '🥬' when 'Panadería' then '🥖' when 'Lácteos' then '🥛'
    when 'Carnicería' then '🥩' when 'Pescadería' then '🐟' when 'Despensa' then '🥫' when 'Bebidas' then '🥤'
    when 'Limpieza' then '🧽' when 'Higiene' then '🧴' when 'Congelados' then '🧊' end;
  if v_emoji is null then raise exception 'Pasillo no válido'; end if;

  perform pg_advisory_xact_lock(90211);
  select * into v from public.products p
  where translate(lower(p.nombre), 'áéíóúü', 'aeiouu') = translate(lower(v_nombre), 'áéíóúü', 'aeiouu') limit 1;
  if not found then
    insert into public.products (nombre, categoria, emoji, precio)
    values (upper(left(v_nombre, 1)) || substr(v_nombre, 2), p_categoria, v_emoji, coalesce(round(p_precio, 2), 0))
    returning * into v;
  end if;
  return v;
end $$;

revoke all on function public.crear_producto(text, text, numeric) from public, anon;
grant execute on function public.crear_producto(text, text, numeric) to authenticated;

commit;
