begin;

-- Favoritos de la familia: los ve y los cambia cualquiera de casa
create table public.favoritos (
  product_id uuid primary key references public.products (id) on delete cascade,
  anadido_por uuid default auth.uid(),
  creado_en timestamptz not null default now()
);
alter table public.favoritos enable row level security;
create policy solo_familia on public.favoritos for all to authenticated
  using (public.es_familia()) with check (public.es_familia());
grant select, insert, delete on public.favoritos to authenticated;

commit;
