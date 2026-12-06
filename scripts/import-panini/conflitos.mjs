// Etapa 4 da importação da Panini: o que de fato entra, cruzando com o catálogo. Funções puras; quem lê e
// grava é gerar-importacao.mjs. Testes em conflitos.test.mjs (rodam no `npm test`).
//
// Regra de ouro (docs/planos.md): a importação nunca altera edição existente. O ISBN que vale é o impresso no
// gibi, que às vezes difere do que a loja anuncia (A Saga do Batman Vol. 4: 9785259532816 impresso, 9786525953281
// na loja); por isso a mesma série e posição com outro ISBN é conflito revisado à mão, e não edição nova.

/** A posição que a página da série usa para ordenar (`seriesPosition` em src/lib/series.ts): a posição, senão o volume. */
function posicao({ series_position, volume }) {
  if (series_position != null) return series_position
  const numero = Number.parseInt(volume ?? '', 10)
  return Number.isNaN(numero) ? null : numero
}

/**
 * `{ seriesNovas, edicoes, capasParaExistentes, conflitos, jaExistem, problemas }`:
 * - `edicoes`: as que serão criadas, cada uma com `serie` = `{ id }` (série existente), `{ nova: nome }` ou `null`
 *   (edição única), e `series_position` = o número total ("Vol. 1/57" → 57), quando o nome traz;
 * - `seriesNovas`: as séries a criar, com tipo e autores;
 * - `capasParaExistentes`: edições do catálogo, sem capa, cujo ISBN veio da loja (ganham a capa baixada);
 * - `conflitos`: mesma série e mesma posição de uma edição do catálogo, com outro ISBN. Ficam fora, a menos que
 *   `decisoes[isbn13] === 'importar'`. Capa variante não entra aqui: tem ISBN próprio e é outra edição no mesmo número;
 * - `jaExistem`: ISBN já no catálogo (a edição de lá fica como está).
 * Série ainda em revisão (etapa 3) é problema: as edições dela não entram até a decisão.
 */
export function montarImportacao(mapeadas, resultadoSeries, catalogo, decisoes = {}) {
  const edicaoPorIsbn = new Map(catalogo.edicoes.filter(({ isbn13 }) => isbn13).map((edicao) => [edicao.isbn13, edicao]))
  const destinoPorIsbn = new Map(resultadoSeries.series.flatMap((serie) => serie.isbns.map((isbn13) => [isbn13, serie])))
  const doCatalogoPorPosicao = Map.groupBy(
    catalogo.edicoes.filter(({ work_id }) => work_id),
    (edicao) => `${edicao.work_id}|${posicao(edicao)}`,
  )
  const problemas = resultadoSeries.problemas.map((texto) => `etapa 3: ${texto}`)

  const jaExistem = mapeadas.filter(({ isbn13 }) => edicaoPorIsbn.has(isbn13))
  const capasParaExistentes = jaExistem
    .map(({ isbn13 }) => edicaoPorIsbn.get(isbn13))
    .filter(({ cover_url }) => !cover_url)
    .map(({ id, isbn13, title }) => ({ id, isbn13, title }))

  const candidatas = mapeadas
    .filter(({ isbn13 }) => !edicaoPorIsbn.has(isbn13))
    .map((edicao) => {
      const destino = edicao.serie ? destinoPorIsbn.get(edicao.isbn13) : null
      const serie = !destino ? null : destino.acao === 'existente' ? { id: destino.obra.id } : destino.acao === 'nova' ? { nova: destino.nome } : 'revisar'
      return { ...edicao, series_position: edicao.numeroSerie ?? null, destino: serie }
    })

  const emRevisao = candidatas.filter(({ destino }) => destino === 'revisar')
  if (emRevisao.length) problemas.push(`${emRevisao.length} edições em séries ainda em revisão na etapa 3 ficaram fora`)

  const conflitos = candidatas
    .filter(({ destino, variante }) => destino?.id && !variante)
    .flatMap((edicao) => {
      const doCatalogo = doCatalogoPorPosicao.get(`${edicao.destino.id}|${posicao(edicao)}`) ?? []
      return doCatalogo.length ? [{ edicao, doCatalogo }] : []
    })
  const emConflito = new Set(conflitos.map(({ edicao }) => edicao.isbn13))
  const importarMesmo = (isbn13) => decisoes[isbn13] === 'importar'

  const edicoes = candidatas
    .filter(({ destino }) => destino !== 'revisar')
    .filter(({ isbn13 }) => !emConflito.has(isbn13) || importarMesmo(isbn13))
    .map(({ isbn13, title, volume, publisher, format, year, series_position, destino }) => ({
      isbn13,
      title,
      volume,
      publisher,
      format,
      year,
      series_position,
      serie: destino,
    }))

  const nomesNovos = new Set(edicoes.flatMap(({ serie }) => (serie?.nova ? [serie.nova] : [])))
  const seriesNovas = resultadoSeries.series
    .filter(({ acao, nome }) => acao === 'nova' && nomesNovos.has(nome))
    .map(({ nome, tipo, autores }) => ({ nome, tipo, autores }))

  return {
    seriesNovas,
    edicoes,
    capasParaExistentes,
    conflitos: conflitos.map(({ edicao, doCatalogo }) => ({
      importado: { isbn13: edicao.isbn13, title: edicao.title, volume: edicao.volume, series_position: edicao.series_position },
      doCatalogo: doCatalogo.map(({ id, isbn13, title, volume, series_position }) => ({ id, isbn13, title, volume, series_position })),
      decisao: importarMesmo(edicao.isbn13) ? 'importar' : 'fica fora',
    })),
    jaExistem: jaExistem.map(({ isbn13, title }) => ({ isbn13, title })),
    problemas,
  }
}
