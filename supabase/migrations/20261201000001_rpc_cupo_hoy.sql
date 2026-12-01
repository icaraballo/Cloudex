-- RPC de solo lectura para mostrar al usuario cuántos análisis le quedan hoy
-- Usa exactamente la misma zona horaria (Europe/Madrid) que `consumir_cupo`.

create or replace function cloudex.obtener_cupo_hoy(p_limite_usuario int default 10)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_dia date := (now() at time zone 'Europe/Madrid')::date;
  v_usados int := 0;
begin
  if v_usuario is null then
    return jsonb_build_object(
      'usados', 0,
      'limite', p_limite_usuario,
      'restantes', p_limite_usuario
    );
  end if;

  select coalesce(analisis, 0)
    into v_usados
    from cloudex.uso_diario
   where usuario_id = v_usuario
     and dia = v_dia;

  v_usados := coalesce(v_usados, 0);

  return jsonb_build_object(
    'usados', v_usados,
    'limite', p_limite_usuario,
    'restantes', greatest(0, p_limite_usuario - v_usados)
  );
end;
$$;

revoke execute on function cloudex.obtener_cupo_hoy(int) from public, anon;
grant execute on function cloudex.obtener_cupo_hoy(int) to authenticated;
