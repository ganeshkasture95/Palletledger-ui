/** Admin user management: types + hooks (the API enforces every rule; the UI mirrors them). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { Role, User } from './types'

export type AssignableRole = Extract<Role, 'AUDITOR' | 'TECHNICIAN'>

const USERS = ['users'] as const

export function useUsers() {
  return useQuery({ queryKey: USERS, queryFn: () => api<User[]>('GET', '/api/users/') })
}

function useRefreshUsers() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: USERS })
}

export function useCreateUser() {
  const refresh = useRefreshUsers()
  return useMutation({
    mutationFn: (input: { username: string; role: AssignableRole; password: string }) =>
      api<User>('POST', '/api/users/', { body: input }),
    onSettled: refresh,
  })
}

export function useUpdateUser() {
  const refresh = useRefreshUsers()
  return useMutation({
    mutationFn: ({ id, ...changes }: { id: number; role?: AssignableRole; is_active?: boolean }) =>
      api<User>('PATCH', `/api/users/${id}/`, { body: changes }),
    onSettled: refresh,
  })
}

export function useSetPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      api<void>('POST', `/api/users/${id}/set-password/`, { body: { password } }),
  })
}
