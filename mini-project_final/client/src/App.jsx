import { useEffect, useMemo, useState } from 'react'
import Editor from '@monaco-editor/react'
import ts from 'typescript'
import './App.css'

const API = '/api/auth'

async function authRequest(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  })
  const text = await response.text()
  let data = {}
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    data = { message: text || 'Request failed' }
  }
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`)
  return data
}

const initialTasks = []

const columns = [
  { id: 'todo', title: 'To do', accent: '#7c6cf2' },
  { id: 'progress', title: 'In progress', accent: '#f5a65b' },
  { id: 'done', title: 'Completed', accent: '#42b883' },
]

const extensions = { javascript: 'js', typescript: 'ts', python: 'py', html: 'html', css: 'css', java: 'java', c: 'c', cpp: 'cpp' }
const monacoLanguages = { javascript: 'javascript', typescript: 'typescript', python: 'python', html: 'html', css: 'css', java: 'java', c: 'c', cpp: 'cpp' }

function defaultFile(task) {
  return { id: `${task.id}-main`, path: `main.${extensions[task.language] || 'txt'}`, content: task.code || '// Start coding\n' }
}

function taskFiles(task) {
  return task.files?.length ? task.files : [defaultFile(task)]
}

function loadPyodideRuntime() {
  if (window.loadPyodide) return Promise.resolve(window.loadPyodide)
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js'
    script.onload = () => resolve(window.loadPyodide)
    script.onerror = () => reject(new Error('Could not load the Python runtime'))
    document.head.appendChild(script)
  })
}

function DevFlowMark({ small = false }) {
  return (
    <div className={`brand-mark${small ? ' small' : ''}`} aria-label="DevFlow">
      <svg viewBox="0 0 40 40" role="img" aria-hidden="true">
        <path d="M8 10h10.5c7.2 0 13 4.5 13 10s-5.8 10-13 10H8" />
        <path d="M13 16l6 4-6 4" />
        <circle cx="31.5" cy="20" r="2.5" />
      </svg>
    </div>
  )
}

function downloadTask(task) {
  const extension = extensions[task.language] || 'txt'
  const name = task.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'solution'
  const blob = new Blob([task.code || ''], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [needsVerification, setNeedsVerification] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [form, setForm] = useState({ username: '', email: '', password: '', otp: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (needsVerification) {
        await authRequest('/verify-email', { method: 'POST', body: JSON.stringify({ email: pendingEmail, otp: form.otp }) })
        setNeedsVerification(false)
        setMode('login')
        setForm((current) => ({ ...current, otp: '' }))
        return
      }
      if (mode === 'forgot') {
        await authRequest('/forgot-password', { method: 'POST', body: JSON.stringify({ email: form.email }) })
        setPendingEmail(form.email)
        setMode('reset')
        setForm((current) => ({ ...current, password: '', otp: '' }))
        return
      }
      if (mode === 'reset') {
        await authRequest('/reset-password', { method: 'POST', body: JSON.stringify({ email: pendingEmail, otp: form.otp, password: form.password }) })
        setMode('login')
        setForm({ username: '', email: pendingEmail, password: '', otp: '' })
        setPendingEmail('')
        return
      }
      if (mode === 'register') {
        await authRequest('/register', { method: 'POST', body: JSON.stringify({ username: form.username, email: form.email, password: form.password }) })
        setPendingEmail(form.email)
        setNeedsVerification(true)
        return
      }
      const data = await authRequest('/login', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password }) })
      localStorage.setItem('accessToken', data.accessToken)
      onAuthenticated(data.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <DevFlowMark />
        <h1>{needsVerification ? 'Verify your email' : mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Reset password' : 'Set new password'}</h1>
        <form onSubmit={handleSubmit}>
          {needsVerification ? (
            <label>OTP<input value={form.otp} onChange={(event) => setForm({ ...form, otp: event.target.value })} required /></label>
          ) : mode === 'reset' ? (
            <>
              <label>OTP<input value={form.otp} onChange={(event) => setForm({ ...form, otp: event.target.value })} required /></label>
              <label>New password<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>
            </>
          ) : (
            <>
              {mode === 'register' && <label>Username<input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} required /></label>}
              <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
              {mode !== 'forgot' && <label>Password<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>}
            </>
          )}
          {error && <p className="form-error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Please wait...' : needsVerification ? 'Verify email' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset OTP' : 'Reset password'}</button>
        </form>
        {!needsVerification && (
          <>
            {mode === 'login' && (
              <button type="button" className="forgot-button" onClick={() => { setMode('forgot'); setError(''); setForm((current) => ({ ...current, password: '' })) }}>Forgot password?</button>
            )}
            <button className="text-button" onClick={() => { setMode(mode === 'login' || mode === 'forgot' || mode === 'reset' ? 'register' : 'login'); setError('') }}>
              {mode === 'login' || mode === 'forgot' || mode === 'reset' ? 'New here? Create an account' : 'Already have an account? Sign in'}
            </button>
            {(mode === 'forgot' || mode === 'reset') && (
              <button className="text-button" onClick={() => { setMode('login'); setError(''); setPendingEmail('') }}>Back to sign in</button>
            )}
          </>
        )}
      </section>
    </main>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [tasks, setTasks] = useState(() => JSON.parse(localStorage.getItem('kanbanTasksV2') || 'null') || initialTasks)
  const [selectedId, setSelectedId] = useState(null)
  const [draggingId, setDraggingId] = useState(null)
  const [newTaskOpen, setNewTaskOpen] = useState(false)
  const [newTask, setNewTask] = useState({ title: '', description: '', language: 'javascript' })
  const [activeFile, setActiveFile] = useState('')
  const [folderName, setFolderName] = useState('')
  const [fileName, setFileName] = useState('')
  const [output, setOutput] = useState('')
  const [running, setRunning] = useState(false)

  useEffect(() => localStorage.setItem('kanbanTasksV2', JSON.stringify(tasks)), [tasks])

  const selectedTask = useMemo(() => tasks.find((task) => task.id === selectedId), [tasks, selectedId])
  const selectedFiles = selectedTask ? taskFiles(selectedTask) : []
  const currentFile = selectedFiles.find((file) => file.path === activeFile) || selectedFiles[0]

  useEffect(() => {
    if (!selectedTask) {
      setActiveFile('')
      return
    }
    const files = taskFiles(selectedTask)
    if (!files.some((file) => file.path === activeFile)) setActiveFile(files[0]?.path || '')
  }, [selectedTask, activeFile])

  const moveTask = (taskId, status) => {
    const task = tasks.find((item) => item.id === taskId)
    if (!task || task.status === status) return
    setTasks((current) => current.map((item) => item.id === taskId ? { ...item, status } : item))
  }

  const updateTask = (patch) => setTasks((current) => current.map((task) => task.id === selectedId ? { ...task, ...patch } : task))

  const addTask = (event) => {
    event.preventDefault()
    const id = crypto.randomUUID()
    setTasks((current) => [...current, {
      id,
      ...newTask,
      status: 'todo',
      code: '// Start coding\n',
      folders: [],
      files: [{ id: `${id}-main`, path: `main.${extensions[newTask.language] || 'txt'}`, content: '// Start coding\n' }],
    }])
    setNewTask({ title: '', description: '', language: 'javascript' })
    setNewTaskOpen(false)
  }

  const updateFile = (path, content) => {
    setTasks((current) => current.map((task) => {
      if (task.id !== selectedId) return task
      const files = taskFiles(task).map((file) => file.path === path ? { ...file, content } : file)
      return { ...task, files, code: files[0]?.path === path ? content : task.code }
    }))
  }

  const addFolder = (event) => {
    event.preventDefault()
    const name = folderName.trim().replace(/^\/+|\/+$/g, '')
    if (!name || !selectedTask) return
    updateTask({ folders: [...new Set([...(selectedTask.folders || []), name])] })
    setFolderName('')
  }

  const addFile = (event) => {
    event.preventDefault()
    const name = fileName.trim().replace(/^\/+|\/+$/g, '')
    if (!name || !selectedTask) return
    const files = taskFiles(selectedTask)
    if (files.some((file) => file.path === name)) {
      setActiveFile(name)
      setFileName('')
      return
    }
    updateTask({ files: [...files, { id: crypto.randomUUID(), path: name, content: '' }] })
    setActiveFile(name)
    setFileName('')
  }

  const deleteTask = (taskId) => {
    if (!window.confirm('Delete this completed task?')) return
    setTasks((current) => current.filter((task) => task.id !== taskId))
    if (selectedId === taskId) setSelectedId(null)
  }

  const runCode = async () => {
    if (!selectedTask || !currentFile) return
    setRunning(true)
    setOutput('')
    const language = selectedTask.language
    const code = currentFile.content || ''
    try {
      if (language === 'html' || language === 'css') {
        setOutput(language === 'css' ? `<html><head><style>${code}</style></head><body><h1>CSS preview</h1></body></html>` : code)
        return
      }
      if (language === 'javascript' || language === 'typescript') {
        const runnableCode = language === 'typescript' ? ts.transpile(code, { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None }) : code
        const logs = []
        const consoleProxy = {
          log: (...args) => logs.push(args.map((value) => typeof value === 'object' ? JSON.stringify(value) : String(value)).join(' ')),
          error: (...args) => logs.push(`Error: ${args.join(' ')}`),
          warn: (...args) => logs.push(`Warning: ${args.join(' ')}`),
        }
        const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
        await new AsyncFunction('console', runnableCode)(consoleProxy)
        setOutput(logs.join('\n') || 'Program completed with no console output.')
        return
      }
      if (language === 'python') {
        const loadPyodide = await loadPyodideRuntime()
        const pyodide = await loadPyodide({
          stdout: (text) => setOutput((current) => current ? `${current}\n${text}` : text),
          stderr: (text) => setOutput((current) => current ? `${current}\n${text}` : text),
        })
        await pyodide.runPythonAsync(code)
        return
      }
      setOutput(`${language} execution is not available in the browser. Use JavaScript, TypeScript, HTML, CSS, or Python; server-side execution for ${language} must be added securely.`)
    } catch (error) {
      setOutput(`${error.name || 'Error'}: ${error.message}`)
    } finally {
      setRunning(false)
    }
  }

  const logout = async () => {
    try { await authRequest('/logout') } catch {}
    localStorage.removeItem('accessToken')
    setUser(null)
  }

  if (!user) return <AuthScreen onAuthenticated={setUser} />

  return (
    <div className="app-shell">
      <header>
        <div className="header-brand"><DevFlowMark small /><strong>DevFlow</strong></div>
        <div className="header-actions"><div className="avatar">{user.username?.[0]?.toUpperCase() || 'U'}</div><span>{user.username}</span><button onClick={logout}>Logout</button></div>
      </header>
      <main className="workspace">
        <div className="workspace-heading">
          <h1>Development sprint</h1>
          <button className="primary add-button" onClick={() => setNewTaskOpen(true)}>+ New task</button>
        </div>
        {newTaskOpen && (
          <form className="new-task" onSubmit={addTask}>
            <input aria-label="Task title" placeholder="Task title" value={newTask.title} onChange={(event) => setNewTask({ ...newTask, title: event.target.value })} required />
            <input aria-label="Task description" placeholder="Description" value={newTask.description} onChange={(event) => setNewTask({ ...newTask, description: event.target.value })} />
            <select value={newTask.language} onChange={(event) => setNewTask({ ...newTask, language: event.target.value })}>{Object.keys(extensions).map((language) => <option key={language}>{language}</option>)}</select>
            <button className="primary">Add</button><button type="button" className="text-button" onClick={() => setNewTaskOpen(false)}>Cancel</button>
          </form>
        )}
        <section className="board">
          {columns.map((column) => (
            <div className="column" key={column.id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (draggingId) moveTask(draggingId, column.id); setDraggingId(null) }}>
              <div className="column-title"><div><span style={{ background: column.accent }} />{column.title}</div><b>{tasks.filter((task) => task.status === column.id).length}</b></div>
              <div className="task-list">
                {tasks.filter((task) => task.status === column.id).map((task) => (
                  <article className="task-card" draggable onDragStart={() => setDraggingId(task.id)} onDragEnd={() => setDraggingId(null)} onClick={() => setSelectedId(task.id)} key={task.id}>
                    <div className="task-card-top">
                      <span className="language-tag">{task.language}</span>
                      <div className="task-card-actions">
                        {task.status === 'done' && <button className="delete-task" onClick={(event) => { event.stopPropagation(); deleteTask(task.id) }}>Delete</button>}
                        {task.status === 'done' && <button className="download" onClick={(event) => { event.stopPropagation(); downloadTask(taskFiles(task)[0] ? { ...task, code: taskFiles(task)[0].content } : task) }} title="Download code">↓</button>}
                      </div>
                    </div>
                    <h3>{task.title}</h3><p>{task.description}</p>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>
      {selectedTask && (
        <div className="editor-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedId(null) }}>
          <section className="editor-panel">
            <div className="editor-header"><h2>{selectedTask.title}</h2><div>{selectedTask.status === 'done' && <button className="delete-task" onClick={() => deleteTask(selectedTask.id)}>Delete task</button>}<button className="close" onClick={() => setSelectedId(null)}>×</button></div></div>
            <div className="editor-toolbar">
              <select value={selectedTask.language} onChange={(event) => updateTask({ language: event.target.value })}>{Object.keys(extensions).map((language) => <option key={language}>{language}</option>)}</select>
              <button onClick={() => downloadTask({ ...selectedTask, code: currentFile?.content || '' })}>Download file</button>
              <button onClick={runCode} disabled={running}>{running ? 'Running...' : 'Run'}</button>
              <span>{currentFile?.content?.split('\n').length || 0} lines</span>
            </div>
            <div className="code-workspace">
              <aside className="file-explorer">
                <div className="explorer-title">Task files</div>
                {(selectedTask.folders || []).map((folder) => <div className="folder-row" key={folder}>▸ {folder}</div>)}
                {selectedFiles.map((file) => (
                  <button className={`file-row ${activeFile === file.path ? 'active' : ''}`} key={file.id} onClick={() => setActiveFile(file.path)}>▤ {file.path}</button>
                ))}
                <form onSubmit={addFolder} className="explorer-form">
                  <input aria-label="Folder name" placeholder="Folder name" value={folderName} onChange={(event) => setFolderName(event.target.value)} />
                  <button>+ Folder</button>
                </form>
                <form onSubmit={addFile} className="explorer-form">
                  <input aria-label="File path" placeholder="src/file.js" value={fileName} onChange={(event) => setFileName(event.target.value)} />
                  <button>+ File</button>
                </form>
              </aside>
              <div className="editor-main">
                {currentFile && (
                  <Editor
                    height="100%"
                    language={monacoLanguages[selectedTask.language] || 'plaintext'}
                    theme="vs-dark"
                    value={currentFile.content}
                    onChange={(value = '') => updateFile(currentFile.path, value)}
                    options={{ automaticLayout: true, fontSize: 14, minimap: { enabled: false }, tabSize: 2 }}
                  />
                )}
                <div className="run-output">
                  <div className="run-output-title">Output</div>
                  {selectedTask.language === 'html' || selectedTask.language === 'css'
                    ? <iframe title="Code preview" sandbox="allow-scripts" srcDoc={output} />
                    : <pre>{output || 'Run code to see output.'}</pre>}
                </div>
              </div>
            </div>
            <div className="editor-footer"><button onClick={() => moveTask(selectedTask.id, 'done')} disabled={selectedTask.status === 'done'}>{selectedTask.status === 'done' ? 'Completed' : 'Move to completed'}</button></div>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
