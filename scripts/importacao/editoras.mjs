// O que muda de uma editora para outra nas etapas 3 a 6 (séries, conflitos, capas e migração), cujos scripts
// ficam em scripts/import-panini/ e servem a todas as importações. A editora vem de `--editora <chave>`; sem a
// opção, Panini, para os comandos já registrados em docs/planos.md continuarem valendo. Teste em
// editoras.test.mjs.

export const EDITORAS = {
  panini: {
    nome: 'Panini',
    pasta: 'panini-import',
    lote: 'panini-2026-12',
    pastaNoBucket: 'panini',
    // Data no nome das migrações de dados (`<data>01<parte>00_import_<chave>_catalog_<n>.sql`).
    dataMigracao: '20261205',
  },
  mythos: {
    nome: 'Mythos',
    pasta: 'mythos-import',
    lote: 'mythos-2026-12',
    pastaNoBucket: 'mythos',
    dataMigracao: '20261211',
  },
  'pipoca-nanquim': {
    nome: 'Pipoca & Nanquim',
    pasta: 'pipoca-nanquim-import',
    lote: 'pipoca-nanquim-2026-12',
    pastaNoBucket: 'pipoca-nanquim',
    dataMigracao: '20261223',
  },
  jbc: {
    nome: 'JBC',
    pasta: 'jbc-import',
    lote: 'jbc-2026-12',
    pastaNoBucket: 'jbc',
    dataMigracao: '20261224',
    // A loja mostra a capa no meio de um quadrado de cor lisa: baixar-capas.mjs tira essa moldura.
    recortarMoldura: true,
  },
  // O que a Panini lançou depois do primeiro lote: mesmos scripts da Panini, só as páginas novas do sitemap.
  'panini-novidades': {
    nome: 'Panini',
    pasta: 'panini-novidades-import',
    lote: 'panini-2026-12-novidades',
    pastaNoBucket: 'panini',
    dataMigracao: '20261224',
    // Hora no nome das migrações: depois das da JBC, que saem no mesmo dia.
    horaMigracao: '02',
  },
}

/**
 * Tira `--editora <chave>` de `argv` e devolve `{ editora, argv }`, com `editora.chave` e o resto dos
 * argumentos para `lerArgumentos` e as opções de cada script.
 */
export function lerEditora(argv) {
  const i = argv.indexOf('--editora')
  const chave = i < 0 ? 'panini' : argv[i + 1]
  if (!EDITORAS[chave]) throw new Error(`--editora precisa ser uma de: ${Object.keys(EDITORAS).join(', ')}`)
  return { editora: { chave, ...EDITORAS[chave] }, argv: i < 0 ? argv : argv.filter((_, j) => j !== i && j !== i + 1) }
}

/**
 * Nome do arquivo da parte `n` (1, 2...) da migração de dados: um minuto depois da outra, para ficarem em ordem.
 * A hora é 01, ou `horaMigracao` quando duas editoras saem no mesmo dia.
 */
export function nomeDaParte(editora, n) {
  const hora = editora.horaMigracao ?? '01'
  return `${editora.dataMigracao}${hora}${String(n - 1).padStart(2, '0')}00_import_${editora.chave.replaceAll('-', '_')}_catalog_${n}.sql`
}
