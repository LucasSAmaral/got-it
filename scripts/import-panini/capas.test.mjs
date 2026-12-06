import { describe, expect, it } from 'vitest'
import { ehPlaceholder, selecionarCapas } from './capas.mjs'

const PLACEHOLDER =
  'https://panini.com.br/media/catalog/product/placeholder/default/panini-placeholder.png?optimize=medium&width=265'

describe('ehPlaceholder', () => {
  it('reconhece a imagem genérica da loja', () => {
    expect(ehPlaceholder(PLACEHOLDER)).toBe(true)
    expect(ehPlaceholder('https://panini.com.br/media/catalog/product/A/L/ALIZT005.jpg')).toBe(false)
  })
})

describe('selecionarCapas', () => {
  const produto = (isbn, imagemCdn, extra = {}) => ({ url: `https://panini.com.br/${isbn}`, status: 200, isbn, imagemCdn, ...extra })

  it('fica com ISBN-13 válido e foto de verdade, um por ISBN (vale o primeiro)', () => {
    const produtos = [
      produto('9786559602223', 'https://cdn/a.webp'),
      produto('9786559602224', 'https://cdn/digito-errado.webp'),
      produto(null, 'https://cdn/kit.webp'),
      produto('9786525953281', PLACEHOLDER),
      { url: 'https://panini.com.br/saiu', status: 404 },
      produto('9786559602223', 'https://cdn/repetido.webp'),
      produto('9786525953281', 'https://cdn/b.webp'),
    ]
    expect(selecionarCapas(produtos)).toEqual([
      { isbn13: '9786559602223', imagem: 'https://cdn/a.webp', url: 'https://panini.com.br/9786559602223' },
      { isbn13: '9786525953281', imagem: 'https://cdn/b.webp', url: 'https://panini.com.br/9786525953281' },
    ])
  })
})
