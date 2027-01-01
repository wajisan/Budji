/**
 * MCP en lecture (Streamable HTTP sans état, JSON-RPC à la main, sans SDK) : POST /mcp.
 * Lit les documents synchronisés du compte du jeton (`tables` = budget, `credits` = crédits, `cranr` = jours travaillés) et
 * les chiffre pour le mois en cours avec les calculs de l'app, importés fichier par fichier : uniquement du code pur. Rien n'est écrit.
 * Le jeton est donné à wajiflow par « Se connecter » (`connect.ts`), lié au compte qui a autorisé.
 */
import type { Database } from 'bun:sqlite'
import { entityLoans } from '../src/modules/budget/model/entityLoans'
import { resolveMonth } from '../src/modules/budget/model/resolve'
import { folderTotal as total } from '../src/modules/budget/model/tree'
import type { Bill, Notebook } from '../src/modules/budget/model/types'
import { monthWorkedDays } from '../src/modules/cra/model/calendars'
import type { CraState, MonthView } from '../src/modules/cra/model/types'
import { monthPayment, paymentDay } from '../src/modules/loans/model/payment'
import { Documents } from './sync'

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26']

type Loan = { id: string; name: string; credit: string; taux: string; mois: string; firstDate: string; mensualiteInput: string; assurance?: string; jour?: string; entity?: string }

const num = (s: string | undefined) => {
  const n = Number(String(s ?? '').replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
const eur = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Mois en cours à Paris (le serveur est à l'heure UTC). */
function currentMonth(now = new Date()): MonthView {
  const [year, month] = now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }).split('-').map(Number)
  return { year: year!, month: month! - 1 }
}

/**
 * Données du compte, lignes chiffrées pour le mois en cours : la mensualité d'un crédit, un TJM ou un pourcentage
 * ne sont enregistrés que comme un lien, à 0 €. Tolère l'ancien format enveloppé.
 */
function load(db: Database, userId: string): { notebooks: Notebook[]; loans: Loan[] } {
  const docs = new Documents(db).all(userId)
  const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? v : Array.isArray((v as { data?: unknown })?.data) ? (v as { data: T[] }).data : []) as T[]
  const loans = arr<Partial<Loan>>(docs.credits?.data).map((l) => ({ ...l, id: l.id ?? '', name: l.name ?? 'Crédit', credit: l.credit ?? '', taux: l.taux ?? '', mois: l.mois ?? '', firstDate: l.firstDate ?? '', mensualiteInput: l.mensualiteInput ?? '' }))
  const cra = docs.cranr?.data as Partial<CraState> | undefined
  const calendars: CraState = { presence: [], absences: [], seeded: [], ...(cra && typeof cra === 'object' ? cra : {}) }
  const view = currentMonth()
  const notebooks = resolveMonth(arr<Notebook>(docs.tables?.data), {
    month: view.month,
    daysOf: (id) => monthWorkedDays(calendars, id, view),
    loanOf: (id) => {
      const loan = loans.find((l) => l.id === id)
      return loan && { name: loan.name, payment: monthPayment(loan, view), day: paymentDay(loan) }
    },
  })
  return { notebooks, loans }
}

/** Mensualité hors assurance : saisie, sinon calculée (taux fixe). */
export function monthly(l: Loan): number {
  if (num(l.mensualiteInput) > 0) return num(l.mensualiteInput)
  const c = num(l.credit)
  const n = num(l.mois)
  const r = num(l.taux) / 1200
  if (!c || !n) return 0
  return r === 0 ? c / n : (c * r) / (1 - (1 + r) ** -n)
}

const children = (all: Notebook[], id: string | undefined) => all.filter((n) => n.parentId === id)

const billText = (b: Bill) => {
  const notes = [
    b.daily && `TJM ${eur(b.daily.tjm)} × ${b.daily.days} j`,
    b.linked && (b.linked.name === undefined ? 'crédit supprimé' : b.value === 0 ? 'crédit sans mensualité ce mois-ci' : 'mensualité de crédit, assurance comprise'),
    b.part && (b.part.source === undefined ? 'pourcentage d’une ligne supprimée' : `${b.part.percent.toLocaleString('fr-FR')} % de « ${b.part.source} »`),
    b.transfer && 'virement entre entités',
  ].filter(Boolean)
  return `${b.label || (b.daily ? 'Freelance' : 'Sans libellé')} : ${eur(b.value)}/mois${b.day ? `, le ${b.day}` : ''}${notes.map((note) => ` (${note})`).join('')}`
}

function tree(all: Notebook[], n: Notebook, depth: number): string[] {
  const pad = '  '.repeat(depth)
  const out = [`${pad}${depth === 0 ? '■' : '▸'} ${n.name} : ${eur(total(all, n))}/mois${n.countMe ? '' : ' (non compté dans le parent)'}`]
  for (const b of n.bills) out.push(`${pad}  - ${billText(b)}`)
  for (const c of children(all, n.id)) out.push(...tree(all, c, depth + 1))
  return out
}

function findEntity(all: Notebook[], name: string | undefined): Notebook {
  const roots = children(all, undefined)
  if (!name) {
    if (roots.length === 1) return roots[0]!
    throw new Error(`précise l'entité parmi : ${roots.map((r) => r.name).join(', ')}`)
  }
  const found = roots.find((r) => norm(r.name) === norm(name) || r.id === name)
  if (!found) throw new Error(`entité introuvable : ${name} (entités : ${roots.map((r) => r.name).join(', ')})`)
  return found
}

function path(all: Notebook[], n: Notebook): string {
  const parent = all.find((p) => p.id === n.parentId)
  return parent ? `${path(all, parent)} > ${n.name}` : n.name
}

type Args = Record<string, unknown>
const TOOLS: { name: string; description: string; inputSchema: object; run: (d: ReturnType<typeof load>, a: Args) => string }[] = [
  {
    name: 'list_entities',
    description: 'Les entités (dossiers racines : perso, société…) avec leur solde du mois en cours. À appeler en premier.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: ({ notebooks }) => children(notebooks, undefined).map((r) => `${r.name} : ${eur(total(notebooks, r))}/mois (${notebooks.filter((n) => n.parentId === r.id).length} sous-dossier(s))`).join('\n') || 'Aucune entité.',
  },
  {
    name: 'overview',
    description: 'Budget du mois en cours, complet, d’une entité : dossiers et sous-dossiers avec leurs lignes (montant signé : dépense négative), jour de prélèvement, TJM × jours travaillés, mensualités de crédit, pourcentages d’une autre ligne.',
    inputSchema: { type: 'object', properties: { entity: { type: 'string', description: 'Nom de l’entité (voir list_entities) ; facultatif s’il n’y en a qu’une.' } }, additionalProperties: false },
    run: ({ notebooks }, a) => tree(notebooks, findEntity(notebooks, typeof a.entity === 'string' ? a.entity : undefined), 0).join('\n'),
  },
  {
    name: 'list_loans',
    description: 'Crédits : capital, taux, durée, première échéance, mensualité, assurance par mois et coût total de l’assurance, entité.',
    inputSchema: { type: 'object', properties: { entity: { type: 'string', description: 'Nom de l’entité ; absent = tous les crédits.' } }, additionalProperties: false },
    run: ({ notebooks, loans }, a) => {
      const entity = typeof a.entity === 'string' ? findEntity(notebooks, a.entity) : null
      const list = entity ? entityLoans(loans, notebooks, entity.id) : loans
      return list.map((l) => {
        const ins = num(l.assurance)
        const owner = notebooks.find((n) => n.id === l.entity)?.name ?? '—'
        return `${l.name} (${owner}) : ${eur(num(l.credit))} à ${num(l.taux)} % sur ${num(l.mois)} mois dès ${l.firstDate || '?'} ; mensualité ${eur(monthly(l))}${ins ? ` + assurance ${eur(ins)}/mois (${eur(ins * num(l.mois))} sur la durée)` : ', sans assurance saisie'}${l.jour ? `, prélevé le ${l.jour}` : ''}.`
      }).join('\n') || 'Aucun crédit.'
    },
  },
  {
    name: 'search_lines',
    description: 'Cherche les lignes dont le libellé contient un mot (ex. « assurance », « abonnement »), dans toutes les entités, avec leur chemin.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Mot cherché (casse et accents ignorés).' } }, required: ['query'], additionalProperties: false },
    run: ({ notebooks }, a) => {
      const q = norm(String(a.query ?? '').trim())
      if (!q) throw new Error('query vide')
      const hits = notebooks.flatMap((n) => n.bills.filter((b) => norm(b.label).includes(q)).map((b) => `${path(notebooks, n)} : ${billText(b)}`))
      return hits.join('\n') || `Aucune ligne ne contient « ${String(a.query)} ».`
    },
  },
]

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> }

function dispatch(db: Database, userId: string, m: Rpc) {
  const reply = (result: unknown) => ({ jsonrpc: '2.0', id: m.id, result })
  const error = (code: number, message: string) => ({ jsonrpc: '2.0', id: m.id ?? null, error: { code, message } })
  if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') return error(-32600, 'Invalid Request')
  if (m.method === 'initialize') {
    const asked = String(m.params?.protocolVersion ?? '')
    return reply({
      protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'budji', version: '1.0.0' },
      instructions: 'Budji : budget mensuel de waji par entité, CRA et crédits, en lecture seule. list_entities, puis overview(entity), list_loans, search_lines.',
    })
  }
  if (m.method === 'ping') return reply({})
  if (m.method === 'tools/list') return reply({ tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) })
  if (m.method === 'tools/call') {
    const tool = TOOLS.find((t) => t.name === m.params?.name)
    if (!tool) return error(-32602, `Outil inconnu : ${String(m.params?.name)}`)
    try {
      return reply({ content: [{ type: 'text', text: tool.run(load(db, userId), (m.params?.arguments ?? {}) as Args) }] })
    } catch (e) {
      return reply({ content: [{ type: 'text', text: `Erreur : ${e instanceof Error ? e.message : String(e)}` }], isError: true })
    }
  }
  return error(-32601, `Méthode inconnue : ${m.method}`)
}

/** `userOf` : compte du jeton présenté, ou `null`. */
export async function handleMcp(db: Database, userOf: (bearer: string) => string | null, req: Request): Promise<Response> {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
  const origin = req.headers.get('origin')
  if (origin && URL.parse(origin)?.host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) return Response.json({ error: 'forbidden' }, { status: 403 })
  const userId = userOf(req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '')
  if (!userId) return Response.json({ error: 'unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => undefined)
  if (body === undefined) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400 })
  const messages = (Array.isArray(body) ? body : [body]) as Rpc[]
  const replies = messages.filter((m) => m && typeof m === 'object' && 'id' in m).map((m) => dispatch(db, userId, m))
  if (!replies.length) return new Response(null, { status: 202 })
  return Response.json(Array.isArray(body) ? replies : replies[0])
}
