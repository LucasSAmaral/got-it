// Etapa 5 da importação da Panini: o que enviar ao bucket. Funções puras; quem envia é enviar-capas.mjs.
// Testes em envio.test.mjs (rodam no `npm test`).

/** Teto do Storage inteiro para a importação (docs/planos.md): metade do 1 GB grátis, para sobrar aos usuários. */
export const TETO_BYTES = 500 * 1024 * 1024

/** Caminho no bucket `covers`: uma pasta para o lote (fácil de achar e de desfazer) e nome fixo por ISBN (dá para retomar). */
export const caminhoNoBucket = (pastaNoBucket, isbn13) => `${pastaNoBucket}/${isbn13}.jpg`

/**
 * `{ aEnviar, semCapaLocal, jaEnviados }` para as edições de importar.json que ganham capa: as que serão criadas e
 * as do catálogo sem capa. `enviados` são os ISBNs já anotados em envios.jsonl; `tamanhosLocais` é um Map do ISBN
 * para o tamanho do arquivo em capas/ (ausente: a capa não foi baixada, e a edição entra sem capa).
 */
export function planejarEnvio(importar, enviados, tamanhosLocais) {
  const isbns = [...new Set([...importar.edicoes, ...importar.capasParaExistentes].map(({ isbn13 }) => isbn13))]
  const pendentes = isbns.filter((isbn13) => !enviados.has(isbn13))
  return {
    aEnviar: pendentes.filter((isbn13) => tamanhosLocais.has(isbn13)).map((isbn13) => ({ isbn13, bytes: tamanhosLocais.get(isbn13) })),
    semCapaLocal: pendentes.filter((isbn13) => !tamanhosLocais.has(isbn13)),
    jaEnviados: isbns.length - pendentes.length,
  }
}

/** Se o que já está no Storage mais o que vai ser enviado cabe no teto. */
export function cabeNoTeto(bytesNoStorage, bytesAEnviar, teto = TETO_BYTES) {
  const total = bytesNoStorage + bytesAEnviar
  return { cabe: total <= teto, total, sobra: teto - total }
}
