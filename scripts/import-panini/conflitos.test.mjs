import { describe, expect, it } from 'vitest'
import { montarImportacao } from './conflitos.mjs'

const catalogo = {
  series: [{ id: 'w-saga', title: 'A Saga do Batman (3ª Temporada)' }],
  edicoes: [
    { id: 'e-v4', work_id: 'w-saga', isbn13: '9785259532816', title: 'A Saga do Batman Vol 4', volume: '4', series_position: 60, cover_url: 'x' },
    { id: 'e-v1', work_id: 'w-saga', isbn13: '9786525941875', title: 'A Saga Do Batman Vol 1', volume: '1', series_position: 57, cover_url: null },
    { id: 'e-solta', work_id: null, isbn13: '9786525943244', title: 'Edição solta', volume: null, series_position: null, cover_url: 'y' },
  ],
}

const mapeada = (isbn13, extra = {}) => ({
  isbn13,
  title: `Título ${isbn13}`,
  volume: null,
  publisher: 'Panini',
  format: 'Encadernado',
  year: 2026,
  serie: null,
  numeroSerie: null,
  variante: false,
  ...extra,
})

const saga = (isbn13, volume, numeroSerie, extra = {}) => mapeada(isbn13, { serie: 'A Saga do Batman', volume, numeroSerie, ...extra })

const series = (lista) => ({ series: lista, problemas: [] })
const existente = (isbns) => ({ nome: 'A Saga do Batman (3ª Temporada)', acao: 'existente', obra: { id: 'w-saga' }, isbns })

describe('montarImportacao', () => {
  it('ISBN já no catálogo não entra; sem capa lá, ganha a capa', () => {
    const resultado = montarImportacao(
      [saga('9786525941875', '1', 57), mapeada('9786525943244')],
      series([existente(['9786525941875'])]),
      catalogo,
    )
    expect(resultado.edicoes).toEqual([])
    expect(resultado.jaExistem.map(({ isbn13 }) => isbn13)).toEqual(['9786525941875', '9786525943244'])
    expect(resultado.capasParaExistentes).toEqual([{ id: 'e-v1', isbn13: '9786525941875', title: 'A Saga Do Batman Vol 1' }])
  })

  it('mesma série e posição com outro ISBN é conflito e fica fora; posição nova entra na série existente', () => {
    const resultado = montarImportacao(
      [saga('9786525953281', '4', 60), saga('9786525999999', '9', 65)],
      series([existente(['9786525953281', '9786525999999'])]),
      catalogo,
    )
    expect(resultado.conflitos).toEqual([
      {
        importado: { isbn13: '9786525953281', title: 'Título 9786525953281', volume: '4', series_position: 60 },
        doCatalogo: [{ id: 'e-v4', isbn13: '9785259532816', title: 'A Saga do Batman Vol 4', volume: '4', series_position: 60 }],
        decisao: 'fica fora',
      },
    ])
    expect(resultado.edicoes).toEqual([
      {
        isbn13: '9786525999999',
        title: 'Título 9786525999999',
        volume: '9',
        publisher: 'Panini',
        format: 'Encadernado',
        year: 2026,
        series_position: 65,
        serie: { id: 'w-saga' },
      },
    ])
  })

  it('conflito com decisão "importar" entra; capa variante no mesmo número não é conflito', () => {
    const resultado = montarImportacao(
      [saga('9786525953281', '4', 60), saga('9786525888888', '4', 60, { variante: true })],
      series([existente(['9786525953281', '9786525888888'])]),
      catalogo,
      { 9786525953281: 'importar' },
    )
    expect(resultado.edicoes.map(({ isbn13 }) => isbn13)).toEqual(['9786525953281', '9786525888888'])
    expect(resultado.conflitos.map(({ decisao }) => decisao)).toEqual(['importar'])
  })

  it('série nova vai em seriesNovas; edição única fica sem série; série em revisão bloqueia as edições', () => {
    const resultado = montarImportacao(
      [
        mapeada('1', { serie: 'Dandadan', volume: '1' }),
        mapeada('2'),
        mapeada('3', { serie: 'Duvidosa', volume: '1' }),
      ],
      series([
        { nome: 'Dandadan', acao: 'nova', tipo: 'manga', autores: ['Yukinobu Tatsu'], isbns: ['1'] },
        { nome: 'Duvidosa', acao: 'revisar', candidatas: [], isbns: ['3'] },
      ]),
      catalogo,
    )
    expect(resultado.seriesNovas).toEqual([{ nome: 'Dandadan', tipo: 'manga', autores: ['Yukinobu Tatsu'] }])
    expect(resultado.edicoes.map(({ isbn13, serie }) => [isbn13, serie])).toEqual([
      ['1', { nova: 'Dandadan' }],
      ['2', null],
    ])
    expect(resultado.problemas).toEqual(['1 edições em séries ainda em revisão na etapa 3 ficaram fora'])
  })
})
