#!/usr/bin/env node
// Etapa 1 da importação do catálogo da Mythos (ver "Importação do catálogo da Mythos" em docs/planos.md).
//
//   node scripts/import-mythos/baixar.mjs [pasta] [--limite N]
//
// Lê o sitemap da loja (lojamythos.com.br; o mythoseditora.com.br manda o certificado sem a cadeia
// intermediária e o Node recusa) e baixa cada página de produto, 1 pedido por segundo (~15 min para
// ~900 produtos), em <pasta> (padrão: ~/mythos-import, fora do repositório). O laço é o de
// scripts/importacao/baixar-loja.mjs (arquivos gravados e retomada descritos lá).
// `--limite N` baixa só N produtos novos (para testar).

import { homedir } from 'node:os'
import { join } from 'node:path'
import { baixarLoja } from '../importacao/baixar-loja.mjs'
import { extrairProduto, lerSitemap } from './extrair.mjs'

baixarLoja({
  urlSitemap: 'https://www.lojamythos.com.br/sitemap.xml',
  pastaPadrao: join(homedir(), 'mythos-import'),
  lerSitemap,
  extrairProduto,
}).catch((erro) => {
  console.error(erro)
  process.exit(1)
})
