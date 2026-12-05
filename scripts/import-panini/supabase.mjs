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

/** Entra com e-mail e senha e devolve o token de acesso (vale ~1 h, o bastante para um script). */
export async function entrar({ url, chaveAnonima }, email, senha) {
  const resposta = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: chaveAnonima, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: senha }),
  })
  const corpo = await resposta.json().catch(() => ({}))
  if (!resposta.ok) throw new Error(`login recusado: ${corpo.error_description ?? corpo.msg ?? resposta.status}`)
  return corpo.access_token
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
