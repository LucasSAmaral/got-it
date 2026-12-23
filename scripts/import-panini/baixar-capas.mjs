#!/usr/bin/env node
// Etapa 5 da importação do catálogo da Panini, parte local (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   .claude/skills/testar-local/pw.sh --experimental-strip-types --no-warnings=ExperimentalWarning \
//     scripts/import-panini/baixar-capas.mjs [pasta] [--limite N] [--editora mythos]
//
// Lê <pasta>/produtos.jsonl (gerado por baixar.mjs; padrão: ~/panini-import; ~/mythos-import com --editora mythos), baixa a capa de cada
// produto com ISBN válido, 1 pedido por segundo (~1h15 para ~4.500 capas), e a reduz com as regras do
// app (`fitWithin` e `COVER_QUALITY` de src/lib/image.ts), mas com lado maior de 600 px, no Chromium do Playwright,
// o mesmo canvas que o app usa no navegador, sem biblioteca de imagem. Grava em <pasta>:
//   capas/<isbn13>.jpg   a capa reduzida, pronta para o bucket
//   capas.jsonl          uma linha por capa pronta (tamanho antes e depois, dimensões)
//   capas-erros.jsonl    falhas, só para consulta: na próxima execução são tentadas de novo
// Não envia nada ao Supabase: o envio é outro passo, depois de decidir o que entra no catálogo.
// Pode parar a qualquer momento (Ctrl+C) e rodar de novo: o que já está em capas.jsonl é pulado.
// `--limite N` baixa só N capas novas (para testar).
// pw.sh carrega o Playwright do cache do npx, sem dependência no package.json; a flag de tipos deixa
// o Node importar os .ts do app.

import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { COVER_QUALITY, fitWithin } from '../../src/lib/image.ts'
import { areaSemMoldura, selecionarCapas } from './capas.mjs'
import { lerEditora } from '../importacao/editoras.mjs'
import { duracao, lerArgumentos } from './comum.mjs'

const INTERVALO_MS = 1000
const PRAZO_MS = 30_000
const ESPERAS_RETENTATIVA_MS = [30_000, 60_000, 120_000]
const CABECALHOS = { 'User-Agent': 'Mozilla/5.0 (compatible)' }
// Mesmo limite do bucket (migração cover_limits): capa maior que isso seria recusada no envio.
const LIMITE_BUCKET_BYTES = 1024 * 1024
// Menor que o COVER_MAX_SIDE (800) das capas enviadas no app, para caber no teto de 500 MB do bucket:
// medido em 2026-12-05, 600 px dá ~63 KB por capa (~270 MB para 4.419) contra ~102 KB em 800 px. A maior
// exibição é a LargeCover, com até 280 px de largura, e o bucket já tem capas de 408 px que ficam boas ali.
const LADO_MAIOR = 600

function lerJsonl(arquivo) {
  if (!existsSync(arquivo)) return []
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((linha) => JSON.parse(linha))
}

/** Baixa a imagem, com retentativa em 429/5xx. Devolve os bytes ou lança. */
async function baixarImagem(url) {
  for (let tentativa = 0; ; tentativa++) {
    const resposta = await fetch(url, { headers: CABECALHOS, signal: AbortSignal.timeout(PRAZO_MS) })
    if (resposta.ok) return Buffer.from(await resposta.arrayBuffer())
    await resposta.body?.cancel()
    const deveEsperar = resposta.status === 429 || resposta.status >= 500
    if (!deveEsperar || tentativa >= ESPERAS_RETENTATIVA_MS.length) throw new Error(`HTTP ${resposta.status}`)
    const espera = ESPERAS_RETENTATIVA_MS[tentativa]
    console.warn(`  ${resposta.status} em ${url}; esperando ${espera / 1000} s`)
    await esperar(espera)
  }
}

/**
 * Reduz a imagem como `shrinkCover` (src/lib/image.ts): fundo branco (JPEG não tem transparência),
 * suavização alta e JPEG na qualidade do app. Em duas idas à página porque o tamanho final vem do
 * `fitWithin` do app, que roda aqui no Node. Com `recortar` (editora com `recortarMoldura`, a JBC), tira
 * antes a moldura de cor lisa em volta da capa (`areaSemMoldura` de capas.mjs, rodando no Chromium).
 */
async function reduzir(pagina, bytes, recortar) {
  const { largura, altura, recorte } = await pagina.evaluate(
    async ({ base64, recortar, fonteDaArea }) => {
      const resposta = await fetch(`data:application/octet-stream;base64,${base64}`)
      window.capa = await createImageBitmap(await resposta.blob())
      const { width, height } = window.capa
      window.area = { x: 0, y: 0, largura: width, altura: height }
      if (recortar) {
        const canvas = new OffscreenCanvas(width, height)
        const contexto = canvas.getContext('2d')
        contexto.drawImage(window.capa, 0, 0)
        const area = new Function(`return ${fonteDaArea}`)()(contexto.getImageData(0, 0, width, height).data, width, height)
        if (area) window.area = area
      }
      return { largura: window.area.largura, altura: window.area.altura, recorte: window.area.largura !== width || window.area.altura !== height }
    },
    { base64: bytes.toString('base64'), recortar, fonteDaArea: areaSemMoldura.toString() },
  )

  const { width, height } = fitWithin(largura, altura, LADO_MAIOR)
  const base64 = await pagina.evaluate(
    async ({ width, height, qualidade }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const contexto = canvas.getContext('2d')
      contexto.fillStyle = '#fff'
      contexto.fillRect(0, 0, width, height)
      contexto.imageSmoothingQuality = 'high'
      const { x, y, largura, altura } = window.area
      contexto.drawImage(window.capa, x, y, largura, altura, 0, 0, width, height)
      window.capa.close()
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', qualidade))
      const dados = new Uint8Array(await blob.arrayBuffer())
      return btoa(Array.from(dados, (byte) => String.fromCharCode(byte)).join(''))
    },
    { width, height, qualidade: COVER_QUALITY },
  )
  return { jpeg: Buffer.from(base64, 'base64'), largura: width, altura: height, recorte }
}

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

async function main() {
  if (!process.env.PLAYWRIGHT_DIR) throw new Error('Rode pelo .claude/skills/testar-local/pw.sh (ver o começo do arquivo)')
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_DIR)
  const { editora, argv } = lerEditora(process.argv.slice(2))
  const { pasta, limite } = lerArgumentos(argv, join(homedir(), editora.pasta))
  const pastaCapas = join(pasta, 'capas')
  mkdirSync(pastaCapas, { recursive: true })
  const arquivoCapas = join(pasta, 'capas.jsonl')
  const arquivoErros = join(pasta, 'capas-erros.jsonl')

  const todas = selecionarCapas(lerJsonl(join(pasta, 'produtos.jsonl')))
  const prontas = lerJsonl(arquivoCapas)
  const feitas = new Set(prontas.filter(({ isbn13 }) => existsSync(join(pastaCapas, `${isbn13}.jpg`))).map(({ isbn13 }) => isbn13))
  const pendentes = todas.filter(({ isbn13 }) => !feitas.has(isbn13)).slice(0, limite)
  console.log(`Pasta: ${pasta}`)
  console.log(`${todas.length} capas com ISBN válido, ${feitas.size} já prontas, ${pendentes.length} nesta execução`)

  const navegador = await chromium.launch()
  const pagina = await navegador.newPage()
  const inicio = Date.now()
  let erros = 0
  let bytesAgora = 0
  try {
    for (const [i, { isbn13, imagem, url }] of pendentes.entries()) {
      const comeco = Date.now()
      try {
        const original = await baixarImagem(imagem)
        const { jpeg, largura, altura, recorte } = await reduzir(pagina, original, Boolean(editora.recortarMoldura))
        if (jpeg.length > LIMITE_BUCKET_BYTES) throw new Error(`capa reduzida com ${mb(jpeg.length)}, acima do limite do bucket`)
        // Grava em arquivo temporário e renomeia: um desligamento no meio não deixa capa pela metade.
        const destino = join(pastaCapas, `${isbn13}.jpg`)
        writeFileSync(`${destino}.tmp`, jpeg)
        renameSync(`${destino}.tmp`, destino)
        const linha = { isbn13, url, imagem, bytesOriginal: original.length, bytes: jpeg.length, largura, altura, recorte, em: new Date().toISOString() }
        appendFileSync(arquivoCapas, JSON.stringify(linha) + '\n')
        bytesAgora += jpeg.length
      } catch (erro) {
        erros++
        appendFileSync(arquivoErros, JSON.stringify({ isbn13, imagem, erro: String(erro?.message ?? erro), em: new Date().toISOString() }) + '\n')
        console.warn(`  erro em ${isbn13} (${imagem}): ${erro?.message ?? erro}`)
      }

      const feitosAgora = i + 1
      if (feitosAgora % 50 === 0 || feitosAgora === pendentes.length) {
        const porItem = (Date.now() - inicio) / feitosAgora
        const falta = duracao(porItem * (pendentes.length - feitosAgora))
        console.log(`${feitosAgora}/${pendentes.length} (${erros} erros, ${mb(bytesAgora)}), falta ~${falta}`)
      }
      await esperar(Math.max(0, INTERVALO_MS - (Date.now() - comeco)))
    }
  } finally {
    await navegador.close()
  }

  const total = lerJsonl(arquivoCapas).reduce((soma, { bytes }) => soma + bytes, 0)
  console.log(`Fim em ${duracao(Date.now() - inicio)}. ${erros} erros${erros ? ': rode de novo para tentar outra vez' : ''}.`)
  console.log(`Capas prontas: ${mb(total)} no total (o teto do bucket inteiro é 500 MB).`)
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
