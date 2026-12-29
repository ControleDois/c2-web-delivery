import { useState } from 'react'
import {
  cancelNnfoodOrder,
  fetchNnfoodCancellationReasons,
  formatMoney,
  type CancellationReason,
  type DeliveryOrder,
} from '../../lib/delivery'

const DELIVERED_BY = {
  store: 'Entrega feita pela loja',
  platform: 'Entrega feita pela 99Food',
  pickup: 'Cliente retira na loja',
}

const OTHER_REASON = '1080'

// O que a 99Food manda além do pedido comum: quem entrega, o que cobrar, códigos e descontos.
export function NnfoodOrderInfo({ order }: { order: DeliveryOrder }) {
  const details = order.external_details
  if (order.origin !== '99food' || !details) return null

  const lines: [string, string][] = [
    ['Entrega', DELIVERED_BY[details.delivered_by]],
    ['Pagamento', details.paid_online ? 'Já pago online, nada a cobrar' : `Cobrar ${formatMoney(details.amount_to_collect)} do cliente`],
  ]
  if (details.change > 0) lines.push(['Troco', `${formatMoney(details.change)} (para ${formatMoney(details.change_for)})`])
  if (details.locator) lines.push(['Localizador', details.locator])
  if (details.pickup_code) lines.push(['Código de retirada', details.pickup_code])
  if (details.contact_phone) lines.push(['Telefone pela 99Food', details.contact_phone])
  if (details.courier_name) {
    lines.push(['Entregador da 99Food', [details.courier_name, details.courier_phone].filter(Boolean).join(' · ')])
  }
  if (details.service_fee > 0) lines.push(['Taxa de serviço', formatMoney(details.service_fee)])
  if (details.other_fees > 0) lines.push(['Outras taxas', formatMoney(details.other_fees)])
  if (details.discount_store > 0) lines.push(['Desconto pago pela loja', `- ${formatMoney(details.discount_store)}`])
  if (details.discount_platform > 0) lines.push(['Desconto pago pela 99Food', `- ${formatMoney(details.discount_platform)}`])
  lines.push(['Talheres', details.need_cutlery ? 'Enviar' : 'Não enviar'])
  if (order.external_order_id) lines.push(['ID na 99Food', order.external_order_id])

  return (
    <div className="mt-3 rounded-xl border border-[var(--border)] p-4">
      {(details.canceled_by || details.alert) && (
        <p className="mb-2 rounded-lg bg-[var(--red-100)] px-3 py-2 text-[12.5px] font-semibold text-[var(--red-500)]">
          {details.canceled_by || details.alert}
        </p>
      )}
      <dl className="grid gap-1 text-[13px]">
        {lines.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="flex-none text-[var(--ink-soft)]">{label}</dt>
            <dd className="text-right font-semibold break-all text-[var(--ink)]">{value}</dd>
          </div>
        ))}
      </dl>
      {details.handover_url && (
        <a
          href={details.handover_url}
          target="_blank"
          rel="noreferrer"
          className="no-print mt-2 inline-block text-[12.5px] font-semibold text-[var(--blue-700)] hover:underline"
        >
          Confirmar entrega na página da 99Food
        </a>
      )}
      {details.unlinked_items.length > 0 && (
        <p className="no-print mt-2 text-[11.5px] text-[var(--muted)]">
          Sem vínculo com um produto do sistema: {details.unlinked_items.join(', ')}. Use o mesmo nome no cadastro do
          produto para dar baixa no estoque.
        </p>
      )}
    </div>
  )
}

interface NnfoodCancelProps {
  token: string
  orderId: string
  disabled: boolean
}

// A 99Food exige um motivo da lista dela. O quadro se atualiza pelo aviso do servidor.
export function NnfoodCancel({ token, orderId, disabled }: NnfoodCancelProps) {
  const [reasons, setReasons] = useState<CancellationReason[] | null>(null)
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'A 99Food não aceitou o cancelamento.')
    } finally {
      setBusy(false)
    }
  }

  if (!reasons) {
    return (
      <>
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => run(async () => setReasons(await fetchNnfoodCancellationReasons(token, orderId)))}
          className="rounded-xl px-3.5 py-2.5 text-[13px] font-bold text-[var(--red-500)] hover:bg-[var(--red-100)] disabled:opacity-60"
        >
          Cancelar pedido
        </button>
        {error && <span className="text-[12px] text-[var(--red-500)]">{error}</span>}
      </>
    )
  }

  const needsNote = code === OTHER_REASON && !note.trim()

  return (
    <div className="flex w-full flex-col gap-2 rounded-xl border border-[var(--border)] p-3">
      <select
        value={code}
        onChange={(event) => setCode(event.target.value)}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-[13px] text-[var(--ink)]"
      >
        <option value="">Escolha o motivo do cancelamento</option>
        {reasons.map((reason) => (
          <option key={reason.code} value={reason.code}>
            {reason.description}
          </option>
        ))}
      </select>
      {code === OTHER_REASON && (
        <input
          value={note}
          maxLength={200}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Explique o motivo"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-[13px] text-[var(--ink)]"
        />
      )}
      {error && <p className="text-[12px] font-medium text-[var(--red-500)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => setReasons(null)}
          className="rounded-xl px-3.5 py-2 text-[13px] font-semibold text-[var(--ink-soft)]"
        >
          Voltar
        </button>
        <button
          type="button"
          disabled={!code || needsNote || busy}
          onClick={() => run(() => cancelNnfoodOrder(token, orderId, code, note.trim()).then(() => setReasons(null)))}
          className="rounded-xl bg-[var(--red-500)] px-3.5 py-2 text-[13px] font-bold text-white disabled:opacity-60"
        >
          {busy ? 'Cancelando…' : 'Confirmar cancelamento'}
        </button>
      </div>
    </div>
  )
}
