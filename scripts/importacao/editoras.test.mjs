import { describe, expect, it } from 'vitest'
import { lerEditora, nomeDaParte } from './editoras.mjs'

describe('lerEditora', () => {
  it('sem a opção, Panini; com ela, tira a opção dos argumentos', () => {
    expect(lerEditora(['/tmp/x']).editora.chave).toBe('panini')
    const { editora, argv } = lerEditora(['--editora', 'mythos', '/tmp/x', '--limite', '3'])
    expect(editora).toMatchObject({ chave: 'mythos', pasta: 'mythos-import', lote: 'mythos-2026-12', pastaNoBucket: 'mythos' })
    expect(argv).toEqual(['/tmp/x', '--limite', '3'])
  })

  it('editora desconhecida é erro', () => {
    expect(() => lerEditora(['--editora', 'abril'])).toThrow(/panini, mythos, pipoca-nanquim, jbc, panini-novidades/)
  })
})

describe('pipoca-nanquim', () => {
  it('tem pasta, lote e pasta no bucket próprios', () => {
    expect(lerEditora(['--editora', 'pipoca-nanquim']).editora).toMatchObject({
      nome: 'Pipoca & Nanquim',
      pasta: 'pipoca-nanquim-import',
      lote: 'pipoca-nanquim-2026-12',
      pastaNoBucket: 'pipoca-nanquim',
    })
    expect(nomeDaParte(lerEditora(['--editora', 'pipoca-nanquim']).editora, 1)).toBe('20261223010000_import_pipoca_nanquim_catalog_1.sql')
  })
})

describe('jbc e panini-novidades', () => {
  it('saem no mesmo dia, com as novidades da Panini depois da JBC', () => {
    const jbc = lerEditora(['--editora', 'jbc']).editora
    const novidades = lerEditora(['--editora', 'panini-novidades']).editora
    expect(jbc).toMatchObject({ nome: 'JBC', pasta: 'jbc-import', lote: 'jbc-2026-12', pastaNoBucket: 'jbc', recortarMoldura: true })
    expect(novidades).toMatchObject({ nome: 'Panini', lote: 'panini-2026-12-novidades', pastaNoBucket: 'panini' })
    expect(nomeDaParte(jbc, 2)).toBe('20261224010100_import_jbc_catalog_2.sql')
    expect(nomeDaParte(novidades, 1)).toBe('20261224020000_import_panini_novidades_catalog_1.sql')
  })
})

describe('nomeDaParte', () => {
  it('mantém os nomes das migrações da Panini já aplicadas', () => {
    const { editora } = lerEditora([])
    expect(nomeDaParte(editora, 1)).toBe('20261205010000_import_panini_catalog_1.sql')
    expect(nomeDaParte(editora, 6)).toBe('20261205010500_import_panini_catalog_6.sql')
  })
})
