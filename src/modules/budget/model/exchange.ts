import { MAIN_CALENDAR, pickCalendar, putCalendar, readCraDays, type CraDays, type CraState, type MonthView } from '../../cra'
import { monthPayment, readLoans, type Loan } from '../../loans'
import { newId } from '../../../shared/lib/ids'
import { isRecord, readString } from '../../../shared/storage/guards'
import { isEntityColor } from './colors'
import { entityLoans } from './entityLoans'
import { readBill } from './storage'
import { childrenOf, flatten, folderTotal, removeFolders } from './tree'
import { peerOf } from './transfers'
import type { Bill, Notebook } from './types'

/**
 * Export et import d'entités : un fichier JSON pensé pour être lu tel quel (par une personne ou un agent IA à qui
 * l'on demande d'analyser les comptes), et assez complet pour être réimporté sans rien perdre.
 * Chaque entité est un arbre de dossiers, avec ses crédits et les calendriers de ses lignes au TJM.
 */

export const EXPORT_FORMAT = 'budji'
export const EXPORT_VERSION = 1

type LineKind = 'revenu' | 'depense' | 'tjm' | 'credit'

export type ExportLine = {
  libelle: string
  /** Libellé vide : le nom affiché à la place (nom du crédit, « Freelance »). */
  nomAffiche?: string
  type: LineKind
  /** Revenu ou dépense : montant mensuel signé. TJM : le taux journalier. Crédit : absent. */
  montant?: number
  /** Montant chiffré pour le mois de référence, signé. */
  montantDuMois: number
  jour?: number
  joursTravailles?: number
  calendrier?: string
  credit?: string
  /** Virement entre entités : identifiant commun aux deux moitiés, et l'entité d'en face. */
  virement?: string
  /** Ligne en pourcentage d'une autre : la part, et l'`id` de la ligne d'origine. `montant` est alors absent. */
  pourcentage?: number
  pourcentageDe?: string
  /** Seulement sur une ligne dont une autre prend un pourcentage. */
  id?: string
  entiteLiee?: string
  categorie?: string
  cotisations?: number
}

export type ExportFolder = {
  id: string
  nom: string
  compte: boolean
  totalDuMois: number
  lignes: ExportLine[]
  sousDossiers: ExportFolder[]
}

export type ExportLoan = Loan & { mensualiteDuMois: number }

export type ExportEntity = ExportFolder & {
  couleur?: string
  credits: ExportLoan[]
  calendriers: Record<string, CraDays>
}

export type BudjiExport = {
  format: typeof EXPORT_FORMAT
  version: number
  exporteLe: string
  moisDeReference: string
  lisezMoi: string[]
  entites: ExportEntity[]
}

const README = [
  'Export de Budji, outil de budget personnel d’un freelance. Montants en euros. Tout est mensuel.',
  'Chaque entité (personne, société…) est un arbre de dossiers : « lignes » puis « sousDossiers », récursivement.',
  'Une ligne : « type » revenu, depense, tjm (revenu freelance = TJM × jours travaillés) ou credit (mensualité d’un crédit, toujours une dépense).',
  '« montant » est ce qui est saisi (signé : positif = revenu, négatif = dépense ; pour un tjm, le taux journalier). « montantDuMois » est le montant réel du mois de référence.',
  '« virement » : la ligne est une moitié d’un virement entre deux entités (dépense d’un côté, revenu de l’autre, même identifiant) ; « entiteLiee » nomme l’entité d’en face. Ce n’est donc ni un vrai revenu ni une vraie dépense pour l’ensemble des entités.',
  '« pourcentage » : la ligne vaut cette part (en %) du montant de la ligne dont l’« id » est « pourcentageDe » ; elle la suit quand elle change, et n’a pas de « montant ».',
  '« jour » : jour du mois où la ligne est prélevée ou versée (absent : sans date ; une ligne de crédit prend alors le jour du crédit). « nomAffiche » : nom montré quand le libellé est vide.',
  '« compte » à false : le dossier n’est pas compté dans le total de son parent (simulation, budget à part). « totalDuMois » : lignes + sous-dossiers comptés.',
  '« credits » : capital emprunté (credit), taux annuel en % (taux), durée en mois (mois), première échéance AAAA-MM (firstDate), mensualité imposée (mensualiteInput, vide = calculée), assurance €/mois, jour de prélèvement, épargne prévue pour un remboursement anticipé ; « mensualiteDuMois » est la mensualité du mois de référence, assurance comprise.',
  '« calendriers » : jours travaillés (presence, AAAA-MM-JJ), congés (absences, retirés du compte) et mois déjà pré-remplis (seeded) ; un mois jamais pré-rempli compte tous ses jours ouvrés.',
  'Les identifiants (id, calendrier, credit, pourcentageDe) servent à la réimportation : ne pas les modifier.',
]

const monthKey = ({ year, month }: MonthView) => `${year}-${String(month + 1).padStart(2, '0')}`

type Sources = {
  stored: readonly Notebook[]
  /** Les mêmes carnets chiffrés pour le mois de référence (`resolveMonth`), dans le même ordre. */
  resolved: readonly Notebook[]
  loans: readonly Loan[]
  cra: CraState
  view: MonthView
}

export function buildExport(ids: readonly string[], { stored, resolved, loans, cra, view }: Sources, now = new Date()): BudjiExport {
  const resolvedById = new Map(resolved.map((n) => [n.id, n]))
  const exportFolder = (folder: Notebook, calendars: Set<string>, root: string): ExportFolder => {
    const shown = resolvedById.get(folder.id) ?? folder
    const peerName = (bill: Bill) => {
      const peer = peerOf(stored, bill.transfer, root)
      return peer && (stored.find((n) => n.id === peer.root)?.name || 'Sans titre')
    }
    return {
      id: folder.id,
      nom: folder.name,
      compte: folder.countMe,
      totalDuMois: folderTotal(resolved, shown),
      lignes: folder.bills.map((bill, index) => exportLine(bill, shown.bills[index] ?? bill, calendars, peerName(bill))),
      sousDossiers: childrenOf(stored, folder.id).map((child) => exportFolder(child, calendars, root)),
    }
  }
  const entites = ids.flatMap((id): ExportEntity[] => {
    const root = stored.find((n) => n.id === id && n.parentId === undefined)
    if (!root) return []
    const calendars = new Set<string>()
    const tree = exportFolder(root, calendars, id)
    return [
      {
        ...tree,
        ...(root.color ? { couleur: root.color } : {}),
        credits: entityLoans(loans, stored, id).map((loan) => ({ ...loan, entity: id, mensualiteDuMois: monthPayment(loan, view) })),
        calendriers: Object.fromEntries([...calendars].map((calendar) => [calendar, pickCalendar(cra, calendar)])),
      },
    ]
  })
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exporteLe: now.toISOString(), moisDeReference: monthKey(view), lisezMoi: README, entites }
}

function exportLine(bill: Bill, shown: Bill, calendars: Set<string>, peer: string | undefined): ExportLine {
  // Ordre des clés pensé pour la lecture : ce qu'est la ligne, puis ses montants, puis le reste.
  const line: ExportLine = {
    libelle: bill.label,
    ...(!bill.label && shown.label ? { nomAffiche: shown.label } : {}),
    type: lineKind(bill),
    ...(bill.period !== 'loan' && !bill.share ? { montant: bill.value } : {}),
    montantDuMois: shown.value,
  }
  if (bill.id) line.id = bill.id
  if (bill.share) {
    line.pourcentage = bill.share.percent
    line.pourcentageDe = bill.share.of
  }
  if (bill.day) line.jour = bill.day
  if (bill.period === 'day') {
    const calendar = bill.calendar ?? MAIN_CALENDAR
    calendars.add(calendar)
    line.calendrier = calendar
    if (shown.daily) line.joursTravailles = shown.daily.days
    if (bill.charges) line.cotisations = bill.charges
  }
  if (bill.loan) line.credit = bill.loan
  if (bill.transfer) {
    line.virement = bill.transfer
    if (peer) line.entiteLiee = peer
  }
  if (bill.category) line.categorie = bill.category
  return line
}

function lineKind(bill: Bill): LineKind {
  if (bill.period === 'day') return 'tjm'
  if (bill.period === 'loan') return 'credit'
  return bill.value > 0 || (bill.value === 0 && bill.kind === 'income') ? 'revenu' : 'depense'
}

/** Une entité lue dans un fichier d'export, prête à être fusionnée. */
export type ImportedEntity = {
  /** Racine en premier, puis toute sa descendance. */
  notebooks: Notebook[]
  loans: Loan[]
  calendars: Record<string, CraDays>
}

/** Lit un fichier d'export ; lève une erreur lisible s'il n'en est pas un. */
export function parseExport(raw: unknown): ImportedEntity[] {
  if (!isRecord(raw) || raw.format !== EXPORT_FORMAT || !Array.isArray(raw.entites)) throw new Error('Ce fichier n’est pas un export de Budji.')
  if (typeof raw.version === 'number' && raw.version > EXPORT_VERSION) throw new Error('Cet export vient d’une version plus récente de Budji.')
  const entities = raw.entites.filter(isRecord).map(readEntity)
  if (entities.length === 0) throw new Error('Cet export ne contient aucune entité.')
  return entities
}

function readEntity(raw: Record<string, unknown>): ImportedEntity {
  const notebooks: Notebook[] = []
  const readFolder = (folder: Record<string, unknown>, parentId?: string) => {
    const notebook: Notebook = {
      id: readString(folder.id) || newId('notebook'),
      name: readString(folder.nom),
      countMe: folder.compte !== false,
      bills: Array.isArray(folder.lignes) ? folder.lignes.filter(isRecord).map(readLine) : [],
    }
    if (parentId) notebook.parentId = parentId
    notebooks.push(notebook)
    if (Array.isArray(folder.sousDossiers)) for (const child of folder.sousDossiers.filter(isRecord)) readFolder(child, notebook.id)
  }
  readFolder(raw)
  if (isEntityColor(raw.couleur)) notebooks[0].color = raw.couleur
  const calendars = isRecord(raw.calendriers)
    ? Object.fromEntries(Object.entries(raw.calendriers).map(([id, days]): [string, CraDays] => {
        const { others: _others, ...read } = readCraDays(days)
        return [id, read]
      }))
    : {}
  return { notebooks, loans: Array.isArray(raw.credits) ? readLoans(raw.credits) : [], calendars }
}

function readLine(raw: Record<string, unknown>): Bill {
  const type = raw.type as LineKind
  return readBill({
    id: raw.id,
    share: { of: raw.pourcentageDe, percent: raw.pourcentage },
    label: raw.libelle,
    value: type === 'credit' ? 0 : raw.montant,
    kind: type === 'revenu' || type === 'tjm' ? 'income' : 'expense',
    period: type === 'tjm' ? 'day' : type === 'credit' ? 'loan' : undefined,
    day: raw.jour,
    calendar: raw.calendrier,
    loan: raw.credit,
    category: raw.categorie,
    charges: raw.cotisations,
    transfer: raw.virement,
  })
}

export type Stores = { notebooks: Notebook[]; loans: Loan[]; cra: CraState }

/**
 * Fusionne des entités importées : une entité déjà présente (même identifiant) est remplacée en entier, les autres
 * sont ajoutées. Un identifiant de dossier, de crédit ou de calendrier déjà pris ailleurs est renouvelé.
 */
export function mergeImport(stores: Stores, entities: readonly ImportedEntity[]): Stores {
  let { notebooks, loans, cra } = stores
  for (const entity of entities) {
    const rootId = entity.notebooks[0].id
    notebooks = removeFolders(notebooks, notebooks.some((n) => n.id === rootId && n.parentId === undefined) ? [rootId] : [])

    // Dossiers : un identifiant pris par une autre entité est renouvelé.
    const taken = new Set(notebooks.map((n) => n.id))
    const ids = new Map(entity.notebooks.map((n) => [n.id, taken.has(n.id) ? newId('notebook') : n.id]))
    // Crédits : un crédit d'une autre entité garde le sien, la copie importée en prend un nouveau.
    const loanIds = new Map(entity.loans.map((loan) => [loan.id, loans.some((l) => l.id === loan.id && l.entity && l.entity !== rootId) ? newId('loan') : loan.id]))
    // Lignes dont d'autres prennent un pourcentage : un identifiant déjà pris est renouvelé.
    const takenLines = new Set(notebooks.flatMap((n) => n.bills.map((bill) => bill.id)))
    const lineIds = new Map(entity.notebooks.flatMap((n) => n.bills.flatMap((bill): [string, string][] => (bill.id ? [[bill.id, takenLines.has(bill.id) ? newId('line') : bill.id]] : []))))
    // Calendriers : chacun ne sert qu'à une ligne ; le principal n'est repris que s'il est libre.
    const usedCalendars = new Set(notebooks.flatMap((n) => n.bills.flatMap((bill) => (bill.period === 'day' ? [bill.calendar ?? MAIN_CALENDAR] : []))))
    const calendarIds = new Map<string, string>()

    const imported = entity.notebooks.map((notebook): Notebook => ({
      ...notebook,
      id: ids.get(notebook.id)!,
      ...(notebook.parentId ? { parentId: ids.get(notebook.parentId)! } : {}),
      bills: notebook.bills.map((line) => {
        const bill: Bill = {
          ...line,
          ...(line.id ? { id: lineIds.get(line.id)! } : {}),
          ...(line.share ? { share: { ...line.share, of: lineIds.get(line.share.of) ?? line.share.of } } : {}),
        }
        if (bill.period === 'loan' && bill.loan) return { ...bill, loan: loanIds.get(bill.loan) ?? bill.loan }
        if (bill.period !== 'day') return bill
        const from = bill.calendar ?? MAIN_CALENDAR
        if (!calendarIds.has(from)) calendarIds.set(from, usedCalendars.has(from) ? newId('calendar') : from)
        const to = calendarIds.get(from)!
        usedCalendars.add(to)
        return { ...bill, calendar: to }
      }),
    }))
    const root = ids.get(rootId)!
    notebooks = [...notebooks, ...imported]
    const importedLoans = entity.loans.map((loan) => ({ ...loan, id: loanIds.get(loan.id)!, entity: root }))
    loans = [...loans.filter((loan) => !importedLoans.some((l) => l.id === loan.id)), ...importedLoans]
    for (const [from, to] of calendarIds) if (entity.calendars[from]) cra = putCalendar(cra, to, entity.calendars[from])
  }
  return { notebooks, loans, cra }
}

/**
 * Toutes les entités de stores entiers, prêtes pour `mergeImport` : sert à copier les données de l'espace invité
 * dans un compte, avec les mêmes règles que l'import d'un fichier.
 */
export function entitiesOf({ notebooks, loans, cra }: Stores): ImportedEntity[] {
  return childrenOf(notebooks, undefined).map((root) => {
    const tree = [root, ...flatten(notebooks, root.id).map(({ notebook }) => notebook)]
    const calendars = new Set(tree.flatMap((n) => n.bills.flatMap((bill) => (bill.period === 'day' ? [bill.calendar ?? MAIN_CALENDAR] : []))))
    return {
      notebooks: tree,
      loans: entityLoans(loans, notebooks, root.id),
      calendars: Object.fromEntries([...calendars].map((id) => [id, pickCalendar(cra, id)])),
    }
  })
}
