#!/usr/bin/env node
// Etapa 1 da importação do catálogo da Panini (ver "Importação do catálogo da Panini" em docs/planos.md).
//
//   node scripts/import-panini/baixar.mjs [pasta] [--limite N]
//
// Lê o sitemap da loja e baixa cada página de produto, 1 pedido por segundo (~1h30 para ~5.400
// produtos), em <pasta> (padrão: ~/panini-import, fora do repositório). O laço é o de
// scripts/importacao/baixar-loja.mjs (arquivos gravados e retomada descritos lá).
// `--limite N` baixa só N produtos novos (para testar).

import { homedir } from 'node:os'
import { join } from 'node:path'
import { baixarLoja } from '../importacao/baixar-loja.mjs'
import { extrairProduto, lerSitemap } from './extrair.mjs'

baixarLoja({
  urlSitemap: 'https://panini.com.br/sitemap.xml',
  pastaPadrao: join(homedir(), 'panini-import'),
  lerSitemap,
  extrairProduto,
}).catch((erro) => {
  console.error(erro)
  process.exit(1)
})
