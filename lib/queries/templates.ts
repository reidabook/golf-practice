import { getCachedRows, parseBool, nullStr, nullNum } from '@/lib/sheets'
import { rowToDrill } from '@/lib/queries/drills'
import type { BlockTemplate, TemplateDrill } from '@/lib/types'

function rowToTemplate(r: Record<string, string>, drills: TemplateDrill[] = []): BlockTemplate {
  return {
    id:              r.id,
    name:            r.name,
    description:     nullStr(r.description),
    target_sessions: Number(r.target_sessions),
    is_default:      parseBool(r.is_default),
    created_at:      r.created_at,
    kind:            nullStr(r.kind ?? ''),
    drills,
  }
}

export async function getTemplates(): Promise<BlockTemplate[]> {
  const [templates, btds, drillRows] = await Promise.all([
    getCachedRows('block_templates'),
    getCachedRows('block_template_drills'),
    getCachedRows('drills'),
  ])

  const drillMap = new Map(drillRows.map(r => [r.id, rowToDrill(r)]))
  const drillsByTemplate: Record<string, TemplateDrill[]> = {}

  for (const btd of btds) {
    const drill = drillMap.get(btd.drill_id)
    if (!drill) continue
    if (!drillsByTemplate[btd.template_id]) drillsByTemplate[btd.template_id] = []
    drillsByTemplate[btd.template_id].push({
      id: btd.id, template_id: btd.template_id, drill_id: btd.drill_id,
      sort_order: Number(btd.sort_order), drill,
      target_sessions: nullNum(btd.target_sessions ?? ''),
      target_score: nullNum(btd.target_score ?? ''),
      target_distance: nullStr(btd.target_distance ?? ''),
    })
  }

  for (const id of Object.keys(drillsByTemplate)) {
    drillsByTemplate[id].sort((a: TemplateDrill, b: TemplateDrill) => a.sort_order - b.sort_order)
  }

  // Practice-card templates are one-offs created by the push script — keep them out of Library and the block picker.
  return templates
    .filter(t => (t.kind ?? '') !== 'practice_card')
    .map(t => rowToTemplate(t, drillsByTemplate[t.id] ?? []))
    .sort((a: BlockTemplate, b: BlockTemplate) => {
      if (a.is_default !== b.is_default) return a.is_default ? -1 : 1
      return a.created_at.localeCompare(b.created_at)
    })
}

export async function getTemplate(id: string): Promise<BlockTemplate | null> {
  const templates = await getTemplates()
  return templates.find(t => t.id === id) ?? null
}
