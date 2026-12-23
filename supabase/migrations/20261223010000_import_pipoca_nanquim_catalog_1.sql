-- Parte 1 de 2: séries. Rodar as partes em ordem; cada uma é uma transação e pode rodar de novo sem duplicar nada.
-- Importação do catálogo da loja da Pipoca & Nanquim, lote pipoca-nanquim-2026-12 (ver "Importação do catálogo da Pipoca & Nanquim" em docs/planos.md).
-- Gerado por scripts/import-panini/gerar-migracao.mjs em 2026-12-23, com o catálogo baixado em 2026-12-23.
-- 224 edições (222 com capa), 36 séries novas e capa para 0 edições do catálogo.
--
-- Aplicar colando no SQL Editor do Supabase (não pelo plugin: ~1 MB de SQL no total). Depende de 20261205000000_import_batch.sql.
-- Não altera edição existente, exceto pôr capa (na última parte)
-- onde não havia. Desfazer: SQL em "Importações em lote" no docs/banco.md.

begin;

-- Séries: 36 novas e 0 que já existem (só garante que existem).
insert into public.works (title, type, authors, import_batch) values
  ('XIII: Edição Definitiva', 'quadrinho'::work_type, array['Jean Van Hamme']::text[], 'pipoca-nanquim-2026-12'),
  ('Tartarugas Ninja: Coleção IDW', 'quadrinho'::work_type, array['Kevin Eastman', 'Mateus Santolouco', 'Tom Waltz', 'Brian Lynch', 'Dan Duncan', 'Ronda Pattison']::text[], 'pipoca-nanquim-2026-12'),
  ('Ésfera: Quatro Dias para Salvar o Rei', 'quadrinho'::work_type, array['Alexandre Callari', 'Oliver Borges']::text[], 'pipoca-nanquim-2026-12'),
  ('Thorgal: Série Clássica', 'quadrinho'::work_type, array['Grzegorz Rosinski', 'Jean Van Hamme']::text[], 'pipoca-nanquim-2026-12'),
  ('Sargento Kirk: Edição Definitiva', 'quadrinho'::work_type, array['Héctor G. Oesterheld', 'Hugo Pratt']::text[], 'pipoca-nanquim-2026-12'),
  ('Tartarugas Ninja: Coleção Clássica', 'quadrinho'::work_type, array['Kevin Eastman', 'Peter Laird']::text[], 'pipoca-nanquim-2026-12'),
  ('O Máskara', 'quadrinho'::work_type, array['Doug Mahnke', 'John Arcudi', 'Evan Dorkin']::text[], 'pipoca-nanquim-2026-12'),
  ('Power Rangers e Tartarugas Ninja', 'quadrinho'::work_type, array['Ryan Parrott', 'Dan Mora', 'Raúl Angulo', 'Simone Di Meo']::text[], 'pipoca-nanquim-2026-12'),
  ('Domínio Público', 'quadrinho'::work_type, array['Chip Zdarsky']::text[], 'pipoca-nanquim-2026-12'),
  ('Blueberry - Edição Definitiva', 'quadrinho'::work_type, array['Jean Giraud (Moebius)', 'Jean-Michel Charlier']::text[], 'pipoca-nanquim-2026-12'),
  ('A Casta dos Metabarões', 'quadrinho'::work_type, array['Alejandro Jodorowsky', 'Jean Giraud (Moebius)', 'Juan Giménez', 'Zoran Janjetov']::text[], 'pipoca-nanquim-2026-12'),
  ('Copra', 'quadrinho'::work_type, array['Michel Fiffe']::text[], 'pipoca-nanquim-2026-12'),
  ('Conan, O Cimério', 'quadrinho'::work_type, array['Robert E. Howard']::text[], 'pipoca-nanquim-2026-12'),
  ('A Grande Odalisca', 'quadrinho'::work_type, array['Bastien Vivès', 'Ruppert & Mulot']::text[], 'pipoca-nanquim-2026-12'),
  ('Druuna', 'quadrinho'::work_type, array['Paolo Serpieri']::text[], 'pipoca-nanquim-2026-12'),
  ('Alack Sinner', 'quadrinho'::work_type, array['Carlos Sampayo', 'José Muñoz']::text[], 'pipoca-nanquim-2026-12'),
  ('Horácio', 'quadrinho'::work_type, array['Mauricio de Sousa']::text[], 'pipoca-nanquim-2026-12'),
  ('Todo Incal', 'quadrinho'::work_type, array['Alejandro Jodorowsky', 'Jean Giraud (Moebius)', 'Zoran Janjetov']::text[], 'pipoca-nanquim-2026-12'),
  ('Mil Olhos de uma Terra em Fúria', 'manga'::work_type, array['Ma Banshan', 'Zhi Wen']::text[], 'pipoca-nanquim-2026-12'),
  ('BAKI: o Lutador – Saga da Arena Subterrânea', 'manga'::work_type, array['Keisuke Itagaki']::text[], 'pipoca-nanquim-2026-12'),
  ('Shigurui: Frenesi da Morte', 'manga'::work_type, array['Norio Nanjo', 'Takayuki Yamaguchi']::text[], 'pipoca-nanquim-2026-12'),
  ('City Hunter', 'manga'::work_type, array['Tsukasa Hojo']::text[], 'pipoca-nanquim-2026-12'),
  ('Chushingura: O Tesouro dos 47 Ronins', 'manga'::work_type, array['Goseki Kojima']::text[], 'pipoca-nanquim-2026-12'),
  ('Cat''s Eye', 'manga'::work_type, array['Tsukasa Hojo']::text[], 'pipoca-nanquim-2026-12'),
  ('Paraíso: O Vampiro que Ri', 'manga'::work_type, array['Suehiro Maruo']::text[], 'pipoca-nanquim-2026-12'),
  ('Almanaque das Estações', 'manga'::work_type, array['Kan Takahama']::text[], 'pipoca-nanquim-2026-12'),
  ('PTSD Radio: Frequências do Terror', 'manga'::work_type, array['Masaaki Nakayama']::text[], 'pipoca-nanquim-2026-12'),
  ('Battle Royale Omnibus', 'manga'::work_type, array['Koushun Takami', 'Masayuki Taguchi']::text[], 'pipoca-nanquim-2026-12'),
  ('Fire!', 'manga'::work_type, array['Hideko Mizuno']::text[], 'pipoca-nanquim-2026-12'),
  ('Borboleta Assassina', 'manga'::work_type, array['Yuka Nagate']::text[], 'pipoca-nanquim-2026-12'),
  ('Tomie', 'manga'::work_type, array['Junji Ito']::text[], 'pipoca-nanquim-2026-12'),
  ('Mais Forte que a Espada', 'manga'::work_type, array['Hiroshi Hirata']::text[], 'pipoca-nanquim-2026-12'),
  ('Spectreman', 'manga'::work_type, array['Daiji Kazumine', 'Souji Ushio']::text[], 'pipoca-nanquim-2026-12'),
  ('A Lanterna de Nix', 'manga'::work_type, array['Kan Takahama']::text[], 'pipoca-nanquim-2026-12'),
  ('As Crônicas da Era do Gelo', 'manga'::work_type, array['Jiro Taniguchi']::text[], 'pipoca-nanquim-2026-12'),
  ('Recado a Adolf', 'manga'::work_type, array['Osamu Tezuka']::text[], 'pipoca-nanquim-2026-12')
on conflict (lower(btrim(title))) do nothing;

commit;

-- Conferência: quanto do lote já está no banco (somando as partes já aplicadas).
select (select count(*) from public.works where import_batch = 'pipoca-nanquim-2026-12') as series_do_lote,
       (select count(*) from public.editions where import_batch = 'pipoca-nanquim-2026-12') as edicoes_do_lote,
       (select count(*) from public.editions where import_batch = 'pipoca-nanquim-2026-12' and cover_url is not null) as edicoes_com_capa;
