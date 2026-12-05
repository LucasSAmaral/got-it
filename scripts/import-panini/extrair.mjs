// Leitura do sitemap e das páginas de produto da loja da Panini (Magento). Funções puras, sem rede:
// o download fica em baixar.mjs. Testes em extrair.test.mjs (rodam no `npm test`).

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** Troca as entidades HTML (`&amp;`, `&#233;`, `&#xE9;`) pelos caracteres. */
export function decodificarEntidades(texto) {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteira, nome) => {
    if (nome[0] === '#') {
      const codigo = nome[1] === 'x' || nome[1] === 'X' ? parseInt(nome.slice(2), 16) : parseInt(nome.slice(1), 10)
      return String.fromCodePoint(codigo)
    }
    return ENTIDADES[nome.toLowerCase()] ?? inteira
  })
}

/**
 * Texto visível de um trecho de HTML: sem tags, entidades trocadas e espaços colapsados. Parágrafos,
 * itens de lista e `<br>` viram quebra de linha (o Conteúdo original às vezes lista uma história por linha).
 */
function textoDe(html) {
  return decodificarEntidades(html.replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .split('\n')
    .map((linha) => linha.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

/**
 * As páginas de produto do sitemap, com a imagem que ele anuncia (JPEG em `/media/catalog/product`).
 * Produto é o que tem prioridade 1.0; a página inicial também tem e fica de fora. Categorias e páginas
 * institucionais têm prioridade menor.
 */
export function lerSitemap(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
    .map(([, bloco]) => ({
      url: decodificarEntidades(bloco.match(/<loc>([^<]*)<\/loc>/)?.[1] ?? ''),
      prioridade: bloco.match(/<priority>([^<]*)<\/priority>/)?.[1],
      imagem: bloco.match(/<image:loc>([^<]*)<\/image:loc>/)?.[1],
    }))
    .filter(({ url, prioridade }) => prioridade === '1.0' && new URL(url).pathname !== '/')
    .map(({ url, imagem }) => ({ url, imagemSitemap: imagem ? decodificarEntidades(imagem) : null }))
}

/** O JSON-LD `Product` da página, ou `null`. Blocos com JSON inválido são ignorados. */
function produtoJsonLd(html) {
  const blocos = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  for (const [, conteudo] of blocos) {
    try {
      const dado = JSON.parse(conteudo)
      if (dado?.['@type'] === 'Product') return dado
    } catch {
      // bloco quebrado: segue para o próximo
    }
  }
  return null
}

/**
 * Os dados de uma página de produto. A descrição (sinopse) fica de fora de propósito: tem direito
 * autoral e não entra no catálogo. `atributos` é a tabela de "Mais informações" (Autores, Ano de
 * publicação, Coleção, Encadernação, Conteúdo original...), com o rótulo exatamente como o site mostra.
 */
export function extrairProduto(html) {
  const ld = produtoJsonLd(html)
  const atributos = Object.fromEntries(
    [...html.matchAll(/<td[^>]*data-th="([^"]*)"[^>]*>([\s\S]*?)<\/td>/g)].map(([, rotulo, valor]) => [
      decodificarEntidades(rotulo),
      textoDe(valor),
    ]),
  )
  const oferta = Array.isArray(ld?.offers) ? ld.offers[0] : ld?.offers
  return {
    nome: ld?.name ? textoDe(ld.name) : null,
    isbn: ld?.isbn ?? null,
    gtin: ld?.gtin13 ?? ld?.gtin ?? null,
    sku: ld?.sku ?? null,
    marca: ld?.brand?.name ?? null,
    preco: oferta?.price ?? null,
    disponibilidade: oferta?.availability?.replace('https://schema.org/', '') ?? null,
    disponivelDesde: oferta?.availabilityStarts ?? null,
    imagemCdn: (Array.isArray(ld?.image) ? ld.image[0] : ld?.image) ?? null,
    atributos,
  }
}
