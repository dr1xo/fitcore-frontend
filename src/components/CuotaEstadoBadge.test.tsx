import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CuotaEstado } from '../types/cuota'
import { CuotaEstadoBadge } from './CuotaEstadoBadge'

describe('CuotaEstadoBadge', () => {
  it.each<[CuotaEstado, string, string]>([
    ['pagada', 'Pagada', 'badge--pagada'],
    ['pendiente', 'Pendiente', 'badge--pendiente'],
    ['vencida', 'Vencida', 'badge--vencida'],
  ])(
    'muestra el estado "%s" con la etiqueta "%s" y la clase %s',
    (estado, etiqueta, claseEstado) => {
      render(<CuotaEstadoBadge estado={estado} />)

      const badge = screen.getByText(etiqueta)
      expect(badge).toBeInTheDocument()
      expect(badge).toHaveClass('badge', claseEstado)
    },
  )

  it('no aplica clases de otros estados al mismo tiempo', () => {
    render(<CuotaEstadoBadge estado="vencida" />)

    const badge = screen.getByText('Vencida')
    expect(badge).toHaveClass('badge', 'badge--vencida')
    expect(badge).not.toHaveClass('badge--pagada')
    expect(badge).not.toHaveClass('badge--pendiente')
  })

  it('actualiza la etiqueta y la clase cuando cambia el estado', () => {
    const { rerender } = render(<CuotaEstadoBadge estado="pendiente" />)

    expect(screen.getByText('Pendiente')).toHaveClass(
      'badge',
      'badge--pendiente',
    )

    rerender(<CuotaEstadoBadge estado="pagada" />)

    expect(screen.queryByText('Pendiente')).not.toBeInTheDocument()
    const badge = screen.getByText('Pagada')
    expect(badge).toHaveClass('badge', 'badge--pagada')
    expect(badge).not.toHaveClass('badge--pendiente')
  })
})
