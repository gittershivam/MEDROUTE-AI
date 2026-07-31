export type Severity = 'critical' | 'moderate' | 'mild'
export type Specialization = 'cardiac' | 'trauma' | 'neuro' | 'ortho' | 'general' | 'maternity' | 'pediatric' | 'oncology'

export const SPECIALIZATIONS: Specialization[] = [
  'cardiac', 'trauma', 'neuro', 'ortho', 'general', 'maternity', 'pediatric', 'oncology'
]

export const SEVERITY_COLORS = {
  critical: 'text-red-400 bg-red-400/10 border-red-400/30',
  moderate: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
  mild: 'text-blue-400 bg-blue-400/10 border-blue-400/30',
}

export const SEVERITY_LABELS = {
  critical: '🔴 CRITICAL',
  moderate: '🟡 MODERATE',
  mild: '🔵 MILD',
}

export const SPEC_COLORS: Record<string, string> = {
  cardiac: 'bg-red-500/20 text-red-300 border-red-500/30',
  trauma: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  neuro: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  ortho: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  general: 'bg-green-500/20 text-green-300 border-green-500/30',
  maternity: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
  pediatric: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
  oncology: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
}