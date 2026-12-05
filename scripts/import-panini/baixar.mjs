#!/usr/bin/env node
// Etapa 1 da importação do catálogo da Panini (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   node scripts/import-panini/baixar.mjs [pasta] [--limite N]
//
// Lê o sitemap da loja e baixa cada página de produto, 1 pedido por segundo (~1h30 para ~5.400
// produtos). Salva em <pasta> (padrão: ~/panini-import, fora do repositório):
//   sitemap.xml      o sitemap desta execução
//   produtos.jsonl   uma linha por produto baixado (ou que não existe mais: `status` 404/410)
//   erros.jsonl      falhas de rede ou do servidor, só para consulta: na próxima execução são tentadas de novo
// Pode parar a qualquer momento (Ctrl+C) e rodar de novo: o que já está em produtos.jsonl é pulado.
// `--limite N` baixa só N produtos novos (para testar).
// Sem dependência: Node 22 (fetch nativo).

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { extrairProduto, lerSitemap } from './extrair.mjs'

const SITEMAP_URL = 'https://panini.com.br/sitemap.xml'
const INTERVALO_MS = 1000
const PRAZO_MS = 30_000
// 429 e 5xx: o servidor pediu calma ou está com problema. Espera e tenta de novo algumas vezes.
const ESPERAS_RETENTATIVA_MS = [30_000, 60_000, 120_000]
// Agente genérico, sem identificar o projeto.
const CABECALHOS = { 'User-Agent': 'Mozilla/5.0 (compatible)', 'Accept-Language': 'pt-BR' }

function lerArgumentos(argv) {
  const iLimite = argv.indexOf('--limite')
  const limite = iLimite >= 0 ? Number(argv[iLimite + 1]) : Infinity
  if (iLimite >= 0 && !(limite > 0)) throw new Error('--limite precisa de um número maior que zero')
  const posicionais = argv.filter((_, i) => i !== iLimite && i !== iLimite + 1)
  return { pasta: posicionais[0] ?? join(homedir(), 'panini-import'), limite }
}

function urlsJaBaixadas(arquivo) {
  if (!existsSync(arquivo)) return new Set()
  return new Set(
    readFileSync(arquivo, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((linha) => JSON.parse(linha).url),
  )
}

async function pedir(url) {
  return fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(PRAZO_MS), redirect: 'follow' })
}

/** Baixa uma página, com retentativa em 429/5xx. Devolve `{ status, html }` ou lança em falha de rede. */
async function baixarPagina(url) {
  for (let tentativa = 0; ; tentativa++) {
    const resposta = await pedir(url)
    const deveEsperar = resposta.status === 429 || resposta.status >= 500
    if (!deveEsperar || tentativa >= ESPERAS_RETENTATIVA_MS.length) {
      return { status: resposta.status, urlFinal: resposta.url, html: resposta.ok ? await resposta.text() : null }
    }
    const espera = ESPERAS_RETENTATIVA_MS[tentativa]
    console.warn(`  ${resposta.status} em ${url}; esperando ${espera / 1000} s`)
    await resposta.body?.cancel()
    await esperar(espera)
  }
}

function duracao(ms) {
  const minutos = Math.round(ms / 60_000)
  return minutos < 60 ? `${minutos} min` : `${Math.floor(minutos / 60)} h ${minutos % 60} min`
}

async function main() {
  const { pasta, limite } = lerArgumentos(process.argv.slice(2))
  mkdirSync(pasta, { recursive: true })
  const arquivoProdutos = join(pasta, 'produtos.jsonl')
  const arquivoErros = join(pasta, 'erros.jsonl')

  console.log(`Pasta: ${pasta}`)
  const respostaSitemap = await pedir(SITEMAP_URL)
  if (!respostaSitemap.ok) throw new Error(`sitemap respondeu ${respostaSitemap.status}`)
  const xml = await respostaSitemap.text()
  writeFileSync(join(pasta, 'sitemap.xml'), xml)

  const produtos = lerSitemap(xml)
  const feitas = urlsJaBaixadas(arquivoProdutos)
  const pendentes = produtos.filter(({ url }) => !feitas.has(url)).slice(0, limite)
  console.log(`${produtos.length} produtos no sitemap, ${feitas.size} já baixados, ${pendentes.length} nesta execução`)

  const inicio = Date.now()
  let erros = 0
  for (const [i, { url, imagemSitemap }] of pendentes.entries()) {
    const comeco = Date.now()
    try {
      const { status, urlFinal, html } = await baixarPagina(url)
      if (html !== null) {
        const linha = { url, urlFinal, imagemSitemap, status, baixadoEm: new Date().toISOString(), ...extrairProduto(html) }
        appendFileSync(arquivoProdutos, JSON.stringify(linha) + '\n')
      } else if (status === 404 || status === 410) {
        appendFileSync(arquivoProdutos, JSON.stringify({ url, status, baixadoEm: new Date().toISOString() }) + '\n')
      } else {
        throw new Error(`HTTP ${status}`)
      }
    } catch (erro) {
      erros++
      appendFileSync(arquivoErros, JSON.stringify({ url, erro: String(erro?.message ?? erro), em: new Date().toISOString() }) + '\n')
      console.warn(`  erro em ${url}: ${erro?.message ?? erro}`)
    }

    const feitosAgora = i + 1
    if (feitosAgora % 50 === 0 || feitosAgora === pendentes.length) {
      const porItem = (Date.now() - inicio) / feitosAgora
      const falta = duracao(porItem * (pendentes.length - feitosAgora))
      console.log(`${feitosAgora}/${pendentes.length} (${erros} erros), falta ~${falta}`)
    }
    await esperar(Math.max(0, INTERVALO_MS - (Date.now() - comeco)))
  }

  console.log(`Fim em ${duracao(Date.now() - inicio)}. ${erros} erros${erros ? ': rode de novo para tentar outra vez' : ''}.`)
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
