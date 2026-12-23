// Etapa 2 da importação da Pipoca & Nanquim: dos produtos baixados para edições do catálogo. Funções puras,
// sem rede nem arquivo: quem lê e grava é gerar-mapeamento.mjs. Testes em mapear.test.mjs (rodam no `npm test`).
//
// Diferente da Panini e da Mythos, a loja tem só ~240 produtos, quase todos encadernados, com a série no
// atributo "Coleção" e os autores em "Autoria". O nome traz marcas de venda ("(Reimpressão)", "(com Bookplate
// Autografado)", "(com 4 cards)") que saem do título. O que a regra não resolve bem (nome em maiúsculas,
// "Copra: Round Três", "Incal Vol.1 (Série Todo Incal)") fica em AJUSTES, revisado pelo Lucas no relatório.

import { separarPorIsbn } from '../importacao/isbn-compartilhado.mjs'
import { separarVolume } from '../import-mythos/mapear.mjs'
import { isbnDoSku } from './extrair.mjs'

/**
 * Correções à mão, por ISBN (revisadas no relatório): `{ title, serie, volume }` substituem o da regra;
 * `{ excluir: 'motivo' }` tira do catálogo. Para nome em maiúsculas, número por extenso ("Copra: Round Três"),
 * série que a regra não separa ("Incal Vol.1 (Série Todo Incal)") e o volume 1 que a loja vende sem número.
 */
export const AJUSTES = {
  // Nome em maiúsculas na loja.
  '9786554481861': { title: "Cat's Eye Vol. 1", serie: "Cat's Eye" },
  '9786554481380': { title: 'Fire! Vol. 1', serie: 'Fire!' },
  '9786554481298': { title: 'Fire! Vol. 2', serie: 'Fire!' },
  '9786554480239': { title: 'Bórgia (Edição Integral)' },
  '9786554480437': { title: 'Dismorfos: Seleção de Contos Favoritos de Junji Ito' },
  '9786586672862': { title: 'Hotel Harbour-View: Tokyo Killers' },
  '9786554480338': { title: 'Incal: Psicoverso' },
  '9786554480925': { title: 'Kabuki: Verão, Outono, Inverno, Primavera' },
  '9786554480062': { title: 'Kogarashi Monjirou: O Prenúncio do Inverno' },
  '9786554482011': { title: 'Tarzan: O Homem Macaco' },
  '9786589912415': { title: 'Frankenstein e Outras Histórias de Horror' },
  // Copra: a loja numera por extenso ("Round Três"); o Round Dois não está à venda.
  '9786586672565': { title: 'Copra: Round Um', serie: 'Copra', volume: '1' },
  '9786589912002': { title: 'Copra: Round Três', serie: 'Copra', volume: '3' },
  '9786586672886': { title: 'Copra: Round Quatro', serie: 'Copra', volume: '4' },
  '9786554480161': { title: 'Copra: Round Cinco', serie: 'Copra', volume: '5' },
  '9786554480147': { title: 'Copra: Round Seis', serie: 'Copra', volume: '6' },
  // "Série Todo Incal": a editora numera Incal, Antes do Incal e Incal Final como volumes 1 a 3.
  '9786586672336': { title: 'Incal', serie: 'Todo Incal', volume: '1' },
  '9786586672329': { title: 'Antes do Incal', serie: 'Todo Incal', volume: '2' },
  '9786586672350': { title: 'Incal Final', serie: 'Todo Incal', volume: '3' },
  // "Tartarugas Ninja (Coleção IDW Vol.04) - Edição Absoluta": o volume está dentro do parêntese.
  '9786554481427': { title: 'Tartarugas Ninja: Coleção IDW Vol. 1 - Edição Absoluta', serie: 'Tartarugas Ninja: Coleção IDW', volume: '1' },
  '9786554482318': { title: 'Tartarugas Ninja: Coleção IDW Vol. 2 - Edição Absoluta', serie: 'Tartarugas Ninja: Coleção IDW', volume: '2' },
  '9786554481816': { title: 'Tartarugas Ninja: Coleção IDW Vol. 3 - Edição Absoluta', serie: 'Tartarugas Ninja: Coleção IDW', volume: '3' },
  '9786554484923': { title: 'Tartarugas Ninja: Coleção IDW Vol. 4 - Edição Absoluta', serie: 'Tartarugas Ninja: Coleção IDW', volume: '4' },
  // Volume 1 vendido sem número, com o 2 na loja.
  '9788593695599': { serie: 'O Máskara', volume: '1' },
  '9788593695377': { serie: 'A Grande Odalisca', volume: '1' },
  // Kit com bookplate cujo nome difere do da edição avulsa ("Arena – Graphic Novel").
  '9786589912316': { excluir: 'kit com bookplate (a edição avulsa entra)' },
}

// Marcas de venda no nome, que não são do gibi. A ordem importa: "+ Caixa (Reimpressão)" tira a reimpressão
// antes da caixa.
const MARCAS_DE_VENDA = [
  /\s*[-–]?\s*\(?\s*reimpress[ãa]o\s*\)?\s*$/i, // "(Reimpressão)", "- Reimpressão", "(REIMPRESSÃO)"
  /\s*\((?:com|sem)\s+bookplate[^)]*\)/i, // "(com Bookplate Autografado)", "(SEM BOOKPLATE)", "(Com Bookplate Blueberry)"
  /\s*\(com\s+\d+\s+cards[^)]*\)/i, // "(com 4 cards exclusivos + DECK BOX)"
  /\s*\(\+\s*[^)]*\)/, // "Cannon (+ Luva)"
  /\s*\+\s*caixa\b.*$/i, // "Druuna Vol. 3 + Caixa", "Incal Final + Caixa da Coleção (...)"
  /\s*\(caixa da cole[çc][ãa]o[^)]*\)/i, // "A Casta dos Metabarões Vol. 3 (Caixa da Coleção + As Armas...)"
  /\s*\(nova edi[çc][ãa]o\)/i, // "Maxwell, o Gato Mágico (Nova edição)"
]

/** O nome sem as marcas de venda, com travessão e aspas normalizados e espaços colapsados. */
export function limparNome(nome) {
  return MARCAS_DE_VENDA.reduce((atual, marca) => atual.replace(marca, ''), nome.trim())
    .replace(/[´’]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[\s.]+$/, '')
    .trim()
}

/**
 * Volume com o total, no jeito que `separarVolume` da Mythos entende: "(Vol. 1 de 2)" e "(Livro 1 de 2)" viram
 * "Vol. 1"; "Vol. 03 de 05" perde o "de 05"; "Vol.04" ganha o espaço.
 */
export function normalizarVolume(nome) {
  return nome
    .replace(/\s*\((?:Vol\.?|Livro)\s*(\d+)\s+de\s+\d+\)/i, ' Vol. $1')
    .replace(/\b(Vol\.?\s*\d+)\s+de\s+\d+\b/i, '$1')
    .replace(/\bVol\.(\d)/gi, 'Vol. $1')
}

const temBookplate = (nome) => /\(com\s+bookplate/i.test(nome)

/** Por que o produto fica fora do catálogo, ou `null` se entra. */
export function motivoExclusao(produto) {
  const tipo = produto.atributos?.Tipo
  if (/^(combo|cole[çc][ãa]o)\s*:/i.test(produto.nome.trim())) return 'combo ou coleção (vários volumes num produto)'
  if (!isbnDoSku(produto.sku)) return 'sem ISBN (código interno da loja)'
  if (tipo === 'Livros') return 'livro, não quadrinho'
  return AJUSTES[isbnDoSku(produto.sku)]?.excluir ?? null
}

/**
 * O título: o nome limpo, com o volume sem zero à esquerda e sem o total ("Shigurui: Frenesi da Morte
 * Vol. 03 (de 10)" → "... Vol. 3"). O subtítulo depois do volume fica ("A Grande Odalisca Vol. 2: Olympia").
 */
export function tituloDe(nome) {
  return normalizarVolume(nome)
    .replace(/\bVol\. 0+(\d)/i, 'Vol. $1')
    .replace(/\s*\(de \d+\)/i, '')
    .trim()
}

/** A edição que um produto vira. Sem número no nome, fica sem série (como na Panini e na Mythos). */
export function mapearProduto(produto) {
  const isbn13 = isbnDoSku(produto.sku)
  const nome = limparNome(produto.nome)
  const { base, volume } = separarVolume(normalizarVolume(nome))
  const atributos = produto.atributos ?? {}
  const regra = {
    isbn13,
    title: tituloDe(nome),
    volume,
    publisher: 'Pipoca & Nanquim',
    format: atributos.Tipo === 'Mangás' ? 'Mangá' : 'Encadernado',
    year: null,
    serie: volume ? base : null,
    numeroSerie: null,
    variante: false,
    tipoObra: atributos.Tipo === 'Mangás' ? 'manga' : 'quadrinho',
    autores: (atributos.Autoria ?? '').split(',').map((autor) => autor.trim()).filter(Boolean),
    capa: atributos['Formato de Capa'] ?? null,
    colecaoDaLoja: atributos['Coleção'] ?? null,
    nomeDaLoja: produto.nome.trim(),
    bookplate: temBookplate(produto.nome),
    preVenda: produto.disponibilidade === 'PreOrder' || Boolean(atributos['Data Pré-venda']),
    url: produto.url,
  }
  const { excluir: _excluir, ...ajuste } = AJUSTES[isbn13] ?? {}
  return { ...regra, ...ajuste, ajustado: Boolean(AJUSTES[isbn13]) }
}

const chaveEdicao = ({ serie, title, volume }) => `${(serie ?? title).toLowerCase()}|${volume}`
const chaveTitulo = ({ title }) => title.toLowerCase()

/**
 * Produto "com Bookplate Autografado" com ISBN próprio é kit da loja (livro + cartão assinado): o código de
 * barras impresso no livro é o da edição avulsa. Se a avulsa também está na loja, o kit fica fora (o scanner
 * nunca leria o ISBN dele); sem a avulsa, o kit entra como a edição.
 */
export function separarKits(edicoes) {
  const avulsas = new Set(edicoes.filter(({ bookplate }) => !bookplate).map(chaveTitulo))
  return {
    edicoes: edicoes.filter((edicao) => !edicao.bookplate || !avulsas.has(chaveTitulo(edicao))),
    kits: edicoes.filter((edicao) => edicao.bookplate && avulsas.has(chaveTitulo(edicao))),
  }
}

/** Todos os produtos de uma vez: `{ edicoes, excluidos, repetidos }`, como na Panini e na Mythos. */
export function mapearProdutos(produtos) {
  const existentes = produtos.filter(({ status }) => status === 200)
  const recusados = existentes
    .map((produto) => ({ produto, motivo: motivoExclusao(produto) }))
    .filter(({ motivo }) => motivo)
    .map(({ produto, motivo }) => ({ nome: produto.nome.trim(), isbn: produto.sku, motivo, url: produto.url }))
  const mapeados = existentes.filter((produto) => !motivoExclusao(produto)).map(mapearProduto)
  const { edicoes: semKits, kits } = separarKits(mapeados)
  const { unicas, compartilhadas, repetidas } = separarPorIsbn(semKits, chaveEdicao)
  const foraPorKit = kits.map(({ nomeDaLoja, isbn13, url }) => ({
    nome: nomeDaLoja,
    isbn: isbn13,
    motivo: 'kit com bookplate (a edição avulsa entra)',
    url,
  }))
  const foraPorIsbn = compartilhadas.map(({ nomeDaLoja, isbn13, url }) => ({
    nome: nomeDaLoja,
    isbn: isbn13,
    motivo: 'ISBN compartilhado por edições diferentes',
    url,
  }))
  return { edicoes: unicas, excluidos: [...recusados, ...foraPorKit, ...foraPorIsbn], repetidos: repetidas }
}
