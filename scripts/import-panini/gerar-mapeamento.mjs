#!/usr/bin/env node
// Etapa 2 da importação do catálogo da Panini (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-panini/gerar-mapeamento.mjs [pasta]
//
// Lê <pasta>/produtos.jsonl (padrão: ~/panini-import), aplica as regras de mapear.mjs e grava em <pasta>:
//   mapeado.json    { edicoes, excluidos, repetidos }: as edições que entrariam no catálogo, revisável
//   relatorio.md    contagens e o que merece um olho (casos suspeitos listados por inteiro)
// Não usa rede nem o banco: ligar às séries existentes e achar conflitos com o catálogo são as etapas 3 e 4.

import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lerArgumentos } from './comum.mjs'
import { mapearProdutos } from './mapear.mjs'

const contar = (itens, chave) =>
  Object.entries(Object.groupBy(itens, (item) => String(chave(item) ?? '(vazio)')))
    .map(([valor, grupo]) => [valor, grupo.length])
    .sort((a, b) => b[1] - a[1])

const tabela = (linhas) => linhas.map(([valor, n]) => `- ${valor}: ${n}`).join('\n')
const linhaEdicao = ({ title, isbn13, volume, serie, format }) =>
  `- ${title} (${isbn13}) — série: ${serie ?? '—'}, volume: ${volume ?? '—'}, formato: ${format ?? '—'}`
const secao = (titulo, explicacao, itens, formatar = linhaEdicao) =>
  `## ${titulo} (${itens.length})\n\n${explicacao}\n\n${itens.map(formatar).join('\n') || '(nenhum)'}\n`

function relatorio({ edicoes, excluidos, repetidos }, totalProdutos) {
  const comSerie = edicoes.filter(({ serie }) => serie)
  const series = Object.groupBy(comSerie, ({ serie }) => serie.toLowerCase())
  // Nome que só muda em caixa, acento ou pontuação ("Unital Ring" e "Unital RIng"): provavelmente a mesma série.
  const normalizar = (texto) => texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
  const quaseIguais = Object.values(Object.groupBy(Object.values(series).map((grupo) => grupo[0].serie), normalizar)).filter(
    (nomes) => nomes.length > 1,
  )
  const mesmoNumero = Object.values(Object.groupBy(comSerie, ({ serie, volume }) => `${serie.toLowerCase()}|${volume}`))
    .filter((grupo) => grupo.length > 1 && grupo.filter(({ variante }) => !variante).length > 1)
    .flat()

  return [
    `# Importação da Panini — mapeamento (etapa 2)\n\nGerado em ${new Date().toISOString().slice(0, 10)} por scripts/import-panini/gerar-mapeamento.mjs.\n`,
    `## Resumo\n\n- Produtos baixados: ${totalProdutos}\n- Ficam fora: ${excluidos.length}\n- ISBN repetido (vale o primeiro): ${repetidos.length}\n- **Edições: ${edicoes.length}**, ${comSerie.length} em ${Object.keys(series).length} séries e ${edicoes.length - comSerie.length} edições únicas (sem número no nome)\n`,
    `## Ficam fora, por motivo\n\n${tabela(contar(excluidos, ({ motivo }) => motivo))}\n`,
    `## Edições por marca\n\n${tabela(contar(edicoes, ({ marca }) => marca))}\n`,
    `## Edições por formato\n\n${tabela(contar(edicoes, ({ format }) => format))}\n`,
    secao(
      'Excluídos que não são "sem ISBN"',
      'Para conferir que nenhum gibi caiu aqui por engano.',
      excluidos.filter(({ motivo }) => motivo !== 'sem ISBN válido'),
      ({ nome, motivo }) => `- ${nome} — ${motivo}`,
    ),
    secao(
      'Volume acima de 150',
      'Pode ser o número de verdade (Superman 150) ou um número que faz parte do nome.',
      edicoes.filter(({ volume }) => Number(volume) > 150),
    ),
    secao(
      'Nome com dois números depois de "Vol."',
      'Em "Coleção Vol. 31 - X-Men 8" o volume é o do herói (8) e a posição na série é a da linha (31), como em "Vol. 1/57" (decidido pelo Lucas em 2026-12-05). "Parte 2", subtítulo depois de ":" e número entre parênteses não contam: aí o volume é o da linha. Conferir os dois casos abaixo.',
      edicoes.filter(({ title }) => /\bVol\.?\s*\d+\s*[-–]\s*\D+\d+/i.test(title)),
    ),
    secao(
      'Séries com nome quase igual',
      'Só mudam caixa, acento ou pontuação: provavelmente a mesma série escrita de dois jeitos pela loja.',
      quaseIguais,
      (nomes) => `- ${nomes.join(' | ')}`,
    ),
    secao(
      'Mesma série e mesmo número em mais de uma edição',
      'Capa dura e capa cartão, reedição, variante sem "Capa Variante" no nome ou outra temporada ("A Saga da Liga da Justiça 01/17" e "01/24": o segundo número, que vai para a posição na série, é que ordena). Todas entram (cada uma tem ISBN próprio).',
      mesmoNumero,
    ),
    secao('Sem formato', 'A loja não informa páginas nem encadernação.', edicoes.filter(({ format }) => !format)),
    secao('ISBN repetido', 'Produto ignorado porque outro com o mesmo ISBN veio antes.', repetidos),
  ].join('\n')
}

function main() {
  const { pasta } = lerArgumentos(process.argv.slice(2), join(homedir(), 'panini-import'))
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
