-- Fase 3 (Comunidad): apodo obligatorio sin exponer nombre/email, privacidad pública/privada,
-- votos 0-10, reportes con moderación IA, avisos y buzón de admin protegido por RLS.

-- 1. Ampliar `cloudex.perfiles`

alter table cloudex.perfiles
  add column if not exists apodo text,
  add column if not exists es_admin boolean not null default false,
  add column if not exists estado_cuenta text not null default 'activo',
  add column if not exists motivo_sancion text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'perfiles_estado_cuenta_check'
      and conrelid = 'cloudex.perfiles'::regclass
  ) then
    alter table cloudex.perfiles
      add constraint perfiles_estado_cuenta_check
      check (estado_cuenta in ('activo', 'restringido_comunidad', 'expulsado'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'perfiles_apodo_formato_check'
      and conrelid = 'cloudex.perfiles'::regclass
  ) then
    alter table cloudex.perfiles
      add constraint perfiles_apodo_formato_check
      check (
        apodo is null
        or (
          char_length(apodo) between 3 and 20
          and apodo ~ '^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü_-]+$'
        )
      );
  end if;
end $$;

create unique index if not exists perfiles_apodo_lower_unico
  on cloudex.perfiles (lower(apodo))
  where apodo is not null;

-- Dejar de copiar nombre real o prefijo de correo en nuevos registros
create or replace function cloudex.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into cloudex.perfiles (id, nombre_visible, apodo)
  values (new.id, null, null)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Helper estable para consultar si el usuario actual es admin sin recursión en RLS
create or replace function cloudex.es_admin_actual()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select es_admin from cloudex.perfiles where id = auth.uid()),
    false
  );
$$;

revoke execute on function cloudex.es_admin_actual() from public, anon;
grant execute on function cloudex.es_admin_actual() to authenticated, service_role;

-- Helper para saber el estado de cuenta del usuario actual
create or replace function cloudex.estado_cuenta_actual()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select estado_cuenta from cloudex.perfiles where id = auth.uid()),
    'activo'
  );
$$;

revoke execute on function cloudex.estado_cuenta_actual() from public, anon;
grant execute on function cloudex.estado_cuenta_actual() to authenticated, service_role;

-- 2. Ampliar `cloudex.fotos` con estado de moderación

alter table cloudex.fotos
  add column if not exists estado_moderacion text not null default 'activa',
  add column if not exists motivo_retirada text,
  add column if not exists revisada_ia_en timestamptz,
  add column if not exists veredicto_ia_moderacion text,
  add column if not exists comentario_ia_moderacion text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'fotos_estado_moderacion_check'
      and conrelid = 'cloudex.fotos'::regclass
  ) then
    alter table cloudex.fotos
      add constraint fotos_estado_moderacion_check
      check (estado_moderacion in ('activa', 'en_revision', 'retirada'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'fotos_veredicto_ia_check'
      and conrelid = 'cloudex.fotos'::regclass
  ) then
    alter table cloudex.fotos
      add constraint fotos_veredicto_ia_check
      check (
        veredicto_ia_moderacion is null
        or veredicto_ia_moderacion in ('ok', 'sospechosa', 'infringe')
      );
  end if;
end $$;

create index if not exists fotos_publicas_feed_idx
  on cloudex.fotos (creada_en desc)
  where visibilidad = 'publica' and estado_moderacion = 'activa';

-- 3. Tablas de Comunidad: `votos`, `reportes` y `avisos`

create table if not exists cloudex.votos (
  foto_id        uuid not null references cloudex.fotos(id) on delete cascade,
  usuario_id     uuid not null references cloudex.perfiles(id) on delete cascade,
  nota           smallint not null check (nota between 0 and 10),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (foto_id, usuario_id)
);

create index if not exists votos_foto_idx on cloudex.votos (foto_id);

create table if not exists cloudex.reportes (
  id         uuid primary key default gen_random_uuid(),
  foto_id    uuid not null references cloudex.fotos(id) on delete cascade,
  usuario_id uuid not null references cloudex.perfiles(id) on delete cascade,
  motivo     text not null check (motivo in ('no_es_nube', 'contenido_inapropiado', 'texto_ofensivo')),
  detalle    text check (detalle is null or char_length(detalle) <= 280),
  resuelto   boolean not null default false,
  creado_en  timestamptz not null default now(),
  unique (foto_id, usuario_id)
);

create index if not exists reportes_foto_resuelto_idx
  on cloudex.reportes (foto_id, resuelto);

create table if not exists cloudex.avisos (
  id         uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references cloudex.perfiles(id) on delete cascade,
  foto_id    uuid references cloudex.fotos(id) on delete set null,
  mensaje    text not null check (char_length(trim(mensaje)) between 1 and 500),
  leido_en   timestamptz,
  creado_en  timestamptz not null default now()
);

create index if not exists avisos_usuario_leido_idx
  on cloudex.avisos (usuario_id, leido_en, creado_en desc);

-- 4. RPCs seguras para el cliente (evitan que el cliente modifique columnas sensibles)

-- Definir o cambiar el propio apodo
create or replace function cloudex.definir_apodo(p_apodo text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_limpio text := trim(coalesce(p_apodo, ''));
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  if char_length(v_limpio) < 3 or char_length(v_limpio) > 20 then
    raise exception 'El apodo debe tener entre 3 y 20 caracteres.';
  end if;

  if v_limpio !~ '^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü_-]+$' then
    raise exception 'El apodo solo puede contener letras, números, guion (-) y guion bajo (_).';
  end if;

  -- Asegurar que exista la fila del perfil
  insert into cloudex.perfiles (id, nombre_visible, apodo)
  values (v_uid, null, null)
  on conflict (id) do nothing;

  if exists (
    select 1 from cloudex.perfiles
    where lower(apodo) = lower(v_limpio)
      and id <> v_uid
  ) then
    raise exception 'Ese apodo ya está en uso. Prueba con otro.';
  end if;

  update cloudex.perfiles
  set apodo = v_limpio
  where id = v_uid;

  return jsonb_build_object('apodo', v_limpio);
end;
$$;

revoke execute on function cloudex.definir_apodo(text) from public, anon;
grant execute on function cloudex.definir_apodo(text) to authenticated;

-- Cambiar visibilidad de una foto propia (privada <-> publica)
create or replace function cloudex.cambiar_visibilidad_foto(
  p_foto_id uuid,
  p_visibilidad text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_estado_cuenta text;
  v_apodo text;
  v_estado_mod text;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  if p_visibilidad not in ('privada', 'publica') then
    raise exception 'Visibilidad no válida.';
  end if;

  select estado_cuenta, apodo
  into v_estado_cuenta, v_apodo
  from cloudex.perfiles
  where id = v_uid;

  if v_estado_cuenta = 'expulsado' then
    raise exception 'Tu cuenta está suspendida.';
  end if;

  if p_visibilidad = 'publica' then
    if v_estado_cuenta = 'restringido_comunidad' then
      raise exception 'Tu acceso a la Comunidad está restringido actualmente.';
    end if;
    if v_apodo is null or trim(v_apodo) = '' then
      raise exception 'Elige primero un apodo para publicar en la Comunidad.';
    end if;
  end if;

  select estado_moderacion
  into v_estado_mod
  from cloudex.fotos
  where id = p_foto_id
    and usuario_id = v_uid;

  if not found then
    raise exception 'No encontramos esa foto en tu colección.';
  end if;

  if p_visibilidad = 'publica' and v_estado_mod = 'retirada' then
    raise exception 'Esta foto fue retirada de la Comunidad por moderación.';
  end if;

  update cloudex.fotos
  set visibilidad = p_visibilidad
  where id = p_foto_id
    and usuario_id = v_uid;

  return jsonb_build_object('id', p_foto_id, 'visibilidad', p_visibilidad);
end;
$$;

revoke execute on function cloudex.cambiar_visibilidad_foto(uuid, text) from public, anon;
grant execute on function cloudex.cambiar_visibilidad_foto(uuid, text) to authenticated;

-- Bloquear también el consumo de cupo de IA si la cuenta fue expulsada
create or replace function cloudex.consumir_cupo(
  p_usuario uuid,
  p_limite_usuario int default 10,
  p_limite_global int default 200
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dia date := (now() at time zone 'Europe/Madrid')::date;
  v_usados_usuario int;
  v_usados_global int;
  v_estado_cuenta text;
begin
  -- Garantizar que exista el perfil del usuario
  insert into cloudex.perfiles (id)
  values (p_usuario)
  on conflict (id) do nothing;

  select estado_cuenta into v_estado_cuenta
  from cloudex.perfiles
  where id = p_usuario;

  if v_estado_cuenta = 'expulsado' then
    return jsonb_build_object(
      'permitido', false,
      'motivo', 'cuenta_expulsada',
      'usados_usuario', 0,
      'usados_global', 0
    );
  end if;

  -- Comprobar e incrementar primero el tope global diario
  insert into cloudex.uso_global_diario as g (dia, analisis)
  values (v_dia, 1)
  on conflict (dia) do update
    set analisis = g.analisis + 1
    where g.analisis < p_limite_global
  returning g.analisis into v_usados_global;

  if v_usados_global is null then
    return jsonb_build_object(
      'permitido', false,
      'motivo', 'limite_global',
      'usados_usuario', coalesce((select analisis from cloudex.uso_diario where usuario_id = p_usuario and dia = v_dia), 0),
      'usados_global', p_limite_global
    );
  end if;

  -- Comprobar e incrementar el límite diario del usuario
  insert into cloudex.uso_diario as u (usuario_id, dia, analisis)
  values (p_usuario, v_dia, 1)
  on conflict (usuario_id, dia) do update
    set analisis = u.analisis + 1
    where u.analisis < p_limite_usuario
  returning u.analisis into v_usados_usuario;

  if v_usados_usuario is null then
    update cloudex.uso_global_diario
      set analisis = greatest(0, analisis - 1)
      where dia = v_dia;

    return jsonb_build_object(
      'permitido', false,
      'motivo', 'limite_usuario',
      'usados_usuario', p_limite_usuario,
      'usados_global', v_usados_global - 1
    );
  end if;

  return jsonb_build_object(
    'permitido', true,
    'motivo', null,
    'usados_usuario', v_usados_usuario,
    'usados_global', v_usados_global
  );
end;
$$;

revoke execute on function cloudex.consumir_cupo(uuid, int, int) from public, anon, authenticated;
grant execute on function cloudex.consumir_cupo(uuid, int, int) to service_role;

-- 5. Permisos y políticas RLS

-- Revocar UPDATE directo amplio en `perfiles` y `fotos` (los cambios van por RPCs seguras)
revoke update on cloudex.perfiles from authenticated;
revoke update on cloudex.fotos from authenticated;

grant select, insert, update, delete on cloudex.votos to authenticated;
grant select, insert on cloudex.reportes to authenticated;
grant select on cloudex.avisos to authenticated;
grant all on all tables in schema cloudex to service_role;

alter table cloudex.votos enable row level security;
alter table cloudex.reportes enable row level security;
alter table cloudex.avisos enable row level security;

-- Políticas `perfiles`
drop policy if exists "perfiles_editar_propio" on cloudex.perfiles;
drop policy if exists "perfiles_leer_admin" on cloudex.perfiles;
create policy "perfiles_leer_admin" on cloudex.perfiles
  for select to authenticated
  using (cloudex.es_admin_actual());

-- Políticas `fotos` (lectura pública activa + acceso admin)
drop policy if exists "fotos_editar_propias" on cloudex.fotos;
drop policy if exists "fotos_leer_publicas" on cloudex.fotos;
create policy "fotos_leer_publicas" on cloudex.fotos
  for select to authenticated
  using (
    (visibilidad = 'publica' and estado_moderacion = 'activa')
    or cloudex.es_admin_actual()
  );

-- Políticas `analisis` (lectura en fotos públicas activas + acceso admin)
drop policy if exists "analisis_leer_publicos" on cloudex.analisis;
create policy "analisis_leer_publicos" on cloudex.analisis
  for select to authenticated
  using (
    cloudex.es_admin_actual()
    or exists (
      select 1 from cloudex.fotos f
      where f.id = analisis.foto_id
        and f.visibilidad = 'publica'
        and f.estado_moderacion = 'activa'
    )
  );

-- Políticas `votos`
drop policy if exists "votos_leer_visibles" on cloudex.votos;
create policy "votos_leer_visibles" on cloudex.votos
  for select to authenticated
  using (
    usuario_id = auth.uid()
    or cloudex.es_admin_actual()
    or exists (
      select 1 from cloudex.fotos f
      where f.id = votos.foto_id
        and (
          f.usuario_id = auth.uid()
          or (f.visibilidad = 'publica' and f.estado_moderacion = 'activa')
        )
    )
  );

drop policy if exists "votos_insertar_propios" on cloudex.votos;
create policy "votos_insertar_propios" on cloudex.votos
  for insert to authenticated
  with check (
    usuario_id = auth.uid()
    and cloudex.estado_cuenta_actual() = 'activo'
    and exists (
      select 1 from cloudex.fotos f
      where f.id = votos.foto_id
        and f.visibilidad = 'publica'
        and f.estado_moderacion = 'activa'
        and f.usuario_id <> auth.uid()
    )
  );

drop policy if exists "votos_editar_propios" on cloudex.votos;
create policy "votos_editar_propios" on cloudex.votos
  for update to authenticated
  using (
    usuario_id = auth.uid()
    and cloudex.estado_cuenta_actual() = 'activo'
  )
  with check (
    usuario_id = auth.uid()
    and cloudex.estado_cuenta_actual() = 'activo'
  );

drop policy if exists "votos_borrar_propios" on cloudex.votos;
create policy "votos_borrar_propios" on cloudex.votos
  for delete to authenticated
  using (usuario_id = auth.uid());

-- Políticas `reportes`
drop policy if exists "reportes_leer_propios_o_admin" on cloudex.reportes;
create policy "reportes_leer_propios_o_admin" on cloudex.reportes
  for select to authenticated
  using (usuario_id = auth.uid() or cloudex.es_admin_actual());

drop policy if exists "reportes_insertar_propios" on cloudex.reportes;
create policy "reportes_insertar_propios" on cloudex.reportes
  for insert to authenticated
  with check (
    usuario_id = auth.uid()
    and cloudex.estado_cuenta_actual() = 'activo'
    and exists (
      select 1 from cloudex.fotos f
      where f.id = reportes.foto_id
        and f.visibilidad = 'publica'
        and f.estado_moderacion = 'activa'
        and f.usuario_id <> auth.uid()
    )
  );

-- Políticas `avisos`
drop policy if exists "avisos_leer_propios_o_admin" on cloudex.avisos;
create policy "avisos_leer_propios_o_admin" on cloudex.avisos
  for select to authenticated
  using (usuario_id = auth.uid() or cloudex.es_admin_actual());

-- Storage: permitir leer fotos públicas activas (y cualquier foto al admin) con URLs firmadas
drop policy if exists "storage_fotos_leer_publicas" on storage.objects;
create policy "storage_fotos_leer_publicas" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fotos'
    and (
      cloudex.es_admin_actual()
      or exists (
        select 1 from cloudex.fotos f
        where f.ruta_storage = name
          and f.visibilidad = 'publica'
          and f.estado_moderacion = 'activa'
      )
    )
  );
