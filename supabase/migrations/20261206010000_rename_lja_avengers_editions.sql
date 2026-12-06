-- As nºs 2 a 4 de LJA/Vingadores vieram do site da Panini como "Vingadores/LJA 02" etc., o nome invertido que
-- segue o original (Avengers/JLA nas edições da DC). Decidido pelo Lucas (2026-12-06): seguir o padrão da nº 1.
-- Além de ficar uniforme, a página da série tira o nome da série do começo do título ("LJA/Vingadores 01" → "01"),
-- e com o nome invertido as nºs 2 a 4 apareciam com o título inteiro.
-- Sem as migrações da importação a série não existe e nada acontece.

update public.editions e
set title = 'LJA/Vingadores' || substr(e.title, length('Vingadores/LJA') + 1)
from public.works w
where e.work_id = w.id
  and lower(btrim(w.title)) = 'lja/vingadores'
  and e.title like 'Vingadores/LJA%';
