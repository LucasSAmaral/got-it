// Etapa 3 da importação da Panini: ligar as séries importadas às do catálogo. Funções puras; quem lê e
// grava é gerar-series.mjs. Testes em series.test.mjs (rodam no `npm test`).

/** A chave de `works_title_key` no banco: `lower(btrim(title))`. Duas séries com a mesma chave não coexistem. */
export const chaveBanco = (titulo) => titulo.trim().toLowerCase()

/**
 * Para achar a mesma série escrita de outro jeito: sem acento, pontuação nem o que está entre parênteses.
 * "A Saga do Batman (3ª Temporada)" e "A Saga do Batman" dão a mesma chave; quem decide é o Lucas.
 */
export const chaveParecida = (titulo) =>
  titulo
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')

/** O valor que mais aparece; empate fica com o primeiro visto. */
function maisFrequente(valores) {
  const contagem = Object.groupBy(valores, (valor) => valor)
  return Object.keys(contagem).reduce((melhor, valor) => (contagem[valor].length > contagem[melhor].length ? valor : melhor))
}

/** Autores da série inteira, do que mais aparece para o que menos aparece (desempate alfabético). */
function autoresDaSerie(edicoes) {
  const contagem = Object.groupBy(edicoes.flatMap(({ autores }) => autores), (autor) => autor)
  return Object.keys(contagem).sort((a, b) => contagem[b].length - contagem[a].length || a.localeCompare(b, 'pt-BR'))
}

/**
 * Quem a série (ou a parte dela) vira, pela decisão do Lucas: `{ acao: 'nova', nome }`, `{ acao: 'existente', obra }`
 * ou `{ problema }`. `"nova"` cria com o nome importado; `"nova: Outro Nome"` cria com outro nome; qualquer outro
 * texto é o nome de uma série que já existe. Nome que não existe sem o `nova:` é problema e não série nova: um erro
 * de digitação não pode criar série sem ninguém ver.
 */
function resolverDecisao(valor, nomeImportado, obraPorChave) {
  const nova = valor.match(/^nova\s*(?::\s*(.+))?$/i)
  const nomeNovo = nova ? (nova[1]?.trim() || nomeImportado) : null
  if (nomeNovo && obraPorChave.has(chaveBanco(nomeNovo))) {
    return { problema: `"${nomeNovo}" já existe no catálogo: para ligar a ela, escreva só o nome, sem "nova"` }
  }
  if (nomeNovo) return { acao: 'nova', nome: nomeNovo }
  const obra = obraPorChave.get(chaveBanco(valor))
  return obra ? { acao: 'existente', obra: { id: obra.id, title: obra.title } } : { problema: `"${valor}" não existe no catálogo` }
}

/** Diferença entre o número total e o da temporada ("Vol. 6/42" → 36): é a mesma em toda a temporada. */
const diferencaDaTemporada = ({ numeroSerie, volume }) => (numeroSerie && volume ? String(numeroSerie - Number(volume)) : null)

/**
 * Uma entrada por série de destino, com as edições (`isbns`) que entram nela:
 * - `existente`: liga à série `obra` do catálogo (mesmo nome pela regra do banco, ou decisão do Lucas);
 * - `nova`: cria a série `nome`;
 * - `revisar`: há `candidatas` (mesma chave parecida, ou uma edição da série importada já está no catálogo
 *   em outra série) e falta a decisão do Lucas.
 * `decisoes`: `{ "Nome importado": decisão }`, com a decisão como em `resolverDecisao`, ou um objeto que divide
 * a série por temporada, da diferença entre o número total e o da temporada para a decisão de cada parte
 * (`{ "A Saga do Batman": { "56": "A Saga do Batman (3ª Temporada)", "36": "nova: A Saga do Batman (2ª Temporada)" } }`).
 * Decisão que não se resolve vai para `problemas` e a série fica em `revisar`.
 */
export function ligarSeries(edicoes, catalogo, decisoes = {}) {
  const obraPorChave = new Map(catalogo.series.map((obra) => [chaveBanco(obra.title), obra]))
  const obraPorId = new Map(catalogo.series.map((obra) => [obra.id, obra]))
  const obraPorIsbn = new Map(
    catalogo.edicoes.filter(({ isbn13, work_id }) => isbn13 && work_id).map(({ isbn13, work_id }) => [isbn13, obraPorId.get(work_id)]),
  )
  const parecidas = Object.groupBy(catalogo.series, (obra) => chaveParecida(obra.title))
  const decisaoPorChave = new Map(Object.entries(decisoes).map(([nome, valor]) => [chaveBanco(nome), valor]))
  const problemas = []

  const resumir = (grupo, nomeImportado, nome = nomeImportado) => ({
    nome,
    nomeImportado,
    edicoes: grupo.length,
    tipo: maisFrequente(grupo.map(({ tipoObra }) => tipoObra)),
    autores: autoresDaSerie(grupo),
    titulos: grupo.map(({ title }) => title),
    isbns: grupo.map(({ isbn13 }) => isbn13),
  })

  const aplicarDecisao = (grupo, nomeImportado, valor, onde = '') => {
    const resultado = resolverDecisao(valor, nomeImportado, obraPorChave)
    if (resultado.problema) {
      problemas.push(`${nomeImportado}${onde}: ${resultado.problema}`)
      return { ...resumir(grupo, nomeImportado), acao: 'revisar', candidatas: [] }
    }
    const nome = resultado.acao === 'nova' ? resultado.nome : resultado.obra.title
    return { ...resumir(grupo, nomeImportado, nome), ...resultado, motivo: `decisão do Lucas${onde}` }
  }

  const sugerir = (grupo, nome) => {
    const mesmoNome = obraPorChave.get(chaveBanco(nome))
    const pelaChave = (parecidas[chaveParecida(nome)] ?? []).map((obra) => ({ obra, motivo: 'nome parecido' }))
    const peloIsbn = grupo
      .map(({ isbn13 }) => obraPorIsbn.get(isbn13))
      .filter(Boolean)
      .map((obra) => ({ obra, motivo: 'uma edição desta série já está nela no catálogo' }))
    const candidatas = [...peloIsbn, ...pelaChave]
      .filter(({ obra }, i, todas) => todas.findIndex((outra) => outra.obra.id === obra.id) === i)
      .filter(({ obra }) => obra.id !== mesmoNome?.id)
      .map(({ obra, motivo }) => ({ id: obra.id, title: obra.title, motivo }))

    if (mesmoNome && candidatas.length === 0) {
      return { ...resumir(grupo, nome, mesmoNome.title), acao: 'existente', obra: { id: mesmoNome.id, title: mesmoNome.title }, motivo: 'mesmo nome' }
    }
    if (candidatas.length > 0) {
      const comMesmoNome = mesmoNome ? [{ id: mesmoNome.id, title: mesmoNome.title, motivo: 'mesmo nome' }] : []
      return { ...resumir(grupo, nome), acao: 'revisar', candidatas: [...comMesmoNome, ...candidatas] }
    }
    return { ...resumir(grupo, nome), acao: 'nova', motivo: 'nenhuma série parecida no catálogo' }
  }

  const grupos = Object.values(Object.groupBy(edicoes.filter(({ serie }) => serie), ({ serie }) => chaveBanco(serie)))
  const series = grupos.flatMap((grupo) => {
    const nome = maisFrequente(grupo.map(({ serie }) => serie))
    const decisao = decisaoPorChave.get(chaveBanco(nome))
    if (!decisao) return [sugerir(grupo, nome)]
    if (typeof decisao === 'string') return [aplicarDecisao(grupo, nome, decisao)]
    // Map, e não Object.groupBy: chaves numéricas num objeto saem em ordem crescente, não na de aparição.
    const porTemporada = Map.groupBy(grupo, (edicao) => diferencaDaTemporada(edicao) ?? 'sem número total')
    return [...porTemporada].map(([diferenca, parte]) => {
      const valor = decisao[diferenca]
      if (valor) return aplicarDecisao(parte, nome, valor, ` (diferença ${diferenca})`)
      problemas.push(`${nome}: a decisão por temporada não diz para onde vão as edições com diferença "${diferenca}" (${parte.map(({ title }) => title).join('; ')})`)
      return { ...resumir(parte, nome), acao: 'revisar', candidatas: [] }
    })
  })
  return { series, problemas }
}
