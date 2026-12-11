#!/usr/bin/env node
// Etapa 3 da importação do catálogo da Panini (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-panini/gerar-series.mjs [pasta] [--editora mythos]
//
// Lê de <pasta> (padrão: ~/panini-import; ~/mythos-import com --editora mythos) o mapeado.json (gerar-mapeamento.mjs), o catalogo.json
// (baixar-catalogo.mjs) e, se existir, o decisoes-series.json, onde o Lucas resolve as séries em revisão:
//   { "Nome da série importada": "Nome da série que já existe" | "nova" }
// Grava series.json (o que fazer com cada série) e relatorio-series.md. Sem rede; rode de novo a cada decisão.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lerEditora } from '../importacao/editoras.mjs'
import { lerArgumentos } from './comum.mjs'
import { ligarSeries } from './series.mjs'

const lerJson = (arquivo) => JSON.parse(readFileSync(arquivo, 'utf8'))

function relatorio({ series, problemas }, catalogo, editora) {
  const por = Object.groupBy(series, ({ acao }) => acao)
  const revisar = por.revisar ?? []
  const existentes = por.existente ?? []
  const novas = por.nova ?? []
  const exemplo = Object.fromEntries(revisar.map(({ nome, candidatas }) => [nome, candidatas[0]?.title ?? 'nova']))
  const titulos = (lista) => lista.slice(0, 6).join('; ') + (lista.length > 6 ? `; … (+${lista.length - 6})` : '')

  return [
    `# Importação da ${editora.nome} — séries (etapa 3)\n\nCatálogo baixado em ${catalogo.baixadoEm.slice(0, 10)}: ${catalogo.series.length} séries, ${catalogo.edicoes.length} edições.\n`,
    `## Resumo\n\n- Séries importadas: ${series.length}\n- Ligadas a uma série existente: ${existentes.length}\n- Novas: ${novas.length}\n- **Para revisar: ${revisar.length}**\n`,
    problemas.length ? `## Problemas nas decisões\n\n${problemas.map((texto) => `- ${texto}`).join('\n')}\n` : '',
    `## Para revisar (${revisar.length})\n\nPara cada uma, decidir em decisoes-series.json: o nome da série existente que ela é, ou "nova". Modelo com a primeira candidata de cada (confira antes de usar):\n\n\`\`\`json\n${JSON.stringify(exemplo, null, 2)}\n\`\`\`\n`,
    ...revisar.map(
      ({ nome, edicoes, candidatas, titulos: lista }) =>
        `### ${nome} (${edicoes} edições)\n\n${candidatas.map(({ title, motivo }) => `- candidata: **${title}** — ${motivo}`).join('\n')}\n- edições: ${titulos(lista)}\n`,
    ),
    `## Ligadas a uma série existente (${existentes.length})\n\n${existentes.map(({ nomeImportado, edicoes, obra, motivo }) => `- ${nomeImportado} (${edicoes}) → ${obra.title} — ${motivo}`).join('\n') || '(nenhuma)'}\n`,
    `## Novas (${novas.length})\n\nLista completa em series.json. Com uma edição só: ${novas.filter(({ edicoes }) => edicoes === 1).length}. Criadas por decisão do Lucas (conferir o nome):\n\n${
      novas
        .filter(({ motivo }) => motivo.startsWith('decisão'))
        .map(({ nome, nomeImportado, edicoes }) => `- ${nome} (${edicoes}), de "${nomeImportado}"`)
        .join('\n') || '(nenhuma)'
    }\n`,
  ].join('\n')
}

function main() {
  const { editora, argv } = lerEditora(process.argv.slice(2))
  const { pasta } = lerArgumentos(argv, join(homedir(), editora.pasta))
  const { edicoes } = lerJson(join(pasta, 'mapeado.json'))
  const catalogo = lerJson(join(pasta, 'catalogo.json'))
  const arquivoDecisoes = join(pasta, 'decisoes-series.json')
  const decisoes = existsSync(arquivoDecisoes) ? lerJson(arquivoDecisoes) : {}

  const resultado = ligarSeries(edicoes, catalogo, decisoes)
  writeFileSync(join(pasta, 'series.json'), JSON.stringify(resultado, null, 2) + '\n')
  writeFileSync(join(pasta, 'relatorio-series.md'), relatorio(resultado, catalogo, editora))
  const contagem = Object.groupBy(resultado.series, ({ acao }) => acao)
  console.log(
    `${resultado.series.length} séries: ${contagem.existente?.length ?? 0} existentes, ${contagem.nova?.length ?? 0} novas, ${contagem.revisar?.length ?? 0} para revisar`,
  )
  if (resultado.problemas.length) console.log(`${resultado.problemas.length} problemas nas decisões: ver relatorio-series.md`)
  console.log(`Gravado em ${join(pasta, 'series.json')} e ${join(pasta, 'relatorio-series.md')}`)
}

main()
