// Leitura das listagens e das páginas de produto da loja da Pipoca & Nanquim (pipocaenanquim.com.br, Magento).
// Funções puras, sem rede: o download fica em baixar.mjs. Testes em extrair.test.mjs (rodam no `npm test`).
//
// A loja não tem sitemap: os produtos vêm das listagens das categorias Quadrinhos e Mangás, 24 por página
// (`?p=2`...). A loja ignora `product_list_limit`.

import { isValidIsbn13 } from '../../src/lib/isbn.ts'
import { decodificar } from '../import-mythos/extrair.mjs'

/** Texto visível de um trecho de HTML: sem tags, entidades trocadas e espaços colapsados. */
function textoDe(html) {
  return decodificar(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Uma página de listagem: as URLs dos produtos (o link do nome, `product-item-link`, um por produto) e o
 * total de produtos da categoria (o último número de "Itens 1-24 de 158"), ou `null` se a página não diz.
 */
export function lerListagem(html) {
  const urls = [...html.matchAll(/class="product-item-link"[^>]*href="([^"]+)"/g)].map(([, url]) => decodificar(url))
  const numeros = [...html.matchAll(/class="toolbar-number">(\d+)</g)].map(([, n]) => Number(n))
  return { urls: [...new Set(urls)], total: numeros.length ? Math.max(...numeros) : null }
}

/** O JSON-LD `Product` da página, ou `null`. */
function produtoJsonLd(html) {
  const blocos = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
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

/**
 * A tabela "Mais informações": `<th>Rótulo</th><td data-th="Rótulo">valor</td>` vira `{ Rótulo: 'valor' }`.
 * "Categorias" é uma lista de links: vira os nomes separados por " | ". Rótulos com ":" no fim ("País de
 * origem:") perdem os dois-pontos.
 */
export function lerAtributos(html) {
  return Object.fromEntries(
    [...html.matchAll(/<th class="col label" scope="row">([\s\S]*?)<\/th>\s*<td class="col data" data-th="[^"]*">([\s\S]*?)<\/td>/g)].map(
      ([, rotulo, valor]) => {
        const links = [...valor.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map(([, nome]) => textoDe(nome)).filter(Boolean)
        return [textoDe(rotulo).replace(/:$/, ''), links.length ? links.join(' | ') : textoDe(valor)]
      },
    ),
  )
}

/** As imagens da galeria do produto, na ordem da página (`"full":"https:\/\/..."` no JSON da galeria). */
export function lerGaleria(html) {
  const urls = [...html.matchAll(/"full":"([^"]+)"/g)].map(([, url]) => url.replace(/\\\//g, '/'))
  return [...new Set(urls)]
}

/** O ISBN do SKU: 13 dígitos válidos, ou 12 começando com 978 (a loja cortou o dígito verificador). */
export function isbnDoSku(sku) {
  const digitos = String(sku ?? '')
  if (/^\d{13}$/.test(digitos)) return isValidIsbn13(digitos) ? digitos : null
  if (/^978\d{9}$/.test(digitos)) {
    const soma = [...digitos].reduce((total, d, i) => total + Number(d) * (i % 2 ? 3 : 1), 0)
    return digitos + ((10 - (soma % 10)) % 10)
  }
  return null
}

const nomeDoArquivo = (url) => (url ?? '').split('/').pop().toLowerCase()
const ehMontagem3d = (url) => /mock|moclup/.test(nomeDoArquivo(url))
// "capa" no nome, mas não a capa aberta, a lombada e o verso juntos, o verso, o lado de dentro ou outra montagem.
const ehCapaChapada = (url) => {
  const nome = nomeDoArquivo(url)
  return /capa/.test(nome) && !/aberta|total|interna|verso|contracapa|mock|moclup/.test(nome)
}

/**
 * A imagem que vira a capa no catálogo (opção A, decidida pelo Lucas em 2026-12-23): a principal, a não ser
 * que ela seja a montagem do livro em 3D ("...-mockup1.png") e a galeria tenha a capa chapada
 * ("...-capa.jpg"); aí, a chapada. Sem chapada, fica a montagem (o fundo transparente vira branco na redução).
 * A principal do JSON-LD é uma miniatura quadrada de 265 × 265 px (outro diretório de cache): usa a mesma
 * imagem da galeria, em 700 × 1000, quando ela está lá (236 de 238 produtos em 2026-12-23).
 */
export function escolherCapa(imagemCdn, galeria) {
  if (!imagemCdn) return null
  const principal = galeria.find((url) => nomeDoArquivo(url) === nomeDoArquivo(imagemCdn)) ?? imagemCdn
  if (!ehMontagem3d(principal)) return principal
  return galeria.find(ehCapaChapada) ?? principal
}

/** Os dados de uma página de produto. */
export function extrairProduto(html) {
  const ld = produtoJsonLd(html)
  const atributos = lerAtributos(html)
  const oferta = Array.isArray(ld?.offers) ? ld.offers[0] : ld?.offers
  const imagemCdn = (Array.isArray(ld?.image) ? ld.image[0] : ld?.image) ?? null
  const galeria = lerGaleria(html)
  return {
    nome: ld?.name ? textoDe(ld.name) : null,
    sku: ld?.sku ?? atributos.SKU ?? null,
    // O ISBN pronto, no campo que os scripts comuns (capas) leem; `null` em combo e kit com código interno.
    isbn: isbnDoSku(ld?.sku ?? atributos.SKU),
    preco: oferta?.price ?? null,
    disponibilidade: oferta?.availability?.trim().replace(/^https?:\/\/schema\.org\//, '') ?? null,
    imagemCdn,
    galeria,
    // A capa escolhida, no campo que os scripts comuns (capas) leem antes de `imagemCdn`.
    imagemCapa: escolherCapa(imagemCdn, galeria),
    atributos,
  }
}
