export type Task = {
  id: string
  title: string
  label: string
  taskDate: string
  minutesSpent: number
  completedAt: string | null
}

export const initialTasks: Task[] = [
  { id: 'seed-1', title: 'Plan sprint goals', label: 'Planning', taskDate: '2026-12-16', completedAt: '2026-12-16', minutesSpent: 55 },
  { id: 'seed-2', title: 'Review dashboard layout', label: 'Design', taskDate: '2026-12-17', completedAt: '2026-12-17', minutesSpent: 90 },
  { id: 'seed-3', title: 'Build task filters', label: 'Development', taskDate: '2026-12-18', completedAt: '2026-12-18', minutesSpent: 125 },
  { id: 'seed-4', title: 'Write release notes', label: 'Planning', taskDate: '2026-12-19', completedAt: '2026-12-19', minutesSpent: 40 },
  { id: 'seed-5', title: 'Polish empty states', label: 'Design', taskDate: '2026-12-20', completedAt: '2026-12-20', minutesSpent: 75 },
  { id: 'seed-6', title: 'Add keyboard shortcuts', label: 'Development', taskDate: '2026-12-21', completedAt: '2026-12-21', minutesSpent: 155 },
  { id: 'seed-7', title: 'Team check-in', label: 'Planning', taskDate: '2026-12-22', completedAt: '2026-12-22', minutesSpent: 65 },
  { id: 'seed-8', title: 'Update color tokens', label: 'Design', taskDate: '2026-12-23', completedAt: '2026-12-23', minutesSpent: 50 },
  { id: 'seed-9', title: 'Fix task sorting', label: 'Development', taskDate: '2026-12-24', completedAt: '2026-12-24', minutesSpent: 110 },
  { id: 'seed-10', title: 'Prepare weekly recap', label: 'Planning', taskDate: '2026-12-25', completedAt: '2026-12-25', minutesSpent: 45 },
]
