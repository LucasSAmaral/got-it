import { describe, expect, it } from 'vitest'
import { ajustarCaixa, formatoDe, mapearProduto, mapearProdutos, motivoExclusao, separarVolume } from './mapear.mjs'

describe('ajustarCaixa', () => {
  it('põe artigos, preposições e "e" em minúsculas no meio do nome', () => {
    expect(ajustarCaixa('Frieren E A Jornada Para O Além Vol. 3')).toBe('Frieren e a Jornada para o Além Vol. 3')
    expect(ajustarCaixa('A Saga Do Batman Vol. 1/57')).toBe('A Saga do Batman Vol. 1/57')
  })

  it('mantém maiúscula no começo e no começo de subtítulo', () => {
    expect(ajustarCaixa('Berserk - Edição De Luxo Vol. 1')).toBe('Berserk - Edição de Luxo Vol. 1')
    expect(ajustarCaixa('Homem-Aranha: A Saga Do Clone')).toBe('Homem-Aranha: A Saga do Clone')
    expect(ajustarCaixa('Batman: Asilo Arkham (DC De Bolso)')).toBe('Batman: Asilo Arkham (DC de Bolso)')
    expect(ajustarCaixa('O Espetacular Homem-Aranha')).toBe('O Espetacular Homem-Aranha')
  })
})

describe('separarVolume', () => {
  const casos = [
    ['One Piece Vol. 33', 'One Piece', '33', null],
    ['Ultimate Homem-Aranha (2024) Vol 2', 'Ultimate Homem-Aranha (2024)', '2', null],
    ['A Saga do Batman Vol. 1/57', 'A Saga do Batman', '1', 57],
    ['A Saga do Superman Vol. 1 (44)', 'A Saga do Superman', '1', 44],
    ['Conan, o Bárbaro: A Era Clássica Vol. 8 (Omnibus)', 'Conan, o Bárbaro: A Era Clássica', '8', null],
    ['Invencível Vol. 01 - Negócios de Família', 'Invencível', '1', null],
    ['Vampiro Americano - Edição de Luxo Vol. 5', 'Vampiro Americano - Edição de Luxo', '5', null],
    ['Kaiju N.° 8 Vol. 8', 'Kaiju N.° 8', '8', null],
    ['Wild Strawberry 03', 'Wild Strawberry', '3', null],
    ['Superman 06/83', 'Superman', '6', 83],
    ['Almanaque da Mônica (2021) - 25', 'Almanaque da Mônica (2021)', '25', null],
    ['Lanterna Verde (2024) 08', 'Lanterna Verde (2024)', '8', null],
  ]
  it.each(casos)('%s', (nome, base, volume, numeroSerie) => {
    expect(separarVolume(nome)).toEqual({ base, volume, numeroSerie, variante: false })
  })

  it('linha editorial: o número do herói é o volume e o da linha é o total', () => {
    expect(separarVolume('Coleção Clássica Marvel Vol. 16 - Hulk Vol. 2')).toMatchObject({
      base: 'Coleção Clássica Marvel',
      volume: '2',
      numeroSerie: 16,
    })
    expect(separarVolume('Coleção Clássica Marvel: Nova Fase Vol. 31 - X-Men 8 - A Sombra Sinistra do... Apocalipse!')).toMatchObject({
      base: 'Coleção Clássica Marvel: Nova Fase',
      volume: '8',
      numeroSerie: 31,
    })
    expect(separarVolume('Ultimate Collection Vol. 6 - Homem-Aranha 03: Mundo Compartilhado')).toMatchObject({ volume: '3', numeroSerie: 6 })
  })

  it('"Parte 2", subtítulo com ":" e número entre parênteses não são número de herói', () => {
    const semHeroi = [
      ['Crise nas Infinitas Terras Vol. 02 - Crise nas Múltiplas Terras Parte 02', '2'],
      ['Grandes Heróis DC: Os Novos 52 Vol. 37 - Superman: Sem Limites Parte 2', '37'],
      ['Grandes Sagas Disney Vol. 2 - História e Glória da Dinastia Pato: Parte 1', '2'],
      ['Transformers Vol 1 - Robôs Disfarçados (Universo Energon 01)', '1'],
      ['Invencível Vol. 01 - Negócios de Família', '1'],
      ['Grandes Sagas Disney Vol. 11 - Ratópolis 20802 Parte 2', '11'],
    ]
    for (const [nome, volume] of semHeroi) expect(separarVolume(nome)).toMatchObject({ volume, numeroSerie: null })
  })

  it('parênteses no fim com número secundário não definem o volume', () => {
    expect(separarVolume("Jojo's Bizarre Adventure 47 (Parte 6: Stone Ocean Vol. 08)")).toMatchObject({
      base: "Jojo's Bizarre Adventure",
      volume: '47',
    })
    expect(separarVolume('Batman & Coringa: Dupla Letal 03 (de 3)')).toMatchObject({ base: 'Batman & Coringa: Dupla Letal', volume: '3' })
    expect(separarVolume('Pato Donald: O Tesouro do Pirata (Coleção Carl Barks Vol. 1)')).toMatchObject({
      base: 'Pato Donald: O Tesouro do Pirata',
      volume: null,
    })
  })

  it('edição única fica sem volume, inclusive com número de 4 algarismos no nome', () => {
    expect(separarVolume('Waller Vs. WildStorm').volume).toBeNull()
    expect(separarVolume('Homem-Aranha 2099').volume).toBeNull()
    expect(separarVolume('Batman 1989').volume).toBeNull()
  })

  it('capa variante: o número depois de "Capa Variante" é o da capa, não o da edição', () => {
    expect(separarVolume('Superman/Homem-Aranha - Capa Variante 03')).toEqual({
      base: 'Superman/Homem-Aranha',
      volume: null,
      numeroSerie: null,
      variante: true,
    })
    expect(separarVolume('Absolute Batman 01 - Capa Variante')).toMatchObject({ base: 'Absolute Batman', volume: '1', variante: true })
  })
})

describe('formatoDe', () => {
  it('Tankobon é Mangá; grampeado ou até 72 páginas é Banca; acima é Encadernado', () => {
    expect(formatoDe({ 'Tipo de publicação': 'Tankobon', 'Quantidade de páginas': '224' })).toBe('Mangá')
    expect(formatoDe({ 'Encadernação': 'Canoa', 'Quantidade de páginas': '144' })).toBe('Banca')
    expect(formatoDe({ 'Encadernação': 'Capa Cartão', 'Quantidade de páginas': '64' })).toBe('Banca')
    expect(formatoDe({ 'Encadernação': 'Capa Cartão', 'Quantidade de páginas': '80' })).toBe('Encadernado')
  })

  it('sem páginas: capa dura é Encadernado; o resto fica sem formato', () => {
    expect(formatoDe({ 'Encadernação': 'Capa dura' })).toBe('Encadernado')
    expect(formatoDe({ 'Encadernação': 'Não disponível' })).toBeNull()
  })
})

describe('motivoExclusao', () => {
  const produto = (extra) => ({ isbn: '9786559602223', marca: 'DC Comics', nome: 'Batman', atributos: {}, ...extra })

  it('aceita gibi com ISBN válido e marca', () => {
    expect(motivoExclusao(produto())).toBeNull()
  })

  it('recusa sem ISBN válido, sem marca, box, coleção completa e livro para colorir', () => {
    expect(motivoExclusao(produto({ isbn: null }))).toMatch(/ISBN/)
    expect(motivoExclusao(produto({ isbn: '9786559602224' }))).toMatch(/ISBN/)
    expect(motivoExclusao(produto({ marca: null }))).toMatch(/figurinhas/)
    const pack = { 'Tipo de publicação': 'Pack, kit & box' }
    expect(motivoExclusao(produto({ nome: 'Box Dragon Ball Vols. 1 Ao 21', atributos: pack }))).toMatch(/box/)
    expect(motivoExclusao(produto({ nome: 'Coleção Completa Paradise Kiss', atributos: pack }))).toMatch(/box/)
    expect(motivoExclusao(produto({ nome: 'Almanaque da Turma da Mônica para Colorir 01' }))).toMatch(/colorir/)
  })

  it('livro classificado como pack, mas que não é box, entra', () => {
    expect(motivoExclusao(produto({ nome: 'Marvels Anotado', atributos: { 'Tipo de publicação': 'Pack, kit & box' } }))).toBeNull()
  })
})

describe('mapearProduto', () => {
  const produto = {
    url: 'https://panini.com.br/a-saga-do-batman-vol-1',
    status: 200,
    isbn: '9786525941875',
    nome: 'A Saga Do Batman Vol. 1/57',
    marca: 'DC Comics',
    atributos: {
      Autores: 'Chuck Dixon, Doug Moench, Graham Nolan',
      'Ano de publicação': '2025',
      'Quantidade de páginas': '144',
      'Encadernação': 'Capa Cartão',
      'Coleção': 'A SAGA DO BATMAN VOL. 1',
      'Tipo de publicação': 'Revistas Periódicas',
    },
  }

  it('monta a edição com série, volume, formato, ano e autores', () => {
    expect(mapearProduto(produto)).toEqual({
      isbn13: '9786525941875',
      title: 'A Saga do Batman Vol. 1/57',
      volume: '1',
      publisher: 'Panini',
      format: 'Encadernado',
      year: 2025,
      serie: 'A Saga do Batman',
      numeroSerie: 57,
      variante: false,
      tipoObra: 'quadrinho',
      autores: ['Chuck Dixon', 'Doug Moench', 'Graham Nolan'],
      marca: 'DC Comics',
      colecao: 'A SAGA DO BATMAN VOL. 1',
      conteudoOriginal: null,
      url: 'https://panini.com.br/a-saga-do-batman-vol-1',
    })
  })

  it('troca o acento agudo usado como apóstrofo, para não criar duas séries', () => {
    expect(mapearProduto({ ...produto, nome: 'Jojo´s Bizarre Adventure 41' }).serie).toBe("Jojo's Bizarre Adventure")
  })

  it('edição única fica sem série; mangá pela marca ou pelo tipo', () => {
    const unica = mapearProduto({ ...produto, nome: 'Waller Vs. WildStorm', atributos: {} })
    expect(unica).toMatchObject({ serie: null, volume: null, year: null, autores: [], format: null })
    expect(mapearProduto({ ...produto, marca: 'Planet Manga' }).tipoObra).toBe('manga')
  })
})

describe('mapearProdutos', () => {
  const base = { status: 200, marca: 'DC Comics', atributos: {} }
  it('separa excluídos e repetidos da mesma edição (vale o primeiro) e ignora páginas que sumiram', () => {
    const { edicoes, excluidos, repetidos } = mapearProdutos([
      { ...base, url: 'a', isbn: '9786559602223', nome: 'Batman 01' },
      { ...base, url: 'b', isbn: null, nome: 'Kit' },
      { url: 'c', status: 404 },
      { ...base, url: 'd', isbn: '9786559602223', nome: 'Batman 01 - Capa Variante' },
    ])
    expect(edicoes.map(({ url }) => url)).toEqual(['a'])
    expect(excluidos).toEqual([{ nome: 'Kit', isbn: null, motivo: 'sem ISBN válido', url: 'b' }])
    expect(repetidos.map(({ url }) => url)).toEqual(['d'])
  })

  it('ISBN compartilhado por edições diferentes (EAN de banca): todas ficam fora', () => {
    const { edicoes, excluidos, repetidos } = mapearProdutos([
      { ...base, url: 'a', isbn: '7897653536078', nome: 'Mônica (2021) - 95' },
      { ...base, url: 'b', isbn: '7897653536078', nome: 'Mônica (2021) - 96' },
      { ...base, url: 'c', isbn: '9786559602223', nome: 'Batman 01' },
    ])
    expect(edicoes.map(({ url }) => url)).toEqual(['c'])
    expect(repetidos).toEqual([])
    expect(excluidos.map(({ url, motivo }) => [url, motivo])).toEqual([
      ['a', 'ISBN compartilhado por edições diferentes'],
      ['b', 'ISBN compartilhado por edições diferentes'],
    ])
  })
})
