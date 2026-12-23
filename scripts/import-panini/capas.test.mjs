import { describe, expect, it } from 'vitest'
import { areaSemMoldura, ehPlaceholder, selecionarCapas } from './capas.mjs'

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

  it('prefere a imagemCapa (a escolhida da Pipoca & Nanquim) à imagemCdn', () => {
    expect(
      selecionarCapas([{ status: 200, isbn: '9786554482622', imagemCdn: 'https://x/mockup.png', imagemCapa: 'https://x/capa.jpg', url: 'u' }]),
    ).toEqual([{ isbn13: '9786554482622', imagem: 'https://x/capa.jpg', url: 'u' }])
  })
})

describe('areaSemMoldura', () => {
  // Imagem RGBA de cor lisa com um retângulo de outra cor dentro.
  const imagem = (largura, altura, fundo, retangulo, cor) => {
    const dados = new Uint8ClampedArray(largura * altura * 4)
    for (let y = 0; y < altura; y++) {
      for (let x = 0; x < largura; x++) {
        const dentro = retangulo && x >= retangulo.x && x < retangulo.x + retangulo.largura && y >= retangulo.y && y < retangulo.y + retangulo.altura
        dados.set([...(dentro ? cor : fundo), 255], (y * largura + x) * 4)
      }
    }
    return dados
  }

  it('acha a capa dentro da moldura colorida', () => {
    const capa = { x: 25, y: 12, largura: 50, altura: 76 }
    expect(areaSemMoldura(imagem(100, 100, [192, 84, 77], capa, [40, 160, 40]), 100, 100)).toEqual(capa)
  })

  it('ignora a diferença pequena (ruído do JPEG)', () => {
    expect(areaSemMoldura(imagem(100, 100, [192, 84, 77], { x: 25, y: 12, largura: 50, altura: 76 }, [200, 90, 80]), 100, 100)).toBeNull()
  })

  it('sem moldura, null', () => {
    expect(areaSemMoldura(imagem(60, 90, [255, 255, 255], { x: 0, y: 0, largura: 60, altura: 90 }, [0, 0, 0]), 60, 90)).toBeNull()
  })

  it('não recorta para algo que não parece capa (pequeno ou deitado)', () => {
    expect(areaSemMoldura(imagem(100, 100, [255, 255, 255], { x: 40, y: 40, largura: 15, altura: 20 }, [0, 0, 0]), 100, 100)).toBeNull()
    expect(areaSemMoldura(imagem(100, 100, [255, 255, 255], { x: 0, y: 30, largura: 100, altura: 40 }, [0, 0, 0]), 100, 100)).toBeNull()
  })
})
