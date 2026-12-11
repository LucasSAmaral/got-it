// Etapa 2 da importação da Mythos: dos produtos baixados para edições do catálogo. Funções puras, sem
// rede nem arquivo: quem lê e grava é gerar-mapeamento.mjs. Testes em mapear.test.mjs (rodam no `npm test`).
// Diferente da Panini, a loja escreve o nome em maiúsculas ("JÚLIA NOVA SÉRIE VOL. 07", "TEX Nº 582") e não
// tem ano, autores nem encadernação: o formato sai das páginas, da capa da linha técnica e do "Nº" do nome.

import { isValidIsbn13 } from '../../src/lib/isbn.ts'
import { ajustarCaixa } from '../import-panini/mapear.mjs'
import { separarPorIsbn } from '../importacao/isbn-compartilhado.mjs'

// Siglas que ficam em maiúsculas ("BPDP Omnibus", "2000 AD", "Arquivo UFO").
const SIGLAS = new Set(['AD', 'BPDP', 'DC', 'UFO', 'EUA', 'II', 'III', 'IV', 'VI'])

/**
 * Maiúsculas da loja para o jeito do catálogo: inicial maiúscula (também depois de hífen e de parêntese,
 * "Mega-City", "(Capa Cartão)"), siglas mantidas, artigos e preposições em minúsculas no meio do nome
 * (`ajustarCaixa` da Panini), "McCoy" e "Ed"/"Ed." por extenso ("Tex Ed Gigante" → "Tex Edição Gigante").
 */
export function capitalizar(nome) {
  const palavras = nome.split(' ').map((palavra) => {
    const nucleo = palavra.replace(/[^\p{L}]/gu, '')
    if (SIGLAS.has(nucleo.toUpperCase()) && nucleo === nucleo.toUpperCase()) return palavra
    return palavra
      .toLowerCase()
      .replace(/(^|[-([/“"])(\p{L})/gu, (_, antes, letra) => antes + letra.toUpperCase())
      .replace(/^Mc(\p{L})/u, (_, letra) => 'Mc' + letra.toUpperCase())
  })
  return ajustarCaixa(palavras.join(' ')).replace(/\bEd\.?(?=\s|$)/g, 'Edição')
}

const MES_OU_ANO = /\((?=[^()]*\b(?:20\d\d|janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b)[^()]*\)/i

/**
 * O nome sem o que é da loja e não do gibi: "PRÉ-VENDA" no começo e o mês previsto entre parênteses no fim
 * ("(NOVEMBRO/DEZEMBRO - 2026)", "(NOVEMBRO/DEZEMBRO)"). O travessão que a loja grava como "?" ("O FANTASMA ? A FASE DC") vira "-".
 */
export function limparNome(nome) {
  return nome
    .trim()
    .replace(/^PR[ÉE]-VENDA\s+/i, '')
    .replace(new RegExp(String.raw`\s*${MES_OU_ANO.source}\s*$`, 'i'), '')
    .replace(/\s+\?\s+/g, ' - ')
    .replace(/[´’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

// "Nº 582", "N° 09", "Vol. 07", "Vol.2", "Vol 2", "Volume 1", com qualquer coisa depois ("Nº 600 Capa
// Regular", "Nº 002 - Republicação", "Nº 148 Aventuras de uma Criminóloga"), que fica só no título.
const COM_NUMERO = /^(.*?)[\s,–-]*(?:\bN\s?[º°]|\bVol(?:ume)?\.?)\s*(\d+)\b(.*)$/i
// Número solto no fim: "Dylan Dog Graphic Novel 1", "O Fantasma Omnibus Sy Barry 5". Até 3 algarismos:
// "Hellboy e o BPDP Omnibus 1952-1954" fica sem volume. "Tex Especial 50 Anos" não termina em número.
const NO_FIM = /^(.*?)\s+(\d{1,3})$/
// Total da minissérie entre parênteses: "Vol. 1 (de 4)" sai; "(1 de 2)" sem "Vol." vira o número.
const DE_TOTAL = /\s*\((?:(\d+)\s+)?de\s+\d+\)\s*$/i

/** `{ base, volume }`: a série e o número, como `separarVolume` da Panini. Sem número, `volume` é `null`. */
export function separarVolume(nome) {
  const semTotal = nome.replace(DE_TOTAL, (_, numero) => (numero ? ` ${numero}` : ''))
  const achado = semTotal.match(COM_NUMERO) ?? semTotal.match(NO_FIM)
  if (!achado) return { base: semTotal, volume: null }
  const [, base, numero] = achado
  return { base: base.replace(/[\s,:–-]+$/, '').trim() || semTotal, volume: String(Number(numero)) }
}

const paginasDe = (produto) => Number(produto.caracteristicas?.['Páginas']) || 0

/**
 * Formato do catálogo (`FORMATS` em src/features/register/constants.ts). Proposta para o Lucas decidir
 * (não há edições da Mythos no catálogo para cruzar, como houve na Panini):
 * - categoria "MANGÁ" → Mangá;
 * - capa dura ou "Omnibus" no nome → Encadernado;
 * - "Nº" no nome → Banca (é o jeito da loja numerar periódico: Tex, Tex Almanaque, Maxi Tex, J Kendall...);
 * - até 164 páginas → Banca (o 16 x 21 cm de capa cartão da linha Bonelli: Júlia, Dylan Dog, Martin Mystère);
 * - acima → Encadernado; sem páginas, sem formato.
 */
export function formatoDe(produto, nome) {
  if (produto.categoria === 'MANGÁ') return 'Mangá'
  if (produto.capa === 'dura' || /\bomnibus\b/i.test(nome)) return 'Encadernado'
  if (/\bN\s?[º°]\s*\d/i.test(nome)) return 'Banca'
  const paginas = paginasDe(produto)
  if (!paginas) return null
  return paginas <= 164 ? 'Banca' : 'Encadernado'
}

// Categorias da ficha técnica que não são quadrinho. "JUIZ DREDD" e "UNIDADE P/ IMPRESSORA VAZIO" são erro
// de cadastro da loja em gibis de verdade (Juiz Dredd Omnibus Vol. 05, Júlia Vol. 59) e ficam.
const CATEGORIAS_FORA = new Set(['LIVRO', 'PROMOCIONAL', 'KITS EXCLUSIVOS', 'REVISTA - COLECIONÁVEL'])
// Gibi que a loja pôs em "LIVRO" por engano (a continuação, "Ainda Mais Estranhas Missões", está em "HQ'S").
// Decidido pelo Lucas em 2026-12-11; o resto da categoria é prosa (linha Pulp, O Fantasma Novel) ou infantil.
const RESGATADOS = new Set(['9786559517558'])
const NAO_E_GIBI = /^(kit|assinatura|brinde|combo|pack|blind box|sacola|caneca)\b/i
// Prefixos de ISBN do Brasil (978-65, 978-85) e EAN de periódico (977) e do Brasil (789). Outro prefixo é
// ISBN de outra editora gravado por engano ("Zagor Extra Nº 078" com 978-0-7566, da DAW Books).
const PREFIXO_BRASIL = /^(97865|97885|977|789)/

/** Por que o produto fica fora do catálogo, ou `null` se entra. */
export function motivoExclusao({ gtin, nome, categoria }) {
  const isbn = String(gtin ?? '').replace(/\D/g, '')
  if (isbn.startsWith('900')) return 'código interno da loja (900…)'
  if (!isValidIsbn13(isbn)) return 'sem ISBN válido'
  if (CATEGORIAS_FORA.has(categoria) && !RESGATADOS.has(isbn)) return `categoria ${categoria}`
  if (NAO_E_GIBI.test(limparNome(nome ?? ''))) return 'kit, assinatura ou brinde'
  if (!PREFIXO_BRASIL.test(isbn)) return 'ISBN de outra editora (erro da loja)'
  return null
}

/** A edição que um produto vira. Edição sem número no nome fica sem série, como na Panini. */
export function mapearProduto(produto) {
  const nome = capitalizar(limparNome(produto.nome))
  const { base, volume } = separarVolume(nome)
  return {
    isbn13: String(produto.gtin).replace(/\D/g, ''),
    title: nome,
    volume,
    publisher: 'Mythos',
    format: formatoDe(produto, nome),
    year: null,
    serie: volume ? base : null,
    numeroSerie: null,
    variante: false,
    tipoObra: produto.categoria === 'MANGÁ' ? 'manga' : 'quadrinho',
    autores: [],
    paginas: paginasDe(produto) || null,
    capa: produto.capa ?? null,
    formatoFisico: produto.formato ?? null,
    categoria: produto.categoria,
    preVenda: /^PR[ÉE]-VENDA\b/i.test(produto.nome.trim()),
    url: produto.url,
  }
}

const semAcento = (texto) =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
const acentos = (texto) => texto.normalize('NFD').length - texto.length

/**
 * A loja escreve a mesma série com e sem acento ("MARTIN MYSTÈRE" e "MARTIN MYSTERE", "TEX ED HISTÓRICA" e
 * "TEX ED HISTORICA"): vale a grafia com mais acentos, e o título acompanha. Devolve `{ edicoes, unificadas }`,
 * com a lista de grafias trocadas para o relatório.
 */
export function unificarAcentos(edicoes) {
  const nomes = [...new Set(edicoes.map(({ serie }) => serie).filter(Boolean))]
  const grupos = Object.values(Object.groupBy(nomes, semAcento)).filter((grupo) => grupo.length > 1)
  const troca = new Map(
    grupos.flatMap((grupo) => {
      const preferido = grupo.toSorted((a, b) => acentos(b) - acentos(a))[0]
      return grupo.filter((nome) => nome !== preferido).map((nome) => [nome, preferido])
    }),
  )
  return {
    edicoes: edicoes.map((edicao) => {
      const nova = troca.get(edicao.serie)
      return nova ? { ...edicao, serie: nova, title: nova + edicao.title.slice(nova.length) } : edicao
    }),
    unificadas: [...troca],
  }
}

/**
 * Série com algum volume na categoria "MANGÁ" é mangá inteira: a loja põe o volume 1 de O Baile de Máscaras
 * do Miasma em "MANGÁ" e os outros em "HQ'S".
 */
export function propagarManga(edicoes) {
  const seriesManga = new Set(edicoes.filter(({ serie, tipoObra }) => serie && tipoObra === 'manga').map(({ serie }) => serie))
  return edicoes.map((edicao) =>
    seriesManga.has(edicao.serie) && edicao.tipoObra !== 'manga' ? { ...edicao, tipoObra: 'manga', format: 'Mangá' } : edicao,
  )
}

/**
 * Um formato para a série inteira, o da maioria das edições pela regra de `formatoDe` (decidido pelo Lucas em
 * 2026-12-11): sem isso Dragonero ficaria com 19 Banca e 18 Encadernado. No empate, Encadernado. Edição sem
 * páginas ganha o da série. Edição única fica com o próprio.
 */
export function formatoPorSerie(edicoes) {
  const porSerie = Object.groupBy(
    edicoes.filter(({ serie, format }) => serie && format),
    ({ serie }) => serie,
  )
  const daSerie = new Map(
    Object.entries(porSerie).map(([serie, grupo]) => {
      const contagem = Object.entries(Object.groupBy(grupo, ({ format }) => format)).map(([formato, itens]) => [formato, itens.length])
      const [formato] = contagem.toSorted(([a, na], [b, nb]) => nb - na || (b === 'Encadernado') - (a === 'Encadernado'))[0]
      return [serie, formato]
    }),
  )
  return edicoes.map((edicao) => {
    const formato = daSerie.get(edicao.serie)
    return formato && formato !== edicao.format ? { ...edicao, format: formato } : edicao
  })
}

const chaveEdicao = ({ serie, title, volume }) => `${(serie ?? title).toLowerCase()}|${volume}`

/** Todos os produtos de uma vez: `{ edicoes, excluidos, repetidos, unificadas }`, como na Panini. */
export function mapearProdutos(produtos) {
  const existentes = produtos.filter(({ status }) => status === 200)
  const recusados = existentes
    .map((produto) => ({ produto, motivo: motivoExclusao(produto) }))
    .filter(({ motivo }) => motivo)
    .map(({ produto, motivo }) => ({ nome: produto.nome, isbn: produto.gtin, motivo, url: produto.url }))
  const mapeados = existentes.filter((produto) => !motivoExclusao(produto)).map(mapearProduto)
  const { edicoes: unificados, unificadas } = unificarAcentos(mapeados)
  const aceitos = formatoPorSerie(propagarManga(unificados))
  const { unicas, compartilhadas, repetidas } = separarPorIsbn(aceitos, chaveEdicao)
  const compartilhados = compartilhadas.map(({ title, isbn13, url }) => ({
    nome: title,
    isbn: isbn13,
    motivo: 'ISBN compartilhado por edições diferentes',
    url,
  }))
  return { edicoes: unicas, excluidos: [...recusados, ...compartilhados], repetidos: repetidas, unificadas }
}
