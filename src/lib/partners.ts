import { apiGet, apiPost, apiPut } from './api'

// Entregadores parceiros (app do entregador): corridas, vínculos e acerto.
export type PartnerRunStatus = 'offered' | 'accepted' | 'at_store' | 'collected' | 'in_route' | 'delivered' | 'canceled'

export interface PartnerRun {
  id: string
  code: number
  delivery_order_id: string
  status: PartnerRunStatus
  fee: number
  delivery_code: string
  courier: {
    id: string
    name: string
    phone: string
    vehicle: string | null
    lat: number | null
    lng: number | null
    location_at: string | null
  } | null
  dropoff: { address: string | null; lat: number | null; lng: number | null }
  offered_at: string | null
  accepted_at: string | null
  arrived_at: string | null
  collected_at: string | null
  started_at: string | null
  delivered_at: string | null
  canceled_at: string | null
  cancel_reason: string | null
}

export const PARTNER_RUN_LABEL: Record<PartnerRunStatus, string> = {
  offered: 'Procurando entregador',
  accepted: 'Entregador a caminho da loja',
  at_store: 'Entregador na loja',
  collected: 'Pedido retirado',
  in_route: 'Em rota de entrega',
  delivered: 'Entregue',
  canceled: 'Corrida cancelada',
}

export interface PartnerLink {
  id: string
  status: 'pending' | 'approved' | 'rejected' | 'blocked'
  message: string | null
  created_at: string | null
  decided_at: string | null
  runs_this_month: number
  courier: {
    id: string
    name: string
    phone: string
    document: string | null
    vehicle: string | null
    plate: string | null
    pix_key: string | null
    is_online: boolean
  } | null
}

export interface PartnerSettings {
  courier_partners_enabled: boolean
  courier_fee_default: number
}

export interface PartnerSettlement {
  start: string
  end: string
  runs: number
  total: number
  open_total: number
  couriers: { courier_id: string; name: string; phone: string; pix_key: string | null; runs: number; total: number; open_total: number }[]
}

export const partnersApi = {
  settings: (token: string, companyId: string) => apiGet<PartnerSettings>('/courier-partners/settings', { companyId }, token),
  saveSettings: (token: string, companyId: string, data: Partial<PartnerSettings>) =>
    apiPut<PartnerSettings>('/courier-partners/settings', { companyId, ...data }, token),
  links: (token: string, companyId: string) => apiGet<PartnerLink[]>('/courier-partners/links', { companyId }, token),
  setLink: (token: string, id: string, status: PartnerLink['status']) =>
    apiPost<{ id: string; status: string }>(`/courier-partners/links/${id}/status`, { status }, token),
  runs: (token: string, companyId: string) => apiGet<PartnerRun[]>('/courier-partners/runs', { companyId }, token),
  offer: (token: string, orderId: string) => apiPost<PartnerRun>(`/courier-partners/orders/${orderId}/offer`, {}, token),
  release: (token: string, id: string, code: string) => apiPost<PartnerRun>(`/courier-partners/runs/${id}/release`, { code }, token),
  assign: (token: string, id: string, courierId: string) =>
    apiPost<PartnerRun>(`/courier-partners/runs/${id}/assign`, { courier_account_id: courierId }, token),
  reoffer: (token: string, id: string) => apiPost<PartnerRun>(`/courier-partners/runs/${id}/reoffer`, {}, token),
  cancel: (token: string, id: string) => apiPost<PartnerRun>(`/courier-partners/runs/${id}/cancel`, {}, token),
  delivered: (token: string, id: string) => apiPost<PartnerRun>(`/courier-partners/runs/${id}/delivered`, {}, token),
  settlement: (token: string, companyId: string, start: string, end: string) =>
    apiGet<PartnerSettlement>('/courier-partners/settlement', { companyId, start, end }, token),
  markPaid: (token: string, companyId: string, courierId: string, start: string, end: string) =>
    apiPost<{ paid: number }>('/courier-partners/settlement/paid', { companyId, courier_id: courierId, start, end }, token),
}
