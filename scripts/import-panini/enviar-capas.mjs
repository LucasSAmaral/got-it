#!/usr/bin/env node
// Etapa 5 da importação do catálogo da Panini, envio (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-panini/enviar-capas.mjs [pasta] [--editora mythos]
//
// Lê de <pasta> (padrão: ~/panini-import; ~/mythos-import com --editora mythos) o importar.json (gerar-importacao.mjs) e as capas de capas/
// (baixar-capas.mjs). Pede e-mail e senha do admin, soma o que já ocupa o Storage (buckets covers e
// covers-pending), mostra quanto vai enviar e só começa depois de um "s". Não envia nada se o total passar do
// teto de 500 MB. Cada capa vai para covers/<editora>/<isbn13>.jpg (covers/panini/, covers/mythos/), sem sobrescrever; o que subiu fica anotado em
// envios.jsonl, com a URL pública que a etapa 6 grava na edição. Pode parar e rodar de novo: o anotado é pulado.
// Não cria nem altera edição: só arquivos no bucket.
// Teste sem produção: `--storage <url do Storage falso> --token <qualquer> --sim` (responde "s" sozinho).

import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lerEditora } from '../importacao/editoras.mjs'
import { duracao, lerArgumentos } from './comum.mjs'
import { cabeNoTeto, caminhoNoBucket, planejarEnvio, TETO_BYTES } from './envio.mjs'
import { entrarPerguntando, enviarJpeg, lerEnv, listarArquivos, perguntar, renovar } from './supabase.mjs'

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`
// Renova a sessão quando faltar menos que isso para vencer (o token do Supabase vale ~1 h).
const MARGEM_RENOVACAO_MS = 5 * 60_000

function opcao(argv, nome) {
  const i = argv.indexOf(nome)
  return i >= 0 ? argv[i + 1] : undefined
}

function lerJsonl(arquivo) {
  if (!existsSync(arquivo)) return []
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((linha) => JSON.parse(linha))
}

async function main() {
  const { editora, argv } = lerEditora(process.argv.slice(2))
  const storageLocal = opcao(argv, '--storage')
  const tokenLocal = opcao(argv, '--token')
  const responderSim = argv.includes('--sim')
  const posicionais = argv.filter((valor, i) => !valor.startsWith('--') && !['--storage', '--token'].includes(argv[i - 1]))
  const { pasta } = lerArgumentos(posicionais, join(homedir(), editora.pasta))

  const importar = JSON.parse(readFileSync(join(pasta, 'importar.json'), 'utf8'))
  const arquivoEnvios = join(pasta, 'envios.jsonl')
  const arquivoErros = join(pasta, 'envios-erros.jsonl')
  const pastaCapas = join(pasta, 'capas')
  const tamanhosLocais = new Map(
    readdirSync(pastaCapas)
      .filter((nome) => /^\d{13}\.jpg$/.test(nome))
      .map((nome) => [nome.slice(0, 13), statSync(join(pastaCapas, nome)).size]),
  )
  const enviados = new Set(lerJsonl(arquivoEnvios).map(({ isbn13 }) => isbn13))
  const plano = planejarEnvio(importar, enviados, tamanhosLocais)

  const env = lerEnv(new URL('../../.env', import.meta.url))
  const sessao = storageLocal ? { token: tokenLocal, renovacao: null, expiraEm: Infinity } : await entrarPerguntando(env)
  const acesso = () => ({ storage: storageLocal ?? `${env.url}/storage/v1`, chaveAnonima: env.chaveAnonima, token: sessao.token })

  const noStorage = [...(await listarArquivos(acesso(), 'covers')), ...(await listarArquivos(acesso(), 'covers-pending'))]
  const bytesNoStorage = noStorage.reduce((soma, { bytes }) => soma + bytes, 0)
  const bytesAEnviar = plano.aEnviar.reduce((soma, { bytes }) => soma + bytes, 0)
  const teto = cabeNoTeto(bytesNoStorage, bytesAEnviar)

  console.log(`Já enviadas antes: ${plano.jaEnviados}`)
  console.log(`A enviar agora: ${plano.aEnviar.length} capas, ${mb(bytesAEnviar)}`)
  console.log(`Sem capa baixada (entram sem capa): ${plano.semCapaLocal.length}`)
  console.log(`Storage hoje: ${noStorage.length} arquivos, ${mb(bytesNoStorage)}. Depois: ${mb(teto.total)} de ${mb(TETO_BYTES)}`)
  if (!teto.cabe) {
    console.error(`Passa do teto em ${mb(-teto.sobra)}. Nada foi enviado.`)
    process.exit(1)
  }
  if (plano.aEnviar.length === 0) return console.log('Nada a enviar.')
  const resposta = responderSim ? 's' : await perguntar(`Enviar ${plano.aEnviar.length} capas para o bucket covers de produção? [s/N] `)
  if (resposta.toLowerCase() !== 's') return console.log('Cancelado. Nada foi enviado.')

  const inicio = Date.now()
  let erros = 0
  for (const [i, { isbn13, bytes }] of plano.aEnviar.entries()) {
    if (sessao.renovacao && sessao.expiraEm - Date.now() < MARGEM_RENOVACAO_MS) {
      Object.assign(sessao, await renovar(env, sessao.renovacao))
    }
    const caminho = caminhoNoBucket(editora.pastaNoBucket, isbn13)
    try {
      const resultado = await enviarJpeg(acesso(), 'covers', caminho, readFileSync(join(pastaCapas, `${isbn13}.jpg`)))
      const url = `${env.url}/storage/v1/object/public/covers/${caminho}`
      appendFileSync(arquivoEnvios, JSON.stringify({ isbn13, caminho, url, bytes, resultado, em: new Date().toISOString() }) + '\n')
    } catch (erro) {
      erros++
      appendFileSync(arquivoErros, JSON.stringify({ isbn13, caminho, erro: String(erro?.message ?? erro), em: new Date().toISOString() }) + '\n')
      console.warn(`  erro em ${isbn13}: ${erro?.message ?? erro}`)
    }
    const feitos = i + 1
    if (feitos % 100 === 0 || feitos === plano.aEnviar.length) {
      const falta = duracao(((Date.now() - inicio) / feitos) * (plano.aEnviar.length - feitos))
      console.log(`${feitos}/${plano.aEnviar.length} (${erros} erros), falta ~${falta}`)
    }
  }
  console.log(`Fim em ${duracao(Date.now() - inicio)}. ${erros} erros${erros ? ': rode de novo para tentar outra vez' : ''}.`)
}

main().catch((erro) => {
  console.error(erro.message ?? erro)
  process.exit(1)
})
