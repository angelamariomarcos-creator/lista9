begin;

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Una línea por producto, con la fecha en que alguien miró cuánto queda y la del último aviso
alter table public.despensa
  add column cambiado_en timestamptz not null default now(),
  add column avisado_en timestamptz;
create unique index despensa_producto_unico on public.despensa (family_id, product_id);

create function public.despensa_al_dia() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.cambiado_en := now();
  new.avisado_en := null;
  return new;
end $$;
create trigger despensa_al_dia before update of estado on public.despensa
  for each row execute function public.despensa_al_dia();

-- Compra terminada: ahora lo comprado entra en la despensa aunque no estuviera apuntado
create or replace function public.terminar_compra() returns integer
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

  insert into public.despensa (product_id, family_id, estado)
  select unnest(v_ids), v_familia, 'suficiente'
  on conflict (family_id, product_id) do update set estado = excluded.estado;
  return v_total;
end $$;

-- Lo que ya tocaría que se acabase, según cada cuánto se compra.
-- La cuenta empieza en la última compra o la última vez que alguien dijo cuánto queda.
create function public.dudas_de(p_familia uuid)
returns table (product_id uuid, nombre text, emoji text, dias integer)
language sql stable security definer set search_path = '' as $$
  with ritmo as (
    select h.product_id, max(h.fecha) as ultima,
           extract(epoch from max(h.fecha) - min(h.fecha)) / 86400 / nullif(count(distinct h.fecha::date) - 1, 0) as cada
    from public.historial_compras h where h.product_id is not null group by h.product_id
  )
  select d.product_id, p.nombre, p.emoji, extract(day from now() - r.ultima)::integer
  from public.despensa d
  join ritmo r on r.product_id = d.product_id
  join public.products p on p.id = d.product_id
  where d.family_id = p_familia and d.estado <> 'casi_sin' and r.cada >= 2
    and extract(epoch from now() - greatest(r.ultima, d.cambiado_en)) / 86400 >= r.cada * 0.9
    and not exists (select 1 from public.cesta c where c.product_id = d.product_id and not c.comprado)
  order by extract(epoch from now() - greatest(r.ultima, d.cambiado_en)) / 86400 / r.cada desc, p.nombre
$$;

create function public.despensa_dudas()
returns table (product_id uuid, nombre text, emoji text, dias integer)
language sql stable security definer set search_path = '' as $$
  select d.* from public.family_members f cross join lateral public.dudas_de(f.family_id) d
  where f.user_id = auth.uid()
$$;

-- Alguien ha marcado "Se acaba": ya no hace falta repetirlo a las 9, y Rex pone la coletilla
create function public.rex_se_acaba(p_product_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v public.frases_humor;
begin
  if not public.es_familia() then raise exception 'Sin permiso'; end if;
  update public.despensa set avisado_en = now() where product_id = p_product_id and estado = 'casi_sin';
  if not found then return null; end if;
  v := public.rex_elige('aviso');
  return v.texto;
end $$;

-- El mensaje de las 9. La base de datos llama a la web con una clave de un solo uso
-- y la web recoge con ella el texto y los móviles: así no hay contraseñas guardadas en ningún sitio.
create table public.avisos_pendientes (
  clave text primary key,
  mensaje jsonb not null,
  creado_en timestamptz not null default now()
);
alter table public.avisos_pendientes enable row level security;
revoke all on public.avisos_pendientes from anon, authenticated;

create function public.en_lista(p_nombres text[], p_tope integer) returns text
language sql immutable set search_path = '' as $$
  select case
    when cardinality(p_nombres) > p_tope then array_to_string(p_nombres[1:p_tope], ', ') || ' y ' || (cardinality(p_nombres) - p_tope) || ' más'
    when cardinality(p_nombres) > 1 then array_to_string(p_nombres[1:cardinality(p_nombres) - 1], ', ') || ' y ' || p_nombres[cardinality(p_nombres)]
    else p_nombres[1] end
$$;

create function public.aviso_diario(p_ahora boolean default false) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_familia uuid; v_ids uuid[]; v_acaba text[]; v_dudas text[]; v_texto text; v_frase public.frases_humor;
  v_clave text; v_total integer := 0;
begin
  -- El reloj de la base va en hora universal: se despierta a las 7 y a las 8, y solo sigue si aquí son las 9
  if not p_ahora and extract(hour from now() at time zone 'Europe/Madrid') <> 9 then return 0; end if;
  delete from public.avisos_pendientes where creado_en < now() - interval '1 hour';

  for v_familia in select distinct family_id from public.push_tokens where family_id is not null loop
    select array_agg(d.product_id), array_agg(p.nombre order by p.nombre) into v_ids, v_acaba
    from public.despensa d join public.products p on p.id = d.product_id
    where d.family_id = v_familia and d.estado = 'casi_sin'
      and (d.avisado_en is null or d.avisado_en < now() - interval '3 days' + interval '1 hour')
      and not exists (select 1 from public.cesta c where c.product_id = d.product_id and not c.comprado);

    with preguntas as (
      select q.product_id, q.nombre from public.dudas_de(v_familia) q
      join public.despensa d on d.product_id = q.product_id and d.family_id = v_familia
      where d.avisado_en is null or d.avisado_en < now() - interval '7 days' + interval '1 hour'
      limit 3
    )
    select coalesce(v_ids, '{}') || coalesce(array_agg(product_id), '{}'), array_agg(nombre) into v_ids, v_dudas from preguntas;

    if cardinality(v_ids) = 0 then continue; end if;
    v_frase := public.rex_elige('aviso');
    v_texto := concat_ws(' ', 'Se acaba: ' || public.en_lista(v_acaba, 6) || '.', '¿Queda en casa? ' || public.en_lista(v_dudas, 3) || '.', v_frase.texto);
    v_clave := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.avisos_pendientes (clave, mensaje) values (v_clave, jsonb_build_object(
      'texto', v_texto,
      'tokens', (select jsonb_agg(distinct token) from public.push_tokens where family_id = v_familia)));
    update public.despensa set avisado_en = now() where family_id = v_familia and product_id = any(v_ids);
    perform net.http_post(url := 'https://lista9.vercel.app/api/aviso-diario', body := jsonb_build_object('clave', v_clave), timeout_milliseconds := 20000);
    v_total := v_total + 1;
  end loop;
  return v_total;
end $$;

-- Solo sirve con la clave, una vez y durante cinco minutos
create function public.recoger_aviso(p_clave text) returns jsonb
language sql security definer set search_path = '' as $$
  delete from public.avisos_pendientes where clave = p_clave and creado_en > now() - interval '5 minutes' returning mensaje
$$;

revoke all on function public.despensa_al_dia(), public.dudas_de(uuid), public.despensa_dudas(), public.rex_se_acaba(uuid),
  public.en_lista(text[], integer), public.aviso_diario(boolean), public.recoger_aviso(text) from public, anon, authenticated;
grant execute on function public.despensa_dudas(), public.rex_se_acaba(uuid) to authenticated;
grant execute on function public.recoger_aviso(text) to anon;

insert into public.frases_humor (contexto, texto)
select 'aviso', unnest(array[
  'Yo solo doy la noticia. El drama lo ponéis vosotros.',
  'He pasado revista en pijama. Es mi uniforme.',
  'Nadie confiesa. Todos tienen migas.',
  'Os aviso ahora para que lo olvidéis con tiempo.',
  'No quiero señalar, pero tengo los brazos cortos por algo.',
  'La culpa es del que cerró el armario sin decir nada.',
  'Todavía estáis a tiempo de fingir sorpresa.',
  'Extinguirse empieza así. Lo sé de buena tinta.',
  'Uno de los dos lo sabía. El otro está leyendo esto.',
  'Echadlo a la cesta antes de que empiecen las acusaciones.',
  'Buenos días a todos menos a quien se lo terminó.',
  'Mi olfato no falla. Vuestra memoria, bastante.',
  'Esto con un poco de previsión no pasaba. Pero os conozco.',
  'Informe del guardián de la despensa. Firmado con la garra.',
  'Podéis ignorarme. La cena no lo hará.',
  'He preguntado a la nevera. Ha pedido un abogado.',
  'Quedan dos opciones: comprar o echarle imaginación.',
  'Que no cunda el pánico. Bueno, un poco sí.',
  'Lo he comprobado dos veces, que para eso no duermo.',
  'Alguien va hoy al súper. Echadlo a suertes.',
  'Guardad este mensaje como prueba para la discusión.',
  'Vuestra despensa me ha pedido que os lo diga con cariño.',
  'Se veía venir. Yo, al menos, lo veía venir.',
  'El meteorito también avisó y nadie hizo caso.',
  'Tranquilos, ya me preocupo yo. Alguien tiene que hacerlo.',
  'A este ritmo cenáis recuerdos.',
  'Ni una nota en la nevera. Menos mal que estoy yo.',
  'La mala noticia, ya la sabéis. La buena la estoy buscando.',
  'Esto es un aviso. El siguiente será un rugido.',
  'Hoy madrugo yo para que protestéis vosotros.'
]);

-- 7:00 y 8:00 en hora universal: una de las dos son siempre las 9 en España, invierno y verano
select cron.schedule('rex-aviso-diario', '0 7,8 * * *', 'select public.aviso_diario()');

commit;

select (select count(*) from public.frases_humor where contexto = 'aviso') as frases,
       (select schedule from cron.job where jobname = 'rex-aviso-diario') as reloj;
