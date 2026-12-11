import { describe, expect, it } from 'vitest'
import { capitalizar, formatoDe, formatoPorSerie, limparNome, mapearProdutos, motivoExclusao, propagarManga, separarVolume, unificarAcentos } from './mapear.mjs'

describe('limparNome', () => {
  it('tira "PRÉ-VENDA" e o mês previsto entre parênteses', () => {
    expect(limparNome('PRÉ-VENDA DYLAN DOG VOL. 50 (DEZEMBRO/2026)')).toBe('DYLAN DOG VOL. 50')
    expect(limparNome('PRÉ-VENDA FRANKENSTEIN OMNIBUS (NOVEMBRO/DEZEMBRO)')).toBe('FRANKENSTEIN OMNIBUS')
    expect(limparNome('PRÉ-VENDA HELLBOY - AMOR INFERNAL (DEZEMBRO 2026 / JANEIRO 2027) ')).toBe('HELLBOY - AMOR INFERNAL')
  })

  it('mantém parênteses que são do gibi e troca o "?" do travessão por "-"', () => {
    expect(limparNome('A BALADA DE HALO JONES (CAPA CARTÃO) ')).toBe('A BALADA DE HALO JONES (CAPA CARTÃO)')
    expect(limparNome('O FANTASMA ? A FASE DC ')).toBe('O FANTASMA - A FASE DC')
  })
})

describe('capitalizar', () => {
  const casos = [
    ['JÚLIA NOVA SÉRIE VOL. 07', 'Júlia Nova Série Vol. 07'],
    ['TEX ED GIGANTE Nº 002 - REPUBLICAÇÃO', 'Tex Edição Gigante Nº 002 - Republicação'],
    ['BPDP OMNIBUS - INFERNO NA TERRA VOL. 5', 'BPDP Omnibus - Inferno na Terra Vol. 5'],
    ['MEGA-CITY SEM LEI VOL. 1', 'Mega-City sem Lei Vol. 1'],
    ['2000 AD ESPECIAL', '2000 AD Especial'],
    ["ASSASSIN'S CREED VALHALLA", "Assassin's Creed Valhalla"],
    ['O FANTASMA OMNIBUS WILSON MCCOY 1', 'O Fantasma Omnibus Wilson McCoy 1'],
    ['A BALADA DE HALO JONES (CAPA CARTÃO)', 'A Balada de Halo Jones (Capa Cartão)'],
    ['AGATEX 1ª TEMPORADA VOL. 05', 'Agatex 1ª Temporada Vol. 05'],
    ['MARTIN MYSTÈRE ED. GIGANTE VOL. 1', 'Martin Mystère Edição Gigante Vol. 1'],
  ]
  it.each(casos)('%s → %s', (loja, catalogo) => expect(capitalizar(loja)).toBe(catalogo))
})

describe('separarVolume', () => {
  const casos = [
    ['Tex Nº 582', 'Tex', '582'],
    ['Júlia Nova Série Vol. 07', 'Júlia Nova Série', '7'],
    ['Baltimore Omnibus Vol.2', 'Baltimore Omnibus', '2'],
    ['Rei Conan Omnibus Vol 2', 'Rei Conan Omnibus', '2'],
    ['Cadete Dredd Volume 1', 'Cadete Dredd', '1'],
    ['Tex Nº 600 Capa Regular', 'Tex', '600'],
    ['J Kendall Nº 148 Aventuras de uma Criminóloga', 'J Kendall', '148'],
    ['A Feiticeira do Castelo Vol. 1 (de 4)', 'A Feiticeira do Castelo', '1'],
    ['O Fantasma Omnibus Ray Moore (1 de 2)', 'O Fantasma Omnibus Ray Moore', '1'],
    ['Dylan Dog Graphic Novel 3', 'Dylan Dog Graphic Novel', '3'],
    ['Tex - Grandes Mestres Vol. 06', 'Tex - Grandes Mestres', '6'],
  ]
  it.each(casos)('%s → série "%s", volume %s', (nome, base, volume) => expect(separarVolume(nome)).toEqual({ base, volume }))

  it('sem número no fim, edição única', () => {
    expect(separarVolume('Tex Especial 50 Anos').volume).toBeNull()
    expect(separarVolume('Hellboy e o BPDP Omnibus 1952-1954').volume).toBeNull()
    expect(separarVolume('Zenith - Edição Definitiva').volume).toBeNull()
  })
})

describe('formatoDe', () => {
  it('Mangá pela categoria; capa dura e Omnibus são Encadernado', () => {
    expect(formatoDe({ categoria: 'MANGÁ', caracteristicas: {} }, 'A Bruxa Noturna Vol. 1')).toBe('Mangá')
    expect(formatoDe({ capa: 'dura', caracteristicas: { Páginas: '104' } }, 'Dylan Dog Graphic Novel 1')).toBe('Encadernado')
    expect(formatoDe({ caracteristicas: { Páginas: '100' } }, 'Tex Omnibus Vol. 1')).toBe('Encadernado')
  })

  it('"Nº" é Banca qualquer que seja a espessura; senão, até 164 páginas', () => {
    expect(formatoDe({ caracteristicas: { Páginas: '340' } }, 'Maxi Tex Nº 009')).toBe('Banca')
    expect(formatoDe({ caracteristicas: { Páginas: '132' } }, 'Júlia Vol. 05')).toBe('Banca')
    expect(formatoDe({ caracteristicas: { Páginas: '236' } }, 'Zagor Nova Série Vol. 01')).toBe('Encadernado')
    expect(formatoDe({ caracteristicas: {} }, 'Ken Parker Vol. 36')).toBeNull()
  })
})

describe('motivoExclusao', () => {
  const gibi = { nome: 'TEX Nº 611', categoria: "HQ'S" }
  it('aceita ISBN brasileiro de gibi, mesmo com categoria errada da loja', () => {
    expect(motivoExclusao({ ...gibi, gtin: '9786559518609' })).toBeNull()
    expect(motivoExclusao({ ...gibi, categoria: 'UNIDADE P/ IMPRESSORA VAZIO', gtin: '9786559518609' })).toBeNull()
  })

  it('recusa código interno, ISBN inválido, livro, kit e ISBN de outra editora', () => {
    expect(motivoExclusao({ ...gibi, gtin: '9000000110144' })).toBe('código interno da loja (900…)')
    expect(motivoExclusao({ ...gibi, gtin: null })).toBe('sem ISBN válido')
    expect(motivoExclusao({ ...gibi, gtin: '9786559518600' })).toBe('sem ISBN válido')
    expect(motivoExclusao({ ...gibi, categoria: 'LIVRO', gtin: '9786559518609' })).toBe('categoria LIVRO')
    expect(motivoExclusao({ ...gibi, categoria: 'LIVRO', gtin: '9786559517558' })).toBeNull()
    expect(motivoExclusao({ ...gibi, nome: 'KIT A BRUXA NOTURNA', gtin: '9786559518609' })).toBe('kit, assinatura ou brinde')
    expect(motivoExclusao({ ...gibi, gtin: '9780756602420' })).toBe('ISBN de outra editora (erro da loja)')
  })
})

describe('unificarAcentos e propagarManga', () => {
  it('a grafia sem acento vira a com acento, no título também', () => {
    const { edicoes, unificadas } = unificarAcentos([
      { serie: 'Martin Mystère', title: 'Martin Mystère Vol. 01' },
      { serie: 'Martin Mystere', title: 'Martin Mystere Vol. 36' },
    ])
    expect(edicoes.map(({ title }) => title)).toEqual(['Martin Mystère Vol. 01', 'Martin Mystère Vol. 36'])
    expect(unificadas).toEqual([['Martin Mystere', 'Martin Mystère']])
  })

  it('um volume de mangá leva a série inteira', () => {
    const edicoes = propagarManga([
      { serie: 'Miasma', tipoObra: 'manga', format: 'Mangá' },
      { serie: 'Miasma', tipoObra: 'quadrinho', format: 'Encadernado' },
      { serie: 'Tex', tipoObra: 'quadrinho', format: 'Banca' },
    ])
    expect(edicoes.map(({ format }) => format)).toEqual(['Mangá', 'Mangá', 'Banca'])
  })
})

describe('formatoPorSerie', () => {
  it('a série inteira fica com o formato da maioria, e a edição sem páginas também', () => {
    const edicoes = formatoPorSerie([
      { serie: 'Dragonero', format: 'Banca' },
      { serie: 'Dragonero', format: 'Encadernado' },
      { serie: 'Dragonero', format: 'Encadernado' },
      { serie: 'Dragonero', format: null },
      { serie: null, title: 'Crom', format: 'Banca' },
    ])
    expect(edicoes.map(({ format }) => format)).toEqual(['Encadernado', 'Encadernado', 'Encadernado', 'Encadernado', 'Banca'])
  })

  it('no empate, Encadernado', () => {
    const edicoes = formatoPorSerie([
      { serie: 'Joe', format: 'Banca' },
      { serie: 'Joe', format: 'Encadernado' },
    ])
    expect(edicoes.map(({ format }) => format)).toEqual(['Encadernado', 'Encadernado'])
  })
})

describe('mapearProdutos', () => {
  const base = { status: 200, categoria: "HQ'S", caracteristicas: { Páginas: '116' } }
  it('EAN de periódico repetido em números diferentes: todos ficam fora', () => {
    const { edicoes, excluidos } = mapearProdutos([
      { ...base, url: 'a', gtin: '9770104324005', nome: 'TEX Nº 595' },
      { ...base, url: 'b', gtin: '9770104324005', nome: 'TEX Nº 596' },
      { ...base, url: 'c', gtin: '9786559518609', nome: 'PRÉ-VENDA JÚLIA VOL. 59 (JANEIRO/2027)' },
      { url: 'd', status: 404 },
    ])
    expect(edicoes).toHaveLength(1)
    expect(edicoes[0]).toMatchObject({ title: 'Júlia Vol. 59', serie: 'Júlia', volume: '59', publisher: 'Mythos', format: 'Banca', preVenda: true })
    expect(excluidos.map(({ motivo }) => motivo)).toEqual(['ISBN compartilhado por edições diferentes', 'ISBN compartilhado por edições diferentes'])
  })
})
