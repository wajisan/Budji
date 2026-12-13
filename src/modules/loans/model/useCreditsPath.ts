import { useParams } from 'react-router'

/** Les crédits vivent sous l'entité ouverte : `/e/:entity/credits`. */
export function useCreditsPath(): string {
  const { entity } = useParams()
  return entity ? `/e/${entity}/credits` : '/'
}
