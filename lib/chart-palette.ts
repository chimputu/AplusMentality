/**
 * Centralized chart colors.
 *
 * Recharts/SVG attributes need literal color strings, so chart hex values
 * live here — and only here — instead of being scattered through chart
 * components. Values match the previously inline grid/axis colors and the
 * existing series hue, so adopting these constants changes nothing visually.
 * The same values are mirrored as CSS variables (`--chart-grid`,
 * `--chart-axis`) in app/globals.css for non-SVG uses.
 */
export const CHART_GRID_COLOR = '#374151';
export const CHART_AXIS_COLOR = '#9ca3af';

export const CHART_SERIES_COLORS = [
  '#8884d8',
  '#2563eb',
  '#16a34a',
  '#d97706',
  '#dc2626',
] as const;
