// Download das páginas de produto de uma loja, comum às importações de catálogo (Panini, Mythos, Pipoca & Nanquim).
// Cada loja dá a URL do sitemap (ou a própria lista de produtos) e as funções puras que leem o sitemap e a página; o laço, o ritmo de
// 1 pedido por segundo, a retentativa e a retomada ficam aqui. Ver "Importação do catálogo da Panini"
// em docs/planos.md.
//
// Grava em <pasta>:
//   sitemap.xml      o sitemap desta execução (com índice, os sitemaps filhos em sequência)
//   produtos.jsonl   uma linha por produto baixado (ou que não existe mais: `status` 404/410)
//   erros.jsonl      falhas de rede ou do servidor, só para consulta: na próxima execução são tentadas de novo
// Pode parar a qualquer momento (Ctrl+C) e rodar de novo: o que já está em produtos.jsonl é pulado.
// Sem dependência: Node 22 (fetch nativo).

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { duracao, lerArgumentos } from '../import-panini/comum.mjs'

const INTERVALO_MS = 1000
const PRAZO_MS = 30_000
// 429 e 5xx: o servidor pediu calma ou está com problema. Espera e tenta de novo algumas vezes.
const ESPERAS_RETENTATIVA_MS = [30_000, 60_000, 120_000]
// Agente genérico, sem identificar o projeto.
const CABECALHOS = { 'User-Agent': 'Mozilla/5.0 (compatible)', 'Accept-Language': 'pt-BR' }

/**
 * O charset do `Content-Type` (`text/html; charset=ISO-8859-1` → `iso-8859-1`), ou `utf-8` sem ele.
 * A loja da Mythos (Tray) responde em ISO-8859-1: lido como UTF-8, "JÚLIA" vira "J�LIA".
 */
export function charsetDe(contentType) {
  const charset = contentType?.match(/charset=["']?([\w-]+)/i)?.[1]?.toLowerCase()
  if (!charset) return 'utf-8'
  try {
    new TextDecoder(charset)
    return charset
  } catch {
    return 'utf-8'
  }
}

/** Os sitemaps filhos de um índice (`<sitemapindex>`), ou `[]` se o XML já é a lista de páginas. */
export function sitemapsDoIndice(xml) {
  if (!/<sitemapindex[\s>]/.test(xml)) return []
  return [...xml.matchAll(/<sitemap>[\s\S]*?<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(([, url]) => url.replace(/&amp;/g, '&'))
}

async function pedir(url) {
  return fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(PRAZO_MS), redirect: 'follow' })
}

async function texto(resposta) {
  return new TextDecoder(charsetDe(resposta.headers.get('content-type'))).decode(await resposta.arrayBuffer())
}

/** Baixa uma página, com retentativa em 429/5xx. Devolve `{ status, html }` ou lança em falha de rede. */
async function baixarPagina(url) {
  for (let tentativa = 0; ; tentativa++) {
    const resposta = await pedir(url)
    const deveEsperar = resposta.status === 429 || resposta.status >= 500
    if (!deveEsperar || tentativa >= ESPERAS_RETENTATIVA_MS.length) {
      return { status: resposta.status, urlFinal: resposta.url, html: resposta.ok ? await texto(resposta) : null }
    }
    const espera = ESPERAS_RETENTATIVA_MS[tentativa]
    console.warn(`  ${resposta.status} em ${url}; esperando ${espera / 1000} s`)
    await resposta.body?.cancel()
    await esperar(espera)
  }
}

async function baixarSitemap(url) {
  const resposta = await pedir(url)
  if (!resposta.ok) throw new Error(`sitemap ${url} respondeu ${resposta.status}`)
  return texto(resposta)
}

/** O sitemap inteiro: se for um índice, baixa cada filho (1 por segundo) e junta. */
async function baixarSitemaps(url) {
  const xml = await baixarSitemap(url)
  const filhos = sitemapsDoIndice(xml)
  if (filhos.length === 0) return [xml]
  const xmls = []
  for (const filho of filhos) {
    await esperar(INTERVALO_MS)
    xmls.push(await baixarSitemap(filho))
  }
  return xmls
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

/** A lista de produtos pelo sitemap, que fica gravado em <pasta>/sitemap.xml. */
async function listarPeloSitemap({ urlSitemap, lerSitemap, pasta }) {
  const xmls = await baixarSitemaps(urlSitemap)
  writeFileSync(join(pasta, 'sitemap.xml'), xmls.join('\n'))
  return xmls.flatMap(lerSitemap)
}

/**
 * Baixa as páginas de produto de uma loja. Com sitemap, `lerSitemap(xml)` devolve `[{ url, ... }]` (o resto
 * vai para a linha do produto, como a `imagemSitemap` da Panini). Loja sem sitemap (Pipoca & Nanquim) passa
 * `listarProdutos({ pasta, baixarPagina, esperar })`, que devolve a mesma lista (ex.: percorrendo as
 * listagens das categorias) no lugar de `urlSitemap` e `lerSitemap`. `extrairProduto(html)` devolve os
 * dados da página.
 */
export async function baixarLoja({ urlSitemap, pastaPadrao, lerSitemap, listarProdutos, extrairProduto, argv = process.argv.slice(2) }) {
  const { pasta, limite } = lerArgumentos(argv, pastaPadrao)
  mkdirSync(pasta, { recursive: true })
  const arquivoProdutos = join(pasta, 'produtos.jsonl')
  const arquivoErros = join(pasta, 'erros.jsonl')

  console.log(`Pasta: ${pasta}`)
  const produtos = listarProdutos
    ? await listarProdutos({ pasta, baixarPagina, esperar: () => esperar(INTERVALO_MS) })
    : await listarPeloSitemap({ urlSitemap, lerSitemap, pasta })
  const feitas = urlsJaBaixadas(arquivoProdutos)
  const pendentes = produtos.filter(({ url }) => !feitas.has(url)).slice(0, limite)
  console.log(`${produtos.length} produtos na loja, ${feitas.size} já baixados, ${pendentes.length} nesta execução`)

  const inicio = Date.now()
  let erros = 0
  for (const [i, { url, ...doSitemap }] of pendentes.entries()) {
    const comeco = Date.now()
    try {
      const { status, urlFinal, html } = await baixarPagina(url)
      if (html !== null) {
        const linha = { url, urlFinal, ...doSitemap, status, baixadoEm: new Date().toISOString(), ...extrairProduto(html) }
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
