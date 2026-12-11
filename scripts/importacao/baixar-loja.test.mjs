import { describe, expect, it } from 'vitest'
import { charsetDe, sitemapsDoIndice } from './baixar-loja.mjs'

describe('charsetDe', () => {
  it('lê o charset do Content-Type, ou usa UTF-8', () => {
    expect(charsetDe('text/html; charset=ISO-8859-1')).toBe('iso-8859-1')
    expect(charsetDe('text/html; charset="utf-8"')).toBe('utf-8')
    expect(charsetDe('application/xml')).toBe('utf-8')
    expect(charsetDe(null)).toBe('utf-8')
    expect(charsetDe('text/html; charset=nao-existe')).toBe('utf-8')
  })

  it('decodifica o "Ú" da Mythos, que em UTF-8 viraria caractere inválido', () => {
    const bytes = Uint8Array.from([0x4a, 0xda, 0x4c, 0x49, 0x41]) // JÚLIA em ISO-8859-1
    expect(new TextDecoder(charsetDe('text/html; charset=ISO-8859-1')).decode(bytes)).toBe('JÚLIA')
  })
})

describe('sitemapsDoIndice', () => {
  it('lista os filhos de um índice (sitemap da Tray)', () => {
    const xml = `<?xml version="1.0"  encoding="ISO-8859-1" ?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap>
									<loc>https://www.lojamythos.com.br/loja/arquivos/1119494/sitemaps/sitemap_1.xml</loc>
								</sitemap></sitemapindex>`
    expect(sitemapsDoIndice(xml)).toEqual(['https://www.lojamythos.com.br/loja/arquivos/1119494/sitemaps/sitemap_1.xml'])
  })

  it('sitemap comum (Panini) não é índice', () => {
    expect(sitemapsDoIndice('<urlset><url><loc>https://panini.com.br/x</loc></url></urlset>')).toEqual([])
  })
})
