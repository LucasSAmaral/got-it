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

/**
 * A área da capa numa imagem com moldura de cor lisa (a JBC mostra a capa no meio de um quadrado colorido):
 * `{ x, y, largura, altura }` em pixels, ou `null` se não há moldura a tirar. `dados` são os RGBA do canvas
 * (`getImageData`). A cor do fundo é a do canto de cima à esquerda; linha ou coluna é da capa quando mais de
 * 2% dos pixels fogem do fundo (aguenta ruído do JPEG e a sombra fina em volta). Se o que sobra for pequeno
 * demais ou largo demais para uma capa, devolve `null` e a imagem fica inteira.
 *
 * Roda dentro do Chromium (baixar-capas.mjs manda o texto desta função ao `page.evaluate`): não pode usar
 * nada de fora dela.
 */
export function areaSemMoldura(dados, largura, altura, tolerancia = 48) {
  const fundo = [dados[0], dados[1], dados[2]]
  const foge = (i) => Math.abs(dados[i] - fundo[0]) + Math.abs(dados[i + 1] - fundo[1]) + Math.abs(dados[i + 2] - fundo[2]) > tolerancia
  const linhas = new Array(altura).fill(0)
  const colunas = new Array(largura).fill(0)
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (foge((y * largura + x) * 4)) {
        linhas[y]++
        colunas[x]++
      }
    }
  }
  const ehDaCapa = (minimo) => (contagem) => contagem > minimo
  const y0 = linhas.findIndex(ehDaCapa(largura * 0.02))
  const y1 = linhas.findLastIndex(ehDaCapa(largura * 0.02))
  const x0 = colunas.findIndex(ehDaCapa(altura * 0.02))
  const x1 = colunas.findLastIndex(ehDaCapa(altura * 0.02))
  if (y0 < 0 || x0 < 0) return null
  const area = { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 }
  const semMoldura = area.largura === largura && area.altura === altura
  const proporcao = area.largura / area.altura
  const grandeOBastante = area.largura * area.altura >= largura * altura * 0.2
  if (semMoldura || !grandeOBastante || proporcao < 0.45 || proporcao > 1) return null
  return area
}
