/**
 * A pattern for `ilike` that finds the text anywhere in a name. The text is matched literally:
 * % and _ would otherwise match anything.
 */
export function containing(text: string): string {
  return `%${text.replace(/[\\%_]/g, "\\$&")}%`;
}
