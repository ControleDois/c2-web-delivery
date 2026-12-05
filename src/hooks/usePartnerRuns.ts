import { useCallback, useEffect, useState } from 'react'
import { connectSocket } from '../lib/socket'
import { partnersApi, type PartnerRun } from '../lib/partners'
import type { AuthCompany, AuthSession } from '../lib/auth'

// Corridas dos entregadores parceiros, por pedido, com a posição do entregador ao vivo.
export function usePartnerRuns(session: AuthSession, company: AuthCompany) {
  const [runs, setRuns] = useState<Record<string, PartnerRun>>({})
  const token = session.token.token

  const put = useCallback((run: PartnerRun) => {
    setRuns((current) => {
      const previous = current[run.delivery_order_id]
      // corrida cancelada não apaga uma corrida nova do mesmo pedido
      if (previous && previous.id !== run.id && run.status === 'canceled') return current
      return { ...current, [run.delivery_order_id]: run }
    })
  }, [])

  const reload = useCallback(async () => {
    try {
      const list = await partnersApi.runs(token, company.id)
      const next: Record<string, PartnerRun> = {}
      for (const run of list) {
        const previous = next[run.delivery_order_id]
        if (!previous || previous.status === 'canceled') next[run.delivery_order_id] = run
      }
      setRuns(next)
    } catch {
      // sem a rota (servidor antigo) o quadro segue normal
    }
  }, [token, company.id])

  useEffect(() => {
    void reload()
    const timer = setInterval(reload, 45000)
    return () => clearInterval(timer)
  }, [reload])

  useEffect(() => {
    const socket = connectSocket(company.id)
    const onRun = (payload: { run?: PartnerRun }) => payload?.run && put(payload.run)
    const onLocation = (payload: { delivery_order_id: string; lat: number; lng: number; at: string }) => {
      setRuns((current) => {
        const run = current[payload.delivery_order_id]
        if (!run?.courier) return current
        return {
          ...current,
          [payload.delivery_order_id]: { ...run, courier: { ...run.courier, lat: payload.lat, lng: payload.lng, location_at: payload.at } },
        }
      })
    }
    socket.on('courier:run:updated', onRun)
    socket.on('courier:location', onLocation)
    return () => {
      socket.off('courier:run:updated', onRun)
      socket.off('courier:location', onLocation)
    }
  }, [company.id, put])

  return { runs, put, reload }
}
