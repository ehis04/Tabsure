/**
 * The defect switchboard. The build flag VITE_DEFECTS bakes in which seeded
 * defects are present: `all`, `none`, or a comma-separated id list. Never
 * "fix" a defect in a component — switch it here, and make sure it has an
 * entry in ../../defects.yaml.
 */
const raw: string = import.meta.env.VITE_DEFECTS ?? 'none'
const enabled: ReadonlySet<string> =
  raw === 'all' ? new Set(['*']) : new Set(raw.split(',').map((id) => id.trim()).filter(Boolean))

export function defectEnabled(id: string): boolean {
  return enabled.has('*') || enabled.has(id)
}
