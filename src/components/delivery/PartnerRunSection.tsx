import { useState } from 'react'
import { ApiError } from '../../lib/api'
import { formatMoney, formatTime, type DeliveryOrder } from '../../lib/delivery'
import { PARTNER_RUN_LABEL, partnersApi, type PartnerRun } from '../../lib/partners'

interface Props {
  token: string
  order: DeliveryOrder
  run: PartnerRun | null
  onRun: (run: PartnerRun) => void
}

const TONE: Record<string, string> = {
  offered: 'bg-[var(--amber-100)] text-[var(--amber-500)]',
  accepted: 'bg-[var(--blue-100)] text-[var(--blue-500)]',
  at_store: 'bg-[var(--amber-100)] text-[var(--amber-500)]',
  collected: 'bg-[var(--blue-100)] text-[var(--blue-500)]',
  in_route: 'bg-[var(--blue-100)] text-[var(--blue-500)]',
  delivered: 'bg-[var(--green-100)] text-[var(--green-600)]',
  canceled: 'bg-[var(--red-100)] text-[var(--red-500)]',
}

// Etiqueta curta para o cartão do pedido.
export function PartnerRunBadge({ run }: { run: PartnerRun | null | undefined }) {
  if (!run || run.status === 'canceled') return null
  return (
    <p className={`mt-1.5 inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${TONE[run.status]}`}>
      <span className="truncate">
        {run.courier ? `${run.courier.name.split(' ')[0]} · ` : ''}
        {PARTNER_RUN_LABEL[run.status]}
      </span>
    </p>
  )
}

// Bloco do pedido: situação da corrida, liberar pelo código de retirada e ações.
export function PartnerRunSection({ token, order, run, onRun }: Props) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const finishedOrder = order.status === 'completed' || order.status === 'canceled'

  if (order.fulfillment_type === 'pickup') return null
  if (!run && (finishedOrder || order.courier)) return null

  async function act(action: () => Promise<PartnerRun>) {
    setBusy(true)
    setError(null)
    try {
      onRun(await action())
      setCode('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível concluir.')
    } finally {
      setBusy(false)
    }
  }

  const button =
    'rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition disabled:opacity-60'

  return (
    <div className="no-print mt-4 rounded-xl border border-[var(--border)] bg-[var(--page)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-wide text-[var(--muted)] uppercase">Entregador parceiro</p>
        {run && (
          <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${TONE[run.status]}`}>{PARTNER_RUN_LABEL[run.status]}</span>
        )}
      </div>

      {!run || run.status === 'canceled' ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {run?.cancel_reason && <p className="w-full text-[12.5px] text-[var(--ink-soft)]">{run.cancel_reason}</p>}
          {!finishedOrder && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => partnersApi.offer(token, order.id))}
              className={`${button} bg-[var(--blue-500)] text-white hover:bg-[var(--blue-700)]`}
            >
              Oferecer para os entregadores parceiros
            </button>
          )}
        </div>
      ) : (
        <div className="mt-2 grid gap-2 text-[13px] text-[var(--ink)]">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Corrida <b>#{run.code}</b> · {formatMoney(run.fee)}
            </span>
            {run.courier && (
              <span>
                <b>{run.courier.name}</b>
                {run.courier.phone ? ` · ${run.courier.phone}` : ''}
                {run.courier.vehicle ? ` · ${run.courier.vehicle}` : ''}
              </span>
            )}
          </div>
          {run.courier?.lat && run.courier?.lng && ['accepted', 'at_store', 'collected', 'in_route'].includes(run.status) && (
            <a
              href={`https://www.google.com/maps?q=${run.courier.lat},${run.courier.lng}`}
              target="_blank"
              rel="noreferrer"
              className="text-[12.5px] font-semibold text-[var(--blue-500)] hover:underline"
            >
              Ver onde o entregador está (atualizado às {formatTime(run.courier.location_at)})
            </a>
          )}

          {(run.status === 'accepted' || run.status === 'at_store') && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                placeholder="Código do entregador"
                className="w-[170px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[14px] tracking-widest text-[var(--ink)] focus:border-[var(--blue-500)] focus:outline-none"
              />
              <button
                type="button"
                disabled={busy || code.length < 4}
                onClick={() => act(() => partnersApi.release(token, run.id, code))}
                className={`${button} bg-[var(--green-600)] text-white`}
              >
                Liberar pedido
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act(() => partnersApi.reoffer(token, run.id))}
                className={`${button} text-[var(--ink-soft)] hover:bg-[var(--surface)]`}
              >
                Tirar entregador
              </button>
            </div>
          )}

          {(run.status === 'collected' || run.status === 'in_route') && (
            <p className="text-[12.5px] text-[var(--ink-soft)]">
              Código de entrega do cliente: <b className="font-mono text-[var(--ink)]">{run.delivery_code}</b> (4 últimos números do celular dele; o cliente vê no cardápio)
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {(run.status === 'collected' || run.status === 'in_route') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => act(() => partnersApi.delivered(token, run.id))}
                className={`${button} bg-[var(--blue-100)] text-[var(--blue-500)]`}
              >
                Confirmar entrega sem código
              </button>
            )}
            {run.status !== 'delivered' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => act(() => partnersApi.cancel(token, run.id))}
                className={`${button} text-[var(--red-500)] hover:bg-[var(--red-100)]`}
              >
                Cancelar corrida
              </button>
            )}
          </div>

          {run.delivered_at && <p className="text-[12.5px] text-[var(--green-600)]">Entregue às {formatTime(run.delivered_at)}</p>}
        </div>
      )}

      {error && <p className="mt-2 text-[12.5px] font-medium text-[var(--red-500)]">{error}</p>}
    </div>
  )
}
