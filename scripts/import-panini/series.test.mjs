import { describe, expect, it } from 'vitest'
import { chaveParecida, ligarSeries } from './series.mjs'

const catalogo = {
  series: [
    { id: 'w-frieren', title: 'Frieren e a Jornada para o Além' },
    { id: 'w-saga', title: 'A Saga do Batman (3ª Temporada)' },
    { id: 'w-berserk', title: 'Berserk: Edição de Luxo' },
  ],
  edicoes: [
    { isbn13: '9786525941875', work_id: 'w-saga' },
    { isbn13: '9786559828258', work_id: 'w-frieren' },
    { isbn13: '9780000000000', work_id: null },
  ],
}

const edicao = (serie, isbn13, extra = {}) => ({ serie, isbn13, title: `${serie} ${isbn13}`, tipoObra: 'quadrinho', autores: [], ...extra })

describe('chaveParecida', () => {
  it('ignora caixa, acento, pontuação e parênteses', () => {
    expect(chaveParecida('A Saga do Batman (3ª Temporada)')).toBe(chaveParecida('A saga do Batman'))
    expect(chaveParecida('Berserk - Edição de Luxo')).toBe(chaveParecida('Berserk: Edição de Luxo'))
  })
})

describe('ligarSeries', () => {
  it('mesmo nome pela regra do banco (sem diferença de caixa) liga à série existente', () => {
    const { series } = ligarSeries([edicao('Frieren E A Jornada Para O Além', '1')], catalogo)
    expect(series[0]).toMatchObject({ acao: 'existente', obra: { id: 'w-frieren' }, motivo: 'mesmo nome' })
  })

  it('edição da série importada já em outra série do catálogo, ou nome parecido: vai para revisão', () => {
    const { series } = ligarSeries(
      [edicao('A Saga do Batman', '9786525941875'), edicao('A Saga do Batman', '2'), edicao('Berserk - Edição de Luxo', '3')],
      catalogo,
    )
    expect(series.map(({ nome, acao, candidatas }) => [nome, acao, candidatas.map(({ id }) => id)])).toEqual([
      ['A Saga do Batman', 'revisar', ['w-saga']],
      ['Berserk - Edição de Luxo', 'revisar', ['w-berserk']],
    ])
    expect(series[0].candidatas[0].motivo).toMatch(/edição/)
  })

  it('sem nada parecido vira série nova, com tipo e autores da série inteira', () => {
    const { series } = ligarSeries(
      [
        edicao('Dandadan', '1', { tipoObra: 'manga', autores: ['Yukinobu Tatsu'] }),
        edicao('Dandadan', '2', { tipoObra: 'manga', autores: ['Yukinobu Tatsu', 'Outro'] }),
      ],
      catalogo,
    )
    expect(series).toEqual([
      {
        nome: 'Dandadan',
        nomeImportado: 'Dandadan',
        edicoes: 2,
        tipo: 'manga',
        autores: ['Yukinobu Tatsu', 'Outro'],
        titulos: ['Dandadan 1', 'Dandadan 2'],
        isbns: ['1', '2'],
        acao: 'nova',
        motivo: 'nenhuma série parecida no catálogo',
      },
    ])
  })

  it('a decisão do Lucas vale sobre a sugestão; decisão para série inexistente vira problema', () => {
    const edicoes = [edicao('A Saga do Batman', '9786525941875'), edicao('Berserk - Edição de Luxo', '3'), edicao('Dandadan', '4')]
    const decisoes = { 'a saga do batman': 'A Saga do Batman (3ª Temporada)', 'Berserk - Edição de Luxo': 'nova', Dandadan: 'Não Existe' }
    const { series, problemas } = ligarSeries(edicoes, catalogo, decisoes)
    expect(series.map(({ acao, obra }) => [acao, obra?.id])).toEqual([
      ['existente', 'w-saga'],
      ['nova', undefined],
      ['revisar', undefined],
    ])
    expect(problemas).toEqual(['Dandadan: "Não Existe" não existe no catálogo'])
  })

  it('"nova: Nome" cria com outro nome; recusa se o nome já existe', () => {
    const edicoes = [edicao('Asa Noturna (2026)', '1'), edicao('Dandadan', '2')]
    const decisoes = { 'Asa Noturna (2026)': 'nova: Asa Noturna (Nova Fase)', Dandadan: 'nova: Berserk: Edição de Luxo' }
    const { series, problemas } = ligarSeries(edicoes, catalogo, decisoes)
    expect(series.map(({ nome, acao }) => [nome, acao])).toEqual([
      ['Asa Noturna (Nova Fase)', 'nova'],
      ['Dandadan', 'revisar'],
    ])
    expect(problemas[0]).toMatch(/já existe no catálogo/)
  })

  it('decisão por temporada divide a série pela diferença entre o número total e o da temporada', () => {
    const edicoes = [
      edicao('A Saga do Batman', '9786525941875', { volume: '1', numeroSerie: 57 }),
      edicao('A Saga do Batman', 'b', { volume: '9', numeroSerie: 65 }),
      edicao('A Saga do Batman', 'c', { volume: '6', numeroSerie: 42 }),
    ]
    const decisoes = {
      'A Saga do Batman': { 56: 'A Saga do Batman (3ª Temporada)', 36: 'nova: A Saga do Batman (2ª Temporada)' },
    }
    const { series, problemas } = ligarSeries(edicoes, catalogo, decisoes)
    expect(problemas).toEqual([])
    expect(series.map(({ nome, acao, obra, isbns }) => [nome, acao, obra?.id, isbns])).toEqual([
      ['A Saga do Batman (3ª Temporada)', 'existente', 'w-saga', ['9786525941875', 'b']],
      ['A Saga do Batman (2ª Temporada)', 'nova', undefined, ['c']],
    ])
  })

  it('decisão por temporada que esquece uma parte vira problema', () => {
    const edicoes = [
      edicao('A Saga do Batman', 'a', { volume: '1', numeroSerie: 57 }),
      edicao('A Saga do Batman', 'b', { volume: '3' }),
    ]
    const { series, problemas } = ligarSeries(edicoes, catalogo, { 'A Saga do Batman': { 56: 'A Saga do Batman (3ª Temporada)' } })
    expect(series.map(({ acao }) => acao)).toEqual(['existente', 'revisar'])
    expect(problemas[0]).toMatch(/sem número total/)
  })

  it('edições sem série (edição única) não entram', () => {
    expect(ligarSeries([edicao(null, '1')], catalogo).series).toEqual([])
  })
})
