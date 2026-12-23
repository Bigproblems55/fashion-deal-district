export const themeNames = ['light', 'dark', 'blue', 'green', 'red', 'vanilla'];

export function isDarkTheme(theme?: string) {
  return ['dark', 'blue', 'green', 'red'].includes(theme ?? '');
}
