// O que os scripts da importação da Panini dividem. Funções puras; testes em comum.test.mjs.

/**
 * `[pasta] [--limite N]`. Sem pasta, `pastaPadrao`. O índice de `--limite` só é descartado quando a
 * opção existe: com -1, `iLimite + 1` seria 0 e a pasta sumiria (bug real, que mandou um teste para a
 * pasta de verdade).
 */
export function lerArgumentos(argv, pastaPadrao) {
  const iLimite = argv.indexOf('--limite')
  if (iLimite < 0) return { pasta: argv[0] ?? pastaPadrao, limite: Infinity }
  const limite = Number(argv[iLimite + 1])
  if (!(limite > 0)) throw new Error('--limite precisa de um número maior que zero')
  const posicionais = argv.filter((_, i) => i !== iLimite && i !== iLimite + 1)
  return { pasta: posicionais[0] ?? pastaPadrao, limite }
}

export function duracao(ms) {
  const minutos = Math.round(ms / 60_000)
  return minutos < 60 ? `${minutos} min` : `${Math.floor(minutos / 60)} h ${minutos % 60} min`
}
