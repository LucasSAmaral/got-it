#!/usr/bin/env node
// Etapa 1 da importação do catálogo da Pipoca & Nanquim (ver "Importação do catálogo da Pipoca & Nanquim"
// em docs/planos.md).
//
//   node --experimental-strip-types --no-warnings=ExperimentalWarning scripts/import-pipoca-nanquim/baixar.mjs [pasta] [--limite N]
//
// A loja (Magento) não tem sitemap: percorre as listagens de Quadrinhos e Mangás, 24 produtos por página,
// e baixa cada página de produto, 1 pedido por segundo (~5 min para ~240 produtos), em <pasta> (padrão:
// ~/pipoca-nanquim-import, fora do repositório). O laço é o de scripts/importacao/baixar-loja.mjs (arquivos
// gravados e retomada descritos lá). Livros, combos e brinquedos ficam fora já aqui.
// `--limite N` baixa só N produtos novos (para testar).

import { writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { baixarLoja } from '../importacao/baixar-loja.mjs'
import { extrairProduto, lerListagem } from './extrair.mjs'

const LOJA = 'https://pipocaenanquim.com.br'
const CATEGORIAS = ['quadrinhos', 'mangas']
// Trava contra laço sem fim se a loja mudar a paginação (158 quadrinhos dão 7 páginas).
const MAX_PAGINAS = 50

/**
 * Percorre as listagens das categorias até juntar o total anunciado ou uma página não trazer produto novo
 * (o Magento devolve a última página para `?p=` além do fim). Produto nas duas categorias aparece uma vez,
 * com as duas em `categorias`.
 */
async function listarProdutos({ pasta, baixarPagina, esperar }) {
  const porUrl = new Map()
  const resumo = []
  for (const categoria of CATEGORIAS) {
    const daCategoria = new Set()
    let total = null
    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
      const url = `${LOJA}/${categoria}.html?p=${pagina}`
      const { status, html } = await baixarPagina(url)
      if (html === null) throw new Error(`listagem ${url} respondeu ${status}`)
      const listagem = lerListagem(html)
      total ??= listagem.total
      const novas = listagem.urls.filter((u) => !daCategoria.has(u))
      novas.forEach((u) => daCategoria.add(u))
      await esperar()
      if (novas.length === 0 || (total !== null && daCategoria.size >= total)) break
    }
    console.log(`${categoria}: ${daCategoria.size} produtos (a loja diz ${total ?? '?'})`)
    resumo.push({ categoria, achados: daCategoria.size, total })
    for (const u of daCategoria) porUrl.set(u, [...(porUrl.get(u) ?? []), categoria])
  }
  writeFileSync(join(pasta, 'listagens.json'), JSON.stringify({ resumo, em: new Date().toISOString() }, null, 2))
  return [...porUrl].map(([url, categorias]) => ({ url, categorias }))
}

baixarLoja({
  pastaPadrao: join(homedir(), 'pipoca-nanquim-import'),
  listarProdutos,
  extrairProduto,
}).catch((erro) => {
  console.error(erro)
  process.exit(1)
})
