// Escolha das capas a baixar na importação da Panini. Funções puras, sem rede: o download fica em
// baixar-capas.mjs. Testes em capas.test.mjs (rodam no `npm test`).

import { isValidIsbn13 } from '../../src/lib/isbn.ts'

/** A imagem genérica que a loja mostra em produto sem foto. */
export function ehPlaceholder(url) {
  return /\/placeholder\//.test(url)
}

/**
 * As capas a baixar, uma por ISBN (`isbn` na Panini e na Pipoca & Nanquim, `gtin` na Mythos), da `imagemCapa` (a escolhida
 * pela P&N entre a principal e a galeria) ou da `imagemCdn`: produtos que existem (status 200), com ISBN-13 válido e foto de
 * verdade. Com o ISBN repetido em mais de um produto, vale o primeiro, como no arquivo. Quais delas
 * entram no catálogo é a etapa 2 (filtrar e mapear): baixar a mais custa só disco local, e o envio ao
 * bucket só leva as que entrarem.
 */
export function selecionarCapas(produtos) {
  const candidatas = produtos
    .map(({ status, isbn, gtin, imagemCapa, imagemCdn, url }) => ({ status, isbn13: isbn ?? gtin, imagem: imagemCapa ?? imagemCdn, url }))
    .filter(({ status, isbn13, imagem }) => status === 200 && isbn13 && isValidIsbn13(isbn13) && imagem && !ehPlaceholder(imagem))
    .map(({ isbn13, imagem, url }) => ({ isbn13, imagem, url }))
  const vistos = new Set()
  return candidatas.filter(({ isbn13 }) => !vistos.has(isbn13) && vistos.add(isbn13))
}
