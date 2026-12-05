-- Origem de séries e edições que vieram de uma importação em lote (a primeira: o catálogo da loja da
-- Panini, ver "Importação do catálogo da Panini" em docs/planos.md). Nulo é cadastro de alguém pelo app.
--
-- Serve para saber o que veio de onde e para poder desfazer um lote: apagar as edições do lote que
-- ninguém usou (sem exemplar, desejo, nota, chegada, capa na fila nem denúncia) e depois as séries do
-- lote que ficaram sem edição. Por isso a coluna também em works: sem ela, desfazer deixaria as séries
-- novas vazias para trás. O SQL de desfazer está em docs/banco.md.
--
-- O app não lê nem grava a coluna: a ordem em relação ao deploy é indiferente. Só precisa estar
-- aplicada antes da migração de dados da importação.
alter table works add column import_batch text;
alter table editions add column import_batch text;
