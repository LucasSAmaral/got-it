#!/usr/bin/env node
// Etapa 2 da importação da Mythos (ver "Importação do catálogo da Mythos" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-mythos/gerar-mapeamento.mjs [pasta]
//
// Lê <pasta>/produtos.jsonl (padrão: ~/mythos-import), aplica as regras de mapear.mjs e grava em <pasta>:
//   mapeado.json    { edicoes, excluidos, repetidos, unificadas }: as edições que entrariam no catálogo
//   relatorio.md    contagens, o formato de cada série e o que merece um olho
// Não usa rede nem o banco: ligar às séries existentes e achar conflitos são as etapas 3 e 4 (scripts da Panini).

import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lerArgumentos } from '../import-panini/comum.mjs'
import { mapearProdutos } from './mapear.mjs'

const contar = (itens, chave) =>
  Object.entries(Object.groupBy(itens, (item) => String(chave(item) ?? '(vazio)')))
    .map(([valor, grupo]) => [valor, grupo.length])
    .sort((a, b) => b[1] - a[1])

const tabela = (linhas) => linhas.map(([valor, n]) => `- ${valor}: ${n}`).join('\n')
const linhaEdicao = ({ title, isbn13, volume, serie, format, paginas }) =>
  `- ${title} (${isbn13}) — série: ${serie ?? '—'}, volume: ${volume ?? '—'}, formato: ${format ?? '—'}, páginas: ${paginas ?? '—'}`
const secao = (titulo, explicacao, itens, formatar = linhaEdicao) =>
  `## ${titulo} (${itens.length})\n\n${explicacao}\n\n${itens.map(formatar).join('\n') || '(nenhum)'}\n`

/** Uma linha por série: quantas edições, faixa de páginas, capa e o formato que a regra deu. */
function linhaSerie([serie, grupo]) {
  const paginas = grupo.map(({ paginas }) => paginas).filter(Boolean)
  const faixa = paginas.length ? `${Math.min(...paginas)}–${Math.max(...paginas)} pág.` : 'sem páginas'
  const capas = [...new Set(grupo.map(({ capa }) => capa).filter(Boolean))].join('/') || '—'
  const formatos = contar(grupo, ({ format }) => format)
    .map(([formato, n]) => (n === grupo.length ? formato : `${formato} ${n}`))
    .join(', ')
  return `| ${serie} | ${grupo.length} | ${faixa} | ${capas} | ${formatos} |`
}

function relatorio({ edicoes, excluidos, repetidos, unificadas }, totalProdutos) {
  const comSerie = edicoes.filter(({ serie }) => serie)
  const series = Object.groupBy(comSerie, ({ serie }) => serie)
  const mesmoNumero = Object.values(Object.groupBy(comSerie, ({ serie, volume }) => `${serie.toLowerCase()}|${volume}`))
    .filter((grupo) => grupo.length > 1)
    .flat()
  const serieComOutra = (nome) => Object.keys(series).filter((outra) => outra !== nome && outra.startsWith(nome + ' '))

  return [
    `# Importação da Mythos — mapeamento (etapa 2)\n\nGerado em ${new Date().toISOString().slice(0, 10)} por scripts/import-mythos/gerar-mapeamento.mjs.\n`,
    `## Resumo\n\n- Produtos baixados: ${totalProdutos}\n- Ficam fora: ${excluidos.length}\n- ISBN repetido (vale o primeiro): ${repetidos.length}\n- **Edições: ${edicoes.length}**, ${comSerie.length} em ${Object.keys(series).length} séries e ${edicoes.length - comSerie.length} edições únicas (sem número no nome)\n- Pré-venda: ${edicoes.filter(({ preVenda }) => preVenda).length}\n`,
    `## Ficam fora, por motivo\n\n${tabela(contar(excluidos, ({ motivo }) => motivo))}\n`,
    `## Edições por formato\n\n${tabela(contar(edicoes, ({ format }) => format))}\n`,
    `## Formato por série (${Object.keys(series).length})\n\nA regra (\`formatoDe\` em mapear.mjs): categoria Mangá → Mangá; capa dura ou "Omnibus" → Encadernado; "Nº" no nome → Banca; até 164 páginas → Banca; acima → Encadernado.\n\n| Série | Edições | Páginas | Capa | Formato |\n|---|---|---|---|---|\n${Object.entries(series)
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(linhaSerie)
      .join('\n')}\n`,
    secao(
      'Séries que podem ser a mesma história',
      'Uma série cujo nome começa com o de outra ("Júlia" e "Júlia Nova Série"). Por padrão ficam separadas, como a loja numera.',
      Object.keys(series).filter((nome) => serieComOutra(nome).length),
      (nome) => `- ${nome} → ${serieComOutra(nome).join(' | ')}`,
    ),
    secao('Grafias unificadas', 'Mesma série com e sem acento: vale a com acento.', unificadas, ([de, para]) => `- ${de} → ${para}`),
    secao(
      'Ficam fora, exceto "sem ISBN" e código interno',
      'Para conferir que nenhum gibi caiu aqui por engano.',
      excluidos.filter(({ motivo }) => !/^(sem ISBN|código interno)/.test(motivo)),
      ({ nome, isbn, motivo }) => `- ${nome} (${isbn}) — ${motivo}`,
    ),
    secao('Mesma série e mesmo número em mais de uma edição', 'Reedição ou capa diferente. Todas entram (cada uma tem ISBN próprio).', mesmoNumero),
    secao('Edições únicas (sem número no nome)', 'Ficam sem série.', edicoes.filter(({ serie }) => !serie)),
    secao('Sem formato', 'A loja não informa páginas.', edicoes.filter(({ format }) => !format)),
    secao('ISBN repetido', 'Produto ignorado porque outro com o mesmo ISBN veio antes.', repetidos),
  ].join('\n')
}

function main() {
  const { pasta } = lerArgumentos(process.argv.slice(2), join(homedir(), 'mythos-import'))
  const produtos = readFileSync(join(pasta, 'produtos.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((linha) => JSON.parse(linha))
  const resultado = mapearProdutos(produtos)
  writeFileSync(join(pasta, 'mapeado.json'), JSON.stringify(resultado, null, 2) + '\n')
  writeFileSync(join(pasta, 'relatorio.md'), relatorio(resultado, produtos.length))
  console.log(`${resultado.edicoes.length} edições, ${resultado.excluidos.length} excluídos, ${resultado.repetidos.length} repetidos`)
  console.log(`Gravado em ${join(pasta, 'mapeado.json')} e ${join(pasta, 'relatorio.md')}`)
}

main()
