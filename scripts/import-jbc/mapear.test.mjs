import { describe, expect, it } from 'vitest'
import { mapearProduto, mapearProdutos, motivoExclusao, serieDe, tituloDe, volumeDe } from './mapear.mjs'

const MANGA = '[CGN004050] QUADRINHOS e GRAPHIC NOVELS / Estilo Asiático Oriental / Mangá / Geral'

const produto = (campos) => ({
  url: 'https://www.companhiadasletras.com.br/x/p',
  status: 200,
  nome: 'Bakuman Vol. 20',
  isbn: '9788545718307',
  serie: 'Bakuman',
  ano: 2026,
  autores: ['Tsugumi Ohba', 'Takeshi Obata'],
  categorias: ['/Mangá e HQ/Mangá/Drama/', '/Mangá e HQ/Mangá/', '/Mangá e HQ/'],
  bisac: MANGA,
  disponibilidade: 'Disponível',
  ...campos,
})

describe('volumeDe', () => {
  it('tira o número do nome, sem zero à esquerda', () => {
    expect(volumeDe(produto({ nome: 'Hellsing Especial Vol. 01' }))).toBe('1')
    expect(volumeDe(produto({ nome: 'Blue Exorcist - Vol. 11' }))).toBe('11')
    expect(volumeDe(produto({ nome: 'Inuyasha Vol. 22 - Wideban' }))).toBe('22')
    expect(volumeDe(produto({ nome: 'The Ghost in the Shell Human Error Processer Vol. 1.5' }))).toBe('1.5')
  })

  it('sem número no nome, usa o que a loja colou na série', () => {
    expect(volumeDe(produto({ nome: 'O 11º Tripulante', serie: '11º Tripulante - Volume: 1' }))).toBe('1')
  })

  it('sem número em lugar nenhum, null', () => {
    expect(volumeDe(produto({ nome: 'Combo Rangers - Somos Heróis', serie: 'Combo Rangers' }))).toBeNull()
  })
})

describe('tituloDe', () => {
  it('padroniza o volume e tira o espaço antes de dois-pontos', () => {
    expect(tituloDe('Hellsing Especial - Vol. 01')).toBe('Hellsing Especial Vol. 1')
    expect(tituloDe('Fullmetal Alchemist - Especial - Vol. 12')).toBe('Fullmetal Alchemist - Especial Vol. 12')
    expect(tituloDe('Inuyasha Vol. 22 - Wideban')).toBe('Inuyasha Vol. 22 - Wideban')
    expect(tituloDe('A Princesa e o Cavaleiro : A Noite da Princesa')).toBe('A Princesa e o Cavaleiro: A Noite da Princesa')
  })
})

describe('serieDe', () => {
  it('usa a série da loja sem o volume colado', () => {
    expect(serieDe(produto({ nome: 'Akane Banashi Vol. 7', serie: 'Akane Banashi - Volume: 7' }))).toBe('Akane Banashi')
    expect(serieDe(produto({ nome: 'Inuyasha Vol. 22 - Wideban', serie: 'Inuyasha Wideban' }))).toBe('Inuyasha Wideban')
  })

  it('corrige só as maiúsculas pelo nome', () => {
    expect(serieDe(produto({ nome: 'Blue Exorcist - Vol. 11', serie: 'Blue exorcist' }))).toBe('Blue Exorcist')
    expect(serieDe(produto({ nome: 'My Hero Academia - Boku no Hero Vol. 3', serie: 'My hero academia' }))).toBe('My Hero Academia')
  })

  it('renomeia a série que tem o nome de outra história do catálogo', () => {
    expect(serieDe(produto({ nome: 'Ultraman - Vol. 19', serie: 'Ultraman' }))).toBe('Ultraman (mangá)')
  })

  it('sem série na loja, a base do nome', () => {
    expect(serieDe(produto({ nome: 'Corenstein Vol. 1', serie: null }))).toBe('Corenstein')
  })

  it('sem número, sem série', () => {
    expect(serieDe(produto({ nome: 'Combo Rangers - Somos Heróis', serie: 'Combo Rangers' }))).toBeNull()
  })
})

describe('motivoExclusao', () => {
  it('deixa entrar mangá', () => {
    expect(motivoExclusao(produto({}))).toBeNull()
    expect(motivoExclusao(produto({ nome: 'Blue Box Vol. 1' }))).toBeNull()
  })

  it('tira o que não é quadrinho pelo BISAC', () => {
    expect(motivoExclusao(produto({ nome: 'Cozinha Light Tofu', bisac: '[CKB048000] CULINÁRIA / Japonesa' }))).toMatch(/não é quadrinho/)
  })

  it('tira light novel, artbook, livro de desenho e caixa', () => {
    expect(motivoExclusao(produto({ nome: 'Overlord - O Guerreiro Negro - Vol. 02 (Novel)' }))).toMatch(/light novel/)
    expect(motivoExclusao(produto({ nome: 'Overlord Vol. 01 (livro) - O Rei Morto-vivo' }))).toMatch(/light novel/)
    expect(motivoExclusao(produto({ nome: 'X', bisac: '[CGN004320] QUADRINHOS e GRAPHIC NOVELS / Light Novel' }))).toMatch(/light novel/)
    expect(motivoExclusao(produto({ nome: 'Color Kuro (Artbook)' }))).toMatch(/artbook/)
    expect(motivoExclusao(produto({ nome: 'Cavaleiros do Zodíaco - The Lost Canvas Art Book' }))).toMatch(/artbook/)
    expect(motivoExclusao(produto({ nome: 'Como Fazer Mangá Vol. 01' }))).toMatch(/desenho/)
    expect(motivoExclusao(produto({ nome: 'Pink Heart Jam - Deluxe Box' }))).toMatch(/caixa/)
  })

  it('tira o que os ajustes mandam tirar', () => {
    expect(motivoExclusao(produto({ isbn: '9788545715535', nome: 'Fullmetal Alchemist – O Vale das Pétalas Brancas' }))).toMatch(/light novel/)
  })

  it('sem ISBN, fora', () => {
    expect(motivoExclusao(produto({ isbn: null }))).toBe('sem ISBN')
  })
})

describe('mapearProduto', () => {
  it('monta a edição', () => {
    expect(mapearProduto(produto({ nome: 'Bakuman - Vol. 01', serie: 'Bakuman', isbn: '9788577871544', ano: 2011 }))).toMatchObject({
      isbn13: '9788577871544',
      title: 'Bakuman Vol. 1',
      volume: '1',
      publisher: 'JBC',
      format: 'Mangá',
      year: 2011,
      serie: 'Bakuman',
      variante: false,
      tipoObra: 'manga',
      autores: ['Tsugumi Ohba', 'Takeshi Obata'],
      ajustado: false,
    })
  })

  it('marca a capa variante e o que está em pré-venda', () => {
    const edicao = mapearProduto(produto({ nome: 'Astro Boy BIG Vol. 01 (Sobrecapa Variante)', disponibilidade: 'Pré Venda' }))
    expect(edicao.variante).toBe(true)
    expect(edicao.preVenda).toBe(true)
  })

  it('quadrinho que não é mangá vira Encadernado', () => {
    const edicao = mapearProduto(produto({ nome: 'Contos Indígenas - Irupé e Guaraná', categorias: ['/Mangá e HQ/HQ/Ficção Infantojuvenil/'] }))
    expect(edicao).toMatchObject({ format: 'Encadernado', tipoObra: 'quadrinho', serie: null })
  })

  it('separa as duas edições completas de Hellsing Especial', () => {
    expect(mapearProduto(produto({ nome: 'Hellsing Especial - Vol. 1', serie: 'Hellsing', isbn: '9788545700319' })).serie).toBe('Hellsing Especial (2015)')
    expect(mapearProduto(produto({ nome: 'Hellsing Especial Vol. 01', serie: 'Hellsing - Volume: 1', isbn: '9786555949070' })).serie).toBe('Hellsing Especial (2025)')
  })

  it('aplica os ajustes', () => {
    const edicao = mapearProduto(produto({ nome: 'Codename Sailor V - Vol. 1', serie: 'Sailor Moon', isbn: '9788545700180' }))
    expect(edicao).toMatchObject({ serie: 'Codename Sailor V', volume: '1', ajustado: true })
  })
})

describe('mapearProdutos', () => {
  it('separa o que entra do que fica fora', () => {
    const { edicoes, excluidos } = mapearProdutos([
      produto({}),
      produto({ nome: 'Cozinha Light Tofu', isbn: '9788587679017', bisac: '[CKB048000] CULINÁRIA' }),
    ])
    expect(edicoes.map(({ isbn13 }) => isbn13)).toEqual(['9788545718307'])
    expect(excluidos).toEqual([expect.objectContaining({ isbn: '9788587679017' })])
  })
})
