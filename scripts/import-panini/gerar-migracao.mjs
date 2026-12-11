#!/usr/bin/env node
// Etapa 6 da importação do catálogo da Panini (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-panini/gerar-migracao.mjs [pasta] [--editora mythos]
//
// Lê de <pasta> (padrão: ~/panini-import; ~/mythos-import com --editora mythos) importar.json, catalogo.json (nomes das séries existentes) e
// envios.jsonl (URLs das capas enviadas) e grava a migração de dados em supabase/migrations/, em partes
// (20261205010000_import_panini_catalog_1.sql, _2, ...): o SQL Editor recusa ~1 MB de uma vez. Antes de gerar
// a versão final: baixar-catalogo.mjs, gerar-series.mjs e gerar-importacao.mjs de novo, para pegar o que a
// comunidade cadastrou, e enviar-capas.mjs até o fim. Quem aplica é o Lucas, colando no SQL Editor (exceção
// à skill aplicar-migracao, decidida em 2026-12-05: pelo plugin, ~1 MB de SQL passaria pelo contexto do Claude).

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lerEditora, nomeDaParte } from '../importacao/editoras.mjs'
import { lerArgumentos } from './comum.mjs'
import { gerarPartesImportacao } from './migracao.mjs'

const MIGRACOES = new URL('../../supabase/migrations/', import.meta.url)
const EDICOES_POR_PARTE = 1000

const lerJson = (arquivo) => JSON.parse(readFileSync(arquivo, 'utf8'))
const lerJsonl = (arquivo) =>
  existsSync(arquivo)
    ? readFileSync(arquivo, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((linha) => JSON.parse(linha))
    : []

function main() {
  const { editora, argv } = lerEditora(process.argv.slice(2))
  const { pasta } = lerArgumentos(argv, join(homedir(), editora.pasta))
  const lote = editora.lote
  const parte = (n) => nomeDaParte(editora, n)
  const importar = lerJson(join(pasta, 'importar.json'))
  const catalogo = lerJson(join(pasta, 'catalogo.json'))
  const urls = new Map(lerJsonl(join(pasta, 'envios.jsonl')).map(({ isbn13, url }) => [isbn13, url]))
  const nomes = new Map(catalogo.series.map(({ id, title }) => [id, title]))

  const nomeDaSerie = (id) => {
    if (!nomes.has(id)) throw new Error(`série ${id} não está no catalogo.json: rode baixar-catalogo.mjs e as etapas 3 e 4 de novo`)
    return nomes.get(id)
  }
  const comCapa = importar.edicoes.filter(({ isbn13 }) => urls.has(isbn13)).length
  const partes = gerarPartesImportacao({
    importar,
    nomeDaSerie,
    urlDaCapa: (isbn13) => urls.get(isbn13) ?? null,
    lote,
    edicoesPorParte: EDICOES_POR_PARTE,
    cabecalho: (n, total) => [
      `Parte ${n} de ${total}: ${n === 1 ? 'séries' : 'edições'}. Rodar as partes em ordem; cada uma é uma transação e pode rodar de novo sem duplicar nada.`,
      `Importação do catálogo da loja da ${editora.nome}, lote ${lote} (ver "Importação do catálogo da ${editora.nome}" em docs/planos.md).`,
      `Gerado por scripts/import-panini/gerar-migracao.mjs em ${new Date().toISOString().slice(0, 10)}, com o catálogo baixado em ${importar.catalogoBaixadoEm.slice(0, 10)}.`,
      `${importar.edicoes.length} edições (${comCapa} com capa), ${importar.seriesNovas.length} séries novas e capa para ${importar.capasParaExistentes.length} edições do catálogo.`,
      '',
      'Aplicar colando no SQL Editor do Supabase (não pelo plugin: ~1 MB de SQL no total). Depende de 20261205000000_import_batch.sql.',
      'Não altera edição existente, exceto pôr capa (na última parte)',
      'onde não havia. Desfazer: SQL em "Importações em lote" no docs/banco.md.',
    ],
  })
  for (const antigo of readdirSync(MIGRACOES).filter((nome) => nome.includes(`_import_${editora.chave}_catalog`))) rmSync(new URL(antigo, MIGRACOES))
  partes.forEach((sql, i) => {
    writeFileSync(new URL(parte(i + 1), MIGRACOES), sql)
    console.log(`${parte(i + 1)} (${Math.round(sql.length / 1024)} KB)`)
  })
  console.log(`${importar.edicoes.length} edições (${comCapa} com capa), ${importar.seriesNovas.length} séries novas`)
  if (comCapa < importar.edicoes.length) console.log(`Atenção: ${importar.edicoes.length - comCapa} edições sem capa enviada (envios.jsonl incompleto?)`)
}

main()
