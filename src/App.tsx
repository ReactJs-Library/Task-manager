import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import LabelTimeChart from './components/LabelTimeChart'
import { initialTasks } from './components/taskData'
import type { Task } from './components/taskData'
import styles from './App.module.css'
import { supabase } from './lib/supabase'

type Page = 'overview' | 'tasks'
const STORAGE_KEY = 'vishal-sprints-tasks'
type TaskRow = { id: string; title: string; label: string; task_date: string; minutes_spent: number; completed_at: string | null }
const fromTaskRow = (task: TaskRow): Task => ({ id: task.id, title: task.title, label: task.label, taskDate: task.task_date, minutesSpent: task.minutes_spent, completedAt: task.completed_at })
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
    if (supabase) return []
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
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [tasksLoading, setTasksLoading] = useState(Boolean(supabase))
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
      setAuthLoading(false)
      setAuthMessage('')
    })
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthLoading(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => { if (!supabase) localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)) }, [tasks])

  useEffect(() => {
    if (!supabase) return
    if (!session) { setTasks([]); setTasksLoading(false); return }
    let cancelled = false
    setTasksLoading(true)
    setErrorMessage('')
    supabase.from('tasks').select('id,title,label,task_date,minutes_spent,completed_at').order('task_date', { ascending: false }).then(({ data, error }) => {
      if (cancelled) return
      if (error) setErrorMessage(`Could not load tasks: ${error.message}`)
      else setTasks((data ?? []).map((task) => fromTaskRow(task as TaskRow)))
      setTasksLoading(false)
    })
    return () => { cancelled = true }
  }, [session])

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) return
    setAuthMessage('')
    setErrorMessage('')
    const result = authMode === 'sign-up'
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}/task/` } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (result.error) setErrorMessage(result.error.message)
    else if (authMode === 'sign-up' && !result.data.session) setAuthMessage('Check your email to confirm your account, then sign in.')
    else setAuthMessage('')
  }

  const addTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const taskTitle = title.trim()
    const duration = Number(minutes)
    if (!taskTitle || !label.trim() || !newTaskDate || !Number.isFinite(duration) || duration < 1) return
    setErrorMessage('')
    if (supabase) {
      const { data, error } = await supabase.from('tasks').insert({ title: taskTitle, label: label.trim(), task_date: newTaskDate, minutes_spent: duration }).select('id,title,label,task_date,minutes_spent,completed_at').single()
      if (error) { setErrorMessage(`Could not add task: ${error.message}`); return }
      setTasks((current) => [fromTaskRow(data as TaskRow), ...current])
    } else {
      setTasks((current) => [{ id: crypto.randomUUID(), title: taskTitle, label: label.trim(), taskDate: newTaskDate, minutesSpent: duration, completedAt: null }, ...current])
    }
    setTitle('')
    setSelectedDate(newTaskDate)
  }

  const toggleTask = async (taskId: string) => {
    const task = tasks.find((item) => item.id === taskId)
    if (!task) return
    const completedAt = task.completedAt ? null : today()
    if (supabase) {
      const { error } = await supabase.from('tasks').update({ completed_at: completedAt }).eq('id', taskId)
      if (error) { setErrorMessage(`Could not update task: ${error.message}`); return }
    }
    setTasks((current) => current.map((item) => item.id === taskId ? { ...item, completedAt } : item))
  }
  const removeTask = async (taskId: string) => {
    if (supabase) {
      const { error } = await supabase.from('tasks').delete().eq('id', taskId)
      if (error) { setErrorMessage(`Could not remove task: ${error.message}`); return }
    }
    setTasks((current) => current.filter((task) => task.id !== taskId))
  }
  const updateTaskDate = async (taskId: string, taskDate: string) => {
    if (supabase) {
      const { error } = await supabase.from('tasks').update({ task_date: taskDate }).eq('id', taskId)
      if (error) { setErrorMessage(`Could not change task date: ${error.message}`); return }
    }
    setTasks((current) => current.map((task) => task.id === taskId ? { ...task, taskDate } : task))
  }
  const completedCount = tasks.filter((task) => task.completedAt).length
  const visibleTasks = useMemo(() => showRemaining
    ? tasks.filter((task) => !task.completedAt).sort((a, b) => a.taskDate.localeCompare(b.taskDate))
    : tasks.filter((task) => task.taskDate === selectedDate), [tasks, selectedDate, showRemaining])
  const isToday = selectedDate === today()

  if (supabase && authLoading) return <main className={styles.page}><section className={styles.authCard}>Loading your account…</section></main>
  if (supabase && !session) return <main className={styles.page}><section className={styles.authCard}>
    <p className={styles.kicker}>VISHAL SPRINTS / PRIVATE TASKS</p>
    <h1 className={styles.authTitle}>{authMode === 'sign-in' ? 'Welcome back' : 'Create your account'}</h1>
    <p className={styles.description}>Sign in to access your tasks from any device.</p>
    <form className={styles.authForm} onSubmit={submitAuth}>
      <label>Email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <label>Password<input type="password" autoComplete={authMode === 'sign-in' ? 'current-password' : 'new-password'} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
      {errorMessage && <p className={styles.authError} role="alert">{errorMessage}</p>}
      {authMessage && <p className={styles.authMessage} role="status">{authMessage}</p>}
      <button className={styles.addButton} type="submit">{authMode === 'sign-in' ? 'Sign in' : 'Create account'}</button>
    </form>
    <button className={styles.authSwitch} type="button" onClick={() => { setAuthMode(authMode === 'sign-in' ? 'sign-up' : 'sign-in'); setErrorMessage(''); setAuthMessage('') }}>
      {authMode === 'sign-in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
    </button>
  </section></main>

  return (
    <main className={styles.page}>
      {session && <div className={styles.accountBar}><span>{session.user.email}</span><button type="button" onClick={() => supabase?.auth.signOut()}>Sign out</button></div>}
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
      {errorMessage && <p className={styles.appError} role="alert">{errorMessage}</p>}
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
          {tasksLoading && <div className={styles.emptyDay}>Loading your tasks…</div>}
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
