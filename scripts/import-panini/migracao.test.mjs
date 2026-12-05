import { describe, expect, it } from 'vitest'
import { gerarPartesImportacao, texto } from './migracao.mjs'

describe('texto', () => {
  it('dobra aspas simples e devolve null sem valor', () => {
    expect(texto("Jojo's Bizarre Adventure")).toBe("'Jojo''s Bizarre Adventure'")
    expect(texto(null)).toBe('null')
    expect(texto(undefined)).toBe('null')
  })
})

describe('gerarPartesImportacao', () => {
  const importar = {
    seriesNovas: [{ nome: "Jojo's Bizarre Adventure", tipo: 'manga', autores: ['Hirohiko Araki'] }],
    edicoes: [
      { serie: { nova: "Jojo's Bizarre Adventure" }, title: "Jojo's Bizarre Adventure 41", volume: '41', publisher: 'Panini', format: 'Mangá', isbn13: '1', year: 2025, series_position: null },
      { serie: { id: 'w-saga' }, title: 'A Saga do Batman Vol. 9/65', volume: '9', publisher: 'Panini', format: 'Encadernado', isbn13: '2', year: 2026, series_position: 65 },
      { serie: null, title: 'Waller Vs. WildStorm', volume: null, publisher: 'Panini', format: null, isbn13: '3', year: null, series_position: null },
    ],
    capasParaExistentes: [
      { id: 'e-1', isbn13: '4' },
      { id: 'e-2', isbn13: '5' },
    ],
  }
  const partes = gerarPartesImportacao({
    importar,
    nomeDaSerie: (id) => ({ 'w-saga': 'A Saga do Batman (3ª Temporada)' })[id],
    urlDaCapa: (isbn13) => (isbn13 === '5' ? null : `https://x/covers/panini/${isbn13}.jpg`),
    lote: 'panini-2026-12',
    cabecalho: (n, total) => [`Parte ${n} de ${total}`],
    edicoesPorParte: 2,
  })
  const [series, edicoes1, edicoes2] = partes

  it('uma parte de séries e as edições em blocos, cada uma numa transação', () => {
    expect(partes).toHaveLength(3)
    expect(series.startsWith('-- Parte 1 de 3\n')).toBe(true)
    expect(edicoes2.startsWith('-- Parte 3 de 3\n')).toBe(true)
    for (const parte of partes) {
      expect(parte.indexOf('begin;')).toBeLessThan(parte.indexOf('insert into'))
      expect(parte.indexOf('commit;')).toBeGreaterThan(parte.indexOf('insert into'))
      expect(parte).toContain("as edicoes_do_lote")
    }
  })

  it('séries novas com tipo e autores; existentes só pelo nome, sem conflito com a chave', () => {
    expect(series).toContain("('Jojo''s Bizarre Adventure', 'manga'::work_type, array['Hirohiko Araki']::text[], 'panini-2026-12')")
    expect(series).toContain("('A Saga do Batman (3ª Temporada)', 'quadrinho'::work_type, array[]::text[], 'panini-2026-12')")
    expect(series).toContain('on conflict (lower(btrim(title))) do nothing;')
    expect(series).not.toContain('insert into public.editions')
  })

  it('partes de edições se recusam a rodar antes da parte das séries', () => {
    expect(edicoes1).toContain("if not exists (select 1 from public.works where import_batch = 'panini-2026-12')")
    expect(edicoes2).toContain('Rode antes a parte 1')
  })

  it('edições com série pelo nome, capa enviada e posição; edição única sem série', () => {
    expect(edicoes1).toContain("('Jojo''s Bizarre Adventure', 'Jojo''s Bizarre Adventure 41', '41', 'Panini', 'Mangá', '1', 'https://x/covers/panini/1.jpg', 2025, null)")
    expect(edicoes1).toContain("('A Saga do Batman (3ª Temporada)', 'A Saga do Batman Vol. 9/65', '9', 'Panini', 'Encadernado', '2', 'https://x/covers/panini/2.jpg', 2026, 65)")
    expect(edicoes2).toContain("(null, 'Waller Vs. WildStorm', null, 'Panini', null, '3', 'https://x/covers/panini/3.jpg', null, null)")
    expect(edicoes1).toContain('on conflict (isbn13) where isbn13 is not null do nothing;')
  })

  it('capa para edição existente só na última parte, só se enviada, e só se ainda não tiver', () => {
    expect(edicoes1).not.toContain('update public.editions')
    expect(edicoes2).toContain("('e-1', 'https://x/covers/panini/4.jpg')")
    expect(edicoes2).not.toContain("'e-2'")
    expect(edicoes2).toContain('where e.id = v.id::uuid and e.cover_url is null;')
  })
})
