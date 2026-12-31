begin;

-- Sin cobertura, el móvil guarda lo que se añade y lo manda después. Si no sabe si llegó, lo repite:
-- cada añadido lleva un número único y aquí se apunta para no sumarlo dos veces.
create table public.anadidos_hechos (
  op uuid primary key,
  hecho_en timestamptz not null default now()
);
alter table public.anadidos_hechos enable row level security;
revoke all on public.anadidos_hechos from anon, authenticated;

create function public.anadir_una_vez(p_op uuid, p_product_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if public.es_familia() is not true then raise exception 'Sin permiso'; end if;
  delete from public.anadidos_hechos where hecho_en < now() - interval '60 days';
  insert into public.anadidos_hechos (op) values (p_op) on conflict do nothing;
  if not found then return null; end if;
  return public.anadir_con_rex(p_product_id);
end $$;

revoke all on function public.anadir_una_vez(uuid, uuid) from public, anon;
grant execute on function public.anadir_una_vez(uuid, uuid) to authenticated;

commit;
