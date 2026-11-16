export type ScoringDirection = 'higher_better' | 'lower_better'
export type BlockStatus = 'active' | 'completed' | 'ended_early'
export type TrendDirection = 'better' | 'worse' | 'same' | 'first'

export interface Drill {
  id: string
  name: string
  description: string
  instructions: string
  scoring_direction: ScoringDirection
  max_score: number | null
  min_score: number
  unit: string
  is_default: boolean
  created_at: string
}

export interface BlockTemplate {
  id: string
  name: string
  description: string | null
  target_sessions: number
  is_default: boolean
  created_at: string
  kind?: string | null       // '' / null = normal; 'practice_card' = hidden, made by the scoring-method push script
  drills?: TemplateDrill[]
}

export interface TemplateDrill {
  id: string
  template_id: string
  drill_id: string
  sort_order: number
  target_sessions?: number | null  // per-drill session target; null = use the block's
  target_score?: number | null
  target_distance?: string | null
  drill: Drill
}

export interface TrainingBlock {
  id: string
  template_id: string | null
  name: string
  target_sessions: number
  status: BlockStatus
  started_at: string
  completed_at: string | null
  round_id?: string | null   // practice-card blocks: the round they were built from
}

export interface DrillLog {
  id: string
  block_id: string
  drill_id: string
  score: number | null
  skipped: boolean
  log_date: string
  created_at: string
}

export interface DrillLogWithDrill extends DrillLog {
  drill: Drill
}

export interface BlockDrillItem {
  drill: Drill
  sort_order: number
  done_today: boolean
  session_count: number    // total non-skipped scored logs for this drill in this block
  last_score: number | null
  last_log_date: string | null
  scores: number[]         // non-skipped scores in this block, oldest first (scorecard strip)
  today_score: number | null  // most recent score logged today, if any
  skipped_today: boolean   // skipped today and not scored since
  target_sessions: number  // sessions needed for this drill (per-drill override or the block's)
  target_score: number | null      // practice cards: score to beat
  target_distance: string | null   // practice cards: e.g. "30 ft"
}

export interface DrillComparison {
  current_score: number
  previous_score: number | null
  personal_best: number | null
  trend: TrendDirection
  drill: Drill
}

export interface DrillSaveResult {
  log: DrillLog
  comparison: DrillComparison
  blockComplete: boolean
}

export interface ActiveBlockInfo {
  block: TrainingBlock
  completed_drills: number    // total scored (non-skipped) drill logs in block
  total_drills: number        // template drill count × target_sessions
  todays_drill_count: number  // scored drills today
}

export interface DayLog {
  log_date: string
  drills: DrillLogWithDrill[]
}

export interface BlockWithDayLogs extends TrainingBlock {
  template: BlockTemplate | null
  day_logs: DayLog[]
}

// Progress chart types

export interface DrillProgress {
  drill: Pick<Drill, 'id' | 'name' | 'unit' | 'scoring_direction'>
  dataPoints: ProgressDataPoint[]
  personalBest: number | null
  blockBoundaries: BlockBoundary[]
}

export interface ProgressDataPoint {
  date: string
  score: number
  blockName: string
  blockId: string
  source: 'drill_log'
}

export interface BlockBoundary {
  blockId: string
  blockName: string
}

// Handicap tracking

export interface HandicapSnapshot {
  snapshot_date: string
  handicap_index: number
}
