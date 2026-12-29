begin;

-- Rex con memoria: cada frase sabe para qué sirve y cuándo se dijo
alter table public.frases_humor
  add column contexto text not null default 'general',
  add column tema text not null default 'dinero',
  add column suelta boolean not null default true,
  add column activa boolean not null default true,
  add column usos integer not null default 0,
  add column ultima_vez timestamptz;

-- Las de comida no valen para la lejía
update public.frases_humor set tema = 'salud'
where texto ~* '(nutri|salud|\msan[oa]|dieta|calor|grasa|az[uú]car|vitamin|fibra|prote|colesterol|b[aá]scula|comida|aliment|energ|liger|light|omega|antioxid|mineral|hierro|calcio|conservante|aditiv|qu[ií]mic|sabor|\msal\M|detox|sodio|digest|natural|ecol[oó]g|org[aá]nic|artesan|casero|integral|\mbio\M|coraz[oó]n|\mpiel|huesos|defensas|engorda|adelgaz|\ml[ií]nea|colorante|potenciador|edulcorante|estabilizante|ingrediente|receta|verde|concentrarse|dormir|potasio|zinc|betacaroteno|bienestar|receta|apetito|joven|cintura|organismo|cuerpo|tradicional|fruta|puro|limpia|cunde|hambre)';
-- "Esto cuesta..." necesita un producto delante; las demás valen sueltas
update public.frases_humor set suelta = false
where texto ~* '^(esto|eso|es|si eso|tiene|dicen que|comprar esto|si metes|si compras|para comprar|con lo que|con ese|al precio|cada vez|otro capricho|otro gasto)\M' or texto ~* '\m(esto|eso|este producto|este art[ií]culo|este estante)\M';
update public.frases_humor set activa = false where texto ~* 'suicid';
update public.frases_humor f set usos = 1, ultima_vez = now() - interval '30 days'
where exists (select 1 from public.cesta_copia_20261229 c where c.comentario_ia = f.texto);

create index frases_humor_turno on public.frases_humor (contexto, usos, ultima_vez);

-- Lo que Rex está diciendo ahora en cada sitio, igual en todos los móviles
create table public.rex_ahora (
  contexto text primary key,
  frase_id integer not null references public.frases_humor (id) on delete cascade,
  desde timestamptz not null default now()
);
alter table public.rex_ahora enable row level security;

-- Elige una frase nueva: primero las propias sin usar, luego las generales sin usar
-- y solo cuando no queda ninguna, la que lleva más tiempo sin decirse.
create function public.rex_elige(p_contexto text) returns public.frases_humor
language plpgsql security definer set search_path = '' as $$
declare v public.frases_humor;
  -- 'cesta:Lácteos' usa las frases de Lácteos, pero elige otra distinta
  v_propio text := case when p_contexto like '%:%' then split_part(p_contexto, ':', 2) else p_contexto end;
begin
  perform pg_advisory_xact_lock(90210);
  with dichas as (
    select lower(split_part(texto, ' ', 1)) as palabra, ultima_vez,
           lower(split_part(texto, ' ', 1) || ' ' || split_part(texto, ' ', 2)) as arranque
    from public.frases_humor where ultima_vez is not null order by ultima_vez desc limit 12
  )
  select f.* into v from public.frases_humor f
  where f.activa and (
    f.contexto = v_propio
    or (f.contexto = 'general' and p_contexto !~ '^(despensa_|cesta_|gastos_cero|gastos_bajo)'
        and (f.suelta or p_contexto ~ '^producto')
        and (f.tema = 'dinero' or v_propio not in ('inicio', 'compra', 'gastos_medio', 'gastos_alto', 'Limpieza', 'Higiene', 'producto_casa')))
  )
  order by f.usos,
           (f.contexto <> v_propio),
           (select max(d.ultima_vez) from dichas d where d.arranque = lower(split_part(f.texto, ' ', 1) || ' ' || split_part(f.texto, ' ', 2))) nulls first,
           lower(split_part(f.texto, ' ', 1)) = (select d.palabra from dichas d order by d.ultima_vez desc limit 1),
           case when f.usos = 0 then null else f.ultima_vez end nulls first,
           random()
  limit 1;
  if v.id is not null then
    update public.frases_humor set usos = usos + 1, ultima_vez = clock_timestamp() where id = v.id;
  end if;
  return v;
end $$;

-- Frases de pantalla: duran unas horas para no gastarlas al recargar
create function public.rex_dice(p_contextos text[]) returns table (contexto text, texto text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare c text; v public.frases_humor; v_dura interval;
begin
  if not public.es_familia() then return; end if;
  foreach c in array p_contextos[1:20] loop
    v_dura := case when c like 'despensa_%' then interval '3 days' when c = 'compra' then interval '0' else interval '20 hours' end;
    select f.* into v from public.rex_ahora r join public.frases_humor f on f.id = r.frase_id
    where r.contexto = c and r.desde > now() - v_dura;
    if not found then
      v := public.rex_elige(c);
      if v.id is null then continue; end if;
      insert into public.rex_ahora as r (contexto, frase_id, desde) values (c, v.id, now())
      on conflict (contexto) do update set frase_id = excluded.frase_id, desde = excluded.desde;
    end if;
    contexto := c; texto := v.texto; return next;
  end loop;
end $$;

-- Añadir a la cesta y que Rex conteste, todo de una vez
create function public.anadir_con_rex(p_product_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v public.frases_humor; v_cat text;
begin
  if not public.es_familia() then raise exception 'Sin permiso'; end if;
  select categoria into v_cat from public.products where id = p_product_id;
  if not found then raise exception 'Ese producto no existe'; end if;
  v := public.rex_elige(case when v_cat in ('Limpieza', 'Higiene') then 'producto_casa' else 'producto' end);
  perform public.anadir_a_cesta(p_product_id, v.texto);
  return coalesce(v.texto, 'Rex se ha quedado mudo.');
end $$;

revoke all on function public.rex_elige(text), public.rex_dice(text[]), public.anadir_con_rex(uuid) from public, anon, authenticated;
grant execute on function public.rex_dice(text[]), public.anadir_con_rex(uuid) to authenticated;

-- La app ya no lee las frases directamente: pasa siempre por Rex
drop policy solo_familia_leer on public.frases_humor;
create policy solo_familia_leer on public.frases_humor for select to authenticated
  using (public.es_familia() and contexto = 'general');

commit;
