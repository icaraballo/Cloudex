-- Miniaturas de las fotos (v0.4.3)
-- Cada foto `<usuario>/<id>.jpg` puede tener `<usuario>/<id>_mini.jpg` para los listados.
-- Los dueños ya la leen por la política de carpeta; aquí se amplía la lectura de las
-- fotos públicas activas para que cubra también la miniatura.

drop policy if exists "storage_fotos_leer_publicas" on storage.objects;
create policy "storage_fotos_leer_publicas" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fotos'
    and (
      cloudex.es_admin_actual()
      or exists (
        select 1 from cloudex.fotos f
        where (
            f.ruta_storage = name
            or regexp_replace(f.ruta_storage, '\.jpg$', '_mini.jpg') = name
          )
          and f.visibilidad = 'publica'
          and f.estado_moderacion = 'activa'
      )
    )
  );
