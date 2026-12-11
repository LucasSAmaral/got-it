import { describe, expect, it } from 'vitest'
import { decodificar, extrairProduto, lerEspecificacao, lerSitemap } from './extrair.mjs'

describe('decodificar', () => {
  it('troca as entidades de acentos e pontuação que a Tray usa, além das da Panini', () => {
    expect(decodificar('C&oacute;digo &Ccedil;&atilde;o &agrave; &ecirc; &bull; 16&times;21 &amp; &#233; &foo;')).toBe(
      'Código Ção à ê • 16×21 & é &foo;',
    )
  })
})

describe('lerSitemap', () => {
  const xml = `<?xml version="1.0"  encoding="ISO-8859-1" ?><urlset><url>
    <loc>https://www.lojamythos.com.br</loc><priority>0.8</priority></url><url>
    <loc>https://www.lojamythos.com.br/hq-s/zagor-extra-no-078</loc>
    <lastmod>2026-12-11</lastmod><priority>1.0</priority></url><url>
    <loc>https://www.lojamythos.com.br/tex-omnibus-vol-05</loc><priority>1.0</priority></url><url>
    <loc>https://www.lojamythos.com.br/hq-s/juiz-dredd</loc><priority>0.9</priority></url><url>
    <loc>https://www.lojamythos.com.br/contato</loc><priority>0.8</priority></url></urlset>`

  it('lista só os produtos (prioridade 1.0), dentro ou fora de /hq-s/', () => {
    expect(lerSitemap(xml)).toEqual([
      { url: 'https://www.lojamythos.com.br/hq-s/zagor-extra-no-078' },
      { url: 'https://www.lojamythos.com.br/tex-omnibus-vol-05' },
    ])
  })
})

// Trechos reais da página da Júlia Vol. 22 (sinopse encurtada), já decodificados de ISO-8859-1.
const ld = `<script type='application/ld+json'>

{
  "@context": "http://schema.org",
  "@type": "Product",
  "name": "JÚLIA VOL. 22",
    "image": "https://images.tcdn.com.br/img/img_prod/1119494/julia_vol_22_1710343_1_d7af.jpg",
    "sku": "1710343",
                  "gtin": "9786559511952",
                      "brand": {
          "@type": "Brand",
          "name": "MYTHOS EDITORA"
      },
    "offers": {
      "@type"         : "Offer",
      "price"         : "44.9",
      "availability": " http://schema.org/OutOfStock"
  }
}
</script>`
const descricao = (conteudo) =>
  `<div data-tab-id="#descricao" class="section-box description"><div class="title-section"><span>Descrição Geral</span></div><div class="board_htm">${conteudo}</div></div>`
const julia =
  ld +
  descricao(
    '<p><span><strong>Capa cartão ? Miolo</strong> offset </span><br /><span>132 páginas ? <strong>PB</strong></span><br /><span><strong>Formato</strong>: 16 x 21 cm</span><br /><br /><span>Conheça Júlia, a criminóloga.</span></p>',
  ) +
  `<div id="ficha" class="section-box"><div class="title-section"><span>Ficha t&eacute;cnica</span></div><div class="board_htm"><table><tr><td>C&oacute;digo</td><td>5781</td></tr><tr><td>C&oacute;digo de barras</td><td>9786559511952</td></tr><tr><td>Categoria</td><td>HQ'S</td></tr><tr><td>Marca</td><td>MYTHOS EDITORA</td></tr></table></div></div>` +
  `<div data-tab-id="#caracteristicas" class="section-box properties"><div class="title-section"><span>Características</span></div><div class="board_htm"><div><ul><li>Páginas: 132</li></ul></div></div></div><div data-tab-id="#coments" class="section-box comments"><li>Ruim</li></div>`

describe('extrairProduto', () => {
  it('lê o JSON-LD, a ficha técnica, as características e a linha técnica, sem a sinopse', () => {
    const produto = extrairProduto(julia)
    expect(produto).toEqual({
      nome: 'JÚLIA VOL. 22',
      gtin: '9786559511952',
      sku: '1710343',
      codigo: '5781',
      marca: 'MYTHOS EDITORA',
      categoria: "HQ'S",
      preco: '44.9',
      disponibilidade: 'OutOfStock',
      imagemCdn: 'https://images.tcdn.com.br/img/img_prod/1119494/julia_vol_22_1710343_1_d7af.jpg',
      caracteristicas: { Páginas: '132' },
      capa: 'cartão',
      cor: 'PB',
      formato: '16 x 21 cm',
    })
    expect(JSON.stringify(produto)).not.toContain('criminóloga')
  })

  it('sem JSON-LD, usa a ficha técnica para o código de barras e a marca', () => {
    const semLd = julia.replace(ld, '')
    expect(extrairProduto(semLd)).toMatchObject({ nome: null, gtin: '9786559511952', marca: 'MYTHOS EDITORA' })
  })

  it('página sem as seções devolve campos vazios, sem quebrar', () => {
    expect(extrairProduto('<html></html>')).toMatchObject({ nome: null, gtin: null, caracteristicas: {}, capa: null })
  })
})

describe('lerEspecificacao', () => {
  it('capa dura, entidades e formato com "cm" nas duas medidas (Tex Omnibus Vol. 05)', () => {
    const html = descricao(
      '<div dir="auto"><strong>Capa dura -&nbsp;Lamina&ccedil;&atilde;o Brilhante&nbsp;</strong><strong>&bull; Miolo&nbsp;</strong>offset</div><div dir="auto">772&nbsp;p&aacute;ginas &bull;&nbsp;<strong>PB<br />\nFormato:</strong>&nbsp;17 cm x&nbsp;23,3 cm</div>',
    )
    expect(lerEspecificacao(html)).toEqual({ capa: 'dura', cor: 'PB', formato: '17 cm x 23,3 cm' })
  })

  it('não pega "capa dura" nem formato no meio da sinopse', () => {
    const html = descricao(`<p>${'Uma longa história. '.repeat(25)} Ele usava uma capa dura de couro. Formato: 10 x 10 cm</p>`)
    expect(lerEspecificacao(html)).toEqual({ capa: null, cor: null, formato: null })
  })

  it('formato com ×', () => {
    expect(lerEspecificacao(descricao('Brochura • Formato: 13,5 &times; 17,5 cm')).formato).toBe('13,5 × 17,5 cm')
  })
})
