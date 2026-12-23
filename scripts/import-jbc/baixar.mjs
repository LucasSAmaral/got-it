#!/usr/bin/env node
// Etapa 1 da importação do catálogo da JBC (ver "Importação do catálogo da JBC" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-jbc/baixar.mjs [pasta]
//
// A loja da JBC é a da Companhia das Letras (VTEX), que tem API de catálogo: em vez de baixar uma página por
// produto, pede 50 produtos da marca JBC por vez, 1 pedido por segundo (~1 min para ~1.650), e grava em
// <pasta> (padrão: ~/jbc-import, fora do repositório) um produtos.jsonl novo, no formato de extrair.mjs.
// Rodar de novo refaz o arquivo inteiro (é rápido).

import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { lerArgumentos } from '../import-panini/comum.mjs'
import { extrairProduto } from './extrair.mjs'

const API = 'https://www.companhiadasletras.com.br/api/catalog_system/pub/products/search/JBC'
const POR_PEDIDO = 50
// A VTEX não devolve além do item 2.500 nessa busca: se a JBC passar disso, será preciso dividir por categoria.
const LIMITE_VTEX = 2500
const CABECALHOS = { 'User-Agent': 'Mozilla/5.0 (compatible)', Accept: 'application/json' }

async function pedir(de, ate) {
  const url = `${API}?map=b&_from=${de}&_to=${ate}&O=OrderByReleaseDateDESC`
  const resposta = await fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(30_000) })
  if (!resposta.ok && resposta.status !== 206) throw new Error(`${url} respondeu ${resposta.status}`)
  // "resources: 0-49/1642": o total vem no cabeçalho.
  const total = Number(resposta.headers.get('resources')?.split('/')[1]) || null
  return { produtos: await resposta.json(), total }
}

async function main() {
  const { pasta } = lerArgumentos(process.argv.slice(2), join(homedir(), 'jbc-import'))
  mkdirSync(pasta, { recursive: true })
  const linhas = []
  let total = Infinity
  for (let de = 0; de < Math.min(total, LIMITE_VTEX); de += POR_PEDIDO) {
    const resposta = await pedir(de, de + POR_PEDIDO - 1)
    total = resposta.total ?? total
    linhas.push(...resposta.produtos.map(extrairProduto))
    if (resposta.produtos.length < POR_PEDIDO) break
    await esperar(1000)
  }
  if (total > LIMITE_VTEX) console.warn(`A loja diz ${total} produtos, acima do limite de ${LIMITE_VTEX} da busca: faltam alguns.`)
  writeFileSync(join(pasta, 'produtos.jsonl'), linhas.map((linha) => JSON.stringify(linha)).join('\n') + '\n')
  console.log(`${linhas.length} produtos (a loja diz ${total}) em ${join(pasta, 'produtos.jsonl')}`)
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
