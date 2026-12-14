import { Sheet } from '../../../shared/ui/Sheet'

export type Special = 'day' | 'loan' | 'folder'

const CHOICES: { choice: Special; title: string; hint: string }[] = [
  { choice: 'day', title: 'Revenu au TJM', hint: 'TJM × jours travaillés au calendrier' },
  { choice: 'loan', title: 'Crédit', hint: 'Sa mensualité devient une dépense du dossier' },
  { choice: 'folder', title: 'Sous-dossier', hint: 'Créé dans ce dossier, puis ouvert' },
]

export function SpecialSheet({ name, onPick, onClose }: { name: string; onPick: (choice: Special) => void; onClose: () => void }) {
  return (
    <Sheet title="Spécial" onClose={onClose}>
      <span className="muted">{name}</span>
      <div className="rows">
        {CHOICES.map(({ choice, title, hint }) => (
          <button key={choice} type="button" className="row" onClick={() => onPick(choice)}>
            <span className="stack">
              <span className="t">{title}</span>
              <span className="small">{hint}</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
