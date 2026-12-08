import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthContext'

/** Facturation : accessible au responsable de société et au compte administrateur. */
export function FinanceRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  if (!user || (user.role !== 'RESPONSIBLE_SOC' && user.role !== 'ADMIN')) {
    return <Navigate to="/" replace />
  }
  return children
}
