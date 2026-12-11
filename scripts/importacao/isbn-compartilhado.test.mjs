import { describe, expect, it } from 'vitest'
import { separarPorIsbn } from './isbn-compartilhado.mjs'

describe('separarPorIsbn', () => {
  const chave = ({ serie, volume }) => `${serie}|${volume}`
  it('mesma edição em duas páginas vale a primeira; edições diferentes com o mesmo ISBN saem todas', () => {
    const { unicas, compartilhadas, repetidas } = separarPorIsbn(
      [
        { isbn13: '1', serie: 'Tex', volume: '595', url: 'a' },
        { isbn13: '1', serie: 'Tex', volume: '596', url: 'b' },
        { isbn13: '2', serie: 'Júlia', volume: '1', url: 'c' },
        { isbn13: '2', serie: 'Júlia', volume: '1', url: 'd' },
        { isbn13: '3', serie: 'Júlia', volume: '2', url: 'e' },
      ],
      chave,
    )
    expect(unicas.map(({ url }) => url)).toEqual(['c', 'e'])
    expect(compartilhadas.map(({ url }) => url)).toEqual(['a', 'b'])
    expect(repetidas.map(({ url }) => url)).toEqual(['d'])
  })
})
