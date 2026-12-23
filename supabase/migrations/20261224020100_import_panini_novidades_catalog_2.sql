-- Parte 2 de 2: edições. Rodar as partes em ordem; cada uma é uma transação e pode rodar de novo sem duplicar nada.
-- Importação do catálogo da loja da Panini, lote panini-2026-12-novidades (ver "Importação do catálogo da Panini" em docs/planos.md).
-- Gerado por scripts/import-panini/gerar-migracao.mjs em 2026-12-23, com o catálogo baixado em 2026-12-23.
-- 16 edições (16 com capa), 4 séries novas e capa para 0 edições do catálogo.
--
-- Aplicar colando no SQL Editor do Supabase (não pelo plugin: ~1 MB de SQL no total). Depende de 20261205000000_import_batch.sql.
-- Não altera edição existente, exceto pôr capa (na última parte)
-- onde não havia. Desfazer: SQL em "Importações em lote" no docs/banco.md.

begin;

do $$
begin
  if not exists (select 1 from public.works where import_batch = 'panini-2026-12-novidades') then
    raise exception 'Rode antes a parte 1 (séries): nada foi alterado.';
  end if;
end $$;

-- Edições: 16, ligadas à série pelo nome. created_by nulo: veio da importação, não de alguém pelo app.
insert into public.editions (work_id, title, volume, publisher, format, isbn13, cover_url, year, series_position, import_batch)
select w.id, v.title, v.volume, v.publisher, v.format, v.isbn13, v.cover_url, v.year::int, v.series_position::int, 'panini-2026-12-novidades'
from (values
  ('Magali (2021)', 'Magali (2021) - 80', '80', 'Panini', 'Banca', '7897653536092', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/7897653536092.jpg', 2025, null),
  ('Chico Bento (2021)', 'Chico Bento (2021) - 82', '82', 'Panini', 'Banca', '7897653536115', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/7897653536115.jpg', 2025, null),
  ('Turma da Mônica (2021)', 'Turma da Mônica (2021) - 94', '94', 'Panini', 'Banca', '7897653536122', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/7897653536122.jpg', 2026, null),
  ('Cascão (2021)', 'Cascão (2021) - 94', '94', 'Panini', 'Banca', '7897653536108', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/7897653536108.jpg', 2026, null),
  ('Homem-Aranha: A Saga do Clone - Ben Reilly', 'Homem-Aranha: A Saga do Clone - Ben Reilly Vol. 1', '1', 'Panini', 'Encadernado', '9786555169751', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9786555169751.jpg', 2026, null),
  ('20th Century Boys - Edição Definitiva', '20th Century Boys - Edição Definitiva 04', '4', 'Panini', 'Encadernado', '9786525939575', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9786525939575.jpg', 2027, null),
  ('20th Century Boys - Edição Definitiva', '20th Century Boys - Edição Definitiva 05', '5', 'Panini', 'Encadernado', '9786525940908', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9786525940908.jpg', 2027, null),
  ('Mushoku Tensei: Uma Segunda Chance', 'Mushoku Tensei: Uma Segunda Chance Vol. 21', '21', 'Panini', 'Mangá', '9786525925547', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9786525925547.jpg', 2027, null),
  ('Naruto Gold', 'Naruto Gold Vol. 46', '46', 'Panini', 'Mangá', '9788542614749', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9788542614749.jpg', 2026, null),
  ('Naruto Gold', 'Naruto Gold Vol. 47', '47', 'Panini', 'Mangá', '9788542619744', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9788542619744.jpg', 2026, null),
  ('Naruto Gold', 'Naruto Gold Vol. 43', '43', 'Panini', 'Mangá', '9788542614718', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9788542614718.jpg', 2026, null),
  ('Naruto Gold', 'Naruto Gold Vol. 44', '44', 'Panini', 'Mangá', '9788542614725', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9788542614725.jpg', 2026, null),
  ('Naruto Gold', 'Naruto Gold Vol. 48', '48', 'Panini', 'Mangá', '9788542619928', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9788542619928.jpg', 2026, null),
  ('Naruto Gold', 'Naruto Gold Vol. 45', '45', 'Panini', 'Mangá', '9788542614732', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9788542614732.jpg', 2026, null),
  (null, 'Spawn: Edição do Autor Comentada', null, 'Panini', 'Banca', '9786562525847', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9786562525847.jpg', 2026, null),
  (null, 'Spawn 1 - Edição Comemorativa de 35 Anos', null, 'Panini', 'Banca', '9786562525861', 'https://urfmibhdswfdeiiesnar.supabase.co/storage/v1/object/public/covers/panini/9786562525861.jpg', 2026, null)
) as v (serie, title, volume, publisher, format, isbn13, cover_url, year, series_position)
left join public.works w on lower(btrim(w.title)) = lower(btrim(v.serie))
on conflict (isbn13) where isbn13 is not null do nothing;

commit;

-- Conferência: quanto do lote já está no banco (somando as partes já aplicadas).
select (select count(*) from public.works where import_batch = 'panini-2026-12-novidades') as series_do_lote,
       (select count(*) from public.editions where import_batch = 'panini-2026-12-novidades') as edicoes_do_lote,
       (select count(*) from public.editions where import_batch = 'panini-2026-12-novidades' and cover_url is not null) as edicoes_com_capa;
