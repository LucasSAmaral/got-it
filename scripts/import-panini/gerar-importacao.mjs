#!/usr/bin/env node
// Etapa 4 da importação do catálogo da Panini (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-panini/gerar-importacao.mjs [pasta] [--editora mythos]
//
// Lê de <pasta> (padrão: ~/panini-import; ~/mythos-import com --editora mythos) mapeado.json, series.json, catalogo.json e, se existir,
// decisoes-conflitos.json (`{ "isbn13": "importar" }` para a edição em conflito que deve entrar mesmo assim).
// Grava importar.json (o que a etapa 6 transforma em SQL) e relatorio-conflitos.md. Sem rede.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lerEditora } from '../importacao/editoras.mjs'
import { lerArgumentos } from './comum.mjs'
import { montarImportacao } from './conflitos.mjs'

const lerJson = (arquivo) => JSON.parse(readFileSync(arquivo, 'utf8'))

function relatorio(importacao, pastaCapas, editora) {
  const { seriesNovas, edicoes, capasParaExistentes, conflitos, jaExistem, problemas } = importacao
  const semCapa = edicoes.filter(({ isbn13 }) => !existsSync(join(pastaCapas, `${isbn13}.jpg`)))
  const naSerieExistente = edicoes.filter(({ serie }) => serie?.id).length
  const naSerieNova = edicoes.filter(({ serie }) => serie?.nova).length
  const descreve = ({ title, isbn13, volume, series_position }) =>
    `${title} (${isbn13}, volume ${volume ?? '—'}, posição ${series_position ?? '—'})`

  return [
    `# Importação da ${editora.nome} — conflitos e o que entra (etapa 4)\n`,
    `## Resumo\n\n- **Edições a criar: ${edicoes.length}** (${naSerieExistente} em séries existentes, ${naSerieNova} em ${seriesNovas.length} séries novas, ${edicoes.length - naSerieExistente - naSerieNova} edições únicas)\n- Já no catálogo pelo ISBN (ficam como estão): ${jaExistem.length}, das quais ${capasParaExistentes.length} sem capa ganham a da loja\n- Conflitos: ${conflitos.length} (${conflitos.filter(({ decisao }) => decisao === 'importar').length} entram por decisão)\n- Edições a criar ainda sem capa baixada: ${semCapa.length}\n`,
    problemas.length ? `## Problemas\n\n${problemas.map((texto) => `- ${texto}`).join('\n')}\n` : '',
    `## Conflitos (${conflitos.length})\n\nMesma série e mesma posição de uma edição do catálogo, com outro ISBN. Ficam fora, a menos que decisoes-conflitos.json diga \`{ "isbn13": "importar" }\` (quando são edições diferentes de verdade, como reedição ou capa dura e cartão).\n\n${
      conflitos
        .map(
          ({ importado, doCatalogo, decisao }) =>
            `- **${decisao}** — loja: ${descreve(importado)}\n${doCatalogo.map((edicao) => `  - catálogo: ${descreve(edicao)}`).join('\n')}`,
        )
        .join('\n') || '(nenhum)'
    }\n`,
    `## Ganham capa (${capasParaExistentes.length})\n\n${capasParaExistentes.map(({ title, isbn13 }) => `- ${title} (${isbn13})`).join('\n') || '(nenhuma)'}\n`,
  ].join('\n')
}

function main() {
  const { editora, argv } = lerEditora(process.argv.slice(2))
  const { pasta } = lerArgumentos(argv, join(homedir(), editora.pasta))
  const { edicoes } = lerJson(join(pasta, 'mapeado.json'))
  const series = lerJson(join(pasta, 'series.json'))
  const catalogo = lerJson(join(pasta, 'catalogo.json'))
  const arquivoDecisoes = join(pasta, 'decisoes-conflitos.json')
  const decisoes = existsSync(arquivoDecisoes) ? lerJson(arquivoDecisoes) : {}

  const importacao = montarImportacao(edicoes, series, catalogo, decisoes)
  writeFileSync(join(pasta, 'importar.json'), JSON.stringify({ catalogoBaixadoEm: catalogo.baixadoEm, ...importacao }, null, 2) + '\n')
  writeFileSync(join(pasta, 'relatorio-conflitos.md'), relatorio(importacao, join(pasta, 'capas'), editora))
  console.log(
    `${importacao.edicoes.length} edições a criar, ${importacao.seriesNovas.length} séries novas, ${importacao.conflitos.length} conflitos, ${importacao.capasParaExistentes.length} capas para edições existentes`,
  )
  if (importacao.problemas.length) console.log(`${importacao.problemas.length} problemas: ver relatorio-conflitos.md`)
  console.log(`Gravado em ${join(pasta, 'importar.json')} e ${join(pasta, 'relatorio-conflitos.md')}`)
}

main()
