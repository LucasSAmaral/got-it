/** 12 fecha a grade com 1, 2, 3 ou 4 colunas e cabe na tela sem rolar até a paginação. */
export const PAGE_SIZE = 12

/** Número da página vindo da URL (`?pagina=2`). Ausente ou inválido vira 1. */
export function parsePage(value: string | null): number {
  const page = Number(value)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

/**
 * Os itens de uma página. A página pedida é limitada ao intervalo que existe: depois de excluir o último
 * item da última página, ou com um `?pagina=` velho na URL, mostra a última em vez de uma página vazia.
 */
export function paginate<T>(items: readonly T[], page: number, pageSize = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(Math.max(page, 1), pageCount)
  const start = (current - 1) * pageSize
  return { pageItems: items.slice(start, start + pageSize), page: current, pageCount }
}

/** O PostgREST devolve no máximo 1000 linhas por pedido (max-rows padrão do Supabase). */
export const SERVER_PAGE_ROWS = 1000

/**
 * Todas as linhas de uma consulta, pedindo em partes de `SERVER_PAGE_ROWS` seguidas até vir uma parte
 * incompleta (a última). `fetchPart` recebe o intervalo do `.range(from, to)`, que é inclusivo; a
 * consulta precisa ter ordem estável (ex.: terminar em `.order('id')`), senão uma linha pode aparecer em
 * duas partes e outra em nenhuma.
 */
export async function fetchAllInParts<T>(
  fetchPart: (from: number, to: number) => Promise<T[]>,
  partSize = SERVER_PAGE_ROWS,
  from = 0,
): Promise<T[]> {
  const part = await fetchPart(from, from + partSize - 1)
  return part.length < partSize ? part : [...part, ...(await fetchAllInParts(fetchPart, partSize, from + partSize))]
}
