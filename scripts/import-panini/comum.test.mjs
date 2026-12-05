import { describe, expect, it } from 'vitest'
import { duracao, lerArgumentos } from './comum.mjs'

describe('lerArgumentos', () => {
  it('usa a pasta passada, com ou sem --limite, em qualquer ordem', () => {
    expect(lerArgumentos(['/tmp/x'], '/padrao')).toEqual({ pasta: '/tmp/x', limite: Infinity })
    expect(lerArgumentos(['/tmp/x', '--limite', '3'], '/padrao')).toEqual({ pasta: '/tmp/x', limite: 3 })
    expect(lerArgumentos(['--limite', '3', '/tmp/x'], '/padrao')).toEqual({ pasta: '/tmp/x', limite: 3 })
  })

  it('sem pasta, usa a padrão', () => {
    expect(lerArgumentos([], '/padrao')).toEqual({ pasta: '/padrao', limite: Infinity })
    expect(lerArgumentos(['--limite', '5'], '/padrao')).toEqual({ pasta: '/padrao', limite: 5 })
  })

  it('recusa --limite sem número', () => {
    expect(() => lerArgumentos(['--limite'], '/padrao')).toThrow()
    expect(() => lerArgumentos(['--limite', '0'], '/padrao')).toThrow()
  })
})

describe('duracao', () => {
  it('mostra minutos e, a partir de uma hora, horas e minutos', () => {
    expect(duracao(5 * 60_000)).toBe('5 min')
    expect(duracao(75 * 60_000)).toBe('1 h 15 min')
  })
})
