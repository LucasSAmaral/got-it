import { describe, expect, it } from 'vitest'
import { decodificarEntidades, extrairProduto, lerSitemap } from './extrair.mjs'

describe('decodificarEntidades', () => {
  it('troca entidades nomeadas, decimais e hexadecimais', () => {
    expect(decodificarEntidades('Ed. &amp; Cia &#233; &#xE7;&nbsp;x &foo;')).toBe('Ed. & Cia é ç x &foo;')
  })
})

describe('lerSitemap', () => {
  const xml = `<?xml version="1.0"?><urlset>
<url><loc>https://panini.com.br/</loc><priority>1.0</priority></url>
<url><loc>https://panini.com.br/panini-comics</loc><priority>0.5</priority></url>
<url><loc>https://panini.com.br/blue-lock-vol-33</loc><priority>1.0</priority><image:image><image:loc>https://panini.com.br/media/catalog/product/A/B/ABLCK033.jpg?optimize=medium&amp;fit=bounds</image:loc></image:image></url>
<url><loc>https://panini.com.br/kit-sem-imagem</loc><priority>1.0</priority></url>
</urlset>`

  it('lista só os produtos (prioridade 1.0, sem a página inicial), com a imagem decodificada', () => {
    expect(lerSitemap(xml)).toEqual([
      {
        url: 'https://panini.com.br/blue-lock-vol-33',
        imagemSitemap: 'https://panini.com.br/media/catalog/product/A/B/ABLCK033.jpg?optimize=medium&fit=bounds',
      },
      { url: 'https://panini.com.br/kit-sem-imagem', imagemSitemap: null },
    ])
  })
})

describe('extrairProduto', () => {
  const produto = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    sku: 'ABLCK033R2',
    isbn: '9786525943473',
    name: 'Blue Lock Vol. 33',
    description: 'Sinopse que não pode vir junto',
    image: ['https://cdn.example/-S897-f.webp'],
    brand: { '@type': 'Brand', name: 'Planet Manga' },
    offers: { price: '46.90', availability: 'https://schema.org/PreOrder', availabilityStarts: '2027-02-11' },
  }
  const html = `<html><head>
<script type="application/ld+json">{"@type": "BreadcrumbList"}</script>
<script type="application/ld+json">{ quebrado </script>
<script type="application/ld+json">${JSON.stringify(produto)}</script>
</head><body><table>
<tr><th>Autores</th><td class="col data" data-th="Autores">Muneyuki Kaneshiro, Yusuke Nomura</td></tr>
<tr><th>Cole&#231;&#227;o</th><td class="col data" data-th="Cole&#231;&#227;o">
  BLUE LOCK
</td></tr>
<tr><td data-th="Conteúdo original"><p>Fables (2002) 11-18</p><p>Fables &amp; Cia</p></td></tr>
</table></body></html>`

  it('lê o JSON-LD Product e a tabela de atributos, sem a sinopse', () => {
    expect(extrairProduto(html)).toEqual({
      nome: 'Blue Lock Vol. 33',
      isbn: '9786525943473',
      gtin: null,
      sku: 'ABLCK033R2',
      marca: 'Planet Manga',
      preco: '46.90',
      disponibilidade: 'PreOrder',
      disponivelDesde: '2027-02-11',
      imagemCdn: 'https://cdn.example/-S897-f.webp',
      atributos: {
        Autores: 'Muneyuki Kaneshiro, Yusuke Nomura',
        Coleção: 'BLUE LOCK',
        'Conteúdo original': 'Fables (2002) 11-18\nFables & Cia',
      },
    })
  })

  it('página sem JSON-LD Product devolve campos nulos em vez de falhar', () => {
    expect(extrairProduto('<html></html>')).toMatchObject({ nome: null, isbn: null, atributos: {} })
  })
})
