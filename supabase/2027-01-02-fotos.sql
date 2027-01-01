begin;

-- La foto de «este es el bueno». Van ya encogidas desde el móvil: la miniatura para las listas y la grande para mirarla en la tienda
create table public.producto_fotos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  tienda text not null default '' check (length(tienda) <= 30),
  miniatura text not null check (miniatura like 'data:image/%' and length(miniatura) <= 30000),
  imagen text not null check (imagen like 'data:image/%' and length(imagen) <= 600000),
  creado_en timestamptz not null default now()
);
create index producto_fotos_producto on public.producto_fotos (product_id);
alter table public.producto_fotos enable row level security;
create policy solo_familia on public.producto_fotos for all to authenticated
  using (public.es_familia()) with check (public.es_familia());
revoke all on public.producto_fotos from anon;
grant select, insert, update, delete on public.producto_fotos to authenticated;

commit;

select (select count(*) from public.producto_fotos) as fotos,
       (select relrowsecurity from pg_class where oid = 'public.producto_fotos'::regclass) as protegida,
       (select count(*) from pg_policies where tablename = 'producto_fotos') as reglas,
       has_table_privilege('anon', 'public.producto_fotos', 'select') as la_ve_cualquiera;
