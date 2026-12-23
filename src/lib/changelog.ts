/** Uma versão publicada do app, como aparece em "Novidades". */
export interface ChangelogEntry {
  /** Igual ao `package.json` e à tag `vX.Y.Z`. */
  version: string
  /** Dia em que subiu, no formato do Postgres (exibido com `formatDate`). */
  date: string
  /** Frases curtas para quem usa o app: o que dá para fazer agora, sem nome de tabela nem de tela interna. */
  items: string[]
}

/**
 * O que mudou em cada versão, da mais nova para a mais antiga. A skill `publicar-versao` acrescenta a
 * entrada nova no topo junto com o número da versão; o teste confere que a primeira é a do `package.json`.
 * Fica no código (e não no banco) para abrir sem sinal e sem consulta.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.15.0',
    date: '2026-12-23',
    items: [
      'O catálogo ganhou mais de 1.600 mangás da JBC, com capa: Sailor Moon, Hellsing, Bakuman, Haikyu!!, Edens Zero, Yu Yu Hakusho e muito mais. Ao escanear um deles, os dados já vêm preenchidos.',
      'Chegaram também os lançamentos recentes da Panini, como Naruto Gold 43 a 48 e os novos números da Turma da Mônica.',
    ],
  },
  {
    version: '1.14.0',
    date: '2026-12-23',
    items: [
      'O catálogo ganhou mais de 200 gibis da Pipoca & Nanquim, com capa: Shigurui, Blueberry, Incal, Tartarugas Ninja, Druuna, Junji Ito e os álbuns europeus. Ao escanear um deles, os dados já vêm preenchidos.',
    ],
  },
  {
    version: '1.13.0',
    date: '2026-12-11',
    items: [
      'O catálogo ganhou cerca de 800 gibis da Mythos, com capa: Tex, Júlia, Dylan Dog, Zagor, Martin Mystère, Hellboy, Juiz Dredd e os Omnibus. Ao escanear um deles, os dados já vêm preenchidos.',
    ],
  },
  {
    version: '1.12.0',
    date: '2026-12-06',
    items: [
      'O catálogo ganhou mais de 4 mil gibis da Panini, com capa: mangás, super-heróis, Turma da Mônica e Disney. Ao escanear um deles, os dados já vêm preenchidos, e em Séries dá para ver tudo o que saiu de cada coleção.',
    ],
  },
  {
    version: '1.11.0',
    date: '2026-11-23',
    items: [
      'Em Séries, o novo filtro "Não sigo" mostra só as séries em que você ainda não tem nenhum número, para descobrir coleções novas.',
    ],
  },
  {
    version: '1.10.0',
    date: '2026-11-22',
    items: [
      'Ao cadastrar um gibi que ainda não está no catálogo, título, editora, volume e ano já vêm preenchidos pelo registro do ISBN, quando ele existe. É só conferir com a capa e completar o resto.',
    ],
  },
  {
    version: '1.9.0',
    date: '2026-11-22',
    items: [
      'Na coleção, escolha a ordem (mais recentes, A–Z ou por série) e veja só os lidos ou só os não lidos. Funciona também sem internet.',
      'Na ordem por série, cada série vira um cartão com quantos números você tem e quantos já leu; tocar abre a série.',
      'O campo de volume no cadastro agora abre o teclado numérico no celular.',
    ],
  },
  {
    version: '1.8.0',
    date: '2026-11-22',
    items: [
      'Séries que já terminaram ganham o selo "Completa", na página da série e na lista de séries.',
      'Quando se sabe quantos números a série tem, a conta "Você tem N de M" passa a usar o total da série, e não só o que já foi cadastrado.',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-11-17',
    items: [
      'Comprou um gibi da lista de desejos? Toque em "Adicionar à coleção" no cartão: ele entra na sua coleção e sai da lista.',
      'Tocar num gibi da lista de desejos abre a página dele, com sinopse e notas.',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-11-12',
    items: [
      'No cadastro, o formato "Mangá" agora aparece com esse nome (antes era "Tankôbon").',
      'Série nova escrita toda em minúsculas é salva com as iniciais maiúsculas, e as sugestões do campo "Série" não mostram mais séries sem nenhum gibi.',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-11-10',
    items: [
      'No computador, a coleção mostra 12 gibis por página, e a troca de página aparece sem precisar rolar a tela.',
      'Séries e Lista de desejos também ganharam páginas de 12 no computador; no celular, mais itens aparecem conforme você rola.',
    ],
  },
  {
    version: '1.4.1',
    date: '2026-11-04',
    items: [
      'Correções: o texto da versão 1.4.0 dizia que o direct da Lazarus abria com a mensagem escrita; o Instagram não permite isso. O botão "Ainda tem?" copia a mensagem, e é só colar no direct.',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-11-04',
    items: [
      'Reservar na Lazarus pelo Instagram: no gibi que chegou na loja, o botão "Ainda tem?" copia uma mensagem com o nome do gibi e abre o direct da Lazarus. É só colar e enviar.',
      'O botão "Ainda tem?" agora fica ao lado do nome da loja, com a data de chegada e o preço.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-11-02',
    items: [
      'Sinopse: as edições podem ter um resumo da história, mostrado no detalhe. Quem cadastra uma edição nova pode escrever a sinopse, com as próprias palavras e sem contar o final.',
      'Novidades: esta página, que abre ao tocar no número da versão, no pé do menu.',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-11-02',
    items: [
      'Notas por estrela: dê de 1 a 5 estrelas a uma edição, no detalhe. A média de todo mundo aparece no detalhe, na página da série e na lista de séries, para ajudar a decidir se vale começar uma coleção.',
      'Avaliar uma edição que você tem marca o exemplar como lido.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-11-02',
    items: [
      'Lista de desejos: guarde as edições que você quer comprar e mostre na loja, até sem sinal. Adicione pelo ISBN, pelo "Eu tenho?" ou pela página da série; ao cadastrar o exemplar, ele sai da lista sozinho.',
      'Edições que você não tem: na página da série, toque no cartão para ver os detalhes, pôr na lista de desejos ou adicionar à coleção.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-11-02',
    items: [
      'Primeira versão numerada. O app já cataloga a coleção pelo ISBN ou pelo código de barras e responde "Eu tenho?" em segundos, mesmo sem sinal.',
      'Séries com o que você tem e o que falta, "Chegou nas lojas" no Início e a vitrine das lojas.',
    ],
  },
]
