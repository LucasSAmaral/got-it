// Acesso ao Supabase dos scripts da importação, com a sessão do admin (o Lucas digita a senha na hora;
// nada de chave `service_role` em arquivo). Sem dependência: fetch nativo, como o app faria pela API.

import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

/** `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` do `.env` do projeto (as mesmas que vão no bundle do app). */
export function lerEnv(arquivo) {
  const valores = Object.fromEntries(
    readFileSync(arquivo, 'utf8')
      .split('\n')
      .map((linha) => linha.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/))
      .filter(Boolean)
      .map(([, chave, valor]) => [chave, valor.replace(/^["']|["']$/g, '')]),
  )
  const url = valores.VITE_SUPABASE_URL
  const chaveAnonima = valores.VITE_SUPABASE_ANON_KEY
  if (!url || !chaveAnonima) throw new Error(`${arquivo} sem VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY`)
  return { url, chaveAnonima }
}

/** Pergunta no terminal. Com `oculto`, não mostra o que se digita (senha). */
export function perguntar(texto, { oculto = false } = {}) {
  const leitor = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
  if (oculto) {
    // O readline ecoa cada tecla pela saída; troca o eco por nada enquanto a senha é digitada.
    leitor._writeToOutput = (trecho) => {
      if (trecho.includes(texto)) process.stdout.write(trecho)
    }
  }
  return new Promise((resolve) =>
    leitor.question(texto, (resposta) => {
      if (oculto) process.stdout.write('\n')
      leitor.close()
      resolve(resposta.trim())
    }),
  )
}

async function pedirSessao({ url, chaveAnonima }, tipo, corpo) {
  const resposta = await fetch(`${url}/auth/v1/token?grant_type=${tipo}`, {
    method: 'POST',
    headers: { apikey: chaveAnonima, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  })
  const dados = await resposta.json().catch(() => ({}))
  if (!resposta.ok) throw new Error(`login recusado: ${dados.error_description ?? dados.msg ?? resposta.status}`)
  return { token: dados.access_token, renovacao: dados.refresh_token, expiraEm: dados.expires_at * 1000 }
}

/**
 * Entra com e-mail e senha: `{ token, renovacao, expiraEm }`. O token vale ~1 h; para um script mais longo
 * (o envio das capas), `renovar` troca o `renovacao` por uma sessão nova, como o supabase-js faz no app.
 */
export function entrar(env, email, senha) {
  return pedirSessao(env, 'password', { email, password: senha })
}

export function renovar(env, renovacao) {
  return pedirSessao(env, 'refresh_token', { refresh_token: renovacao })
}

/** Pede e-mail e senha no terminal e entra. */
export async function entrarPerguntando(env) {
  return entrar(env, await perguntar('E-mail: '), await perguntar('Senha: ', { oculto: true }))
}

/**
 * Todas as linhas de uma tabela pelo PostgREST, em partes de 1000 (o limite de linhas por resposta,
 * como em `fetchAllInParts` do app). `consulta` é o resto da URL: `works?select=id,title`. A ordem por
 * `id` deixa as partes estáveis.
 */
export async function buscarTudo({ rest, chaveAnonima, token }, consulta) {
  const TAMANHO = 1000
  const partes = []
  for (let inicio = 0; ; inicio += TAMANHO) {
    const separador = consulta.includes('?') ? '&' : '?'
    const resposta = await fetch(`${rest}/${consulta}${separador}order=id&limit=${TAMANHO}&offset=${inicio}`, {
      headers: { apikey: chaveAnonima, Authorization: `Bearer ${token}` },
    })
    if (!resposta.ok) throw new Error(`${consulta}: HTTP ${resposta.status} ${await resposta.text()}`)
    const linhas = await resposta.json()
    partes.push(linhas)
    if (linhas.length < TAMANHO) return partes.flat()
  }
}

/**
 * Todos os arquivos de um bucket com o tamanho em bytes: `[{ caminho, bytes }]`. A API de listagem do Storage
 * devolve um nível de pasta por vez (pasta vem com `id` nulo), então desce nas pastas.
 */
export async function listarArquivos({ storage, chaveAnonima, token }, bucket, prefixo = '') {
  const TAMANHO = 1000
  const itens = []
  for (let inicio = 0; ; inicio += TAMANHO) {
    const resposta = await fetch(`${storage}/object/list/${bucket}`, {
      method: 'POST',
      headers: { apikey: chaveAnonima, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: prefixo, limit: TAMANHO, offset: inicio, sortBy: { column: 'name', order: 'asc' } }),
    })
    if (!resposta.ok) throw new Error(`listar ${bucket}/${prefixo}: HTTP ${resposta.status} ${await resposta.text()}`)
    const parte = await resposta.json()
    itens.push(...parte)
    if (parte.length < TAMANHO) break
  }
  const caminho = (nome) => (prefixo ? `${prefixo}/${nome}` : nome)
  const arquivos = itens.filter(({ id }) => id).map(({ name, metadata }) => ({ caminho: caminho(name), bytes: metadata?.size ?? 0 }))
  const pastas = itens.filter(({ id }) => !id).map(({ name }) => caminho(name))
  const dasPastas = await Promise.all(pastas.map((pasta) => listarArquivos({ storage, chaveAnonima, token }, bucket, pasta)))
  return [...arquivos, ...dasPastas.flat()]
}

/**
 * Envia um JPEG sem sobrescrever (como `uploadCoverBlob` no app). Devolve `'enviado'` ou `'ja existia'`: o caminho
 * é fixo por ISBN, e um arquivo que já está lá é de uma execução anterior que caiu antes de anotar o envio.
 */
export async function enviarJpeg({ storage, chaveAnonima, token }, bucket, caminho, bytes) {
  const resposta = await fetch(`${storage}/object/${bucket}/${caminho}`, {
    method: 'POST',
    headers: {
      apikey: chaveAnonima,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'max-age=3600',
      'x-upsert': 'false',
    },
    body: bytes,
  })
  if (resposta.ok) return 'enviado'
  const texto = await resposta.text()
  // O Storage responde 409, ou 400 com statusCode "409" no corpo, conforme a versão.
  if (resposta.status === 409 || /"statusCode":"409"|Duplicate|already exists/i.test(texto)) return 'ja existia'
  throw new Error(`enviar ${bucket}/${caminho}: HTTP ${resposta.status} ${texto}`)
}
