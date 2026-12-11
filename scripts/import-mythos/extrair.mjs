// Leitura do sitemap e das páginas de produto da loja da Mythos (lojamythos.com.br, plataforma Tray).
// Funções puras, sem rede: o download fica em baixar.mjs. Testes em extrair.test.mjs (rodam no `npm test`).
// O HTML chega já decodificado (a loja responde em ISO-8859-1; ver `charsetDe` em importacao/baixar-loja.mjs).

import { decodificarEntidades } from '../import-panini/extrair.mjs'

// Entidades nomeadas de letras acentuadas (`&oacute;` → ó, `&Ccedil;` → Ç), que a Tray usa e o
// decodificador da Panini não conhece: letra + marca combinante, quando o par vira um caractere só.
const MARCAS = { acute: '́', grave: '̀', circ: '̂', tilde: '̃', uml: '̈', cedil: '̧', ring: '̊' }
const ACENTOS = Object.fromEntries(
  [...'aeiouycnAEIOUYCN'].flatMap((letra) =>
    Object.entries(MARCAS)
      .map(([marca, combinante]) => [letra + marca, (letra + combinante).normalize('NFC')])
      .filter(([, caractere]) => caractere.length === 1),
  ),
)
const OUTRAS = { times: '×', bull: '•', ordm: 'º', ordf: 'ª', deg: '°', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’' }
const NOMEADAS = { ...ACENTOS, ...OUTRAS }

/** Como `decodificarEntidades` da Panini, mais as entidades de acentos e pontuação. */
export function decodificar(texto) {
  return decodificarEntidades(texto.replace(/&([a-z]+);/gi, (inteira, nome) => NOMEADAS[nome] ?? inteira))
}

/** Texto visível de um trecho de HTML: sem tags, entidades trocadas e espaços (inclusive `&nbsp;`) colapsados. */
function textoDe(html) {
  return decodificar(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * As páginas de produto do sitemap. Produto é o que tem prioridade 1.0 (como na Panini); categorias,
 * selos e páginas institucionais têm 0.8 ou 0.9. O sitemap da Tray não anuncia imagem.
 */
export function lerSitemap(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
    .map(([, bloco]) => ({
      url: decodificarEntidades(bloco.match(/<loc>\s*([^<]*?)\s*<\/loc>/)?.[1] ?? ''),
      prioridade: bloco.match(/<priority>\s*([^<]*?)\s*<\/priority>/)?.[1],
    }))
    .filter(({ url, prioridade }) => prioridade === '1.0' && url && new URL(url).pathname !== '/')
    .map(({ url }) => ({ url }))
}

/** O JSON-LD `Product` da página, ou `null`. A Tray usa aspas simples no `type`. */
function produtoJsonLd(html) {
  const blocos = [...html.matchAll(/<script type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/g)]
  for (const [, conteudo] of blocos) {
    try {
      const dado = JSON.parse(conteudo)
      if (dado?.['@type'] === 'Product') return dado
    } catch {
      // bloco quebrado: segue para o próximo
    }
  }
  return null
}

/** O conteúdo de uma seção da página (`data-tab-id="#descricao"`, `id="ficha"`...) até a seção seguinte. */
function secao(html, abertura) {
  const inicio = html.indexOf(abertura)
  if (inicio < 0) return ''
  // A tag da própria seção também tem `class="section-box`: procura a próxima depois dela.
  const fim = html.indexOf('class="section-box', html.indexOf('>', inicio))
  return html.slice(inicio, fim < 0 ? undefined : fim)
}

/** "Ficha técnica": tabela de duas colunas (Código, Código de barras, Categoria, Marca). */
function lerFicha(html) {
  return Object.fromEntries(
    [...secao(html, 'id="ficha"').matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)].map(
      ([, rotulo, valor]) => [textoDe(rotulo), textoDe(valor)],
    ),
  )
}

/** "Características": `<li>Páginas: 132</li>` vira `{ Páginas: '132' }`. */
function lerCaracteristicas(html) {
  return Object.fromEntries(
    [...secao(html, 'data-tab-id="#caracteristicas"').matchAll(/<li>([\s\S]*?)<\/li>/g)]
      .map(([, item]) => textoDe(item).match(/^([^:]+):\s*(.*)$/))
      .filter(Boolean)
      .map(([, rotulo, valor]) => [rotulo.trim(), valor.trim()]),
  )
}

/**
 * A linha técnica do começo da descrição ("Capa cartão • Miolo offset 132 páginas • PB • Formato: 16 x 21 cm").
 * Só ela: a sinopse que vem depois tem direito autoral e não entra no catálogo. Olha os primeiros 400
 * caracteres, para não pegar "capa dura" ou "formato" no meio da história.
 */
export function lerEspecificacao(html) {
  const inicio = textoDe(secao(html, 'data-tab-id="#descricao"').replace(/^[\s\S]*?Descrição Geral/, '')).slice(0, 400)
  return {
    capa: inicio.match(/\bcapa\s+(dura|cart[ãa]o|brochura|mole|flex[íi]vel)/i)?.[1].toLowerCase() ?? null,
    cor: inicio.match(/(?:^|[\s•?])(PB|P&B|colorid[oa]|em cores|cores)(?=[\s•?]|$)/i)?.[1] ?? null,
    formato:
      inicio
        .match(/formato\s*:?\s*([\d,.]+\s*(?:cm)?\s*[x×]\s*[\d,.]+\s*cm)/i)?.[1]
        .replace(/\s+/g, ' ') ?? null,
  }
}

/** Os dados de uma página de produto. */
export function extrairProduto(html) {
  const ld = produtoJsonLd(html)
  const ficha = lerFicha(html)
  const oferta = Array.isArray(ld?.offers) ? ld.offers[0] : ld?.offers
  return {
    nome: ld?.name ? textoDe(ld.name) : null,
    gtin: ld?.gtin13 ?? ld?.gtin ?? ficha['Código de barras'] ?? null,
    sku: ld?.sku ?? null,
    codigo: ficha['Código'] ?? null,
    marca: ld?.brand?.name ?? ficha.Marca ?? null,
    categoria: ficha.Categoria ?? null,
    preco: oferta?.price ?? null,
    disponibilidade: oferta?.availability?.trim().replace(/^https?:\/\/schema\.org\//, '') ?? null,
    imagemCdn: (Array.isArray(ld?.image) ? ld.image[0] : ld?.image) ?? null,
    caracteristicas: lerCaracteristicas(html),
    ...lerEspecificacao(html),
  }
}
