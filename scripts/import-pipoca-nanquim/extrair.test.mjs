import { describe, expect, it } from 'vitest'
import { escolherCapa, extrairProduto, lerAtributos, lerGaleria, lerListagem } from './extrair.mjs'

// Trechos reais da listagem de Quadrinhos (encurtados).
const listagem = `<p class="toolbar-amount" id="toolbar-amount">Itens <span class="toolbar-number">1</span>-<span class="toolbar-number">24</span> de <span class="toolbar-number">158</span></p>
<strong class="product name product-item-name"><a class="product-item-link" href="https://pipocaenanquim.com.br/xiii-edicao-definitiva-vol-1.html">XIII: Edição Definitiva Vol. 1</a></strong>
<a href="https://pipocaenanquim.com.br/xiii-edicao-definitiva-vol-1.html" class="product photo product-item-photo"></a>
<strong class="product name product-item-name"><a class="product-item-link" href="https://pipocaenanquim.com.br/a-lagarta.html">A Lagarta </a></strong>
<strong class="product name product-item-name"><a class="product-item-link" href="https://pipocaenanquim.com.br/a-lagarta.html">A Lagarta </a></strong>`

describe('lerListagem', () => {
  it('lista os produtos uma vez cada, na ordem, e o total da categoria', () => {
    expect(lerListagem(listagem)).toEqual({
      urls: ['https://pipocaenanquim.com.br/xiii-edicao-definitiva-vol-1.html', 'https://pipocaenanquim.com.br/a-lagarta.html'],
      total: 158,
    })
  })

  it('sem produtos nem contagem', () => {
    expect(lerListagem('<p>Nenhum produto</p>')).toEqual({ urls: [], total: null })
  })
})

// Trechos reais da página do BAKI Vol. 1 (links das categorias encurtados).
const tabela = `<table class="data table additional-attributes" id="product-attribute-specs-table"><tbody>
<tr><th class="col label" scope="row">SKU</th><td class="col data" data-th="SKU">9786554484794</td></tr> <tr><th class="col label" scope="row">Data Pré-venda</th><td class="col data" data-th="Data Pré-venda">22 de dez. de 2026</td></tr> <tr><th class="col label" scope="row">Autoria</th><td class="col data" data-th="Autoria">Keisuke Itagaki</td></tr> <tr><th class="col label" scope="row">Coleção</th><td class="col data" data-th="Coleção">BAKI</td></tr> <tr><th class="col label" scope="row">Formato de Capa</th><td class="col data" data-th="Formato de Capa">Capa cartão</td></tr> <tr><th class="col label" scope="row">Tipo</th><td class="col data" data-th="Tipo">Mangás</td></tr> <tr><th class="col label" scope="row">País de origem:</th><td class="col data" data-th="País de origem:">Japão</td></tr> <tr><th class="col label" scope="row">Categorias</th><td class="col data" data-th="Categorias"> <span class="customCatLink"><a href="https://pipocaenanquim.com.br/colec-o.html">Série</a></span> <span class="customCatLink"><a href="https://pipocaenanquim.com.br/mangas.html">Mang&aacute;s</a></span> <span class="customCatLink"><a href="https://pipocaenanquim.com.br/colec-o/baki.html">BAKI</a></span></td></tr></tbody></table>`
const ld = `<script type="application/ld+json">{"@context":"http:\\/\\/schema.org","@type":"BreadcrumbList","itemListElement":[]}</script> <script type="application/ld+json">{"@context":"http:\\/\\/schema.org","@type":"Product","name":"BAKI: o Lutador \\u2013 Saga da Arena Subterr\\u00e2nea Vol. 1","image":"https:\\/\\/pipocaenanquim.com.br\\/media\\/catalog\\/product\\/cache\\/b493\\/7\\/0\\/700x1000-baki01-mockup1_1.png","description":null,"sku":"9786554484794","offers":[{"@type":"Offer","priceCurrency":"BRL","price":48.93,"availability":"https:\\/\\/schema.org\\/PreOrder"}]}</script>`
const galeria = `"data":[{"thumb":"https:\\/\\/pipocaenanquim.com.br\\/media\\/catalog\\/product\\/cache\\/1\\/7\\/0\\/a.png","img":"x","full":"https:\\/\\/pipocaenanquim.com.br\\/media\\/catalog\\/product\\/cache\\/8ba6\\/7\\/0\\/700x1000-baki01-mockup1_1.png"},{"full":"https:\\/\\/pipocaenanquim.com.br\\/media\\/catalog\\/product\\/cache\\/8ba6\\/7\\/0\\/700x1000-baki01-capa.png"},{"full":"https:\\/\\/pipocaenanquim.com.br\\/media\\/catalog\\/product\\/cache\\/8ba6\\/7\\/0\\/700x1000-baki01-mockup1_1.png"}]`

describe('lerAtributos', () => {
  it('lê a tabela, tira os dois-pontos do rótulo e junta os links de Categorias', () => {
    expect(lerAtributos(tabela)).toEqual({
      SKU: '9786554484794',
      'Data Pré-venda': '22 de dez. de 2026',
      Autoria: 'Keisuke Itagaki',
      Coleção: 'BAKI',
      'Formato de Capa': 'Capa cartão',
      Tipo: 'Mangás',
      'País de origem': 'Japão',
      Categorias: 'Série | Mangás | BAKI',
    })
  })
})

describe('lerGaleria', () => {
  it('as imagens grandes da galeria, sem repetir', () => {
    expect(lerGaleria(galeria)).toEqual([
      'https://pipocaenanquim.com.br/media/catalog/product/cache/8ba6/7/0/700x1000-baki01-mockup1_1.png',
      'https://pipocaenanquim.com.br/media/catalog/product/cache/8ba6/7/0/700x1000-baki01-capa.png',
    ])
  })
})

describe('extrairProduto', () => {
  it('junta o JSON-LD, a galeria e a tabela', () => {
    const produto = extrairProduto(ld + galeria + tabela)
    expect(produto).toMatchObject({
      nome: 'BAKI: o Lutador – Saga da Arena Subterrânea Vol. 1',
      sku: '9786554484794',
      isbn: '9786554484794',
      preco: 48.93,
      disponibilidade: 'PreOrder',
      imagemCdn: 'https://pipocaenanquim.com.br/media/catalog/product/cache/b493/7/0/700x1000-baki01-mockup1_1.png',
    })
    expect(produto.galeria).toHaveLength(2)
    expect(produto.atributos.Coleção).toBe('BAKI')
  })

  it('página sem JSON-LD: o SKU vem da tabela', () => {
    expect(extrairProduto(tabela)).toMatchObject({ nome: null, sku: '9786554484794', preco: null, imagemCdn: null })
  })
})

describe('escolherCapa', () => {
  const pasta = 'https://pipocaenanquim.com.br/media/catalog/product/cache/8ba6/7/0/'
  it('troca a montagem 3D pela capa chapada da galeria', () => {
    const galeria = [`${pasta}700x1000-shigurui-10-mockup-01.png`, `${pasta}700x1000-shigurui-10-pg1.jpg`, `${pasta}700x1000-shigurui-10-capa.jpg`]
    expect(escolherCapa(galeria[0], galeria)).toBe(`${pasta}700x1000-shigurui-10-capa.jpg`)
  })

  it('ignora capa aberta, verso, lado de dentro e outra montagem', () => {
    const principal = `${pasta}700x1000-tmnt-idw-vol02-mockup.png`
    const galeria = [
      `${pasta}700x1000-tmnt-idw-vol02-capaaberta.png`,
      `${pasta}700x1000-ptsd03-capainterna.jpg`,
      `${pasta}700x1000-o-vampiro-que-ri-vol02-sobrecapaverso.png`,
      `${pasta}700x1000-souichi-mockupcapa.png`,
      `${pasta}700x1000-beasts-capatotal.png`,
    ]
    expect(escolherCapa(principal, galeria)).toBe(principal)
  })

  it('troca a miniatura do JSON-LD pela mesma imagem grande da galeria', () => {
    const miniatura = 'https://pipocaenanquim.com.br/media/catalog/product/cache/b493/7/0/700x1000-druuna-vol02-capa.png'
    expect(escolherCapa(miniatura, [`${pasta}700x1000-druuna-vol02-capa.png`])).toBe(`${pasta}700x1000-druuna-vol02-capa.png`)
    const montagem = 'https://pipocaenanquim.com.br/media/catalog/product/cache/b493/7/0/700x1000-midori-mockup1.png'
    expect(escolherCapa(montagem, [`${pasta}700x1000-midori-mockup1.png`, `${pasta}700x1000-midori-marcador.png`])).toBe(
      `${pasta}700x1000-midori-mockup1.png`,
    )
  })

  it('imagem principal que já é a capa fica', () => {
    const principal = `${pasta}700x1000-druuna-vol02-capa.png`
    expect(escolherCapa(principal, [`${pasta}700x1000-druuna-capa-alternativa.jpg`])).toBe(principal)
    expect(escolherCapa(null, [])).toBeNull()
  })
})
