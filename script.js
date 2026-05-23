document.addEventListener('DOMContentLoaded', function () {

// ─── UTILS ────────────────────────────────────────────────────────────────────

function esc(s) {
  return String(s ?? '')
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
}

function stripTags(html) {
  const d = document.createElement('div')
  d.innerHTML = html
  return d.textContent || d.innerText || ''
}

function wordCount(html) {
  return stripTags(html).trim().split(/\s+/).filter(Boolean).length
}

function timeAgo(ts) {
  if (!ts) return ''
  const diff = Date.now() - ts
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(ts).toLocaleDateString()
}


// ─── TOAST SYSTEM ─────────────────────────────────────────────────────────────

const Toast = (() => {
  const container = document.getElementById('toast-container')

  const ICONS = {
    success: 'fa-circle-check',
    error:   'fa-circle-xmark',
    warning: 'fa-triangle-exclamation',
    info:    'fa-circle-info',
  }

  function show(message, type = 'info', duration = 3500) {
    const el = document.createElement('div')
    el.className = `toast toast-${type}`
    el.innerHTML = `
      <span class="fa-solid ${ICONS[type] ?? ICONS.info} toast-icon"></span>
      <span class="toast-msg">${message}</span>
      <button class="toast-close" aria-label="Dismiss">
        <span class="fa-solid fa-xmark"></span>
      </button>
      <span class="toast-progress" style="animation-duration:${duration}ms"></span>
    `

    const dismiss = () => {
      if (el.classList.contains('toast-out')) return
      el.classList.add('toast-out')
      el.addEventListener('animationend', () => el.remove(), { once: true })
    }

    el.querySelector('.toast-close').addEventListener('click', dismiss)
    container.prepend(el)
    setTimeout(dismiss, duration)
  }

  return { show }
})()


// ─── MODAL SYSTEM ─────────────────────────────────────────────────────────────

const Modal = (() => {
  const overlay  = document.getElementById('modal-overlay')
  const titleEl  = document.getElementById('modal-title')
  const bodyEl   = document.getElementById('modal-body')
  const footerEl = document.getElementById('modal-footer')
  const closeBtn = document.getElementById('modal-close-btn')

  let _res = null

  function _open(title, bodyHTML) {
    titleEl.textContent = title
    bodyEl.innerHTML    = bodyHTML
    footerEl.innerHTML  = ''
    overlay.classList.add('active')
    document.body.style.overflow = 'hidden'
  }

  function _close(val) {
    overlay.classList.remove('active')
    document.body.style.overflow = ''
    if (_res) { _res(val); _res = null }
  }

  closeBtn.addEventListener('click', () => _close(null))
  overlay.addEventListener('click', e => { if (e.target === overlay) _close(null) })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && overlay.classList.contains('active')) _close(null)
  })

  function confirm(msg, { danger = false, confirmLabel = 'Confirm' } = {}) {
    _open('Confirm', `<p class="modal-msg">${msg}</p>`)
    footerEl.innerHTML = `
      <button class="btn btn-ghost"                                      id="_mCan">${esc('Cancel')}</button>
      <button class="btn ${danger ? 'btn-danger' : 'btn-purple'}"       id="_mOk" >${esc(confirmLabel)}</button>
    `
    return new Promise(r => {
      _res = r
      document.getElementById('_mCan').onclick = () => _close(false)
      document.getElementById('_mOk').onclick  = () => _close(true)
    })
  }

  function alert(msg, title = 'Notice') {
    _open(title, `<p class="modal-msg">${msg}</p>`)
    footerEl.innerHTML = `<button class="btn btn-purple" id="_mOk">OK</button>`
    return new Promise(r => {
      _res = r
      document.getElementById('_mOk').onclick = () => _close(null)
    })
  }

  function prompt(label, def = '', title = 'Edit') {
    _open(title, `
      <label class="modal-label">${label}</label>
      <div class="input-group" style="margin-top:.5rem">
        <input type="text" id="_mInp" value="${esc(def)}" autocomplete="off">
      </div>
    `)
    footerEl.innerHTML = `
      <button class="btn btn-ghost"  id="_mCan">Cancel</button>
      <button class="btn btn-purple" id="_mOk" >OK</button>
    `
    return new Promise(r => {
      _res = r
      const inp = document.getElementById('_mInp')
      inp.focus()
      inp.select()
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('_mOk').click() })
      document.getElementById('_mCan').onclick = () => _close(null)
      document.getElementById('_mOk').onclick  = () => _close(inp.value)
    })
  }

  return { confirm, alert, prompt }
})()


// ─── NOTE PREVIEW MODAL ───────────────────────────────────────────────────────

const NotePreview = (() => {
  const overlay   = document.getElementById('note-preview-overlay')
  const closeBtn  = document.getElementById('note-preview-close')
  const editBtn   = document.getElementById('note-preview-edit')
  const bodyEl    = document.getElementById('note-preview-body')
  const metaEl    = document.getElementById('note-preview-meta')

  let _currentIdx = -1

  function open(idx) {
    _currentIdx = idx
    const note = notes[idx]
    bodyEl.innerHTML = note.html
    const wc = wordCount(note.html)
    metaEl.textContent = `${wc} word${wc !== 1 ? 's' : ''} · ${timeAgo(note.updatedAt || note.createdAt)}`
    overlay.classList.add('active')
    document.body.style.overflow = 'hidden'
  }

  function close() {
    overlay.classList.remove('active')
    document.body.style.overflow = ''
    _currentIdx = -1
  }

  closeBtn.addEventListener('click', close)
  overlay.addEventListener('click', e => { if (e.target === overlay) close() })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && overlay.classList.contains('active')) close()
  })

  editBtn.addEventListener('click', async () => {
    const idx = _currentIdx
    close()
    // small delay so the preview modal finishes closing
    await new Promise(r => setTimeout(r, 80))
    const result = await NoteEditor.open(notes[idx].html, idx)
    if (!result) return
    if (!stripTags(result.html).trim()) { await Modal.alert('Note cannot be empty.'); return }
    notes[result.idx] = { ...notes[result.idx], html: result.html, updatedAt: Date.now() }
    renderNotes()
    Toast.show('Note updated', 'success')
  })

  return { open }
})()


// ─── NOTE EDITOR ──────────────────────────────────────────────────────────────

const NoteEditor = (() => {
  const overlay    = document.getElementById('note-editor-overlay')
  const titleEl    = document.getElementById('note-editor-title')
  const closeBtn   = document.getElementById('note-editor-close')
  const cancelBtn  = document.getElementById('note-editor-cancel')
  const saveBtn    = document.getElementById('note-editor-save')
  const toolbar    = document.getElementById('editor-toolbar')
  const editorArea = document.getElementById('editor-area')
  const previewEl  = document.getElementById('editor-preview')
  const charCount  = document.getElementById('editor-char-count')
  const tabBtns    = document.querySelectorAll('.editor-tab-btn')

  let _idx = -1
  let _res  = null

  function open(content = '', idx = -1) {
    _idx              = idx
    editorArea.innerHTML = content
    editorArea.style.display  = ''
    previewEl.style.display   = 'none'
    titleEl.textContent       = idx < 0 ? 'New note' : 'Edit note'

    tabBtns.forEach(b => b.classList.toggle('active', b.dataset.etab === 'edit'))
    updateCharCount()
    overlay.classList.add('active')
    document.body.style.overflow = 'hidden'
    setTimeout(() => editorArea.focus(), 80)

    return new Promise(r => _res = r)
  }

  function close(saved = false) {
    overlay.classList.remove('active')
    document.body.style.overflow = ''
    if (_res) {
      _res(saved ? { html: editorArea.innerHTML, idx: _idx } : null)
      _res = null
    }
  }

  function updateCharCount() {
    const n = stripTags(editorArea.innerHTML).replace(/\s+/g, ' ').trim().length
    charCount.textContent = `${n} char${n !== 1 ? 's' : ''}`
  }

  function updateToolbarState() {
    toolbar.querySelectorAll('[data-cmd]').forEach(btn => {
      if (['bold','italic','underline','strikeThrough'].includes(btn.dataset.cmd)) {
        btn.classList.toggle('active', document.queryCommandState(btn.dataset.cmd))
      }
    })
  }

  toolbar.addEventListener('mousedown', e => {
    const btn = e.target.closest('[data-cmd]')
    if (!btn) return
    e.preventDefault()
    document.execCommand(btn.dataset.cmd, false, btn.dataset.val || null)
    updateToolbarState()
    updateCharCount()
  })

  editorArea.addEventListener('keyup',   () => { updateToolbarState(); updateCharCount() })
  editorArea.addEventListener('mouseup', updateToolbarState)

  editorArea.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); close(true) }
  })

  tabBtns.forEach(btn => btn.addEventListener('click', () => {
    const tab = btn.dataset.etab
    tabBtns.forEach(b => b.classList.toggle('active', b === btn))
    if (tab === 'preview') {
      previewEl.innerHTML      = editorArea.innerHTML
        || '<em class="muted-text">Nothing to preview yet.</em>'
      editorArea.style.display = 'none'
      previewEl.style.display  = ''
    } else {
      editorArea.style.display = ''
      previewEl.style.display  = 'none'
      editorArea.focus()
    }
  }))

  closeBtn.addEventListener('click',  () => close(false))
  cancelBtn.addEventListener('click', () => close(false))
  saveBtn.addEventListener('click',   () => close(true))
  overlay.addEventListener('click', e => { if (e.target === overlay) close(false) })

  return { open }
})()


// ─── SETTINGS: DARK MODE + CURRENCY ──────────────────────────────────────────

const settingsBtn      = document.getElementById('settings-btn')
const settingsDropdown = document.getElementById('settings-dropdown')
const darkToggle       = document.getElementById('dark-mode-toggle')
const currencySelect   = document.getElementById('currency-select')

let isDark   = localStorage.getItem('darkMode')   === 'true'
let currency = localStorage.getItem('currency')    || 'D'

function applyDarkMode(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
  darkToggle.checked = dark
  isDark = dark
  localStorage.setItem('darkMode', String(dark))
  if (chart) {
    chart.options.plugins.legend.labels.color = dark ? '#D1D5DB' : '#374151'
    chart.update()
  }
}

settingsBtn.addEventListener('click', e => {
  e.stopPropagation()
  settingsDropdown.classList.toggle('open')
})
document.addEventListener('click', () => settingsDropdown.classList.remove('open'))
settingsDropdown.addEventListener('click', e => e.stopPropagation())

darkToggle.addEventListener('change', () => {
  applyDarkMode(darkToggle.checked)
  Toast.show(darkToggle.checked ? 'Dark mode on' : 'Light mode on', 'info', 2000)
})

currencySelect.value = currency
currencySelect.addEventListener('change', () => {
  currency = currencySelect.value
  localStorage.setItem('currency', currency)
  renderBudgets()
  Toast.show(`Currency set to ${currency}`, 'info', 2200)
})


// ─── TABS ─────────────────────────────────────────────────────────────────────

const tabs = {
  todos:     document.querySelector('.todos'),
  notes:     document.querySelector('.notes'),
  budgeting: document.querySelector('.budgeting'),
}

const tabButtons = document.querySelectorAll('nav > button')

function openTab(name) {
  for (const [key, el] of Object.entries(tabs)) {
    el.className = `tab ${key}${key === name ? ' tab-open' : ''}`
  }
  tabButtons.forEach(btn => btn.classList.toggle('selected', btn.dataset.tab === name))
  localStorage.setItem('activeTab', name)
  if (name === 'budgeting' && !chart) initChart()
}

tabButtons.forEach(btn => btn.addEventListener('click', () => openTab(btn.dataset.tab)))


// ─── TODOS ────────────────────────────────────────────────────────────────────

const addTodoInput    = document.getElementById('add-todo-input')
const addTodoForm     = document.getElementById('add-todo')
const todoList        = document.querySelector('.todo-list')
const todoSearchInput = document.getElementById('todo-search-input')
const filterInput     = document.getElementById('todo-filter-input')

let todos = JSON.parse(localStorage.getItem('todos') || '[]')

function saveTodos() { localStorage.setItem('todos', JSON.stringify(todos)) }

function updateTabBadges() {
  const todoBtn = document.querySelector('nav button[data-tab="todos"]')
  const remaining = todos.filter(t => !t.completed).length
  const existing = todoBtn.querySelector('.tab-badge')
  if (existing) existing.remove()
  if (remaining > 0) {
    const badge = document.createElement('span')
    badge.className = 'tab-badge'
    badge.textContent = remaining > 99 ? '99+' : remaining
    todoBtn.appendChild(badge)
  }
}

function renderTodos() {
  const search  = todoSearchInput.value.toLowerCase()
  const filter  = filterInput.value

  const visible = todos.map((t, i) => ({ ...t, _i: i })).filter(t => {
    if (filter === 'completed'   && !t.completed) return false
    if (filter === 'uncompleted' &&  t.completed) return false
    if (search && !t.text.toLowerCase().includes(search)) return false
    return true
  })

  todoList.innerHTML = visible.length === 0
    ? '<p class="empty-state">No tasks to display. Add one or adjust filters.</p>'
    : visible.map(t => `
        <div class="todo" data-index="${t._i}" draggable="true">
          <div class="todo-drag-handle" title="Drag to reorder">
            <span class="fa-solid fa-grip-vertical"></span>
          </div>
          <div class="checkbox-wrapper-11">
            <input type="checkbox" data-action="toggle" ${t.completed ? 'checked' : ''}>
            <label class="${t.completed ? 'completed' : ''}">${esc(t.text)}</label>
          </div>
          <div class="row-actions">
            <button data-action="edit"   title="Edit">  <span class="fa-solid fa-pen"></span>   </button>
            <button data-action="delete" title="Delete"><span class="fa-solid fa-trash"></span></button>
          </div>
        </div>
      `).join('')

  updateTabBadges()
  saveTodos()
  initDragAndDrop()
}

// ── Drag-and-drop reorder ──────────────────────────────────────────────────────

let dragSrc = null

function initDragAndDrop() {
  todoList.querySelectorAll('.todo[draggable]').forEach(row => {
    row.addEventListener('dragstart', e => {
      dragSrc = row
      row.classList.add('dragging')
      e.dataTransfer.effectAllowed = 'move'
    })
    row.addEventListener('dragend', () => {
      row.classList.remove('dragging')
      todoList.querySelectorAll('.todo').forEach(r => r.classList.remove('drag-over'))
      dragSrc = null
    })
    row.addEventListener('dragover', e => {
      e.preventDefault()
      if (row === dragSrc) return
      todoList.querySelectorAll('.todo').forEach(r => r.classList.remove('drag-over'))
      row.classList.add('drag-over')
    })
    row.addEventListener('drop', e => {
      e.preventDefault()
      if (!dragSrc || row === dragSrc) return
      const srcIdx = parseInt(dragSrc.dataset.index)
      const tgtIdx = parseInt(row.dataset.index)
      const [moved] = todos.splice(srcIdx, 1)
      todos.splice(tgtIdx, 0, moved)
      renderTodos()
    })
  })
}

addTodoForm.addEventListener('submit', e => {
  e.preventDefault()
  const text = addTodoInput.value.trim()
  if (!text) return
  todos.push({ text, completed: false })
  addTodoInput.value = ''
  renderTodos()
  Toast.show('Task added', 'success')
})

todoList.addEventListener('change', e => {
  if (e.target.dataset.action !== 'toggle') return
  const idx = parseInt(e.target.closest('[data-index]').dataset.index)
  todos[idx].completed = e.target.checked
  renderTodos()
  Toast.show(todos[idx].completed ? 'Task completed! ✓' : 'Task marked incomplete', 'success', 2000)
})

todoList.addEventListener('click', async e => {
  const btn = e.target.closest('button[data-action]')
  if (!btn) return
  const idx = parseInt(btn.closest('[data-index]').dataset.index)

  if (btn.dataset.action === 'delete') {
    const ok = await Modal.confirm(
      `Delete "<strong>${esc(todos[idx].text)}</strong>"?`,
      { danger: true, confirmLabel: 'Delete' }
    )
    if (!ok) return
    todos.splice(idx, 1)
    renderTodos()
    Toast.show('Task deleted', 'error')

  } else if (btn.dataset.action === 'edit') {
    const newText = await Modal.prompt('Task name:', todos[idx].text, 'Edit task')
    if (newText === null) return
    if (!newText.trim()) { await Modal.alert('Task name cannot be empty.'); return }
    todos[idx].text = newText.trim()
    renderTodos()
    Toast.show('Task updated', 'success')
  }
})

todoSearchInput.addEventListener('input', renderTodos)
filterInput.addEventListener('change', renderTodos)
renderTodos()


// ─── NOTES ────────────────────────────────────────────────────────────────────

const noteList        = document.querySelector('.note-list')
const noteSearchInput = document.getElementById('note-search-input')
const newNoteBtn      = document.getElementById('new-note-btn')

// Migrate old plain-string notes to objects
let notes = JSON.parse(localStorage.getItem('notes') || '[]').map(n =>
  typeof n === 'string' ? { html: n, createdAt: Date.now(), updatedAt: Date.now() } : n
)

function saveNotes() { localStorage.setItem('notes', JSON.stringify(notes)) }

function renderNotes() {
  const search  = noteSearchInput.value.toLowerCase()
  const visible = notes
    .map((note, i) => ({ note, i }))
    .filter(({ note }) => !search || stripTags(note.html).toLowerCase().includes(search))

  noteList.innerHTML = visible.length === 0
    ? '<p class="empty-state">No notes yet. Hit "New Note" to add one.</p>'
    : visible.map(({ note, i }) => {
        const plain = stripTags(note.html)
        const wc = wordCount(note.html)
        return `
          <div class="note" data-index="${i}">
            <div class="note-preview-text">${esc(plain)}</div>
            <div class="note-footer">
              <span class="note-meta">${wc}w · ${timeAgo(note.updatedAt || note.createdAt)}</span>
              <div class="row-actions">
                <button data-action="preview" title="Preview"><span class="fa-solid fa-expand"></span></button>
                <button data-action="edit"    title="Edit">   <span class="fa-solid fa-pen"></span>   </button>
                <button data-action="delete"  title="Delete"> <span class="fa-solid fa-trash"></span></button>
              </div>
            </div>
          </div>
        `
      }).join('')

  saveNotes()
}

newNoteBtn.addEventListener('click', async () => {
  const result = await NoteEditor.open()
  if (!result) return
  if (!stripTags(result.html).trim()) return
  notes.push({ html: result.html, createdAt: Date.now(), updatedAt: Date.now() })
  renderNotes()
  Toast.show('Note added', 'success')
})

noteList.addEventListener('click', async e => {
  const btn = e.target.closest('button[data-action]')

  // Click on the note body (not a button) → open preview
  if (!btn) {
    const noteEl = e.target.closest('.note')
    if (noteEl) NotePreview.open(parseInt(noteEl.dataset.index))
    return
  }

  const idx = parseInt(btn.closest('[data-index]').dataset.index)

  if (btn.dataset.action === 'preview') {
    NotePreview.open(idx)

  } else if (btn.dataset.action === 'delete') {
    const ok = await Modal.confirm('Delete this note?', { danger: true, confirmLabel: 'Delete' })
    if (!ok) return
    notes.splice(idx, 1)
    renderNotes()
    Toast.show('Note deleted', 'error')

  } else if (btn.dataset.action === 'edit') {
    const result = await NoteEditor.open(notes[idx].html, idx)
    if (!result) return
    if (!stripTags(result.html).trim()) { await Modal.alert('Note cannot be empty.'); return }
    notes[result.idx] = { ...notes[result.idx], html: result.html, updatedAt: Date.now() }
    renderNotes()
    Toast.show('Note updated', 'success')
  }
})

noteSearchInput.addEventListener('input', renderNotes)
renderNotes()


// ─── BUDGETING ────────────────────────────────────────────────────────────────

const addIncomeForm    = document.getElementById('add-income')
const addIncomeInput   = document.getElementById('add-income-input')
const addIncomeAmount  = document.getElementById('add-income-amount')
const incomeList       = document.querySelector('.income-list')

const addExpenseForm   = document.getElementById('add-expense')
const addExpenseInput  = document.getElementById('add-expense-input')
const addExpenseAmount = document.getElementById('add-expense-amount')
const expenseList      = document.querySelector('.expense-list')

const netIncomeText    = document.querySelector('.net-income')

let budgets = JSON.parse(localStorage.getItem('budgets') || '[]')
let chart   = null

function initChart() {
  if (typeof Chart === 'undefined') { console.warn('Chart.js not loaded'); return }
  const isDarkNow = document.documentElement.getAttribute('data-theme') === 'dark'
  chart = new Chart(document.querySelector('canvas'), {
    type: 'pie',
    data: {
      labels: ['Remaining', 'Spent'],
      datasets: [{
        data: [0, 0],
        backgroundColor: ['#059669', '#DC2626'],
        borderWidth: 2,
        borderColor: isDarkNow ? '#1F2937' : '#FFFFFF',
        offset: [0, 20],
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            font: { family: 'Inter', size: 13 },
            padding: 16,
            color: isDarkNow ? '#D1D5DB' : '#374151',
            usePointStyle: true,
            pointStyleWidth: 10,
          }
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ${currency}${ctx.parsed.toFixed(2)}`
          }
        }
      }
    }
  })
  renderBudgets()
}

function saveBudgets() { localStorage.setItem('budgets', JSON.stringify(budgets)) }

function renderBudgets() {
  let incomeTotal = 0, expenseTotal = 0
  const incomesHTML = [], expensesHTML = []

  budgets.forEach((b, i) => {
    const amount = parseFloat(b.amount)
    if (amount > 0) {
      incomeTotal += amount
      incomesHTML.push(`
        <div class="budget-row income" data-index="${i}">
          <span class="budget-name">${esc(b.name)}</span>
          <span class="income-amount">+${currency}${amount.toFixed(2)}</span>
          <div class="row-actions">
            <button data-action="edit"   title="Edit">  <span class="fa-solid fa-pen"></span>   </button>
            <button data-action="delete" title="Delete"><span class="fa-solid fa-trash"></span></button>
          </div>
        </div>
      `)
    } else if (amount < 0) {
      expenseTotal += amount
      expensesHTML.push(`
        <div class="budget-row expense" data-index="${i}">
          <span class="budget-name">${esc(b.name)}</span>
          <span class="expense-amount">−${currency}${Math.abs(amount).toFixed(2)}</span>
          <div class="row-actions">
            <button data-action="edit"   title="Edit">  <span class="fa-solid fa-pen"></span>   </button>
            <button data-action="delete" title="Delete"><span class="fa-solid fa-trash"></span></button>
          </div>
        </div>
      `)
    }
  })

  incomeList.innerHTML  = incomesHTML.length  ? incomesHTML.join('')  : '<p class="empty-state">No income sources yet.</p>'
  expenseList.innerHTML = expensesHTML.length ? expensesHTML.join('') : '<p class="empty-state">No expenses yet.</p>'

  const net = incomeTotal + expenseTotal
  netIncomeText.textContent = `${net < 0 ? '−' : ''}${currency}${Math.abs(net).toFixed(2)}`
  netIncomeText.className   = `net-income ${net > 0 ? 'positive' : net < 0 ? 'negative' : ''}`

  // Update income/expense totals in summary
  const incTotalEl = document.getElementById('income-total')
  const expTotalEl = document.getElementById('expense-total')
  if (incTotalEl) incTotalEl.textContent = `${currency}${incomeTotal.toFixed(2)}`
  if (expTotalEl) expTotalEl.textContent = `${currency}${Math.abs(expenseTotal).toFixed(2)}`

  if (chart) {
    const isDarkNow = document.documentElement.getAttribute('data-theme') === 'dark'
    chart.data.datasets[0].borderColor = isDarkNow ? '#1F2937' : '#FFFFFF'
    chart.options.plugins.legend.labels.color = isDarkNow ? '#D1D5DB' : '#374151'
    const spent     = Math.abs(expenseTotal)
    const remaining = Math.max(0, incomeTotal - spent)
    chart.data.datasets[0].data = [remaining, spent]
    chart.update()
  }

  saveBudgets()
}

async function handleBudgetEdit(idx, isExpense) {
  const name = await Modal.prompt('Entry name:', budgets[idx].name, 'Edit entry')
  if (name === null) return
  if (!name.trim()) { await Modal.alert('Name cannot be empty.'); return }

  const rawAmt = await Modal.prompt('Amount:', String(Math.abs(budgets[idx].amount)), 'Edit amount')
  if (rawAmt === null) return
  const amount = parseFloat(rawAmt)
  if (isNaN(amount) || amount <= 0) { await Modal.alert('Amount must be a positive number.'); return }

  budgets[idx].name   = name.trim()
  budgets[idx].amount = isExpense ? -amount : amount
  renderBudgets()
  Toast.show('Entry updated', 'success')
}

async function handleBudgetDelete(idx) {
  const ok = await Modal.confirm(
    `Delete "<strong>${esc(budgets[idx].name)}</strong>"?`,
    { danger: true, confirmLabel: 'Delete' }
  )
  if (!ok) return
  budgets.splice(idx, 1)
  renderBudgets()
  Toast.show('Entry deleted', 'error')
}

function makeBudgetHandler(isExpense) {
  return async e => {
    const btn = e.target.closest('button[data-action]')
    if (!btn) return
    const idx = parseInt(btn.closest('[data-index]').dataset.index)
    if (btn.dataset.action === 'edit')   await handleBudgetEdit(idx, isExpense)
    if (btn.dataset.action === 'delete') await handleBudgetDelete(idx)
  }
}

incomeList.addEventListener('click',  makeBudgetHandler(false))
expenseList.addEventListener('click', makeBudgetHandler(true))

addIncomeForm.addEventListener('submit', e => {
  e.preventDefault()
  const name   = addIncomeInput.value.trim()
  const amount = parseFloat(addIncomeAmount.value)
  if (!name || !(amount > 0)) {
    Toast.show('Name required and amount must be positive.', 'error')
    return
  }
  budgets.push({ name, amount })
  addIncomeInput.value = addIncomeAmount.value = ''
  renderBudgets()
  Toast.show(`Income "${name}" added`, 'success')
})

addExpenseForm.addEventListener('submit', e => {
  e.preventDefault()
  const name   = addExpenseInput.value.trim()
  const amount = parseFloat(addExpenseAmount.value)
  if (!name || !(amount > 0)) {
    Toast.show('Name required and amount must be positive.', 'error')
    return
  }
  budgets.push({ name, amount: -amount })
  addExpenseInput.value = addExpenseAmount.value = ''
  renderBudgets()
  Toast.show(`Expense "${name}" added`, 'success')
})

// ── Budget CSV export ──────────────────────────────────────────────────────────

document.getElementById('export-budget-btn').addEventListener('click', () => {
  if (!budgets.length) { Toast.show('Nothing to export yet.', 'warning'); return }
  const rows = [['Name', 'Type', 'Amount']]
  budgets.forEach(b => {
    const amount = parseFloat(b.amount)
    rows.push([`"${b.name}"`, amount > 0 ? 'Income' : 'Expense', Math.abs(amount).toFixed(2)])
  })
  const csv = rows.map(r => r.join(',')).join('\n')
  const a = document.createElement('a')
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)
  a.download = `orbit-budget-${new Date().toISOString().slice(0,10)}.csv`
  a.click()
  Toast.show('Budget exported as CSV', 'success')
})


// ─── INIT ─────────────────────────────────────────────────────────────────────

applyDarkMode(isDark)
openTab(localStorage.getItem('activeTab') || 'todos')
if (!chart) renderBudgets()

})