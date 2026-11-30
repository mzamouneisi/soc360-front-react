/** Supprime les signes « + » et « - » d'une valeur numérique. */
export function stripSigns(value: string): string {
  return value.replace(/[+-]/g, '')
}
