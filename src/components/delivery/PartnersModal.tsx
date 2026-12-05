import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../../lib/api'
import { formatMoney } from '../../lib/delivery'
import { partnersApi, type PartnerLink, type PartnerSettings, type PartnerSettlement } from '../../lib/partners'
import { CloseIcon } from '../icons'

interface Props {
  token: string
  companyId: string
  onClose: () => void
}

const LINK_LABEL: Record<PartnerLink['status'], { label: string; tone: string }> = {
  pending: { label: 'Pedindo para entregar', tone: 'bg-[var(--amber-100)] text-[var(--amber-500)]' },
  approved: { label: 'Aprovado', tone: 'bg-[var(--green-100)] text-[var(--green-600)]' },
  rejected: { label: 'Recusado', tone: 'bg-[var(--red-100)] text-[var(--red-500)]' },
  blocked: { label: 'Bloqueado', tone: 'bg-[var(--red-100)] text-[var(--red-500)]' },
}

function monthRange() {
  const now = new Date()
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return { start: iso(new Date(now.getFullYear(), now.getMonth(), 1)), end: iso(now) }
}

// Entregadores parceiros: ligar/desligar, valor padrão da corrida, aprovar quem pediu e o acerto do período.
export function PartnersModal({ token, companyId, onClose }: Props) {
  const [tab, setTab] = useState<'links' | 'settlement'>('links')
  const [settings, setSettings] = useState<PartnerSettings | null>(null)
  const [fee, setFee] = useState('')
  const [links, setLinks] = useState<PartnerLink[] | null>(null)
  const [range, setRange] = useState(monthRange)
  const [settlement, setSettlement] = useState<PartnerSettlement | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : 'Não foi possível concluir.')

  const loadLinks = useCallback(() => partnersApi.links(token, companyId).then(setLinks).catch(fail), [token, companyId])

  useEffect(() => {
    partnersApi
      .settings(token, companyId)
      .then((data) => {
        setSettings(data)
        setFee(data.courier_fee_default ? String(data.courier_fee_default).replace('.', ',') : '')
      })
      .catch(fail)
    void loadLinks()
  }, [token, companyId, loadLinks])

  useEffect(() => {
    if (tab !== 'settlement') return
    partnersApi.settlement(token, companyId, range.start, range.end).then(setSettlement).catch(fail)
  }, [tab, token, companyId, range])

  async function saveSettings(data: Partial<PartnerSettings>) {
    setBusy(true)
    setError(null)
    try {
      setSettings(await partnersApi.saveSettings(token, companyId, data))
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  async function setLink(link: PartnerLink, status: PartnerLink['status']) {
    setBusy(true)
    setError(null)
    try {
      await partnersApi.setLink(token, link.id, status)
      await loadLinks()
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  async function markPaid(courierId: string) {
    setBusy(true)
    setError(null)
    try {
      await partnersApi.markPaid(token, companyId, courierId, range.start, range.end)
      setSettlement(await partnersApi.settlement(token, companyId, range.start, range.end))
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  const small = 'rounded-lg px-2.5 py-1 text-[12px] font-bold transition disabled:opacity-60'
  const tabClass = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-[12.5px] font-bold ${active ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm' : 'text-[var(--muted)]'}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="flex max-h-[92svh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl bg-[var(--surface)] shadow-[var(--card-shadow)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] p-5">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--ink)]">Entregadores parceiros</h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--ink-soft)]">
              Entregadores do app C2 Entregador. A corrida é oferecida quando o pedido entra em produção; o primeiro que aceitar leva. O
              pagamento é feito por vocês.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--page)] hover:text-[var(--ink)]"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-3 overflow-y-auto p-5">
          {settings && (
            <div className="flex flex-wrap items-end gap-3 rounded-xl bg-[var(--page)] p-3">
              <label className="flex items-center gap-2 text-[13px] font-semibold text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={settings.courier_partners_enabled}
                  disabled={busy}
                  onChange={(event) => saveSettings({ courier_partners_enabled: event.target.checked })}
                  className="h-4 w-4"
                />
                Usar entregadores parceiros
              </label>
              <label className="grid gap-1 text-[11px] font-bold tracking-wide text-[var(--muted)] uppercase">
                Valor padrão da corrida
                <input
                  value={fee}
                  onChange={(event) => setFee(event.target.value)}
                  onBlur={() => {
                    const value = Number(fee.replace(/\./g, '').replace(',', '.') || 0)
                    if (Number.isFinite(value) && value !== settings.courier_fee_default) void saveSettings({ courier_fee_default: value })
                  }}
                  inputMode="decimal"
                  placeholder="0,00"
                  className="w-[120px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-normal tracking-normal text-[var(--ink)] normal-case focus:border-[var(--blue-500)] focus:outline-none"
                />
              </label>
              <p className="w-full text-[11.5px] text-[var(--ink-soft)]">
                O valor do bairro (campo “Valor do entregador” no cadastro de bairros) tem prioridade. Sem nenhum dos dois, vale a taxa de
                entrega cobrada do cliente.
              </p>
            </div>
          )}

          <div className="flex w-fit gap-1 rounded-xl bg-[var(--page)] p-1">
            <button type="button" className={tabClass(tab === 'links')} onClick={() => setTab('links')}>
              Entregadores
            </button>
            <button type="button" className={tabClass(tab === 'settlement')} onClick={() => setTab('settlement')}>
              Acerto
            </button>
          </div>

          {tab === 'links' ? (
            links === null ? (
              <p className="text-[13px] text-[var(--muted)]">Carregando…</p>
            ) : links.length === 0 ? (
              <p className="text-[13px] text-[var(--muted)]">
                Nenhum entregador pediu para entregar ainda. Eles se cadastram no app C2 Entregador e escolhem a sua empresa.
              </p>
            ) : (
              links.map((link) => (
                <div key={link.id} className="grid gap-2 rounded-xl border border-[var(--border)] p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-[var(--ink)]">
                        {link.courier?.name}
                        {link.courier?.is_online && <span className="ml-2 text-[11px] font-bold text-[var(--green-600)]">● disponível</span>}
                      </p>
                      <p className="text-[12px] text-[var(--ink-soft)]">
                        {[link.courier?.phone, [link.courier?.vehicle, link.courier?.plate].filter(Boolean).join(' · ')]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {link.courier?.pix_key && <p className="text-[12px] text-[var(--ink-soft)]">Pix: {link.courier.pix_key}</p>}
                      <p className="text-[12px] text-[var(--muted)]">{link.runs_this_month} entregas neste mês</p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold ${LINK_LABEL[link.status].tone}`}>
                      {LINK_LABEL[link.status].label}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {link.status !== 'approved' && (
                      <button type="button" disabled={busy} onClick={() => setLink(link, 'approved')} className={`${small} bg-[var(--green-600)] text-white`}>
                        Aprovar
                      </button>
                    )}
                    {link.status === 'pending' && (
                      <button type="button" disabled={busy} onClick={() => setLink(link, 'rejected')} className={`${small} bg-[var(--page)] text-[var(--ink-soft)]`}>
                        Recusar
                      </button>
                    )}
                    {link.status !== 'blocked' && (
                      <button type="button" disabled={busy} onClick={() => setLink(link, 'blocked')} className={`${small} text-[var(--red-500)] hover:bg-[var(--red-100)]`}>
                        Bloquear
                      </button>
                    )}
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-wrap gap-2">
                {(['start', 'end'] as const).map((key) => (
                  <label key={key} className="grid gap-1 text-[11px] font-bold tracking-wide text-[var(--muted)] uppercase">
                    {key === 'start' ? 'De' : 'Até'}
                    <input
                      type="date"
                      value={range[key]}
                      onChange={(event) => setRange((current) => ({ ...current, [key]: event.target.value }))}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[13px] font-normal text-[var(--ink)]"
                    />
                  </label>
                ))}
              </div>
              {settlement && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <Stat label="Entregas" value={String(settlement.runs)} />
                    <Stat label="Total" value={formatMoney(settlement.total)} />
                    <Stat label="Em aberto" value={formatMoney(settlement.open_total)} />
                  </div>
                  {settlement.couriers.length === 0 && <p className="text-[13px] text-[var(--muted)]">Nenhuma entrega no período.</p>}
                  {settlement.couriers.map((item) => (
                    <div key={item.courier_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3">
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[var(--ink)]">{item.name}</p>
                        <p className="text-[12px] text-[var(--ink-soft)]">
                          Fez {item.runs} {item.runs === 1 ? 'entrega' : 'entregas'} · total {formatMoney(item.total)}
                          {item.pix_key ? ` · Pix: ${item.pix_key}` : ''}
                        </p>
                      </div>
                      {item.open_total > 0 ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-bold text-[var(--red-500)]">Deve {formatMoney(item.open_total)}</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => markPaid(item.courier_id)}
                            className={`${small} bg-[var(--blue-500)] text-white`}
                          >
                            Marcar pago
                          </button>
                        </div>
                      ) : (
                        <span className="text-[12.5px] font-bold text-[var(--green-600)]">Pago</span>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {error && <p className="text-[12.5px] font-medium text-[var(--red-500)]">{error}</p>}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[var(--page)] p-3">
      <p className="text-[11px] font-bold tracking-wide text-[var(--muted)] uppercase">{label}</p>
      <p className="mt-0.5 text-[15px] font-bold text-[var(--ink)]">{value}</p>
    </div>
  )
}
