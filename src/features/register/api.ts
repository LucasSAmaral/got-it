import { coverPathFromUrl } from '../../lib/covers'
import { parsePrice } from '../../lib/format'
import { shrinkCover } from '../../lib/image'
import { isLookupableIsbn, type IsbnLookupResult } from '../../lib/isbnLookup'
import { fetchAllInParts } from '../../lib/pagination'
import { capitalizeSeriesTitle, parseSeriesPosition } from '../../lib/series'
import { supabase } from '../../lib/supabase'
import type { Edition } from '../../types/catalog'

export class DuplicateIsbnError extends Error {}

export interface CopyFormInput {
  condition: string
  acquiredAt: string
  pricePaid: string
}

export interface NewEditionInput {
  isbn13: string
  title: string
  publisher: string
  volume: string
  format: string
  year: string
  coverUrl: string
  /** Nome da série; vazio, a edição fica sem série. */
  series: string
  seriesPosition: string
  /** Sinopse escrita por quem cadastra; vazia, a edição fica sem. */
  synopsis: string
}

/** Colunas da sinopse a partir do formulário: com texto, origem `manual`; vazia, as duas ficam nulas. */
export function synopsisColumns(synopsis: string) {
  const text = synopsis.trim()
  return text ? { synopsis: text, synopsis_source: 'manual' as const } : { synopsis: null, synopsis_source: null }
}

export async function uploadCoverImage(file: File, isbn13: string): Promise<string> {
  return uploadCoverBlob(await shrinkCover(file), isbn13)
}

/** Envia ao bucket público uma capa já reduzida (ex.: a da fila, ao aprovar) e devolve a URL. */
export async function uploadCoverBlob(cover: Blob, isbn13: string): Promise<string> {
  const path = `${isbn13}-${Date.now()}.jpg`

  const { error } = await supabase.storage.from('covers').upload(path, cover, {
    contentType: 'image/jpeg',
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw error

  const { data } = supabase.storage.from('covers').getPublicUrl(path)
  return data.publicUrl
}

/**
 * Quem chama publica capa direto no catálogo (admin e contas de `trusted_users`)? Os outros mandam a capa
 * para a fila de revisão. O banco garante a regra (migração `moderation`); isto só escolhe o caminho.
 */
export async function canPublishCovers(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_trusted')
  if (error) throw error
  return data === true
}

/** Envia a capa para o bucket privado da fila, na pasta do usuário, e devolve o caminho do arquivo. */
async function uploadPendingCover(file: File, isbn13: string): Promise<string> {
  const { data: session } = await supabase.auth.getSession()
  const userId = session.session?.user.id
  if (!userId) throw new Error('Sem sessão válida para enviar a capa.')
  const path = `${userId}/${isbn13}-${Date.now()}.jpg`

  const { error } = await supabase.storage.from('covers-pending').upload(path, await shrinkCover(file), {
    contentType: 'image/jpeg',
    upsert: false,
  })
  if (error) throw error
  return path
}

/** URL pública do bucket `covers`, terminada em `/` (é o que `getPublicUrl('')` devolve). */
function coversPublicPrefix(): string {
  return supabase.storage.from('covers').getPublicUrl('').data.publicUrl
}

/**
 * Apaga do bucket a capa que deixou de ser usada. Só o admin tem permissão (migração
 * `cover_delete_admin`). Sem permissão o Storage não dá erro, só não apaga nada (como a RLS no
 * PostgREST); por isso confere se voltou o arquivo apagado.
 */
export async function removeCoverImage(url: string | null): Promise<void> {
  const path = coverPathFromUrl(url, coversPublicPrefix())
  if (!path) return

  const { data, error } = await supabase.storage.from('covers').remove([path])
  if (error) throw error
  if (!data?.length) throw new Error(`A capa antiga (${path}) não foi apagada do Storage.`)
}

/** Campos do formulário do exemplar como colunas de `copies`. Usado no cadastro e na edição do exemplar. */
export function copyColumns(form: CopyFormInput) {
  return {
    condition: form.condition || null,
    acquired_at: form.acquiredAt || null,
    // Os formulários só deixam salvar com preço vazio ou válido (`PriceField`).
    price_paid: parsePrice(form.pricePaid),
  }
}

function toCopyRow(editionId: string, form: CopyFormInput) {
  return { edition_id: editionId, ...copyColumns(form) }
}

export async function fetchEditionByIsbn(isbn13: string): Promise<Edition | null> {
  const { data, error } = await supabase.from('editions').select('*').eq('isbn13', isbn13).maybeSingle()
  if (error) throw error
  return data as Edition | null
}

export async function fetchMyCopyCount(editionId: string): Promise<number> {
  const { count, error } = await supabase
    .from('copies')
    .select('id', { count: 'exact', head: true })
    .eq('edition_id', editionId)
  if (error) throw error
  return count ?? 0
}

/** Cria o exemplar e devolve o id dele (a página da edição abre o exemplar recém-criado). */
export async function addCopyToExistingEdition(editionId: string, form: CopyFormInput): Promise<string> {
  const { data, error } = await supabase.from('copies').insert(toCopyRow(editionId, form)).select('id').single()
  if (error) throw error
  return data.id as string
}

/**
 * Cria a edição no catálogo e devolve o id. `DuplicateIsbnError` quando o ISBN acabou de ser cadastrado
 * por outra pessoa. Usado no cadastro (junto com o exemplar) e nas chegadas da loja (sem exemplar).
 */
export async function createEdition(edition: NewEditionInput): Promise<string> {
  const { data, error } = await supabase
    .from('editions')
    .insert({
      isbn13: edition.isbn13,
      title: edition.title,
      publisher: edition.publisher || null,
      volume: edition.volume || null,
      format: edition.format || null,
      year: edition.year ? Number(edition.year) : null,
      cover_url: edition.coverUrl || null,
      ...synopsisColumns(edition.synopsis),
      ...(await seriesColumns(edition.series, edition.seriesPosition)),
    })
    .select('id')
    .single()

  if (error) {
    if (error.code === '23505') {
      throw new DuplicateIsbnError()
    }
    throw error
  }
  return data.id as string
}

/**
 * Cria a edição com a foto da capa. Quem é de confiança publica a capa junto (e fica registrado como
 * `published`); os outros criam a edição sem capa e a foto vai para a fila do admin (`cover_submissions`). A foto sobe antes da edição, como antes:
 * se o envio falhar, nada fica criado pela metade.
 */
export async function createEditionWithCover(
  edition: Omit<NewEditionInput, 'coverUrl'>,
  coverFile: File | null,
): Promise<string> {
  if (!coverFile) return createEdition({ ...edition, coverUrl: '' })
  if (await canPublishCovers()) {
    const coverUrl = await uploadCoverImage(coverFile, edition.isbn13)
    const editionId = await createEdition({ ...edition, coverUrl })
    // Registro para o admin ainda ver o que cada conta de confiança publica (lista de colaboradores).
    // Falhar aqui não desfaz o cadastro: a edição já está salva com a capa.
    const { error } = await supabase.from('cover_submissions').insert({
      edition_id: editionId,
      path: coverPathFromUrl(coverUrl, coversPublicPrefix()) ?? coverUrl,
      status: 'published',
    })
    if (error) console.warn(error)
    return editionId
  }

  const path = await uploadPendingCover(coverFile, edition.isbn13)
  const editionId = await createEdition({ ...edition, coverUrl: '' })
  const { error } = await supabase.from('cover_submissions').insert({ edition_id: editionId, path })
  if (error) throw error
  return editionId
}

export async function createEditionAndCopy(
  edition: Omit<NewEditionInput, 'coverUrl'>,
  coverFile: File | null,
  form: CopyFormInput,
) {
  return addCopyToExistingEdition(await createEditionWithCover(edition, coverFile), form)
}

/** Editora de cada edição do catálogo (com repetição), para ordenar as sugestões pelo uso. Em partes de 1000. */
export async function fetchCatalogPublishers(): Promise<string[]> {
  const rows = await fetchAllInParts(async (from, to) => {
    const { data, error } = await supabase
      .from('editions')
      .select('publisher')
      .not('publisher', 'is', null)
      .order('id')
      .range(from, to)
    if (error) throw error
    return data ?? []
  })
  return rows.map((row) => row.publisher as string)
}

/**
 * Nomes das séries do catálogo, para as sugestões do campo "Série". Só as que têm edição
 * (`editions!inner`): uma série órfã (ex.: criada num cadastro que falhou depois) não deve ser sugerida.
 */
export async function fetchSeriesTitles(): Promise<string[]> {
  const rows = await fetchAllInParts(async (from, to) => {
    // `id` desempata (o nome é único só sem diferenciar maiúsculas) para a ordem ser estável entre as partes.
    const { data, error } = await supabase
      .from('works')
      .select('title, editions!inner(id)')
      .order('title')
      .order('id')
      .range(from, to)
    if (error) throw error
    return data ?? []
  })
  return rows.map((row) => row.title as string)
}

/**
 * Colunas de série de uma edição a partir do formulário. O nome vira o id da série pela função
 * `get_or_create_work` (acha ignorando maiúsculas ou cria; nome novo todo em minúsculas vira título,
 * `capitalizeSeriesTitle`); sem série, o nº na série também fica vazio.
 * Usado no cadastro manual e na edição pelo painel de admin.
 */
export async function seriesColumns(series: string, position: string) {
  if (!series.trim()) return { work_id: null, series_position: null }
  const { data, error } = await supabase.rpc('get_or_create_work', { p_title: capitalizeSeriesTitle(series) })
  if (error) throw error
  return { work_id: data as string, series_position: parseSeriesPosition(position) }
}

/**
 * Dados da edição na BrasilAPI (base da CBL), para pré-preencher o formulário de edição nova. Uma consulta só
 * por código, sem repetir (a BrasilAPI pede para não fazer requisições em laço) e com prazo curto: sem
 * resposta, o formulário abre vazio como antes. `null` quando não achou ou deu qualquer erro.
 */
export async function fetchIsbnLookup(isbn13: string): Promise<IsbnLookupResult | null> {
  if (!isLookupableIsbn(isbn13)) return null
  try {
    const response = await fetch(`https://brasilapi.com.br/api/isbn/v1/${isbn13}`, { signal: AbortSignal.timeout(6000) })
    if (!response.ok) return null
    return (await response.json()) as IsbnLookupResult
  } catch {
    return null
  }
}
