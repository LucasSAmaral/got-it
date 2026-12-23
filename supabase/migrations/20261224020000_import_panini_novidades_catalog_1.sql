-- Parte 1 de 2: séries. Rodar as partes em ordem; cada uma é uma transação e pode rodar de novo sem duplicar nada.
-- Importação do catálogo da loja da Panini, lote panini-2026-12-novidades (ver "Importação do catálogo da Panini" em docs/planos.md).
-- Gerado por scripts/import-panini/gerar-migracao.mjs em 2026-12-23, com o catálogo baixado em 2026-12-23.
-- 16 edições (16 com capa), 4 séries novas e capa para 0 edições do catálogo.
--
-- Aplicar colando no SQL Editor do Supabase (não pelo plugin: ~1 MB de SQL no total). Depende de 20261205000000_import_batch.sql.
-- Não altera edição existente, exceto pôr capa (na última parte)
-- onde não havia. Desfazer: SQL em "Importações em lote" no docs/banco.md.

begin;

-- Séries: 4 novas e 4 que já existem (só garante que existem).
insert into public.works (title, type, authors, import_batch) values
  ('Magali (2021)', 'quadrinho'::work_type, array['Mauricio De Sousa']::text[], 'panini-2026-12-novidades'),
  ('Chico Bento (2021)', 'quadrinho'::work_type, array['Mauricio De Sousa']::text[], 'panini-2026-12-novidades'),
  ('Turma da Mônica (2021)', 'quadrinho'::work_type, array['Mauricio De Sousa']::text[], 'panini-2026-12-novidades'),
  ('Cascão (2021)', 'quadrinho'::work_type, array['Mauricio De Sousa']::text[], 'panini-2026-12-novidades'),
  ('Homem-Aranha: A Saga do Clone - Ben Reilly', 'quadrinho'::work_type, array[]::text[], 'panini-2026-12-novidades'),
  ('20th Century Boys - Edição Definitiva', 'quadrinho'::work_type, array[]::text[], 'panini-2026-12-novidades'),
  ('Mushoku Tensei: Uma Segunda Chance', 'quadrinho'::work_type, array[]::text[], 'panini-2026-12-novidades'),
  ('Naruto Gold', 'quadrinho'::work_type, array[]::text[], 'panini-2026-12-novidades')
on conflict (lower(btrim(title))) do nothing;

commit;

-- Conferência: quanto do lote já está no banco (somando as partes já aplicadas).
select (select count(*) from public.works where import_batch = 'panini-2026-12-novidades') as series_do_lote,
       (select count(*) from public.editions where import_batch = 'panini-2026-12-novidades') as edicoes_do_lote,
       (select count(*) from public.editions where import_batch = 'panini-2026-12-novidades' and cover_url is not null) as edicoes_com_capa;
