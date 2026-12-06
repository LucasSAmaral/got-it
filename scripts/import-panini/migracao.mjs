// Etapa 6 da importação da Panini: o SQL da migração de dados, em partes. Função pura; quem lê e grava é
// gerar-migracao.mjs. Testes em migracao.test.mjs (rodam no `npm test`).
//
// Em partes porque o SQL Editor do Supabase recusa consulta grande ("Query is too large", com ~1 MB).
// Cada parte é uma transação e pode rodar de novo sem duplicar nada (séries e edições com `on conflict
// do nothing`, capa só onde não há), então errar a ordem ou repetir uma parte não estraga nada: as partes de
// edições se recusam a rodar antes da parte das séries (senão a edição entraria sem série).

/** Literal de texto do Postgres (aspas simples dobradas), ou `null`. */
export function texto(valor) {
  return valor == null ? 'null' : `'${String(valor).replaceAll("'", "''")}'`
}

const numero = (valor) => (valor == null ? 'null' : String(Number(valor)))
const lista = (valores) => `array[${valores.map(texto).join(', ')}]::text[]`

const emBlocos = (itens, tamanho) =>
  Array.from({ length: Math.ceil(itens.length / tamanho) }, (_, i) => itens.slice(i * tamanho, (i + 1) * tamanho))

/**
 * As partes da migração, em ordem: a 1ª cria as séries; as seguintes, as edições em blocos de `edicoesPorParte`;
 * a última também põe capa nas edições do catálogo que não tinham.
 * - Séries pelo nome, com a mesma chave de `works_title_key`: as novas entram com tipo e autores; as existentes
 *   aparecem só para garantir que existem (`on conflict do nothing`: em produção não muda nada; no testar-local,
 *   que não tem as séries de produção, são criadas). Ligar pelo nome dá no mesmo que pelo id, porque a chave é única.
 * - Edições com `on conflict (isbn13) do nothing`: se alguém cadastrou o ISBN depois da foto do catálogo, vale o dele.
 * - Capa só em edição do catálogo ainda sem capa (`cover_url is null` na hora de aplicar).
 * `nomeDaSerie` resolve `{ id }` (série existente) para o nome; `urlDaCapa` dá a URL do envio, ou nada.
 * `cabecalho(n, total)` dá as linhas de comentário do topo de cada parte.
 */
export function gerarPartesImportacao({ importar, nomeDaSerie, urlDaCapa, lote, cabecalho, edicoesPorParte = 1000 }) {
  const nomeDe = (serie) => (serie == null ? null : serie.nova ?? nomeDaSerie(serie.id))
  const novas = importar.seriesNovas
  const novasPorChave = new Set(novas.map(({ nome }) => nome.trim().toLowerCase()))
  const existentes = [...new Set(importar.edicoes.flatMap(({ serie }) => (serie?.id ? [nomeDe(serie)] : [])))].filter(
    (nome) => !novasPorChave.has(nome.trim().toLowerCase()),
  )
  const blocos = emBlocos(importar.edicoes, edicoesPorParte)
  const total = 1 + blocos.length
  const capas = importar.capasParaExistentes.filter(({ isbn13 }) => urlDaCapa(isbn13))

  const conferencia = [
    '-- Conferência: quanto do lote já está no banco (somando as partes já aplicadas).',
    `select (select count(*) from public.works where import_batch = ${texto(lote)}) as series_do_lote,`,
    `       (select count(*) from public.editions where import_batch = ${texto(lote)}) as edicoes_do_lote,`,
    `       (select count(*) from public.editions where import_batch = ${texto(lote)} and cover_url is not null) as edicoes_com_capa;`,
  ]
  const montar = (n, corpo) =>
    [cabecalho(n, total).map((linha) => `-- ${linha}`.trimEnd()).join('\n'), '', 'begin;', '', ...corpo, '', 'commit;', '', ...conferencia, ''].join(
      '\n',
    )

  const linhasSeries = [
    ...novas.map(({ nome, tipo, autores }) => `  (${texto(nome)}, ${texto(tipo)}::work_type, ${lista(autores)}, ${texto(lote)})`),
    ...existentes.map((nome) => `  (${texto(nome)}, 'quadrinho'::work_type, array[]::text[], ${texto(lote)})`),
  ]
  const parteSeries = montar(1, [
    `-- Séries: ${novas.length} novas e ${existentes.length} que já existem (só garante que existem).`,
    'insert into public.works (title, type, authors, import_batch) values',
    linhasSeries.join(',\n'),
    'on conflict (lower(btrim(title))) do nothing;',
  ])

  const exigeSeries = novas.length
    ? [
        `do $$
begin
  if not exists (select 1 from public.works where import_batch = ${texto(lote)}) then
    raise exception 'Rode antes a parte 1 (séries): nada foi alterado.';
  end if;
end $$;`,
        '',
      ]
    : []
  const partesEdicoes = blocos.map((bloco, i) => {
    const linhas = bloco.map(
      ({ serie, title, volume, publisher, format, isbn13, year, series_position }) =>
        `  (${[texto(nomeDe(serie)), texto(title), texto(volume), texto(publisher), texto(format), texto(isbn13), texto(urlDaCapa(isbn13)), numero(year), numero(series_position)].join(', ')})`,
    )
    const ultima = i === blocos.length - 1
    return montar(i + 2, [
      ...exigeSeries,
      `-- Edições: ${linhas.length}, ligadas à série pelo nome. created_by nulo: veio da importação, não de alguém pelo app.`,
      'insert into public.editions (work_id, title, volume, publisher, format, isbn13, cover_url, year, series_position, import_batch)',
      `select w.id, v.title, v.volume, v.publisher, v.format, v.isbn13, v.cover_url, v.year::int, v.series_position::int, ${texto(lote)}`,
      'from (values',
      linhas.join(',\n'),
      ') as v (serie, title, volume, publisher, format, isbn13, cover_url, year, series_position)',
      'left join public.works w on lower(btrim(w.title)) = lower(btrim(v.serie))',
      'on conflict (isbn13) where isbn13 is not null do nothing;',
      ...(ultima && capas.length
        ? [
            '',
            `-- Capas da loja para ${capas.length} edições do catálogo que estavam sem capa (só se ainda estiverem).`,
            'update public.editions e set cover_url = v.cover_url',
            'from (values',
            capas.map(({ id, isbn13 }) => `  (${texto(id)}, ${texto(urlDaCapa(isbn13))})`).join(',\n'),
            ') as v (id, cover_url)',
            'where e.id = v.id::uuid and e.cover_url is null;',
          ]
        : []),
    ])
  })
  return [parteSeries, ...partesEdicoes]
}
