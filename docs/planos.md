# Tem esse? — planos e ideias

Planos de produto, ideias e pendências que saíram do `CLAUDE.md` para ele ficar menor (ele vai inteiro em toda mensagem). O que está aqui não está implementado. Decidido é o que diz "decidido"; o resto é ideia.

## Rumo do produto

Decidido pelo Lucas em 2026-10-07: além de gerenciar a coleção, o app deve **ajudar a completar a coleção**. A página da série já mostra o "Não tenho"; o próximo passo natural é uma visão "o que falta" juntando os números faltantes das séries que a pessoa segue. Links de compra e a vitrine da loja (abaixo) se encaixam aí.

## Nome do app

Decidido pelo Lucas em 2026-10-07; troca feita em 2026-10-10. "Got it?" não funcionava para quem lê quadrinhos em português. O repositório continua `got-it`, assim como os nomes internos (`package.json`, banco do IndexedDB `got-it` em `mirrorStore.ts` e o design system citado em `theme.ts`); muda só o nome do produto. Endereço: `temesse.com.br` desde 2026-10-30 (antes `temesse.netlify.app`; `gotit`/`got-it` não estavam livres no Netlify). No app escrever sempre "Tem esse?", com espaço e interrogação; `temesse` só no endereço. **"Falta esse"** fica reservado para a parte de completar a coleção: nome da futura tela "o que falta" e selo das edições que a pessoa não tem na página da série (no lugar de "Não tenho"). Domínio próprio (`.com.br`) só se o app ganhar usuários e crescer (Lucas, 2026-10-10); trocar de domínio de novo exige a URL nas Redirect URLs do Supabase e reinstalar o PWA (outra origem: sessão e cópia offline recomeçam). Descartados no brainstorm: Got it?, Banca, Estante, Gibiteca (genéricos); outras opções levantadas: Falta Um, Tá no Gibi, Lombada, Formatinho.

## Vitrine da Lazarus (próxima funcionalidade)

**Onde paramos (2026-10-28):** tudo commitado e publicado até `689256f`. Pronto além do que está abaixo: visual de HQ, explicação do app no Início, cartões com altura padrão e o diálogo das chegadas (tocar no gibi, no Início ou na vitrine, abre capa maior, editora, ISBN e, por loja, data, preço e o botão "Perguntar se ainda tem" pelo WhatsApp ou Instagram). Contato da Lazarus preenchido em 2026-11-04: Instagram `lazaruscomicshop` (migração `20261104000000_lazarus_instagram.sql`), então o botão abre o direct e copia a mensagem antes. Se o dono passar um WhatsApp para pedidos no privado, preencher `whatsapp` (ele tem prioridade e já leva o texto pronto). Próximo passo: o resto do "Falta" abaixo. Ideia oferecida e sem resposta: resultado do "Eu tenho?" com o visual novo (um "TENHO!" em balão).

Andamento (2026-10-27): banco (`stores`, `store_arrivals`) aplicado; registro no admin ("Chegou nas lojas", com escolha da loja), vitrine `/loja/<slug>` e o Início público com "Chegou nas lojas" juntando todas as lojas prontos. O Lucas decidiu (2026-10-27) já pensar em várias lojas: o Início junta as chegadas de todas, e o catálogo compartilhado faz a primeira loja que bipa um gibi novo cadastrá-lo pelas outras. Contas de loja (`store_members`) continuam para quando uma segunda loja topar. Falta: confirmar com o dono se mostra preço e testar no iPhone e nos navegadores internos do Instagram/WhatsApp.

Decidida em 2026-10-14. A Lazarus é a loja de quadrinhos perto do Lucas e não tem site. Hoje ela fotografa cada lançamento que chega e posta foto por foto no grupo de WhatsApp da loja e depois nos stories do Instagram; os clientes pedem reserva e pagam por Pix. O preço só é informado se alguém pergunta, e esgotado também. O Lucas mostrou o "Eu tenho?" ao dono, que topou divulgar um link do app no Instagram e no grupo no lugar das fotos.
- **Versão 1 (teste de adoção):** quem cadastra as chegadas é o **Lucas, pelo admin**; a loja só divulga o link. Medir se os clientes usam o link para reservar e quanto tempo leva cadastrar um lote. Perfil de loja (conta própria cadastrando pelo scanner, tabela `store_members` com RLS, substituindo a lógica do `ADMIN_USER_ID`) só se o teste der certo; modelar como "lojas" desde já, mas começar só com a Lazarus. Uma página juntando várias lojas virou o "Chegou nas lojas" do Início (2026-10-27).
- **Contas de loja (desenho decidido em 2026-10-27, implementar quando uma segunda loja topar ou a Lazarus quiser cadastrar sozinha):** tabela `store_members` (loja + usuário); as políticas de escrita de `store_arrivals` aceitam o admin **ou** um membro daquela loja (o banco garante: a conta da Lazarus não registra na Comix). A tela de registro é a mesma (`StoreArrivalsPage`) e só muda de onde vêm as lojas ("minhas lojas"): o admin recebe todas e vê "Chegou nas lojas" com o campo de escolher; a conta da loja recebe a dela e vê "Chegou na Lazarus", sem o campo — só bipar e salvar. A loja ganha o item de menu "Chegou na Lazarus" e não vê "Editar catálogo". Gibi novo já funciona: qualquer conta logada cria edições, então a primeira loja que bipa cadastra pelas outras. Em aberto: como criar a conta (o mais simples: o Lucas cria o usuário no painel do Supabase e liga à loja com `insert` em `store_members` — dado de produção, confirmar antes) e se a conta da loja também tem coleção (conta pessoal do dono ou conta só da loja; nesta, talvez esconder os itens de coleção).
- **Banco:** `stores` (nome, slug, `whatsapp` e `instagram` opcionais) e `store_arrivals` (loja, edição, data de chegada, preço opcional). Leitura pública (papel `anon` também), escrita só do admin (mesmo padrão de `editions_update_admin`). As edições ligadas a uma chegada (e a série delas) também ficam legíveis sem login.
- **Página pública `/loja/<slug>`**, fora do `RequireAuth`, porque quem chega pelo Instagram ou WhatsApp não tem conta: grade de capas (`EditionGrid`, não carrossel; no carrossel só o primeiro item é visto), "chegou em dd/mm", preço se houver e botão de reserva. Logado, cada cartão ganha "Tenho" / "Falta esse" — é o diferencial que o grupo não oferece, e porta de entrada de usuários novos.
- **Esgotado:** ninguém vai marcar. Escrever "chegou em", nunca "disponível" ou "em estoque"; a chegada sai da página sozinha depois de ~30 dias (filtro na consulta, sem rotina); a mensagem de reserva pergunta "ainda tem?". Estoque completo e **sistema de caixa ficam fora** (obrigação fiscal de NFC-e, exige escrita offline e o Lucas viraria suporte de sistema crítico).
- **Preço:** opcional na chegada, exibido como "R$ X na Lazarus". Perguntar ao dono se pode mostrar (hoje não divulgam de saída: preço muda, preferem a conversa ou não querem comparação com a Amazon).
- **Contato (em aberto):** a loja provavelmente não tem número de WhatsApp próprio; o grupo é administrado por algum número (talvez o pessoal do dono). Opções: `https://wa.me/55<número>?text=<encodeURIComponent(mensagem com título, editora, volume, ISBN e "ainda tem?")>` (melhor: um toque, texto pronto — se o dono aceitar pedidos no privado); direct do Instagram (`ig.me/m/<perfil>`, sem texto pronto); link do grupo (`chat.whatsapp.com/...`, sem texto pronto, pedido fica exposto no grupo; comportamento para quem já é membro não testado). Para os canais sem texto pronto, botão "copiar mensagem" (`navigator.clipboard.writeText`). A página mostra o botão do canal que estiver preenchido em `stores`, então dá para trocar sem migração. Perguntar ao dono: "quando alguém quiser reservar pelo link, prefere WhatsApp, direct do Instagram ou o grupo?". **Sem bot** (API do WhatsApp Business exige aprovação da Meta, cobra por conversa e vira suporte).
- **Armadilhas já vistas:** `src/lib/supabase.ts` recusa pedidos a `/rest` sem sessão (proteção da cópia offline); a página pública precisa de exceção delimitada sem desfazer essa proteção. O fluxo de cadastro (`src/features/register`) cria edição **e** exemplar; a chegada precisa de um caminho que crie a edição quando falta no catálogo sem pôr um exemplar na coleção do Lucas. A prévia do link no WhatsApp/Instagram será a genérica do app (SPA no Netlify não tem meta tags por página); aceitável no começo. Com o link divulgado, o app fica exposto ao público: os cadastros foram abertos de propósito em 2026-10-29 (criar conta pelo app), com capas pela fila do admin e denúncia para texto (ver "Moderação" em `docs/funcionalidades.md`).
- **Depois:** na página da série e no "o que falta", "chegou na Lazarus em dd/mm". O que o app pode oferecer à loja é informação de demanda (quem segue a série e não tem o número); possível troca: desconto para usuários do Tem esse? ou quadrinhos como pagamento.

## Lista de desejos (entregue na v1.1.0)

Ideia de um tester (2026-11-02): na loja, mostrar ao atendente (ou mandar pelo canal da loja) a lista dos gibis que a pessoa quer, para perguntar se tem algum no estoque. Decidido com o Lucas:

- **Nome "Lista de desejos"** ("Procuro" foi descartado: lembra uma área de busca). Item próprio no menu e **na barra inferior do celular** (5 itens; as opções importantes à vista), com rótulo curto "Desejos" na barra, que não comporta o nome inteiro em ~75 px.
- **Cada desejo é uma edição (um ISBN).** Quem quer o Watchmen Absoluto e o de bolso adiciona os dois. Lista simples: sem prioridade, sem observação.
- **Tabela `wishes`** (`user_id`, `edition_id`, `created_at`), única por pessoa e edição, RLS só do dono, apaga junto com a conta. Ao cadastrar o exemplar, o desejo sai sozinho (gatilho em `copies`). Privada; o texto de `/privacidade` cita a lista.
- **Primeira entrega (feita em 2026-11-02):** tabela, tela `/desejos` (grade com capa, título, editora, volume e ISBN, lixeira, botão "Adicionar" por ISBN digitado ou escaneado; edição fora do catálogo abre o formulário de edição nova sem criar exemplar), leitura offline pela cópia do IndexedDB e o atalho "Adicionar à lista de desejos" no "Ainda não tem" do "Eu tenho?".
- **Depois:** "Perguntar à loja" com a lista inteira pelo canal da loja (`reservation.ts`); atalho no diálogo das chegadas (o da página da série, "Quero esse", foi feito em 2026-11-02; `WishToggleButton` serve aqui também); destacar no Início quando chegar numa loja algo da lista; talvez um "modo balcão" (tela limpa e letra grande para entregar o celular ao atendente), se a lista normal não bastar.

## Notas por estrela (entregue na v1.2.0)

Ideia do tester (2026-11-02): avaliar os gibis com estrelas, para alguém **decidir se vale começar uma coleção nova**. Por isso o que importa é a **média da comunidade**, não só a nota pessoal (quem vai começar uma série ainda não leu). Decidido com o Lucas:

- **Nota da edição, não do exemplar:** tabela `ratings` (`user_id`, `edition_id`, `stars` 1 a 5, inteiras), uma por pessoa e edição. Dá para avaliar edição que não tem (lida emprestada), pela página da edição.
- **Avaliar marca como lido** (se tiver o exemplar); marcar "Lido" não pede nota.
- **Média sempre visível, com a contagem** ("★ 5,0 · 1 avaliação"), mesmo com poucas avaliações; a contagem diz o quanto confiar. A nota individual só o dono vê; os outros recebem média e contagem por função no banco. Privacidade avisa que a nota entra numa média anônima.
- **Média da série = todas as avaliações das edições dela juntas** (não a média das médias).
- **Onde:** listagem de séries (média da série em cada cartão: é onde se decide começar uma coleção), página da série (média no topo, média de cada edição no cartão), detalhe do exemplar e da edição ("Sua nota" para tocar e a média da edição). Na coleção não, por enquanto.

## Sinopse

Ideia do Lucas (2026-11-02): sinopse no detalhe da edição e do exemplar, para ajudar o indeciso junto com a nota.

- **Agora, sem custo (feito em 2026-11-02, falta subir):** campo `editions.synopsis` com a origem (`manual` ou `ia`), opcional no cadastro, editável no admin, coberto pela denúncia de dado errado. Em aberto: deixar qualquer usuário sugerir sinopse para uma edição existente que não tem (passaria por fila, como as capas).
- **Depois, com IA (quando as doações cobrirem):** Edge Function do Supabase (a chave da API não pode ir para o front) que, ao salvar uma edição sem sinopse, busca na web (Claude com `web_search`) e escreve um resumo curto em pt-BR, com as próprias palavras (sinopse da editora tem direito autoral), sem spoiler, e "não encontrei" quando as fontes não batem com título e volume (edição brasileira é pouco indexada: risco de inventar ou trocar o volume). Selo "Sinopse gerada por IA" + denúncia; guardar as fontes para o admin conferir; uma vez por edição (catálogo compartilhado) e limite por pessoa por dia. Estimativa: US$ 0,10 a 0,20 por sinopse com Claude Opus 5.5 (Sonnet 5.5 custa metade); medir nas primeiras. Precisa de conta na API da Anthropic com limite de gasto e a Anthropic citada na privacidade. Botão no admin para gerar em lote no catálogo existente.

## Doações (ideia, não decidido)

O Lucas quer evitar gastos por enquanto (2026-11-02); doações pagariam custos concretos, mostrados com transparência. O que cobririam:

- **Domínio** `temesse.com.br` (registro.br): R$ 40 por ano; pagar vários anos de uma vez sai mais barato (2 anos por R$ 76). Pago até 2027-10.
- **Sinopses por IA** (ver "Sinopse"): por edição nova, centavos de dólar cada.
- **E-mail transacional** (Resend com domínio próprio) quando o limite do Gmail (~500 por dia) apertar.
- **Supabase e Netlify** no plano pago, se o uso passar do gratuito.

**Modelo de referência: Guia dos Quadrinhos** (`apoia.se/guiadosquadrinhos`, visto em 2026-11-02): história do site e por que precisa de dinheiro (anúncios deixavam lento e não pagavam); apoio mensal a partir de R$ 6, cancelável; metas que liberam funcionalidades (3ª de 4: R$ 6.000/mês, 82%, 364 apoiadores); recompensas por faixa (nome na página de agradecimento, sorteios, desconto em lojas parceiras, capa aprovada mais rápido em R$ 50); banner, contador e barra de progresso na página inicial do site.

**Proposta para o Tem esse?** (valores a calibrar):
- **apoia.se** (pagamento recorrente, página e metas sem construir pagamento no app). Pix direto só serve para avulso e expõe nome/CPF de quem recebe.
- **Metas:** 1) manter no ar (domínio + margem dos planos grátis); 2) sinopses por IA no catálogo; 3) e-mail próprio (Resend); 4) algo grande do plano (ex.: busca pela foto da capa).
- **Recompensas:** página de apoiadores no app (nome de quem quiser); desconto na Lazarus e em outras lojas parceiras (dá à loja mais um motivo para divulgar o app).
- **Evitar:** apoio que compra confiança na moderação (no máximo "sua capa revisada primeiro", nunca "sem revisão"); sorteios (sorteio promocional no Brasil exige autorização do governo).
- **No app:** cartão "Ajude o Tem esse?" no Início e item no "Mais", com a meta e a barra de progresso atualizada à mão pelo admin (o apoia.se não tem API simples). Aviso na privacidade.
- **Quando:** com base de usuários e algo concreto para mostrar (ex.: sinopse por IA em algumas edições como demonstração); campanha com "3 apoiadores" passa impressão de projeto vazio. Até lá, página do apoia.se pronta e link discreto no "Mais".

## Séries

- **Séries, próximos passos** (ideias, não decididas): busca por autor via `works.authors`; no "Eu tenho?", "você não tem esta edição, mas tem outras da série".
- **Seguir série explícito** (evolução da listagem de séries): hoje "sigo" é derivado (tenho exemplar). Depois: tabela `follows` com RLS como a de `copies`, botão na página da série, já marcado nas séries em que tem exemplar; cobre seguir antes do primeiro número e deixar de seguir. No celular, a barra inferior já tem Início, Coleção, Eu tenho? e "Mais" (2026-10-27): itens novos entram no "Mais".

## Importação do catálogo da Panini (planejado, 2026-12-05)

**Por quê:** o HQ Tracker (app parecido, apresentado no grupo da Lazarus em 2026-12-05) começou com ~13,8 mil edições puxadas das listas das editoras e só depois abriu para a comunidade. O Tem esse? tem 164 edições (128 da Panini), e o catálogo vazio é o ponto fraco dele: quem chega cadastra tudo à mão. A ideia é a mesma carga inicial, começando pela Panini (a editora de que o Lucas mais compra), sem mudar o modelo colaborativo.

**O que a fonte oferece (medido em 2026-12-05):**
- `https://panini.com.br/sitemap.xml` lista 5.371 páginas de produto (loja Magento). O `robots.txt` libera as páginas de produto e bloqueia só busca, filtros e carrinho. Os termos de uso não foram lidos.
- Cada página tem um JSON-LD `Product` com `isbn`, `name`, `sku`, preço e imagem, e uma tabela (`td[data-th]`) com Autores, Ano e Mês de publicação, Páginas, Encadernação, **Coleção**, Tipo de publicação e **Conteúdo original** (as histórias contidas, ex.: "Fables (2002) 11-18").
- Amostra aleatória de 80 produtos: 71 com ISBN válido (89%, todos 978); os sem ISBN são álbuns de figurinhas, kits, assinaturas e algumas reimpressões. Coleção em 78 de 80, Conteúdo original em 30. Anos quase todos de 2024 a 2027: **a loja é o catálogo em venda, não o histórico** (o Berserk de 2014 não está lá).
- Das 128 edições da Panini no Tem esse?, 53 foram achadas na loja com ISBN idêntico (piso: o cruzamento por nome não achou vários títulos) e nenhuma com dado conflitante, exceto um caso de gráfica (abaixo).
- Capa: JPEG 600×900, ~70 KB (`/media/catalog/product/...` no sitemap; `og:image` aponta para uma CDN).

**Decidido (Lucas, 2026-12-05):**
- **Capas copiadas para o bucket `covers`**, não apontadas para o site da Panini: produto esgotado sai da loja e a capa sumiria do app; a Panini pode bloquear o uso das imagens em outro site; e apontar para lá mandaria o IP de quem usa o app para a Panini (teria que entrar em `/privacidade`). Mesmo formato das capas de usuário (`COVER_MAX_SIDE` 800, `COVER_QUALITY` 0,82, JPEG).
- **Não passar do storage gratuito** (1 GB no plano free). Em 2026-12-05 o bucket tinha 162 capas, 8 MB (média 51 KB). Estimativa: ~4 mil capas × 50 a 70 KB ≈ 200 a 280 MB. **Teto do script: o bucket inteiro não passa de 500 MB**, para sobrar espaço para os usuários e para outras editoras (13 mil edições, o tamanho do HQ Tracker, dariam ~650 MB: aí será preciso capa menor ou plano pago). O script soma o que já existe antes de começar e para no teto.
- **O ISBN que vale é o impresso no gibi** (é o que o scanner lê). Às vezes ele difere do ISBN oficial: a Saga do Batman Vol. 4 tem `9785259532816` impresso e a Panini anuncia `9786525953281` (confirmado pelo Lucas). Por isso a importação nunca altera edição existente e não cria edição com mesma série e mesmo volume de uma existente: esses casos vão para uma lista de conflitos revisada à mão. Coluna de ISBNs alternativos só se esses casos ficarem frequentes.

**Antes de importar, no app (bloqueia a importação):**
1. ~~**Listagem de séries** e **sugestões de série e de editora** cortavam em 1000~~: feito em 2026-12-05 (busca em partes, `fetchAllInParts`; provado no `testar-local` com 1501 séries). Paginar no servidor exigiria levar `groupSeries` para SQL; depois da importação, medir o tamanho da resposta da listagem no celular e só então decidir.
2. A lista do admin (`search_editions`) e os resultados de busca também cortam em 1000. É aceitável, porque são buscas, mas fica registrado.

**Etapas:**
1. **Baixar** (script local, versionado em `scripts/import-panini/`, sem dependência nova no `package.json`): ler o sitemap, baixar cada produto com 1 pedido por segundo (~1h30) e salvar o bruto em JSON, fora do repositório. Dá para retomar de onde parou. **Pronto:** `node scripts/import-panini/baixar.mjs` (grava em `~/panini-import/produtos.jsonl`, uma linha por produto, com JSON-LD — inclusive a marca: Planet Manga, Marvel Comics... — e a tabela de atributos, sem a sinopse; Ctrl+C e rodar de novo continua; `--limite N` para testar). A leitura das páginas fica em `extrair.mjs`, com teste no `npm test`.
2. **Filtrar e mapear** (gera um JSON revisável e um relatório):
   - fica fora: sem ISBN válido (checksum), kits, assinaturas, packs, álbuns de figurinhas e cromos;
   - `isbn13` ← `isbn`; `title` ← `name`; `volume` ← número do nome ("Vol. 4/60" → 4, "Witch Watch 05" → 5); `publisher` ← a mesma grafia já usada no catálogo ("Panini"); `format` ← Encadernação/Tipo; `year` ← Ano de publicação;
   - `works.authors` ← Autores (abre caminho para a busca por autor);
   - **sinopse da Panini não entra** (tem direito autoral; ver "Sinopse" em `docs/funcionalidades.md`);
   - Conteúdo original fica guardado no JSON para quando houver "histórias contidas" (ideia vista no HQ Tracker, não decidida).
3. **Séries:** a partir de "Coleção", limpando sufixos ("INVENCIVEL - 1", "BAKUON RETTOU #01", "N.1"), com a grafia do nome do produto (a Coleção vem em maiúsculas). Ligar a uma série existente pelo nome (mesma regra de `works_title_key`). O Lucas revisa só as séries que caem numa já existente e as suspeitas apontadas pelo relatório; o resto se corrige depois no admin.
4. **Conflitos:** ISBN que já existe fica como está (dados da comunidade), e só ganha capa se não tiver nenhuma; mesma série e volume com outro ISBN vai para a lista de conflitos. Capa variante tem ISBN próprio e entra como outra edição no mesmo número, como já acontece.
5. **Capas:** baixar, reduzir com as mesmas regras de `src/lib/image.ts` (pelo Chromium do Playwright, que o `testar-local` já usa, sem instalar biblioteca de imagem) e enviar ao bucket com a sessão do admin (o Lucas digita a senha na hora; nada de chave `service_role` em arquivo). Respeita o teto de 500 MB.
6. **Banco**, pela skill `aplicar-migracao`: uma migração cria a coluna de origem (`editions.import_batch`, para saber o que veio da importação e poder desfazer: apagar só o lote que não tiver exemplar, desejo, nota nem chegada), e outra insere séries e edições já apontando para as capas do bucket. São ~4 mil linhas (~1 MB de SQL). **Exceção à skill, decidida pelo Lucas em 2026-12-05:** a migração de dados é gerada pelo script e versionada em `supabase/migrations/` como as outras, mas **o Lucas cola no SQL Editor do painel do Supabase**, em vez de o Claude aplicar pelo plugin: pelo plugin o SQL inteiro passaria pelo contexto do Claude (centenas de milhares de tokens só para copiar dados). O Claude inspeciona o arquivo por amostra e confere as contagens depois. Mudança de schema (a coluna de origem) continua pelo caminho normal da skill. Testar antes no `testar-local`, que aplica todas as migrações. Trabalho na branch `catalogo-panini` (paginação primeiro, importação depois), que vai para o `main` pela `publicar-versao` quando estiver pronta.
7. **Conferir:** contagens antes e depois, uma amostra de edições no app (scanner e "Eu tenho?" achando a edição importada, página da série com os "Não tenho"), uso do storage em Settings → Usage.

**Em aberto:** se entra tudo (Turma da Mônica, Disney, mangás) ou só parte (o app é para HQs, encadernados, importados e mangás: a sugestão é entrar tudo que tem ISBN, menos os itens fora do escopo da etapa 2); se repetir a raspagem de tempos em tempos para os lançamentos (o "Lançamentos" do HQ Tracker), o que exige manutenção quando o site muda; e outras editoras depois (cada uma é um raspador novo, e o storage passa a pesar).

## Ideias para quando o app tiver outros usuários

Conversa de 2026-10-07; nenhuma decidida. Dependem de mais gente usando o app (cadastro aberto desde 2026-10-29), de um admin de verdade e de resolver os limites de 1000:
- **Página do catálogo**: todas as edições, com filtro por "novidades" e ordem alfabética. "Novidades" é adicionado ao catálogo recentemente (`created_at`), não lançamento: o banco não tem data de lançamento, só o ano. Precisa paginar no servidor (não tem cópia offline, então pode). Talvez junto com a listagem de séries (abas ou "agrupar por série"). Enquanto só o Lucas usa, o catálogo é quase a coleção dele.
- **Página inicial com lançamentos** (como no Guia dos Quadrinhos), para saber se saiu número novo de uma série que a pessoa acompanha. Problema de fundo: o catálogo só cresce quando alguém escaneia o que já comprou, então lançamento só aparece depois de alguém comprar. Falta decidir a fonte (cadastro manual pelo admin, ou ler sites das editoras ou do Guia — sem API conhecida, frágil e com questão de termos de uso). Versão possível sem fonte nova: "recém-adicionadas ao catálogo nas suas séries".
- **Link de associado da Amazon** nos cartões. Livro: `amazon.com.br/dp/<ISBN-10>?tag=...` (978-65 converte para ISBN-10); EAN 977/789 só por link de busca. Os termos do programa proíbem (pelo que se sabe; conferir) comissão das próprias compras, então só rende com outros usuários; o programa também costuma exigir vendas nos primeiros meses e aviso de que o link é de associado. Mostrar só em edições que a pessoa não tem (página da série, futura lista "procuro"): "comprar" em algo que já tem vai contra o propósito do app. Alternativa: campo opcional na edição (ex.: `editions.amazon_url`) preenchido pelo admin com o link gerado pela própria Amazon — cobre gibi sem ISBN-10, ao custo de trabalho manual por edição.
- **Pedido de doação** (como no Guia dos Quadrinhos): hoje Netlify e Supabase gratuitos devem custar zero; o pedido ganha motivo quando precisar de plano pago. Pix com **chave aleatória** (não expor CPF/e-mail) ou link de Apoia.se/Catarse/Buy Me a Coffee, sem dependência nova. Página "Sobre / Apoie" discreta (pé da barra lateral); **nunca no "Eu tenho?"**. Se um dia virar app iOS via Capacitor, conferir as regras da Apple para doações.

## Moderação automática das capas

Ideia de 2026-10-30, para **quando a fila de capas crescer além do que dá para revisar à mão**; não decidida. Hoje a capa de quem não é de confiança espera o admin em `/admin/revisao` (ver "Moderação" no `CLAUDE.md`), o que basta na escala do teste com usuários.

- **Como seria:** uma Edge Function do Supabase recebe cada capa nova da fila (`covers-pending`) e manda a imagem para um modelo de moderação. Capa limpa poderia ser aprovada sozinha (copiada para `covers` e gravada na edição, como o "Aprovar" do admin faz hoje); capa suspeita continua na fila, marcada para o admin olhar primeiro. Recusar sozinho, não: falso positivo numa capa de HQ (violência, nus artísticos) é comum, e quem decide continua sendo o admin.
- **Opções levantadas:** o modelo de moderação da OpenAI aceita imagem e era gratuito (conferir preço e termos na hora); SafeSearch do Google Cloud Vision (pago por imagem, com cota gratuita); um modelo de visão como o Claude, que além de moderar poderia conferir se a foto é mesmo uma capa e se bate com o título digitado (útil contra cadastro errado, não só contra conteúdo impróprio).
- **Custos e cuidados:** exige chave de API guardada como segredo da Edge Function (nunca no front), um serviço externo recebendo as fotos (citar na página de privacidade, como Supabase, Netlify e Gmail) e o limite de quantas capas por dia o plano gratuito aguenta.
- **Antes disso, se a fila crescer:** mais contas de confiança (`trusted_users`) já aliviam a fila, sem nada novo.

## Organização do CLAUDE.md e skills

Conversa de 2026-10-30. O `CLAUDE.md` é carregado inteiro em toda sessão do Claude Code, e "Estado atual" tinha virado um manual de cada tela que a maioria das tarefas não precisa.

- **Feito (2026-10-30):** o detalhe de cada funcionalidade foi para `docs/funcionalidades.md`, o banco para `docs/banco.md` e as pendências, o escopo da Fase 1 e o material de apoio para este arquivo; o `CLAUDE.md` ficou com uma linha por área e os links.
- **Skills:**
  - **`aplicar-migracao`:** feita (2026-10-30), em `.claude/skills/aplicar-migracao/`.
  - **`testar-local`:** feita (2026-10-30), em `.claude/skills/testar-local/`.

## Domínio próprio

**Registrado em 2026-10-30: `temesse.com.br`** (registro.br, 1 ano; renovação a acompanhar). Escolhido no lugar de `tem-esse.com.br`: igual ao endereço do Netlify, mais curto, e hífen se perde quando o endereço é falado. DNS delegado ao Netlify (Netlify DNS): no registro.br, servidores `dns1` a `dns4.p03.nsone.net`, sem DNSSEC e sem "provedor de serviços". Trocado antes dos testers e da Lazarus instalarem o PWA, porque domínio novo é outra origem: quem instalou no `netlify.app` reinstala e perde sessão e cópia offline.

**Quando o Lucas avisar que o app abre em `https://temesse.com.br`** (esperando a propagação do DNS), o Claude faz:
1. **Conferir o domínio:** `temesse.com.br` e `www` respondem com https válido e servem o bundle atual; `temesse.netlify.app` redireciona para o domínio novo (domínio principal no Netlify **e** regra no `netlify.toml`: o Netlify não redireciona o subdomínio dele sozinho). Se o certificado ainda não saiu, esperar em vez de mexer.
2. **Supabase (Authentication → URL Configuration):** Site URL para `https://temesse.com.br` e o domínio nas Redirect URLs. Com login por código pesa pouco, mas o Site URL aparece nos e-mails (`{{ .SiteURL }}`, se algum modelo de `supabase/templates/` usar). Feito pelo Lucas no painel, ou pelo Claude só com a confirmação dele (é configuração de produção). Manter `temesse.netlify.app` nas Redirect URLs até ninguém mais usar o endereço antigo.
3. **Textos:** `CLAUDE.md` ("Configuração fora do repositório" → Netlify e Supabase; "Nome do app") e a seção "Nome do app" deste arquivo. O código não cita o endereço (conferido em 2026-10-30); conferir de novo com `grep`, incluindo `supabase/templates/` e a página de privacidade.
4. **Avisar o Lucas:** reinstalar o PWA no iPhone a partir do domínio novo (o instalado no `netlify.app` continua preso ao endereço antigo) e mandar o link novo para a tester e para a Lazarus.
5. Rodar build e testes, e commitar só se ele pedir.

## Escopo da Fase 1 (MVP: catálogo pessoal privado)

Concluída, exceto busca por autor. Critério de sucesso: cadastrar 100 gibis da própria estante, a maioria por código de barras, e usar o app em duas compras reais. **É uso, não código: o próximo insumo são os problemas que o Lucas encontrar ao usar.**

Fica fora por enquanto: perfil público, listas de troca e venda, equivalência automática de edições, busca por imagem, pagamento, apps nativos, notificações.

## Em aberto

- Abrir o app para outras pessoas (2026-10-29): cadastro com código, apagar conta e página de privacidade feitos (passos 1 a 5); falta o teste completo no iPhone e nos navegadores internos do Instagram/WhatsApp. Cadastro aberto deixa qualquer conta criar edições no catálogo: capas passam pela fila do admin e texto tem denúncia (ver "Moderação"); se aparecer abuso de contas, CAPTCHA (Turnstile no Supabase). Próximo passo: teste com usuários, incluindo uma conta de tester em `trusted_users`.
- **Antes de divulgar com youtubers de quadrinhos** (2026-11-05; o Lucas também vai divulgar em outros grupos de WhatsApp de lojas): um vídeo pode trazer dezenas ou centenas de cadastros num dia.
  1. **Trocar o SMTP do Gmail pelo Resend** com domínio `temesse.com.br` (só o painel do Supabase, Authentication → SMTP, mais o DNS no Netlify). O Gmail para em ~500 e-mails/dia, e cada cadastro gasta pelo menos 1 (mais se reenviar o código ou usar "esqueci a senha"); passou disso, ninguém cria conta. Conferir também o limite por hora em Authentication → Rate Limits.
  2. **Fila de moderação:** capas de quem não está em `trusted_users` esperam em `/admin/revisao`, e até lá a edição aparece com as iniciais. Revisar logo depois de cada divulgação.
  3. **Plano grátis do Supabase:** olhar Settings → Usage depois de um pico; o storage das capas é o que deve pesar primeiro.
  - **Medir de onde vêm os cadastros:** divulgar um grupo por vez, anotar a data e comparar com a data de criação das contas (consulta só de leitura: `auth.users` com `left join copies`, contando exemplares por conta). Em 2026-11-05: além do Lucas, 6 contas e 3 com exemplares; as 3 contas de 04 e 05/11 vieram do grupo da Lazarus e 2 delas já cadastram.
- O admin é um UUID fixo (`ADMIN_USER_ID`), não um papel de verdade — revisitar (tabela/coluna própria) quando houver mais de um editor de confiança no catálogo.
- PostgREST devolve no máximo 1000 linhas por resposta. Buscam em partes (`fetchAllInParts`, `src/lib/pagination.ts`) a lista da coleção (e a cópia offline), a listagem de séries e as sugestões de editora e de série (2026-12-05, para a importação da Panini); ainda truncam em 1000 a lista do admin (`search_editions`) e os resultados de busca. O `testar-local` tem o mesmo limite (`PGRST_DB_MAX_ROWS`).
- Capas não ficam disponíveis offline (o cartão mostra a inicial do título).
- Tablets em pé (600 a 899 px) usam o layout de celular; a tela de escanear continua em tela cheia no desktop.
- Detalhe do exemplar offline: dá para mostrar uma versão parcial a partir da cópia do IndexedDB (sem capa, formato, ano e preço), se fizer falta.
- Considerar `unaccent` na busca (servidor e cópia local juntos).
- Séries que ficam sem edição continuam em `works` e aparecem nas sugestões do campo "Série" (`fetchSeriesTitles` em `register/api.ts`). Acontece ao corrigir o nome da série de uma edição: `get_or_create_work` cria a série com o nome novo e a antiga fica vazia. Já incomodou: em 2026-10-30 o Lucas digitou "Abaolute Caçador de Marte", corrigiu, e a errada foi apagada à mão (`delete` em `works` só se nenhuma edição apontar para ela; `editions` é a única tabela que referencia `works`). Com os testers corrigindo nomes, vai se repetir. Saídas: sugerir só séries com pelo menos uma edição (só leitura, nada some) ou o banco apagar a série quando a última edição sair dela (gatilho em `editions`). A listagem de séries deve mostrar só séries com edição.
- **Capas variantes** (2026-10-31; respondido em 2026-11-22): o mesmo número pode sair com capas diferentes. **A variante tem ISBN próprio** (resposta do grupo da Lazarus, 2026-11-22; na internet há casos dos dois jeitos, mas aqui vale o que as lojas veem), então o app já a trata como edição separada, cada uma com sua capa, e a página da série mostra as duas no mesmo número ("Outra edição" para a que ele não tem). Descartado com isso: tabela de capas por edição (`edition_covers`) e capa escolhida no exemplar, pensadas para o caso de mesmo código; variante como edição separada com o mesmo ISBN também continua fora (`editions_isbn13_key` é único). Lacuna que sobra: escanear no "Eu tenho?" a variante de um número que ele já tem em outra capa responde "Ainda não tem" sem avisar da outra edição — é o caminho da compra repetida. Ideia: "Ainda não tem" avisar "Você tem outra edição deste número: …" quando a edição está numa série e ele tem outra na mesma posição (dá para calcular da lista completa, que traz `work_id`, `series_position` e `volume`, então funciona offline). Serve também para reedição e capa dura. Depende de a variante estar ligada à série com o mesmo número.
- O `README.md` ainda é o do template do Vite.
- **Deploy só por versão** (não decidido; 2026-11-02 o Lucas escolheu por enquanto a tag como registro, com a skill `publicar-versao`): se um dia precisar commitar no `main` sem publicar, o Netlify passa a publicar uma branch `producao`, avançada até a tag a cada versão. Sem dependência, só o painel do Netlify e um passo a mais na skill.
- **Propaganda no site** (2026-11-05, ideia): anúncio de editora (ex.: Panini) como receita, ao lado das doações e do link de associado da Amazon (ver "Doações" e "Ideias para quando o app tiver outros usuários"). Falta decidir: venda direta para a editora (banner próprio, sem rastreio, mais simples para a privacidade) ou rede de anúncios (AdSense etc., que exige aviso de cookies e atualizar `/privacidade`); e onde mostrar: nunca no "Eu tenho?" nem no scanner (atrapalha a resposta em 3 segundos); faz sentido no Início, na vitrine e na página da série. Só com base de usuários para oferecer à editora.
- Fases seguintes do plano: lista "troca ou venda" (a de desejos está em "Lista de desejos"), cadastro por foto da capa, edições equivalentes.

## Material de apoio

Existe um script opcional (`checar-isbn.mjs`) que consulta Open Library e Google Books por uma lista de ISBNs e gera um CSV com acertos e falhas por tipo. Serve para medir cobertura de dados; não faz parte do app.
