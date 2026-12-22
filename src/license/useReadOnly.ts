import { useAuth } from '../auth/AuthContext'

export function useReadOnly(): boolean {
  const { user } = useAuth()
  return !!user?.licenseReadOnly
}
