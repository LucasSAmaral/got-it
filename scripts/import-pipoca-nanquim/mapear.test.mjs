import { describe, expect, it } from 'vitest'
import { isbnDoSku } from './extrair.mjs'
import { limparNome, mapearProduto, mapearProdutos, motivoExclusao, separarKits, tituloDe } from './mapear.mjs'

describe('limparNome', () => {
  it.each([
    ['Druuna Vol. 2 (Reimpressão)', 'Druuna Vol. 2'],
    ['O Eternauta (Edição Definitiva) - Reimpressão', 'O Eternauta (Edição Definitiva)'],
    ['Calafrios: Seleção de contos favoritos de Junji Ito (REIMPRESSÃO)', 'Calafrios: Seleção de contos favoritos de Junji Ito'],
    ['Dente de Leite (com Bookplate Autografado)', 'Dente de Leite'],
    ['Mundo sem Fim (SEM BOOKPLATE)', 'Mundo sem Fim'],
    ['Battle Royale Omnibus Vol. 05 de 05 (com 4 cards exclusivos + DECK BOX)', 'Battle Royale Omnibus Vol. 05 de 05'],
    ['Cannon (+ Luva)', 'Cannon'],
    ['Druuna Vol. 3 + Caixa (Reimpressão)', 'Druuna Vol. 3'],
    ['A Casta dos Metabarões Vol. 3 (Caixa da Coleção + As Armas dos Metabarões)', 'A Casta dos Metabarões Vol. 3'],
    ['Maxwell, o Gato Mágico (Nova edição)', 'Maxwell, o Gato Mágico'],
    ['Eu Sou o Seu Silêncio.', 'Eu Sou o Seu Silêncio'],
    ['CAT’S EYE VOL.01 ', "CAT'S EYE VOL.01"],
  ])('%s → %s', (nome, esperado) => {
    expect(limparNome(nome)).toBe(esperado)
  })
})

describe('tituloDe', () => {
  it.each([
    ['Shigurui: Frenesi da Morte Vol. 03 (de 10)', 'Shigurui: Frenesi da Morte Vol. 3'],
    ['Battle Royale Omnibus Vol. 05 de 05', 'Battle Royale Omnibus Vol. 5'],
    ['Sargento Kirk: Edição Definitiva (Vol. 1 de 2)', 'Sargento Kirk: Edição Definitiva Vol. 1'],
    ['Ésfera: Quatro Dias para Salvar o Rei (Livro 1 de 2)', 'Ésfera: Quatro Dias para Salvar o Rei Vol. 1'],
    ['A Grande Odalisca Vol. 2: Olympia', 'A Grande Odalisca Vol. 2: Olympia'],
    ['Thorgal: Série Clássica Vol. 3', 'Thorgal: Série Clássica Vol. 3'],
    ['Beliscão', 'Beliscão'],
  ])('%s → %s', (nome, esperado) => {
    expect(tituloDe(nome)).toBe(esperado)
  })
})

describe('isbnDoSku', () => {
  it('aceita ISBN-13 válido, completa o de 12 dígitos e recusa o resto', () => {
    expect(isbnDoSku('9786554484930')).toBe('9786554484930')
    expect(isbnDoSku('978658991284')).toBe('9786589912842') // O Monstro Debaixo da Minha Cama, conferido na CBL
    expect(isbnDoSku('9786554484931')).toBeNull() // dígito verificador errado
    expect(isbnDoSku('9786554481403-bookplate')).toBeNull()
    expect(isbnDoSku('PN-colecao-tomie')).toBeNull()
  })
})

const produto = (nome, sku, atributos = {}) => ({
  status: 200,
  url: `https://pipocaenanquim.com.br/${sku}.html`,
  nome,
  sku,
  disponibilidade: 'InStock',
  atributos: { Tipo: 'Quadrinhos', ...atributos },
})

describe('motivoExclusao', () => {
  it('combos, coleções, SKU sem ISBN, livros e exclusão à mão', () => {
    expect(motivoExclusao(produto('COLEÇÃO: TOMIE (Vol. 01 e 02 + 04 Cards)', '9786586672374'))).toMatch(/combo/)
    expect(motivoExclusao(produto('Combo: A Própria Carne (HQ + Livro)', 'combo-propriacarne'))).toMatch(/combo/)
    expect(motivoExclusao(produto('Domingos (com bookplate autografado)', '9786554482233-bookplate'))).toMatch(/sem ISBN/)
    expect(motivoExclusao(produto('A Arte de Ogiva', '9786554480918', { Tipo: 'Livros' }))).toMatch(/livro/)
    expect(motivoExclusao(produto('Arena (com Bookplate Autografado)', '9786589912316'))).toMatch(/bookplate/)
    expect(motivoExclusao(produto('Beliscão', '9786554480611'))).toBeNull()
  })
})

describe('mapearProduto', () => {
  it('mangá com série, autores e pré-venda', () => {
    const baki = produto('BAKI: o Lutador – Saga da Arena Subterrânea Vol. 1', '9786554484794', {
      Tipo: 'Mangás',
      Autoria: 'Keisuke Itagaki',
      Coleção: 'BAKI',
      'Formato de Capa': 'Capa cartão',
      'Data Pré-venda': '22 de dez. de 2026',
    })
    expect(mapearProduto(baki)).toMatchObject({
      isbn13: '9786554484794',
      title: 'BAKI: o Lutador – Saga da Arena Subterrânea Vol. 1',
      serie: 'BAKI: o Lutador – Saga da Arena Subterrânea',
      volume: '1',
      publisher: 'Pipoca & Nanquim',
      format: 'Mangá',
      tipoObra: 'manga',
      autores: ['Keisuke Itagaki'],
      colecaoDaLoja: 'BAKI',
      preVenda: true,
      ajustado: false,
    })
  })

  it('quadrinho sem número fica sem série, como Encadernado', () => {
    expect(mapearProduto(produto('Beliscão', '9786554480611', { Autoria: 'Camilo Solano, Fulano' }))).toMatchObject({
      title: 'Beliscão',
      serie: null,
      volume: null,
      format: 'Encadernado',
      tipoObra: 'quadrinho',
      autores: ['Camilo Solano', 'Fulano'],
    })
  })

  it('aplica o ajuste à mão por ISBN', () => {
    expect(mapearProduto(produto('Copra: Round Três', '9786589912002'))).toMatchObject({
      title: 'Copra: Round Três',
      serie: 'Copra',
      volume: '3',
      ajustado: true,
    })
    expect(mapearProduto(produto('Incal Vol.1 (Série Todo Incal)', '9786586672336'))).toMatchObject({
      title: 'Incal',
      serie: 'Todo Incal',
      volume: '1',
    })
  })
})

describe('separarKits', () => {
  it('tira o kit com bookplate quando a edição avulsa também está na loja', () => {
    const avulsa = mapearProduto(produto('Beliscão', '9786554480611'))
    const kit = mapearProduto(produto('Beliscão (com Bookplate Autografado)', '9786554480628'))
    const sozinho = mapearProduto(produto('Trilogia Gatilho (Com Bookplate Blueberry)', '9786586672480'))
    expect(separarKits([kit, avulsa, sozinho])).toEqual({ edicoes: [avulsa, sozinho], kits: [kit] })
  })
})

describe('mapearProdutos', () => {
  it('junta tudo: edições, excluídos com motivo e página fora do ar ignorada', () => {
    const resultado = mapearProdutos([
      produto('Beliscão', '9786554480611'),
      produto('Beliscão (com Bookplate Autografado)', '9786554480628'),
      produto('Combo: A Própria Carne (HQ + Livro)', 'combo-propriacarne'),
      { status: 404, url: 'https://pipocaenanquim.com.br/sumiu.html' },
    ])
    expect(resultado.edicoes.map(({ isbn13 }) => isbn13)).toEqual(['9786554480611'])
    expect(resultado.excluidos.map(({ motivo }) => motivo)).toEqual([
      'combo ou coleção (vários volumes num produto)',
      'kit com bookplate (a edição avulsa entra)',
    ])
    expect(resultado.repetidos).toEqual([])
  })
})
