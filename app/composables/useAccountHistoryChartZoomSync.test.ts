import { describe, expect, it } from 'vitest'
import { parseHistoryDate, resolveSharedZoomWindow } from './useAccountHistoryChartZoomSync'

const history = ['2024-01-01', '2024-02-01', '2024-03-01', '2024-04-01'].map((fecha) => ({ fecha }))

describe('resolveSharedZoomWindow', () => {
  it('sin datos no hay ventana', () => {
    expect(resolveSharedZoomWindow([], null)).toBeNull()
  })

  it('sin ventana propuesta muestra todas las fechas del historial', () => {
    expect(resolveSharedZoomWindow(history, null)).toEqual({
      start: parseHistoryDate('2024-01-01'),
      end: parseHistoryDate('2024-04-01'),
    })
  })

  it('clampa la ventana a las fechas disponibles', () => {
    expect(
      resolveSharedZoomWindow(history, {
        start: parseHistoryDate('2023-06-01'),
        end: parseHistoryDate('2025-01-01'),
      }),
    ).toEqual({
      start: parseHistoryDate('2024-01-01'),
      end: parseHistoryDate('2024-04-01'),
    })
  })

  it('clampa solo el extremo que se sale', () => {
    expect(
      resolveSharedZoomWindow(history, {
        start: parseHistoryDate('2023-12-01'),
        end: parseHistoryDate('2024-03-01'),
      }),
    ).toEqual({
      start: parseHistoryDate('2024-01-01'),
      end: parseHistoryDate('2024-03-01'),
    })
  })

  it('una ventana fuera del historial vuelve al rango completo', () => {
    expect(
      resolveSharedZoomWindow(history, {
        start: parseHistoryDate('2020-01-01'),
        end: parseHistoryDate('2020-02-01'),
      }),
    ).toEqual({
      start: parseHistoryDate('2024-01-01'),
      end: parseHistoryDate('2024-04-01'),
    })
  })
})
