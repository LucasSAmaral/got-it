-- Junta "Vingadores/LJA" em "LJA/Vingadores": são a mesma minissérie em 4 edições. O site da Panini põe a nº 1 na
-- série "LJA/Vingadores" e as nºs 2 a 4 em "Vingadores/LJA", e a importação do lote panini-2026-12 criou uma série
-- para cada nome. Os títulos das edições continuam como no site.
-- Sem as migrações da importação (testar-local sem --com-importacao) as séries não existem e nada acontece.

begin;

update public.editions
set work_id = (select id from public.works where lower(btrim(title)) = 'lja/vingadores')
where work_id = (select id from public.works where lower(btrim(title)) = 'vingadores/lja')
  and exists (select 1 from public.works where lower(btrim(title)) = 'lja/vingadores');

delete from public.works w
where lower(btrim(w.title)) = 'vingadores/lja'
  and not exists (select 1 from public.editions e where e.work_id = w.id);

commit;
