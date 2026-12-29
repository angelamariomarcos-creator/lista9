begin;

-- Copia de seguridad de la cesta antes de juntar repetidos (nadie puede leerla desde la app)
create table public.cesta_copia_20261229 as select * from public.cesta;
alter table public.cesta_copia_20261229 enable row level security;

alter table public.cesta add column cantidad integer not null default 1 check (cantidad between 1 and 99);
alter table public.historial_compras add column cantidad integer not null default 1;

-- Junta los repetidos: se queda la línea más reciente con la suma
with grupos as (
  select id,
         row_number() over (partition by product_id, coalesce(comprado, false) order by creado_en desc, id) as n,
         count(*) over (partition by product_id, coalesce(comprado, false)) as total
  from public.cesta where product_id is not null
), borradas as (
  delete from public.cesta c using grupos g where c.id = g.id and g.n > 1
)
update public.cesta c set cantidad = least(99, g.total)
from grupos g where c.id = g.id and g.n = 1 and g.total > 1;

update public.cesta set comprado = false where comprado is null;
alter table public.cesta alter column comprado set not null;
create unique index cesta_pendiente_unica on public.cesta (product_id) where not comprado;

-- Añadir: si ya está pendiente, suma uno
create function public.anadir_a_cesta(p_product_id uuid, p_comentario text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.cesta as c (product_id, comentario_ia, anadido_por)
  values (p_product_id, p_comentario, auth.uid())
  on conflict (product_id) where not comprado
  do update set cantidad = least(99, c.cantidad + 1);
$$;

-- Marcar o desmarcar. Al desmarcar, si ya hay una línea pendiente igual, se juntan
create function public.marcar_cesta(p_id uuid, p_comprado boolean) returns void
language plpgsql security invoker set search_path = '' as $$
declare v public.cesta;
begin
  select * into v from public.cesta where id = p_id for update;
  if not found or v.comprado = p_comprado then return; end if;
  if not p_comprado then
    update public.cesta set cantidad = least(99, cantidad + v.cantidad)
    where product_id = v.product_id and not comprado;
    if found then
      delete from public.cesta where id = p_id;
      return;
    end if;
  end if;
  update public.cesta set comprado = p_comprado where id = p_id;
end $$;

-- Compra terminada: lo marcado pasa al historial, la despensa se repone y sale de la cesta
create function public.terminar_compra() returns integer
language plpgsql security invoker set search_path = '' as $$
declare v_familia uuid; v_ids uuid[]; v_total integer;
begin
  select family_id into v_familia from public.family_members where user_id = auth.uid() limit 1;
  if v_familia is null then raise exception 'Sin familia'; end if;

  with quitadas as (
    delete from public.cesta where comprado returning product_id, cantidad
  ), sumadas as (
    select product_id, sum(cantidad)::integer as cantidad from quitadas
    where product_id is not null group by product_id
  ), guardadas as (
    insert into public.historial_compras (product_id, family_id, cantidad)
    select product_id, v_familia, cantidad from sumadas returning product_id
  )
  select array_agg(product_id), count(*) into v_ids, v_total from guardadas;

  update public.despensa set estado = 'suficiente'
  where family_id = v_familia and product_id = any(v_ids);
  return v_total;
end $$;

revoke all on function public.anadir_a_cesta(uuid, text), public.marcar_cesta(uuid, boolean), public.terminar_compra() from public, anon;
grant execute on function public.anadir_a_cesta(uuid, text), public.marcar_cesta(uuid, boolean), public.terminar_compra() to authenticated;

commit;

select (select count(*) from public.cesta_copia_20261229) as lineas_antes,
       (select count(*) from public.cesta) as lineas_ahora,
       (select sum(cantidad) from public.cesta) as unidades;
