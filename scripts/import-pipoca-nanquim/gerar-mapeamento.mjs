#!/usr/bin/env node
// Etapa 2 da importação da Pipoca & Nanquim (ver "Importação do catálogo da Pipoca & Nanquim" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-pipoca-nanquim/gerar-mapeamento.mjs [pasta]
//
// Lê <pasta>/produtos.jsonl (padrão: ~/pipoca-nanquim-import), aplica as regras de mapear.mjs e grava em <pasta>:
//   mapeado.json    { edicoes, excluidos, repetidos }: as edições que entrariam no catálogo
//   relatorio.md    contagens, cada série, as edições únicas e o que ficou fora, para o Lucas revisar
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
const marca = ({ ajustado, nomeDaLoja, title }) => (ajustado ? ' ✎' : nomeDaLoja !== title ? ` ← "${nomeDaLoja}"` : '')
const linhaEdicao = (edicao) =>
  `- ${edicao.title} (${edicao.isbn13}) — ${edicao.format}${edicao.colecaoDaLoja ? `, Coleção na loja: ${edicao.colecaoDaLoja}` : ''}${marca(edicao)}`
const secao = (titulo, explicacao, itens, formatar = linhaEdicao) =>
  `## ${titulo} (${itens.length})\n\n${explicacao}\n\n${itens.map(formatar).join('\n') || '(nenhum)'}\n`
const porVolume = (a, b) => Number(a.volume) - Number(b.volume)

function relatorio({ edicoes, excluidos, repetidos }, totalProdutos) {
  const comSerie = edicoes.filter(({ serie }) => serie)
  const series = Object.entries(Object.groupBy(comSerie, ({ serie }) => serie)).sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
  const unicas = edicoes.filter(({ serie }) => !serie).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))

  return [
    `# Importação da Pipoca & Nanquim — mapeamento (etapa 2)\n\nGerado em ${new Date().toISOString().slice(0, 10)} por scripts/import-pipoca-nanquim/gerar-mapeamento.mjs.\n\n✎ = corrigido à mão (AJUSTES em mapear.mjs); ← = nome como está na loja, quando o título mudou.\n`,
    `## Resumo\n\n- Produtos baixados: ${totalProdutos}\n- Ficam fora: ${excluidos.length}\n- ISBN repetido (vale o primeiro): ${repetidos.length}\n- **Edições: ${edicoes.length}**, ${comSerie.length} em ${series.length} séries e ${unicas.length} edições únicas\n- Pré-venda: ${edicoes.filter(({ preVenda }) => preVenda).length}\n`,
    `## Edições por formato\n\nMangá pelo tipo da loja; o resto Encadernado (a P&N não publica formato de banca).\n\n${tabela(contar(edicoes, ({ format }) => format))}\n`,
    `## Séries (${series.length})\n\nA série sai do nome com número ("Shigurui: Frenesi da Morte Vol. 03 (de 10)" → "Shigurui: Frenesi da Morte", volume 3). A "Coleção" da loja aparece ao lado para comparar: às vezes é a linha ("Originais PN") ou a franquia ("Tartarugas Ninja"), e não a história.\n\n${series
      .map(
        ([serie, grupo]) =>
          `### ${serie}\n\n${grupo
            .sort(porVolume)
            .map((edicao) => `- Vol. ${edicao.volume}: ${edicao.title} (${edicao.isbn13})${marca(edicao)}`)
            .join('\n')}\n`,
      )
      .join('\n')}`,
    secao('Edições únicas (sem número no nome)', 'Ficam sem série. Confira as que deveriam estar numa série (Coleção da loja ao lado).', unicas),
    secao('Ficam fora', 'Para conferir que nenhum gibi caiu aqui por engano.', excluidos, ({ nome, isbn, motivo }) => `- ${nome} (${isbn}) — ${motivo}`),
    secao('ISBN repetido', 'Produto ignorado porque outro com o mesmo ISBN veio antes.', repetidos),
  ].join('\n')
}

function main() {
  const { pasta } = lerArgumentos(process.argv.slice(2), join(homedir(), 'pipoca-nanquim-import'))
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
