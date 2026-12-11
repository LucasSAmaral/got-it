#!/usr/bin/env node
// Etapas 3 e 4 da importação da Panini: foto do catálogo atual, para cruzar sem rede.
//
//   node scripts/import-panini/baixar-catalogo.mjs [pasta] [--editora mythos]
//
// Pede o e-mail e a senha (a senha não aparece) e grava em <pasta>/catalogo.json (padrão: ~/panini-import; ~/mythos-import com --editora mythos)
// todas as séries (`works`) e edições (`editions`) que a conta enxerga. Só lê. Rode de novo antes de gerar
// a migração final, para pegar o que a comunidade cadastrou nesse meio-tempo.
// Teste sem produção: `--rest http://127.0.0.1:54330 --token <jwt>` (PostgREST do testar-local).

import { writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { lerEditora } from '../importacao/editoras.mjs'
import { lerArgumentos } from './comum.mjs'
import { buscarTudo, entrarPerguntando, lerEnv } from './supabase.mjs'

function opcao(argv, nome) {
  const i = argv.indexOf(nome)
  return i >= 0 ? argv[i + 1] : undefined
}

async function main() {
  const { editora, argv } = lerEditora(process.argv.slice(2))
  const restLocal = opcao(argv, '--rest')
  const tokenLocal = opcao(argv, '--token')
  const posicionais = argv.filter((valor, i) => !valor.startsWith('--') && !argv[i - 1]?.startsWith('--'))
  const { pasta } = lerArgumentos(posicionais, join(homedir(), editora.pasta))

  const env = lerEnv(new URL('../../.env', import.meta.url))
  const acesso = restLocal
    ? { rest: restLocal, chaveAnonima: env.chaveAnonima, token: tokenLocal }
    : {
        rest: `${env.url}/rest/v1`,
        chaveAnonima: env.chaveAnonima,
        token: (await entrarPerguntando(env)).token,
      }

  const series = await buscarTudo(acesso, 'works?select=id,title,type,authors')
  const edicoes = await buscarTudo(acesso, 'editions?select=id,work_id,isbn13,title,volume,series_position,publisher,format,cover_url')
  const arquivo = join(pasta, 'catalogo.json')
  writeFileSync(arquivo, JSON.stringify({ baixadoEm: new Date().toISOString(), series, edicoes }, null, 2) + '\n')
  console.log(`${series.length} séries e ${edicoes.length} edições gravadas em ${arquivo}`)
}

main().catch((erro) => {
  console.error(erro.message ?? erro)
  process.exit(1)
})
