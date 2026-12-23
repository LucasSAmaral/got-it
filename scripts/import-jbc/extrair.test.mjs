import { describe, expect, it } from 'vitest'
import { autoresDe, capaDe, extrairProduto, isbnDe } from './extrair.mjs'

// Recorte de um produto da API de catálogo da loja (VTEX), com os campos que extrair.mjs usa.
const produto = {
  productName: ' Bakuman Vol. 20 ',
  link: 'https://www.companhiadasletras.com.br/9788545718307-bakuman-vol--20/p',
  categories: ['/Mangá e HQ/Mangá/Drama/', '/Mangá e HQ/Mangá/', '/Mangá e HQ/'],
  'Série': ['Bakuman'],
  'Edição': ['edição N° 1'],
  'Ano de publicação': ['2026'],
  'Autor 2': ['Takeshi Obata'],
  'Autor 1': ['Tsugumi Ohba'],
  'Ilustrador 1': ['Takeshi Obata'],
  Formato: ['Livro brochura'],
  'Páginas': ['192'],
  Tamanho: ['18x13 cm'],
  ISBN: ['978-85-457-1830-7'],
  GTIN: ['9788545718307'],
  'Classificação principal BISAC': ['[CGN004050] QUADRINHOS e GRAPHIC NOVELS / Estilo Asiático Oriental / Mangá / Geral'],
  'Status de disponibilidade': ['Disponível'],
  'Lançamento': ['15/01/2026'],
  items: [
    {
      ean: '',
      images: [
        { imageUrl: 'https://ciadasletras.vteximg.com.br/arquivos/ids/1/contracapa-9788545718307.jpg?v=1' },
        { imageUrl: 'https://ciadasletras.vteximg.com.br/arquivos/ids/2/capa-9788545718307.jpg?v=2' },
      ],
    },
  ],
}

describe('isbnDe', () => {
  it('usa o GTIN', () => {
    expect(isbnDe(produto)).toBe('9788545718307')
  })

  it('cai para o ISBN com traços quando o GTIN falta ou é inválido', () => {
    expect(isbnDe({ ...produto, GTIN: ['9788545718300'] })).toBe('9788545718307')
    expect(isbnDe({ ...produto, GTIN: undefined })).toBe('9788545718307')
  })

  it('devolve null sem nenhum ISBN válido', () => {
    expect(isbnDe({ ISBN: ['123'], items: [{ ean: '' }] })).toBeNull()
  })
})

describe('autoresDe', () => {
  it('põe os autores em ordem e depois os ilustradores, sem repetir', () => {
    expect(autoresDe(produto)).toEqual(['Tsugumi Ohba', 'Takeshi Obata'])
  })
})

describe('capaDe', () => {
  it('prefere o arquivo "capa-" à contracapa e tira o ?v= do cache', () => {
    expect(capaDe(produto)).toBe('https://ciadasletras.vteximg.com.br/arquivos/ids/2/capa-9788545718307.jpg')
  })

  it('sem "capa-" no nome, usa a primeira imagem', () => {
    const antigo = { items: [{ images: [{ imageUrl: 'https://x.com/arquivos/ids/3/cdl-9788545700319.jpg?v=9' }] }] }
    expect(capaDe(antigo)).toBe('https://x.com/arquivos/ids/3/cdl-9788545700319.jpg')
  })

  it('sem imagem, null', () => {
    expect(capaDe({ items: [{ images: [] }] })).toBeNull()
  })
})

describe('extrairProduto', () => {
  it('monta a linha de produtos.jsonl', () => {
    expect(extrairProduto(produto)).toEqual({
      url: produto.link,
      status: 200,
      nome: 'Bakuman Vol. 20',
      isbn: '9788545718307',
      serie: 'Bakuman',
      edicao: 'edição N° 1',
      ano: 2026,
      autores: ['Tsugumi Ohba', 'Takeshi Obata'],
      formato: 'Livro brochura',
      paginas: 192,
      tamanho: '18x13 cm',
      categorias: produto.categories,
      bisac: '[CGN004050] QUADRINHOS e GRAPHIC NOVELS / Estilo Asiático Oriental / Mangá / Geral',
      disponibilidade: 'Disponível',
      lancamento: '15/01/2026',
      imagemCdn: 'https://ciadasletras.vteximg.com.br/arquivos/ids/2/capa-9788545718307.jpg',
    })
  })
})
