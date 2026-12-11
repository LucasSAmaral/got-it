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
    expect(() => lerEditora(['--editora', 'abril'])).toThrow(/panini, mythos/)
  })
})

describe('nomeDaParte', () => {
  it('mantém os nomes das migrações da Panini já aplicadas', () => {
    const { editora } = lerEditora([])
    expect(nomeDaParte(editora, 1)).toBe('20261205010000_import_panini_catalog_1.sql')
    expect(nomeDaParte(editora, 6)).toBe('20261205010500_import_panini_catalog_6.sql')
  })
})
