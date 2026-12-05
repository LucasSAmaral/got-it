// Etapa 2 da importação da Panini: dos produtos baixados para edições do catálogo. Funções puras, sem
// rede nem arquivo: quem lê e grava é gerar-mapeamento.mjs. Testes em mapear.test.mjs (rodam no `npm test`).
// As regras vêm do cruzamento com as 94 edições da Panini que já estavam no catálogo (2026-12-05).

import { isValidIsbn13 } from '../../src/lib/isbn.ts'

// Palavras que ficam minúsculas no meio do nome. A loja escreve tudo com inicial maiúscula
// ("Frieren E A Jornada Para O Além"); o catálogo usa "Frieren e a Jornada para o Além".
const MINUSCULAS = new Set(
  'a o as os e de do da dos das em no na nos nas um uma com para por pelo pela pelos pelas ao aos à às sem'.split(' '),
)

/**
 * Preposições, artigos e "e" em minúsculas, menos no começo do nome e logo depois de `:`, ` - ` ou `(`,
 * onde começa um subtítulo ("Berserk - Edição de Luxo", "Homem-Aranha: A Saga do Clone").
 */
export function ajustarCaixa(nome) {
  return nome
    .split(' ')
    .map((palavra, i, palavras) => {
      const anterior = palavras[i - 1]
      const comecoDeTrecho = i === 0 || /[:–-]$/.test(anterior) || /^\(/.test(palavra)
      return !comecoDeTrecho && MINUSCULAS.has(palavra.toLowerCase()) ? palavra.toLowerCase() : palavra
    })
    .join(' ')
}

const VARIANTE = /\s*[-–]?\s*\(?Capa Variante(?:\s+\d+)?\)?\s*$/i
// "Vol. 4", "Vol 4", "Volume 4", com "/60" ou "(44)" depois (o número da série inteira) e qualquer
// subtítulo no fim ("Vol. 12 - Mulher-Maravilha: Direito de Nascença", "Vol. 8 (Omnibus)").
const COM_VOL = /^(.*?)[\s,–-]*\bVol(?:ume)?\.?\s*(\d+)(?:\s*\/\s*(\d+)|\s*\((\d+)\))?(.*)$/i
// Linha editorial com a numeração de cada herói depois do volume da linha: "Coleção Clássica Marvel Vol. 16
// - Hulk Vol. 2", "Ultimate Collection Vol. 03 - Homem-Aranha 02: Mundo Compartilhado". Como em "Vol. 1/57",
// o número da linha é o total (vai para a posição na série) e o do herói é o volume. O nome do herói vem
// logo depois do traço, sem ":" nem "(" no meio: "Liga da Justiça: A Guerra..." e "Robôs Disfarçados
// (Universo Energon 01)" não contam, nem "Parte 2", que é parte de uma história, nem número de 4 algarismos
// ou mais, que é nome ("Ratópolis 20802").
const NUMERO_DO_HEROI = /^\s*[-–]\s*([^:()\d]+?)\s+(?:Vol\.?\s*)?(\d{1,3})\b/i
// Número no fim do nome: "Wild Strawberry 03", "Superman 06/83", "Almanaque da Mônica (2021) - 25", "#4".
// Até 3 algarismos e separado por espaço, traço ou "#": "Batman 1989" e "Homem-Aranha 2099" ficam sem volume.
const NO_FIM = /^(.*?)(?:[\s–-]+(?:#|N\.?\s?º\s?)?|#)(\d{1,3})(?:\s*\/\s*(\d+))?$/
// Parênteses no fim com um número secundário: a parte de dentro da série ("Jojo's Bizarre Adventure 47
// (Parte 6: Stone Ocean Vol. 08)"), a linha editorial ("Pato Donald: O Tesouro do Pirata (Coleção Carl
// Barks Vol. 1)") ou o total da minissérie ("Dupla Letal 03 (de 3)"). Saem antes de procurar o volume.
// "(44)" de "Vol. 1 (44)" fica: é o número da coleção, lido por COM_VOL.
const PARENTESES_SECUNDARIOS = /\s*\((?:[^()]*\bVol\b[^()]*|de \d+)\)\s*$/i

/**
 * Separa o nome em série e número: `{ base, volume, numeroSerie, variante }`. `volume` é texto sem zeros
 * à esquerda, como no catálogo ("01" → "1"), ou `null` quando o nome não tem número (edição única).
 * `numeroSerie` é o número total, contando todas as temporadas ou todos os heróis da linha: o 57 de "Vol. 1/57"
 * e o 44 de "Vol. 1 (44)" (a Panini numera a temporada e o total), e o 16 de "Coleção Clássica Marvel Vol. 16
 * - Hulk Vol. 2". O catálogo usa em `series_position`, que a página da série mostra como "Nº 57". `variante`: o nome
 * diz "Capa Variante", cujo número é o da capa e não o da edição.
 */
export function separarVolume(nome) {
  const variante = VARIANTE.test(nome)
  const principal = nome.replace(VARIANTE, '').trim().replace(PARENTESES_SECUNDARIOS, '')
  const achado = principal.match(COM_VOL) ?? principal.match(NO_FIM)
  if (!achado) return { base: principal, volume: null, numeroSerie: null, variante }
  const [, base, volumeNoNome, numeroA, numeroB, resto] = achado
  const heroi = !numeroA && !numeroB ? resto?.match(NUMERO_DO_HEROI) : null
  const doHeroi = heroi && !/\bparte$/i.test(heroi[1]) ? heroi[2] : null
  const numeroSerie = doHeroi ? volumeNoNome : (numeroA ?? numeroB)
  return {
    base: base.replace(/[\s,:–-]+$/, '').trim() || principal,
    volume: String(Number(doHeroi ?? volumeNoNome)),
    numeroSerie: numeroSerie ? Number(numeroSerie) : null,
    variante,
  }
}

/**
 * Formato do catálogo (`FORMATS` em src/features/register/constants.ts). Tankobon é Mangá; grampeado
 * (Canoa) ou até 72 páginas é Banca (Absolute Superman 01 tem capa cartão e 64 páginas e está como
 * Banca); acima disso é Encadernado. Sem páginas nem encadernação conhecida, fica sem formato.
 */
export function formatoDe(atributos) {
  const paginas = Number(atributos['Quantidade de páginas']) || 0
  const encadernacao = atributos['Encadernação'] ?? ''
  if (atributos['Tipo de publicação'] === 'Tankobon') return 'Mangá'
  if (encadernacao === 'Canoa') return 'Banca'
  if (paginas > 0) return paginas <= 72 ? 'Banca' : 'Encadernado'
  return /capa dura/i.test(encadernacao) ? 'Encadernado' : null
}

/** Por que o produto fica fora do catálogo, ou `null` se entra. */
export function motivoExclusao({ isbn, marca, nome, atributos }) {
  if (!isbn || !isValidIsbn13(isbn)) return 'sem ISBN válido'
  if (!marca) return 'figurinhas e cards (produto sem marca)'
  if (atributos['Tipo de publicação'] === 'Pack, kit & box' && /^(box|coleção completa)\b/i.test(nome)) return 'box ou coleção completa'
  if (/\bpara colorir\b/i.test(nome)) return 'livro para colorir'
  return null
}

const lista = (texto) => (texto ? texto.split(',').map((parte) => parte.trim()).filter(Boolean) : [])

/**
 * A edição que um produto vira. `serie` só existe quando o nome tem número: edição única (sem número)
 * fica sem série, porque série é a história e não a linha editorial ("DC de Bolso").
 * Campos com acento são do catálogo (`title`, `volume`...); os em português são para revisão e para as
 * próximas etapas.
 */
export function mapearProduto(produto) {
  const { atributos } = produto
  // A loja escreve "Jojo´s" e "Jojo's": com o acento agudo no lugar do apóstrofo seriam duas séries.
  const nome = ajustarCaixa(produto.nome.trim().replace(/[´’]/g, "'"))
  const { base, volume, numeroSerie, variante } = separarVolume(nome)
  const ano = Number(atributos['Ano de publicação'])
  return {
    isbn13: produto.isbn,
    title: nome,
    volume,
    publisher: 'Panini',
    format: formatoDe(atributos),
    year: Number.isInteger(ano) && ano > 1900 ? ano : null,
    serie: volume ? base : null,
    numeroSerie,
    variante,
    tipoObra: atributos['Tipo de publicação'] === 'Tankobon' || produto.marca === 'Planet Manga' ? 'manga' : 'quadrinho',
    autores: lista(atributos.Autores),
    marca: produto.marca,
    colecao: atributos['Coleção'] ?? null,
    conteudoOriginal: atributos['Conteúdo original'] ?? null,
    url: produto.url,
  }
}

const chaveEdicao = ({ serie, title, volume }) => `${(serie ?? title).toLowerCase()}|${volume}`

/**
 * Todos os produtos de uma vez: `{ edicoes, excluidos, repetidos }`. O mesmo ISBN em mais de um produto:
 * - se é a mesma edição (mesma série e volume, duas páginas da loja), vale o primeiro e os outros vão
 *   para `repetidos`;
 * - se são edições diferentes, todas ficam fora. Quase sempre é o EAN de revista de banca (789/977), que é
 *   do título e não do número (o número vai no código extra, que o scanner não lê); às vezes é erro da loja
 *   (35 volumes de A Espada Selvagem de Conan com o mesmo ISBN). `isbn13` é único no banco e o scanner
 *   confundiria uma com a outra: a comunidade cadastra à mão, se fizer falta.
 */
export function mapearProdutos(produtos) {
  const existentes = produtos.filter(({ status }) => status === 200)
  const recusados = existentes
    .map((produto) => ({ produto, motivo: motivoExclusao(produto) }))
    .filter(({ motivo }) => motivo)
    .map(({ produto, motivo }) => ({ nome: produto.nome, isbn: produto.isbn, motivo, url: produto.url }))
  const aceitos = existentes.filter((produto) => !motivoExclusao(produto)).map(mapearProduto)
  const porIsbn = Object.groupBy(aceitos, ({ isbn13 }) => isbn13)
  const compartilhado = (isbn13) => new Set(porIsbn[isbn13].map(chaveEdicao)).size > 1
  const unicos = aceitos.filter(({ isbn13 }) => !compartilhado(isbn13))
  const compartilhados = aceitos
    .filter(({ isbn13 }) => compartilhado(isbn13))
    .map(({ title, isbn13, url }) => ({
      nome: title,
      isbn: isbn13,
      motivo: 'ISBN compartilhado por edições diferentes',
      url,
    }))
  const primeiroIndice = new Map(unicos.map((edicao, i) => [edicao.isbn13, i]).reverse())
  return {
    edicoes: unicos.filter((edicao, i) => primeiroIndice.get(edicao.isbn13) === i),
    excluidos: [...recusados, ...compartilhados],
    repetidos: unicos.filter((edicao, i) => primeiroIndice.get(edicao.isbn13) !== i),
  }
}
