-- Latido: consulta mínima que solo devuelve la hora. La llama un aviso periódico
-- (Cloudflare Worker `aviso-actividad/`) para que Supabase no pause el proyecto
-- gratuito por inactividad. Está en `public` porque el usuario anónimo no tiene
-- acceso al esquema `cloudex`.
create or replace function public.latido()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$ select now(); $$;

revoke all on function public.latido() from public;
grant execute on function public.latido() to anon, authenticated;
