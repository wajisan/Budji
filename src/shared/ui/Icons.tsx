import type { ReactNode } from 'react'

/** Icônes au trait (24 × 24), couleur héritée du texte. */
function Icon({ size = 22, stroke = 1.8, children }: { size?: number; stroke?: number; children: ReactNode }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

type P = { size?: number }

export const BackIcon = (p: P) => <Icon {...p} stroke={2}><path d="M15 5l-7 7 7 7" /></Icon>
export const ChevronLeft = (p: P) => <Icon {...p}><path d="M15 6l-6 6 6 6" /></Icon>
export const ChevronRight = (p: P) => <Icon {...p}><path d="M9 6l6 6-6 6" /></Icon>
export const ChevronDown = (p: P) => <Icon {...p}><path d="M6 9l6 6 6-6" /></Icon>
export const PlusIcon = (p: P) => <Icon {...p} stroke={2.2}><path d="M12 5v14M5 12h14" /></Icon>
export const FolderIcon = (p: P) => <Icon {...p}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></Icon>
export const PencilIcon = (p: P) => <Icon {...p}><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></Icon>
export const TrashIcon = (p: P) => <Icon {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></Icon>
export const CloseIcon = (p: P) => <Icon {...p} stroke={2}><path d="M6 6l12 12M18 6L6 18" /></Icon>
export const DownloadIcon = (p: P) => <Icon {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></Icon>
export const SunIcon = (p: P) => <Icon {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Icon>
export const MoonIcon = (p: P) => <Icon {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></Icon>
export const TodayIcon = (p: P) => <Icon {...p}><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /><circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none" /></Icon>
export const FillIcon = (p: P) => <Icon {...p}><path d="M4 17l5-5 4 4 7-8" /><path d="M15 8h5v5" /></Icon>
export const SweepIcon = (p: P) => <Icon {...p}><path d="M14 4l-4 8M6 12h10l2 8H4z" /><path d="M9 16v4M13 16v4" /></Icon>
export const WorkIcon = (p: P) => <Icon {...p}><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></Icon>
export const LeaveIcon = (p: P) => <Icon {...p}><path d="M12 21V10" /><path d="M12 10c-1-4-5-5-8-4 3 0 6 1 8 4zM12 10c1-4 5-5 8-4-3 0-6 1-8 4zM12 10c0-3-2-6-5-7 2 2 4 4 5 7zM12 10c0-3 2-6 5-7-2 2-4 4-5 7z" /></Icon>

/** Icônes de la barre de navigation. */
export const GridIcon = (p: P) => <Icon {...p}><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" /></Icon>
export const ChartIcon = (p: P) => <Icon {...p}><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15 3.5A9 9 0 0 1 20.5 9H15z" /></Icon>
export const DebitIcon = (p: P) => <Icon {...p}><path d="M7 4v15M3 8l4-4 4 4M17 20V5M13 16l4 4 4-4" /></Icon>
export const WalletIcon = (p: P) => <Icon {...p}><rect x="3" y="6" width="18" height="14" rx="3" /><path d="M3 10h18M16 15h2" /></Icon>
export const CalendarIcon = (p: P) => <Icon {...p}><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4M8 14h2M14 14h2M8 17h2" /></Icon>
export const LoanIcon = (p: P) => <Icon {...p}><path d="M4 10l8-6 8 6" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></Icon>
export const UserIcon = (p: P) => <Icon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" /></Icon>
