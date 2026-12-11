import { describe, expect, it } from 'vitest'
import { cabeNoTeto, caminhoNoBucket, planejarEnvio, TETO_BYTES } from './envio.mjs'

describe('caminhoNoBucket', () => {
  it('pasta do lote e nome fixo por ISBN', () => {
    expect(caminhoNoBucket('panini', '9786559602223')).toBe('panini/9786559602223.jpg')
  })
})

describe('planejarEnvio', () => {
  const importar = {
    edicoes: [{ isbn13: 'a' }, { isbn13: 'b' }, { isbn13: 'c' }],
    capasParaExistentes: [{ isbn13: 'd' }, { isbn13: 'a' }],
  }

  it('envia edições novas e existentes sem capa, pulando as já enviadas e as sem capa baixada', () => {
    const tamanhos = new Map([
      ['a', 100],
      ['b', 200],
      ['d', 300],
    ])
    expect(planejarEnvio(importar, new Set(['b']), tamanhos)).toEqual({
      aEnviar: [
        { isbn13: 'a', bytes: 100 },
        { isbn13: 'd', bytes: 300 },
      ],
      semCapaLocal: ['c'],
      jaEnviados: 1,
    })
  })
})

describe('cabeNoTeto', () => {
  it('soma o que já está no Storage com o que vai ser enviado', () => {
    expect(cabeNoTeto(8, 2, 10)).toEqual({ cabe: true, total: 10, sobra: 0 })
    expect(cabeNoTeto(8, 3, 10)).toEqual({ cabe: false, total: 11, sobra: -1 })
  })

  it('teto padrão de 500 MB', () => {
    expect(TETO_BYTES).toBe(524288000)
  })
})
