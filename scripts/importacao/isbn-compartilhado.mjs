// O mesmo ISBN em mais de um produto da loja, comum às importações. Função pura; teste em
// isbn-compartilhado.test.mjs.

/**
 * Separa as edições mapeadas pelo ISBN: `{ unicas, compartilhadas, repetidas }`.
 * - Mesmo ISBN e mesma edição (mesma `chave`: série e volume, duas páginas da loja): vale a primeira e as
 *   outras vão para `repetidas`.
 * - Mesmo ISBN em edições diferentes: todas vão para `compartilhadas`. Quase sempre é o EAN de revista de
 *   banca (789/977), que é do título e não do número; às vezes é erro da loja. `isbn13` é único no banco e o
 *   scanner confundiria uma com a outra: a comunidade cadastra à mão, se fizer falta.
 */
export function separarPorIsbn(edicoes, chave) {
  const porIsbn = Object.groupBy(edicoes, ({ isbn13 }) => isbn13)
  const compartilhado = (isbn13) => new Set(porIsbn[isbn13].map(chave)).size > 1
  const naoCompartilhadas = edicoes.filter(({ isbn13 }) => !compartilhado(isbn13))
  const primeiroIndice = new Map(naoCompartilhadas.map((edicao, i) => [edicao.isbn13, i]).reverse())
  return {
    unicas: naoCompartilhadas.filter((edicao, i) => primeiroIndice.get(edicao.isbn13) === i),
    compartilhadas: edicoes.filter(({ isbn13 }) => compartilhado(isbn13)),
    repetidas: naoCompartilhadas.filter((edicao, i) => primeiroIndice.get(edicao.isbn13) !== i),
  }
}
