import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import LabelTimeChart from './components/LabelTimeChart'
import { initialTasks } from './components/taskData'
import type { Task } from './components/taskData'
import styles from './App.module.css'

type Page = 'overview' | 'tasks'
const STORAGE_KEY = 'vishal-sprints-tasks'
const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const shiftDate = (dateString: string, amount: number) => {
  const date = new Date(`${dateString}T12:00:00`)
  date.setDate(date.getDate() + amount)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const formatLongDate = (dateString: string) => new Date(`${dateString}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

function App() {
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (!saved) return initialTasks
      const parsed = JSON.parse(saved) as Array<Partial<Task> & Pick<Task, 'id' | 'title' | 'label' | 'minutesSpent' | 'completedAt'>>
      return parsed.map((task) => ({ ...task, taskDate: task.taskDate ?? task.completedAt ?? today() })) as Task[]
    } catch {
      return initialTasks
    }
  })
  const [page, setPage] = useState<Page>('overview')
  const [title, setTitle] = useState('')
  const [label, setLabel] = useState('Development')
  const [minutes, setMinutes] = useState('30')
  const [selectedDate, setSelectedDate] = useState(today)
  const [newTaskDate, setNewTaskDate] = useState(today)
  const [showRemaining, setShowRemaining] = useState(false)

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)) }, [tasks])

  const addTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const taskTitle = title.trim()
    const duration = Number(minutes)
    if (!taskTitle || !label.trim() || !newTaskDate || !Number.isFinite(duration) || duration < 1) return
    setTasks((current) => [{ id: crypto.randomUUID(), title: taskTitle, label: label.trim(), taskDate: newTaskDate, minutesSpent: duration, completedAt: null }, ...current])
    setTitle('')
    setSelectedDate(newTaskDate)
  }

  const toggleTask = (taskId: string) => setTasks((current) => current.map((task) => task.id === taskId ? { ...task, completedAt: task.completedAt ? null : today() } : task))
  const removeTask = (taskId: string) => setTasks((current) => current.filter((task) => task.id !== taskId))
  const updateTaskDate = (taskId: string, taskDate: string) => setTasks((current) => current.map((task) => task.id === taskId ? { ...task, taskDate } : task))
  const completedCount = tasks.filter((task) => task.completedAt).length
  const visibleTasks = useMemo(() => showRemaining
    ? tasks.filter((task) => !task.completedAt).sort((a, b) => a.taskDate.localeCompare(b.taskDate))
    : tasks.filter((task) => task.taskDate === selectedDate), [tasks, selectedDate, showRemaining])
  const isToday = selectedDate === today()

  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <p className={styles.kicker}>VISHAL SPRINTS / {page === 'overview' ? 'ANALYTICS' : 'TASK MANAGER'}</p>
          <h1>{page === 'overview' ? 'Progress at a glance' : 'Manage your tasks'}</h1>
          <p className={styles.description}>{page === 'overview' ? 'Track your time across labels and dates.' : 'Add, complete, remove, and browse tasks by date.'}</p>
        </div>
        <div className={styles.summary}><strong>{completedCount}</strong><span>completed tasks</span></div>
      </header>
      <nav className={styles.pageNav} aria-label="Main navigation">
        <button type="button" className={page === 'overview' ? styles.navActive : ''} aria-current={page === 'overview' ? 'page' : undefined} onClick={() => setPage('overview')}>Overview</button>
        <button type="button" className={page === 'tasks' ? styles.navActive : ''} aria-current={page === 'tasks' ? 'page' : undefined} onClick={() => setPage('tasks')}>Tasks <span>{tasks.length}</span></button>
      </nav>
      {page === 'overview' ? <LabelTimeChart tasks={tasks} /> : <section className={styles.taskPanel} aria-labelledby="tasks-title">
        <div className={styles.sectionHeading}><div><p className={styles.kicker}>YOUR WORK</p><h2 id="tasks-title">Tasks</h2></div><span>{tasks.length} total · {tasks.filter((task) => !task.completedAt).length} remaining</span></div>
        <form className={styles.addForm} onSubmit={addTask}>
          <label className={styles.titleField}>Task name<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs to get done?" required /></label>
          <label>Label<input value={label} onChange={(event) => setLabel(event.target.value)} list="task-labels" placeholder="e.g. Design" required /><datalist id="task-labels">{[...new Set(tasks.map((task) => task.label))].map((taskLabel) => <option key={taskLabel} value={taskLabel} />)}</datalist></label>
          <label className={styles.dateField}>Date<input type="date" value={newTaskDate} onChange={(event) => setNewTaskDate(event.target.value)} required /></label>
          <label className={styles.minutesField}>Time (min)<input type="number" min="1" max="1440" value={minutes} onChange={(event) => setMinutes(event.target.value)} required /></label>
          <button className={styles.addButton} type="submit">Add task <span aria-hidden="true">+</span></button>
        </form>
        <div className={styles.dayNavigation}>
          {!showRemaining ? <>
            <button type="button" className={styles.navButton} onClick={() => setSelectedDate((date) => shiftDate(date, -1))} aria-label="Previous day">‹</button>
            <label className={styles.selectedDate}>{formatLongDate(selectedDate)}<input aria-label="Choose task date" type="date" value={selectedDate} onChange={(event) => event.target.value && setSelectedDate(event.target.value)} /></label>
            <button type="button" className={styles.navButton} onClick={() => setSelectedDate((date) => shiftDate(date, 1))} aria-label="Next day">›</button>
            {!isToday && <button type="button" className={styles.todayButton} onClick={() => setSelectedDate(today())}>Today</button>}
          </> : <strong className={styles.remainingHeading}>All remaining tasks</strong>}
          <button type="button" className={styles.todayButton} onClick={() => setShowRemaining((current) => !current)}>{showRemaining ? 'Browse by date' : 'All remaining'}</button>
          <span className={styles.dayCount}>{visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'}</span>
        </div>
        <div className={styles.taskList}>
          {visibleTasks.length === 0 ? <div className={styles.emptyDay}>{showRemaining ? 'No tasks left to do. You’re all caught up.' : 'No tasks for this date. Add one above or move to another day.'}</div> : visibleTasks.map((task) => <article className={styles.taskRow} key={task.id}>
            <button className={`${styles.checkButton} ${task.completedAt ? styles.checked : ''}`} aria-label={task.completedAt ? `Reopen ${task.title}` : `Complete ${task.title}`} onClick={() => toggleTask(task.id)}>{task.completedAt ? '✓' : ''}</button>
            <div className={styles.taskInfo}><h3 className={task.completedAt ? styles.doneTitle : ''}>{task.title}</h3><div className={styles.taskMeta}><span className={styles.labelChip}>{task.label}</span><span>{task.minutesSpent} min</span>{task.completedAt && <span>Done {new Date(`${task.completedAt}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>}</div></div>
            <label className={styles.taskDateEdit}><span>Date</span><input type="date" aria-label={`Change date for ${task.title}`} value={task.taskDate} onChange={(event) => event.target.value && updateTaskDate(task.id, event.target.value)} /></label>
            <span className={`${styles.status} ${task.completedAt ? styles.statusDone : ''}`}>{task.completedAt ? 'Done' : 'To do'}</span>
            <button type="button" className={styles.removeButton} aria-label={`Remove ${task.title}`} onClick={() => removeTask(task.id)}>Remove</button>
          </article>)}
        </div>
      </section>}
    </main>
  )
}

export default App
