import { useContext } from 'react'
import { ContexteSession } from './contexte.js'

export function useSession() {
  const session = useContext(ContexteSession)
  if (!session) throw new Error('useSession doit être utilisé dans <SessionProvider>')
  return session
}
