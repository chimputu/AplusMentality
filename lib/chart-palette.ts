/**
 * Centralized chart colors.
 *
 * Grid and axis chrome reference the theme CSS variables from `app/globals.css`
 * so Recharts SVG strokes/fills and tooltip borders automatically adapt to
 * light (`#e2e8f0` / `#475569`) and dark (`#262626` / `#a3a3a3`) themes.
 * Series colors stay fixed categorical hues for cross-theme chart legibility.
 */
export const CHART_GRID_COLOR = 'var(--border)';
export const CHART_AXIS_COLOR = 'var(--muted-foreground)';

export const CHART_SERIES_COLORS = [
  '#8884d8',
  '#2563eb',
  '#16a34a',
  '#d97706',
  '#dc2626',
] as const;
