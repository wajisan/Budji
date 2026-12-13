/** Couleurs de fond proposées pour l'icône d'une entité ; chacune a sa variable `--entity-<nom>` dans tokens.css. */
export const ENTITY_COLORS = ['rouge', 'orange', 'jaune', 'vert', 'bleu', 'violet', 'rose'] as const

export type EntityColor = (typeof ENTITY_COLORS)[number]

export const isEntityColor = (value: unknown): value is EntityColor => ENTITY_COLORS.includes(value as EntityColor)

/** Fond de l'icône : la couleur choisie, sinon le gris par défaut. */
export const entityBackground = (color: EntityColor | undefined) => (color ? `var(--entity-${color})` : undefined)
