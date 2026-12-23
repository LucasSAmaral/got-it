// Etapa 2 da importação da JBC: dos produtos baixados para edições do catálogo. Funções puras, sem rede nem
// arquivo: quem lê e grava é gerar-mapeamento.mjs. Testes em mapear.test.mjs (rodam no `npm test`).
//
// A loja (Companhia das Letras) dá a série no campo "Série" da ficha, bem mais confiável que o nome: junta
// "Shaman King Big" e "Shaman King BIG", "Uq Holder!" e "Uqholder!", e separa "Overlord Mangá" de "Overlord
// Novel". Às vezes vem com o volume colado ("Akane Banashi - Volume: 7"), que sai. O número vem do nome
// ("Bakuman Vol. 20"). Reedição com ISBN novo no mesmo volume (Hellsing Especial de 2015 e de 2025) entra como
// outra edição do mesmo número, como na Panini.

import { separarPorIsbn } from '../importacao/isbn-compartilhado.mjs'

/**
 * Correções à mão, por ISBN (revisadas no relatório): `{ title, serie, volume }` substituem o da regra;
 * `{ excluir: 'motivo' }` tira do catálogo.
 */
// Hellsing Especial saiu duas vezes inteiro, em 10 volumes cada, com ISBNs diferentes: a de 2015 (esgotada)
// e a de 2025-2026. São duas séries, separadas pelo ano.
const HELLSING_2015 = ['9788545700319', '9788545700326', '9788545700531', '9788545700623', '9788545700807', '9788545700951', '9788545701163', '9788545701279', '9788545701453', '9788545701613']
const HELLSING_2025 = ['9786555949070', '9786555949599', '9786555949834', '9788545715252', '9788545715269', '9788545718048', '9788545718413', '9788545718420', '9788545718437', '9788545718444']

export const AJUSTES = {
  ...Object.fromEntries(HELLSING_2015.map((isbn) => [isbn, { serie: 'Hellsing Especial (2015)' }])),
  ...Object.fromEntries(HELLSING_2025.map((isbn) => [isbn, { serie: 'Hellsing Especial (2025)' }])),
  // A loja põe Codename Sailor V na série "Sailor Moon", e os volumes 1 e 2 batem com os de Sailor Moon.
  '9788545700180': { serie: 'Codename Sailor V' },
  '9788545700234': { serie: 'Codename Sailor V' },
  // Mangá de Fullmetal Alchemist que a loja pôs na série dos romances.
  '9788545702979': { serie: 'Fullmetal Alchemist Especial' },
  // Os guias de Fullmetal Alchemist estão na série do mangá, e os volumes 1 a 3 batem com os dele.
  '9788545703020': { serie: 'Fullmetal Alchemist - Guia Especial' },
  '9788545703907': { serie: 'Fullmetal Alchemist - Guia Especial' },
  '9788545707370': { serie: 'Fullmetal Alchemist - Guia Especial' },
  // Romances de Fullmetal Alchemist sem "(Novel)" no nome.
  '9788545715535': { excluir: 'romance (light novel), não quadrinho' },
  '9786555943269': { excluir: 'romance (light novel), não quadrinho' },
  '9786555947052': { excluir: 'romance (light novel), não quadrinho' },
  '9788545717881': { excluir: 'romance (light novel), não quadrinho' },
}

// Série da loja com o mesmo nome de outra história que já está no catálogo ("Ultraman" é o quadrinho da
// Marvel, pela Panini; o da JBC é o mangá de Shimizu e Shimoguchi).
const SERIES_RENOMEADAS = { Ultraman: 'Ultraman (mangá)' }

/** O ISBN como texto, para os ajustes. */
const ajusteDe = (produto) => AJUSTES[produto.isbn] ?? {}

const ehNovel = ({ nome }) => /\((?:novel|livro)\)/i.test(nome)

/** Por que o produto fica fora do catálogo, ou `null` se entra. */
export function motivoExclusao(produto) {
  if (!produto.isbn) return 'sem ISBN'
  if (ajusteDe(produto).excluir) return ajusteDe(produto).excluir
  // BISAC de quadrinhos começa com CGN; o resto é culinária, curso de japonês, livro infantil, romance.
  if (!/^\[CGN/.test(produto.bisac ?? '')) return 'não é quadrinho (culinária, idioma, livro infantil ou romance)'
  if (ehNovel(produto) || /CGN004320/.test(produto.bisac)) return 'romance (light novel), não quadrinho'
  if (/\bart\s?book\b/i.test(produto.nome)) return 'livro de ilustrações (artbook)'
  if (/^(como fazer mang[áa]|t[ée]cnicas de mang[áa])/i.test(produto.nome)) return 'livro de desenho, não quadrinho'
  if (/\bbox\b/i.test(produto.nome) && !/^blue box\b/i.test(produto.nome)) return 'caixa com vários volumes'
  return null
}

const VOLUME = /\s*[-–]?\s*\bVol\.?\s*0*(\d+(?:\.\d+)?)\b/i

const VOLUME_NA_SERIE = /\s*-\s*Volume:\s*(\d+)\s*$/i

/**
 * O número no nome ("Bakuman Vol. 20" → "20", "Vol. 1.5" → "1.5"); sem ele, o que a loja colou na série
 * ("11º Tripulante - Volume: 1" → "1"); senão `null`.
 */
export function volumeDe(produto) {
  return produto.nome.match(VOLUME)?.[1] ?? produto.serie?.match(VOLUME_NA_SERIE)?.[1] ?? null
}

/**
 * O título: o nome com o volume no padrão "Vol. N" (sem zero à esquerda e sem o hífen antes) e sem espaço
 * antes de dois-pontos. "Hellsing Especial - Vol. 01" → "Hellsing Especial Vol. 1".
 */
export function tituloDe(nome) {
  return nome
    .replace(VOLUME, (_, numero) => ` Vol. ${numero}`)
    .replace(/\s+:/g, ':')
    .replace(/\s+/g, ' ')
    .trim()
}

/** A parte do nome antes do volume ("Blue Exorcist - Vol. 11" → "Blue Exorcist"). */
const baseDoNome = (nome) => nome.split(VOLUME)[0].replace(/[\s:–-]+$/, '').trim()

/**
 * A série: o campo da loja sem o volume colado ("Akane Banashi - Volume: 7" → "Akane Banashi"). Quando o
 * nome começa com a série escrita de outro jeito só nas maiúsculas ("Blue exorcist" na loja, "Blue Exorcist"
 * no nome), vale o do nome. Sem campo, a base do nome. Sem número, nenhuma.
 */
export function serieDe(produto) {
  // Sem número, fica sem série, como na Panini e na Mythos ("Combo Rangers - Somos Heróis").
  if (!volumeDe(produto)) return null
  const daLoja = produto.serie?.replace(VOLUME_NA_SERIE, '').trim()
  const base = baseDoNome(produto.nome)
  if (!daLoja) return base
  const serie = base.toLowerCase().startsWith(daLoja.toLowerCase()) ? base.slice(0, daLoja.length) : daLoja
  return SERIES_RENOMEADAS[serie] ?? serie
}

// Quase tudo é mangá; só o que a loja põe em "Mangá e HQ/HQ" é quadrinho de outro tipo (Contos Indígenas).
const ehManga = ({ categorias }) => !categorias.some((categoria) => categoria.includes('/Mangá e HQ/HQ/'))

/** A edição que um produto vira. */
export function mapearProduto(produto) {
  const volume = volumeDe(produto)
  const serie = serieDe(produto)
  const manga = ehManga(produto)
  const regra = {
    isbn13: produto.isbn,
    title: tituloDe(produto.nome),
    volume,
    publisher: 'JBC',
    format: manga ? 'Mangá' : 'Encadernado',
    year: produto.ano,
    serie,
    numeroSerie: null,
    variante: /variante/i.test(produto.nome),
    tipoObra: manga ? 'manga' : 'quadrinho',
    autores: produto.autores,
    serieDaLoja: produto.serie,
    nomeDaLoja: produto.nome.trim(),
    preVenda: produto.disponibilidade === 'Pré Venda',
    url: produto.url,
  }
  const { excluir: _excluir, ...ajuste } = ajusteDe(produto)
  return { ...regra, ...ajuste, ajustado: Boolean(AJUSTES[produto.isbn]) }
}

const chaveEdicao = ({ serie, title, volume }) => `${(serie ?? title).toLowerCase()}|${volume}`

/** Todos os produtos de uma vez: `{ edicoes, excluidos, repetidos }`, como na Panini e na Mythos. */
export function mapearProdutos(produtos) {
  const recusados = produtos
    .map((produto) => ({ produto, motivo: motivoExclusao(produto) }))
    .filter(({ motivo }) => motivo)
    .map(({ produto, motivo }) => ({ nome: produto.nome.trim(), isbn: produto.isbn, motivo, url: produto.url }))
  const mapeados = produtos.filter((produto) => !motivoExclusao(produto)).map(mapearProduto)
  const { unicas, compartilhadas, repetidas } = separarPorIsbn(mapeados, chaveEdicao)
  const foraPorIsbn = compartilhadas.map(({ nomeDaLoja, isbn13, url }) => ({
    nome: nomeDaLoja,
    isbn: isbn13,
    motivo: 'ISBN compartilhado por edições diferentes',
    url,
  }))
  return { edicoes: unicas, excluidos: [...recusados, ...foraPorIsbn], repetidos: repetidas }
}
