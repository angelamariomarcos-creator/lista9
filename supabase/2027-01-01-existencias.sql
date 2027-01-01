begin;

-- Cuántas unidades hay de cada cosa y con cuántas hay que avisar. `estado` se queda y se calcula solo,
-- porque de él dependen los avisos y las cenas: 'casi_sin' es que hay menos del mínimo.
alter table public.despensa
  add column cantidad integer,
  add column minimo integer not null default 1;
update public.despensa set cantidad = case when estado = 'casi_sin' then 0 else 1 end;
alter table public.despensa
  alter column cantidad set not null,
  add constraint despensa_cantidad check (cantidad between 0 and 99),
  add constraint despensa_minimo check (minimo between 1 and 99);

drop trigger despensa_al_dia on public.despensa;
create or replace function public.despensa_al_dia() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.cantidad := coalesce(new.cantidad, case when new.estado = 'casi_sin' then 0 else 1 end);
  else
    -- Quien solo diga el estado, que también cuadre la cantidad
    if new.estado is distinct from old.estado and new.cantidad = old.cantidad then
      new.cantidad := case when new.estado = 'casi_sin' then least(old.cantidad, new.minimo - 1) else greatest(old.cantidad, new.minimo) end;
    end if;
    if new.minimo = old.minimo then new.cambiado_en := now(); end if;
    new.avisado_en := null;
  end if;
  new.estado := case when new.cantidad < new.minimo then 'casi_sin' else 'suficiente' end;
  return new;
end $$;
create trigger despensa_al_dia before insert or update of estado, cantidad, minimo on public.despensa
  for each row execute function public.despensa_al_dia();
update public.despensa set estado = estado;

-- Cuántos días dura una unidad: lo que dicen vuestras compras o, si aún no hay bastantes, lo normal en ese pasillo
create function public.dias_por_unidad(p_product_id uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  with dias as (
    select h.fecha::date as dia, sum(coalesce(h.cantidad, 1)) as unidades
    from public.historial_compras h where h.product_id = p_product_id group by 1
  ), ritmo as (
    select (max(dia) - min(dia))::numeric / nullif(sum(unidades) filter (where dia < (select max(dia) from dias)), 0) as cada from dias
  )
  select greatest(1, coalesce(
    (select cada from ritmo where cada > 0),
    (select case p.categoria
      when 'Panadería' then 4 when 'Pescadería' then 4 when 'Carnicería' then 5 when 'Frutería' then 7 when 'Verdura' then 7
      when 'Lácteos' then 8 when 'Bebidas' then 14 when 'Limpieza' then 45 when 'Higiene' then 45 else 30 end
     from public.products p where p.id = p_product_id)))
$$;

-- Lo que ya habrá bajado del mínimo, contando desde la última vez que se compró o que alguien dijo cuánto hay
create or replace function public.dudas_de(p_familia uuid)
returns table (product_id uuid, nombre text, emoji text, dias integer)
language sql stable security definer set search_path = '' as $$
  with cuentas as (
    select d.product_id, p.nombre, p.emoji,
           extract(epoch from now() - d.cambiado_en) / 86400 as pasados,
           public.dias_por_unidad(d.product_id) * (d.cantidad - d.minimo + 1) * 0.9 as duran
    from public.despensa d join public.products p on p.id = d.product_id
    where d.family_id = p_familia and d.cantidad >= d.minimo
      and not exists (select 1 from public.cesta c where c.product_id = d.product_id and not c.comprado)
  )
  select product_id, nombre, emoji, pasados::integer from cuentas where pasados >= duran order by pasados / duran desc, nombre
$$;

-- Compra terminada: lo comprado se suma a lo que había. Si ya tocaba que se hubiera acabado, es que se acabó y nadie lo dijo
create or replace function public.terminar_compra() returns integer
language plpgsql security invoker set search_path = '' as $$
declare v_familia uuid; v_ids uuid[]; v_cantidades integer[]; v_dudas uuid[]; v_total integer;
begin
  select family_id into v_familia from public.family_members where user_id = auth.uid() limit 1;
  if v_familia is null then raise exception 'Sin familia'; end if;
  select array_agg(product_id) into v_dudas from public.cesta where comprado;

  with quitadas as (
    delete from public.cesta where comprado returning product_id, cantidad
  ), sumadas as (
    select product_id, sum(cantidad)::integer as cantidad from quitadas
    where product_id is not null group by product_id
  ), guardadas as (
    insert into public.historial_compras (product_id, family_id, cantidad)
    select product_id, v_familia, cantidad from sumadas returning product_id, cantidad
  )
  select array_agg(product_id), array_agg(cantidad), count(*) into v_ids, v_cantidades, v_total from guardadas;

  select coalesce(array_agg(product_id), '{}') into v_dudas from public.despensa_dudas() where product_id = any(v_dudas);
  insert into public.despensa as d (product_id, family_id, cantidad)
  select t.id, v_familia, least(99, t.cantidad) from unnest(v_ids, v_cantidades) as t (id, cantidad)
  on conflict (family_id, product_id) do update
    set cantidad = case when d.product_id = any(v_dudas) then excluded.cantidad else least(99, d.cantidad + excluded.cantidad) end;
  return v_total;
end $$;

-- El aviso de las 9 ya no dice que algo se acaba, sino que falta
do $$ begin
  execute replace(pg_get_functiondef('public.aviso_diario(boolean)'::regprocedure), 'Se acaba: ', 'Falta: ');
end $$;

revoke all on function public.dias_por_unidad(uuid), public.despensa_al_dia() from public, anon, authenticated;

commit;

select (select count(*) from public.despensa) as cosas,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'despensa' and column_name in ('cantidad', 'minimo')) as columnas,
       pg_get_functiondef('public.aviso_diario(boolean)'::regprocedure) like '%Falta: %' as aviso;
