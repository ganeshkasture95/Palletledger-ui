/** Warehouse endpoints: types + React Query hooks. Shapes mirror the API exactly. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { POLL_INTERVAL_MS } from '../config'
import { api } from './client'

export type LocationKind = 'TRANSFER' | 'STORAGE'

export interface PalletSummary {
  id: number
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  loaded_at: string
}

export interface PalletDetail extends PalletSummary {
  status: 'IN_STOCK' | 'UNLOADED'
  location: string
  loaded_by: string
  unloaded_at: string | null
  unloaded_by: string | null
}

export interface Cell {
  code: string
  row: number
  column: string
  kind: LocationKind
  pallet: PalletSummary | null
}

export interface Summary {
  capacity: number
  occupied: number
  free: number
  occupancy_percent: number
}

export interface WarehouseResponse {
  cells: Cell[]
  summary: Summary
  server_time: string
}

export interface Movement {
  id: number
  type: 'LOAD' | 'UNLOAD'
  pallet_id: number
  pallet_number: string
  product_name: string
  location: string
  performed_by: string
  created_at: string
}

export interface LocationDetail {
  location: { code: string; row: number; column: string; kind: LocationKind }
  pallet: PalletDetail | null
  recent_movements: Movement[]
}

export interface Shuttle {
  identifier: string
  status: 'IDLE' | 'BUSY' | 'CHARGING' | 'OFFLINE'
  battery_percent: number
  updated_at: string
  last_operation_at: string | null
}

export interface HistoryPoint {
  date: string
  occupied: number
  free: number
  is_today: boolean
}

export interface Dashboard {
  current: Summary
  history: HistoryPoint[]
  history_definition: string
  in_stock: PalletDetail[]
  recent_movements: Movement[]
}

export interface LoadInput {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location: string
}

export interface OperationResult {
  pallet: PalletDetail
  location: string
}

const KEYS = {
  warehouse: ['warehouse'] as const,
  location: (code: string | null) => ['location', code] as const,
  shuttle: ['shuttle'] as const,
  dashboard: ['dashboard'] as const,
}

/** The map. Polls every 3 s while the tab is visible (brief: other sessions' changes within 5 s). */
export function useWarehouse() {
  return useQuery({
    queryKey: KEYS.warehouse,
    queryFn: () => api<WarehouseResponse>('GET', '/api/warehouse/'),
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  })
}

export function useLocationDetail(code: string | null) {
  return useQuery({
    queryKey: KEYS.location(code),
    queryFn: () => api<LocationDetail>('GET', `/api/locations/${code}/`),
    enabled: code !== null,
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  })
}

export function useShuttle() {
  return useQuery({
    queryKey: KEYS.shuttle,
    queryFn: () => api<Shuttle>('GET', '/api/shuttle/'),
    refetchInterval: 10_000,
  })
}

export function useDashboard() {
  return useQuery({
    queryKey: KEYS.dashboard,
    queryFn: () => api<Dashboard>('GET', '/api/dashboard/'),
    refetchInterval: 15_000,
  })
}

/** After any stock change (or a conflict), refresh everything that shows stock, immediately. */
function useRefreshStock() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      ['warehouse', 'location', 'dashboard', 'shuttle'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    )
}

export function useLoadPallet() {
  const refresh = useRefreshStock()
  return useMutation({
    mutationFn: (input: LoadInput) => api<OperationResult>('POST', '/api/operations/load/', { body: input }),
    onSettled: refresh,
  })
}

export function useUnloadPallet() {
  const refresh = useRefreshStock()
  return useMutation({
    mutationFn: (input: { location: string; pallet_id: number }) =>
      api<OperationResult>('POST', '/api/operations/unload/', { body: input }),
    onSettled: refresh,
  })
}
