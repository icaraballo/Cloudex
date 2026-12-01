-- Migración inicial de Cloudex (esquema propio `cloudex` + RLS + Storage)
-- Ver documentación: Vault_Proyectos/Cloudex/Diseño/CX-Modelo-Datos.md

create schema if not exists cloudex;

-- 1. Tablas

create table if not exists cloudex.perfiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  nombre_visible text,
  creado_en      timestamptz not null default now()
);

create table if not exists cloudex.fotos (
  id              uuid primary key default gen_random_uuid(),
  usuario_id      uuid not null references cloudex.perfiles(id) on delete cascade,
  ruta_storage    text not null,
  trazo           jsonb not null,
  texto_forma     text not null,
  ubicacion_texto text,
  momento_dia     text check (momento_dia in
    ('amanecer','mañana','mediodía','tarde','atardecer','anochecer','noche')),
  visibilidad     text not null default 'privada'
    check (visibilidad in ('privada','publica')),
  creada_en       timestamptz not null default now()
);

create index if not exists fotos_usuario_creada_idx
  on cloudex.fotos (usuario_id, creada_en desc);

create table if not exists cloudex.analisis (
  id                uuid primary key default gen_random_uuid(),
  foto_id           uuid not null references cloudex.fotos(id) on delete cascade,
  proveedor         text not null,
  modelo            text not null,
  tipo_nube         text not null check (tipo_nube in
    ('cirro','cirrocumulo','cirrostrato','altocumulo','altostrato','nimbostrato',
     'estratocumulo','estrato','cumulo','cumulonimbo','sin_nubes','indeterminado')),
  confianza_nube    smallint not null check (confianza_nube between 0 and 100),
  rasgos_especiales text[] not null default '{}',
  comentario_nube   text not null,
  categoria_forma   text not null check (categoria_forma in
    ('animal','persona_cara','objeto','comida','vehiculo','criatura_fantastica',
     'lugar_paisaje','letra_numero','otro')),
  nota_forma        smallint not null check (nota_forma between 0 and 10),
  comentario_forma  text not null,
  respuesta_cruda   jsonb not null,
  es_vigente        boolean not null default true,
  creado_en         timestamptz not null default now()
);

create index if not exists analisis_foto_idx
  on cloudex.analisis (foto_id);

create unique index if not exists analisis_vigente_unico
  on cloudex.analisis (foto_id) where es_vigente;

create table if not exists cloudex.uso_diario (
  usuario_id uuid not null references cloudex.perfiles(id) on delete cascade,
  dia        date not null,
  analisis   int  not null default 0,
  primary key (usuario_id, dia)
);

create table if not exists cloudex.uso_global_diario (
  dia      date primary key,
  analisis int  not null default 0
);

-- 2. Disparador para crear perfil automáticamente al registrarse

create or replace function cloudex.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into cloudex.perfiles (id, nombre_visible)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_cloudex on auth.users;
create trigger on_auth_user_created_cloudex
  after insert on auth.users
  for each row execute function cloudex.crear_perfil_nuevo_usuario();

-- 3. Límite diario atómico (usuario + tope global diario, hora Europe/Madrid)
-- Cuenta también los rechazos «no es cielo» porque se llama antes de invocar la IA.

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
begin
  -- Garantizar que exista el perfil del usuario
  insert into cloudex.perfiles (id)
  values (p_usuario)
  on conflict (id) do nothing;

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
    -- Deshacer el incremento global si el usuario ya agotó su cupo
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

-- 4. Permisos de esquema y RLS en todas las tablas

grant usage on schema cloudex to authenticated, service_role;
grant select, update on cloudex.perfiles to authenticated;
grant select, insert, update, delete on cloudex.fotos to authenticated;
grant select on cloudex.analisis to authenticated;
grant all on all tables in schema cloudex to service_role;

alter table cloudex.perfiles enable row level security;
alter table cloudex.fotos enable row level security;
alter table cloudex.analisis enable row level security;
alter table cloudex.uso_diario enable row level security;
alter table cloudex.uso_global_diario enable row level security;

-- Políticas `perfiles`
drop policy if exists "perfiles_leer_propio" on cloudex.perfiles;
create policy "perfiles_leer_propio" on cloudex.perfiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists "perfiles_editar_propio" on cloudex.perfiles;
create policy "perfiles_editar_propio" on cloudex.perfiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Políticas `fotos`
drop policy if exists "fotos_leer_propias" on cloudex.fotos;
create policy "fotos_leer_propias" on cloudex.fotos
  for select to authenticated
  using (usuario_id = auth.uid());

drop policy if exists "fotos_insertar_propias" on cloudex.fotos;
create policy "fotos_insertar_propias" on cloudex.fotos
  for insert to authenticated
  with check (usuario_id = auth.uid());

drop policy if exists "fotos_editar_propias" on cloudex.fotos;
create policy "fotos_editar_propias" on cloudex.fotos
  for update to authenticated
  using (usuario_id = auth.uid())
  with check (usuario_id = auth.uid());

drop policy if exists "fotos_borrar_propias" on cloudex.fotos;
create policy "fotos_borrar_propias" on cloudex.fotos
  for delete to authenticated
  using (usuario_id = auth.uid());

-- Políticas `analisis` (el cliente solo lee los de sus fotos; la Edge Function inserta con service_role)
drop policy if exists "analisis_leer_propios" on cloudex.analisis;
create policy "analisis_leer_propios" on cloudex.analisis
  for select to authenticated
  using (
    exists (
      select 1 from cloudex.fotos f
      where f.id = analisis.foto_id
        and f.usuario_id = auth.uid()
    )
  );

-- 5. Storage: bucket privado `fotos` con RLS por carpeta `{auth.uid()}/...`

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "storage_fotos_leer_propias" on storage.objects;
create policy "storage_fotos_leer_propias" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_fotos_subir_propias" on storage.objects;
create policy "storage_fotos_subir_propias" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "storage_fotos_borrar_propias" on storage.objects;
create policy "storage_fotos_borrar_propias" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
