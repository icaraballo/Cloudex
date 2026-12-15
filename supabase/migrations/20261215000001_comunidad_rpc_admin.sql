-- Fase 3 (Hitos 3.2, 3.3 y 3.4): RPCs de Feed de Comunidad, Votación 0-10,
-- Avisos internos y Buzón de moderación para Admin.

-- 1. Feed de Comunidad (devuelve apodo del autor, análisis vigente, votos y nota mixta)
create or replace function cloudex.listar_feed_comunidad(
  p_orden text default 'recientes',
  p_tipo_nube text default null,
  p_limite int default 30,
  p_offset int default 0
)
returns table (
  id uuid,
  usuario_id uuid,
  autor_apodo text,
  ruta_storage text,
  trazo jsonb,
  texto_forma text,
  ubicacion_texto text,
  momento_dia text,
  creada_en timestamptz,
  tipo_nube text,
  confianza_nube smallint,
  rasgos_especiales text[],
  comentario_nube text,
  categoria_forma text,
  nota_ia smallint,
  comentario_forma text,
  total_votos int,
  media_comunidad numeric,
  nota_mixta numeric,
  mi_voto smallint,
  ya_reportada boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select
      f.id,
      f.usuario_id,
      coalesce(p.apodo, 'anonimo') as autor_apodo,
      f.ruta_storage,
      f.trazo,
      f.texto_forma,
      f.ubicacion_texto,
      f.momento_dia,
      f.creada_en,
      a.tipo_nube,
      a.confianza_nube,
      a.rasgos_especiales,
      a.comentario_nube,
      a.categoria_forma,
      a.nota_forma as nota_ia,
      a.comentario_forma,
      coalesce(v_agg.total_votos, 0)::int as total_votos,
      v_agg.media_comunidad,
      round(
        ((3.0 * a.nota_forma + coalesce(v_agg.suma_votos, 0)) / (3.0 + coalesce(v_agg.total_votos, 0)))::numeric,
        1
      ) as nota_mixta,
      mv.nota as mi_voto,
      exists (
        select 1 from cloudex.reportes r
        where r.foto_id = f.id and r.usuario_id = auth.uid()
      ) as ya_reportada
    from cloudex.fotos f
    join cloudex.perfiles p on p.id = f.usuario_id
    join cloudex.analisis a on a.foto_id = f.id and a.es_vigente = true
    left join lateral (
      select
        count(*)::int as total_votos,
        sum(v.nota)::numeric as suma_votos,
        round(avg(v.nota)::numeric, 1) as media_comunidad
      from cloudex.votos v
      where v.foto_id = f.id
    ) v_agg on true
    left join cloudex.votos mv
      on mv.foto_id = f.id and mv.usuario_id = auth.uid()
    where f.visibilidad = 'publica'
      and f.estado_moderacion = 'activa'
      and p.estado_cuenta <> 'expulsado'
      and (p_tipo_nube is null or p_tipo_nube = '' or a.tipo_nube = p_tipo_nube)
  )
  select *
  from base
  order by
    case when p_orden = 'mejor_valoradas' then nota_mixta end desc nulls last,
    case when p_orden = 'mas_votadas' then total_votos end desc nulls last,
    creada_en desc
  limit greatest(1, least(coalesce(p_limite, 30), 60))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke execute on function cloudex.listar_feed_comunidad(text, text, int, int) from public, anon;
grant execute on function cloudex.listar_feed_comunidad(text, text, int, int) to authenticated;

-- 2. Detalle de una foto en Comunidad
create or replace function cloudex.obtener_foto_comunidad(p_foto_id uuid)
returns table (
  id uuid,
  usuario_id uuid,
  autor_apodo text,
  ruta_storage text,
  trazo jsonb,
  texto_forma text,
  ubicacion_texto text,
  momento_dia text,
  creada_en timestamptz,
  tipo_nube text,
  confianza_nube smallint,
  rasgos_especiales text[],
  comentario_nube text,
  categoria_forma text,
  nota_ia smallint,
  comentario_forma text,
  total_votos int,
  media_comunidad numeric,
  nota_mixta numeric,
  mi_voto smallint,
  ya_reportada boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    f.id,
    f.usuario_id,
    coalesce(p.apodo, 'anonimo') as autor_apodo,
    f.ruta_storage,
    f.trazo,
    f.texto_forma,
    f.ubicacion_texto,
    f.momento_dia,
    f.creada_en,
    a.tipo_nube,
    a.confianza_nube,
    a.rasgos_especiales,
    a.comentario_nube,
    a.categoria_forma,
    a.nota_forma as nota_ia,
    a.comentario_forma,
    coalesce(v_agg.total_votos, 0)::int as total_votos,
    v_agg.media_comunidad,
    round(
      ((3.0 * a.nota_forma + coalesce(v_agg.suma_votos, 0)) / (3.0 + coalesce(v_agg.total_votos, 0)))::numeric,
      1
    ) as nota_mixta,
    mv.nota as mi_voto,
    exists (
      select 1 from cloudex.reportes r
      where r.foto_id = f.id and r.usuario_id = auth.uid()
    ) as ya_reportada
  from cloudex.fotos f
  join cloudex.perfiles p on p.id = f.usuario_id
  join cloudex.analisis a on a.foto_id = f.id and a.es_vigente = true
  left join lateral (
    select
      count(*)::int as total_votos,
      sum(v.nota)::numeric as suma_votos,
      round(avg(v.nota)::numeric, 1) as media_comunidad
    from cloudex.votos v
    where v.foto_id = f.id
  ) v_agg on true
  left join cloudex.votos mv
    on mv.foto_id = f.id and mv.usuario_id = auth.uid()
  where f.id = p_foto_id
    and (
      (f.visibilidad = 'publica' and f.estado_moderacion = 'activa' and p.estado_cuenta <> 'expulsado')
      or f.usuario_id = auth.uid()
      or cloudex.es_admin_actual()
    );
$$;

revoke execute on function cloudex.obtener_foto_comunidad(uuid) from public, anon;
grant execute on function cloudex.obtener_foto_comunidad(uuid) to authenticated;

-- 3. Votar una foto (0-10, upsert, devuelve totales actualizados)
create or replace function cloudex.votar_foto(
  p_foto_id uuid,
  p_nota smallint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_estado_cuenta text;
  v_autor_id uuid;
  v_visibilidad text;
  v_estado_mod text;
  v_nota_ia smallint;
  v_total int;
  v_suma numeric;
  v_media numeric;
  v_mixta numeric;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para votar.';
  end if;

  if p_nota is null or p_nota < 0 or p_nota > 10 then
    raise exception 'La nota debe estar entre 0 y 10.';
  end if;

  select estado_cuenta into v_estado_cuenta
  from cloudex.perfiles
  where id = v_uid;

  if v_estado_cuenta <> 'activo' then
    raise exception 'Tu cuenta no puede votar en la Comunidad actualmente.';
  end if;

  select f.usuario_id, f.visibilidad, f.estado_moderacion, a.nota_forma
  into v_autor_id, v_visibilidad, v_estado_mod, v_nota_ia
  from cloudex.fotos f
  join cloudex.analisis a on a.foto_id = f.id and a.es_vigente = true
  where f.id = p_foto_id;

  if not found or v_visibilidad <> 'publica' or v_estado_mod <> 'activa' then
    raise exception 'Esta foto no está disponible para votar.';
  end if;

  if v_autor_id = v_uid then
    raise exception 'No puedes votar tu propia foto.';
  end if;

  insert into cloudex.votos (foto_id, usuario_id, nota, actualizado_en)
  values (p_foto_id, v_uid, p_nota, now())
  on conflict (foto_id, usuario_id) do update
    set nota = excluded.nota,
        actualizado_en = now();

  select
    count(*)::int,
    coalesce(sum(nota), 0)::numeric,
    round(avg(nota)::numeric, 1)
  into v_total, v_suma, v_media
  from cloudex.votos
  where foto_id = p_foto_id;

  v_mixta := round(((3.0 * v_nota_ia + v_suma) / (3.0 + v_total))::numeric, 1);

  return jsonb_build_object(
    'total_votos', v_total,
    'media_comunidad', v_media,
    'nota_mixta', v_mixta,
    'mi_voto', p_nota
  );
end;
$$;

revoke execute on function cloudex.votar_foto(uuid, smallint) from public, anon;
grant execute on function cloudex.votar_foto(uuid, smallint) to authenticated;

-- 4. Marcar aviso interno como leído
create or replace function cloudex.marcar_aviso_leido(p_aviso_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update cloudex.avisos
  set leido_en = now()
  where id = p_aviso_id
    and usuario_id = auth.uid()
    and leido_en is null;
end;
$$;

revoke execute on function cloudex.marcar_aviso_leido(uuid) from public, anon;
grant execute on function cloudex.marcar_aviso_leido(uuid) to authenticated;

-- 5. Buzón de Admin: listar casos (solo admin)
create or replace function cloudex.admin_listar_casos()
returns table (
  foto_id uuid,
  ruta_storage text,
  trazo jsonb,
  texto_forma text,
  visibilidad text,
  estado_moderacion text,
  motivo_retirada text,
  veredicto_ia_moderacion text,
  comentario_ia_moderacion text,
  revisada_ia_en timestamptz,
  creada_en timestamptz,
  autor_id uuid,
  autor_apodo text,
  autor_estado_cuenta text,
  autor_motivo_sancion text,
  autor_es_admin boolean,
  autor_fotos_retiradas int,
  autor_avisos_totales int,
  reportes_pendientes int,
  reportes jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not cloudex.es_admin_actual() then
    raise exception 'Acceso restringido a administración.';
  end if;

  return query
  select
    f.id as foto_id,
    f.ruta_storage,
    f.trazo,
    f.texto_forma,
    f.visibilidad,
    f.estado_moderacion,
    f.motivo_retirada,
    f.veredicto_ia_moderacion,
    f.comentario_ia_moderacion,
    f.revisada_ia_en,
    f.creada_en,
    p.id as autor_id,
    coalesce(p.apodo, 'sin_apodo') as autor_apodo,
    p.estado_cuenta as autor_estado_cuenta,
    p.motivo_sancion as autor_motivo_sancion,
    p.es_admin as autor_es_admin,
    (
      select count(*)::int from cloudex.fotos f2
      where f2.usuario_id = p.id and f2.estado_moderacion = 'retirada'
    ) as autor_fotos_retiradas,
    (
      select count(*)::int from cloudex.avisos av
      where av.usuario_id = p.id
    ) as autor_avisos_totales,
    coalesce(rep.pendientes, 0)::int as reportes_pendientes,
    coalesce(rep.lista, '[]'::jsonb) as reportes
  from cloudex.fotos f
  join cloudex.perfiles p on p.id = f.usuario_id
  left join lateral (
    select
      count(*) filter (where not r.resuelto)::int as pendientes,
      jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'motivo', r.motivo,
          'detalle', r.detalle,
          'resuelto', r.resuelto,
          'creado_en', r.creado_en,
          'reportador_apodo', coalesce(pr.apodo, 'anonimo')
        )
        order by r.creado_en desc
      ) as lista
    from cloudex.reportes r
    left join cloudex.perfiles pr on pr.id = r.usuario_id
    where r.foto_id = f.id
      and not r.resuelto
  ) rep on true
  where f.estado_moderacion in ('en_revision', 'retirada')
     or coalesce(rep.pendientes, 0) > 0
  order by
    case f.estado_moderacion
      when 'en_revision' then 0
      when 'activa' then 1
      else 2
    end,
    coalesce(rep.pendientes, 0) desc,
    f.creada_en desc;
end;
$$;

revoke execute on function cloudex.admin_listar_casos() from public, anon;
grant execute on function cloudex.admin_listar_casos() to authenticated;

-- 6. Buzón de Admin: resolver caso (foto + aviso opcional + sanción opcional al autor)
create or replace function cloudex.admin_resolver_caso(
  p_foto_id uuid,
  p_accion_foto text default 'sin_cambio',
  p_motivo_foto text default null,
  p_mensaje_aviso text default null,
  p_accion_usuario text default null,
  p_motivo_sancion text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_autor_id uuid;
  v_autor_es_admin boolean;
begin
  if not cloudex.es_admin_actual() then
    raise exception 'Acceso restringido a administración.';
  end if;

  if p_accion_foto not in ('aprobar', 'retirar', 'sin_cambio') then
    raise exception 'Acción sobre foto no válida.';
  end if;

  if p_accion_usuario is not null
     and p_accion_usuario not in ('activo', 'restringido_comunidad', 'expulsado') then
    raise exception 'Acción sobre usuario no válida.';
  end if;

  select f.usuario_id, p.es_admin
  into v_autor_id, v_autor_es_admin
  from cloudex.fotos f
  join cloudex.perfiles p on p.id = f.usuario_id
  where f.id = p_foto_id;

  if not found then
    raise exception 'No encontramos esa foto.';
  end if;

  if p_accion_foto = 'aprobar' then
    update cloudex.fotos
    set estado_moderacion = 'activa',
        motivo_retirada = null
    where id = p_foto_id;

    update cloudex.reportes
    set resuelto = true
    where foto_id = p_foto_id and not resuelto;
  elsif p_accion_foto = 'retirar' then
    update cloudex.fotos
    set estado_moderacion = 'retirada',
        visibilidad = 'privada',
        motivo_retirada = nullif(trim(coalesce(p_motivo_foto, '')), '')
    where id = p_foto_id;

    update cloudex.reportes
    set resuelto = true
    where foto_id = p_foto_id and not resuelto;
  end if;

  if p_mensaje_aviso is not null and trim(p_mensaje_aviso) <> '' then
    insert into cloudex.avisos (usuario_id, foto_id, mensaje)
    values (v_autor_id, p_foto_id, trim(p_mensaje_aviso));
  end if;

  if p_accion_usuario is not null then
    if v_autor_es_admin and p_accion_usuario <> 'activo' then
      raise exception 'No se puede sancionar a una cuenta de administración.';
    end if;

    update cloudex.perfiles
    set estado_cuenta = p_accion_usuario,
        motivo_sancion = case
          when p_accion_usuario = 'activo' then null
          else nullif(trim(coalesce(p_motivo_sancion, '')), '')
        end
    where id = v_autor_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function cloudex.admin_resolver_caso(uuid, text, text, text, text, text) from public, anon;
grant execute on function cloudex.admin_resolver_caso(uuid, text, text, text, text, text) to authenticated;
