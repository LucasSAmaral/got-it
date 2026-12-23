// Leitura dos produtos da JBC na API de catálogo da loja da Companhia das Letras (VTEX), que vende os livros
// da JBC desde que comprou a editora. Funções puras, sem rede: o download fica em baixar.mjs. Testes em
// extrair.test.mjs (rodam no `npm test`).
//
// A API (`/api/catalog_system/pub/products/search/JBC?map=b`) devolve JSON com as especificações da ficha
// (Série, Formato, Páginas, Autor 1, Autor 2..., ISBN, GTIN, BISAC) como listas de texto: não há HTML a raspar.

import { isValidIsbn13 } from '../../src/lib/isbn.ts'

const primeiro = (valor) => (Array.isArray(valor) ? valor[0] : valor) ?? null

/** O ISBN-13 do produto: o GTIN, senão o ISBN sem traços; `null` se nenhum for válido. */
export function isbnDe(produto) {
  const candidatos = [primeiro(produto.GTIN), primeiro(produto.ISBN), produto.items?.[0]?.ean]
    .map((valor) => String(valor ?? '').replace(/\D/g, ''))
    .filter((valor) => valor.length === 13)
  return candidatos.find(isValidIsbn13) ?? null
}

/** Os autores, na ordem da ficha: "Autor 1", "Autor 2"... e depois "Ilustrador 1"... sem repetir. */
export function autoresDe(produto) {
  const campos = Object.keys(produto)
    .filter((campo) => /^(Autor|Ilustrador) \d+$/.test(campo))
    .sort((a, b) => (a.startsWith('Autor') === b.startsWith('Autor') ? a.localeCompare(b, 'pt-BR', { numeric: true }) : a.startsWith('Autor') ? -1 : 1))
  return [...new Set(campos.flatMap((campo) => produto[campo]).map((nome) => String(nome).trim()).filter(Boolean))]
}

/**
 * A capa: a imagem cujo arquivo começa com "capa" (a segunda costuma ser a "contracapa"), senão a primeira.
 * Sem o `?v=...` do cache, que muda a cada atualização da loja.
 */
export function capaDe(produto) {
  const imagens = (produto.items?.[0]?.images ?? []).map(({ imageUrl }) => imageUrl)
  const capa = imagens.find((url) => /\/capa[-_]/i.test(new URL(url).pathname)) ?? imagens[0] ?? null
  return capa ? capa.replace(/\?.*$/, '') : null
}

/** Os dados de um produto da API, no formato das linhas de produtos.jsonl. */
export function extrairProduto(produto) {
  return {
    url: produto.link,
    status: 200,
    nome: produto.productName?.trim() ?? null,
    isbn: isbnDe(produto),
    serie: primeiro(produto['Série'])?.trim() ?? null,
    edicao: primeiro(produto['Edição']),
    ano: Number(primeiro(produto['Ano de publicação'])) || null,
    autores: autoresDe(produto),
    formato: primeiro(produto.Formato),
    paginas: Number(primeiro(produto['Páginas'])) || null,
    tamanho: primeiro(produto.Tamanho),
    categorias: produto.categories ?? [],
    bisac: primeiro(produto['Classificação principal BISAC']),
    disponibilidade: primeiro(produto['Status de disponibilidade']),
    lancamento: primeiro(produto['Lançamento']),
    imagemCdn: capaDe(produto),
  }
}
