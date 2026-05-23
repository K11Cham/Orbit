document.addEventListener('DOMContentLoaded', function () {
  // ─── TABS ────────────────────────────────────────────────────────────────────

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
    tabButtons.forEach(btn => {
      btn.classList.toggle('selected', btn.dataset.tab === name)
    })
  }

  tabButtons.forEach(btn => btn.addEventListener('click', () => openTab(btn.dataset.tab)))
  // Requires data-tab="todos" / "notes" / "budgeting" on each <button> in HTML.
  // Falls back gracefully — nothing breaks if attribute is missing.


  // ─── TODOS ───────────────────────────────────────────────────────────────────

  const addTodoInput    = document.querySelector('#add-todo-input')
  const addTodoForm     = document.querySelector('#add-todo')
  const todoList        = document.querySelector('.todo-list')
  const todoSearchInput = document.getElementById('todo-search-input')
  const filterInput     = document.getElementById('todo-filter-input')

  let todos = JSON.parse(localStorage.getItem('todos') || '[]')

  function saveTodos() {
    localStorage.setItem('todos', JSON.stringify(todos))
  }

  function renderTodos() {
    const search = todoSearchInput.value.toLowerCase()
    const filter = filterInput.value

    const visible = todos.filter((todo, i) => {
      todo._index = i // stash real index for mutations
      if (filter === 'completed'   && !todo.completed) return false
      if (filter === 'uncompleted' &&  todo.completed) return false
      if (search && !todo.text.toLowerCase().includes(search)) return false
      return true
    })

    if (visible.length === 0) {
      todoList.innerHTML =
        '<h2>No todos to display.</h2><p>Please add a task or change your filters.</p>'
      return
    }

    todoList.innerHTML = visible.map(todo => `
      <div class="todo" data-index="${todo._index}">
        <div class="checkbox-wrapper-11">
          <input
            type="checkbox"
            data-action="toggle"
            ${todo.completed ? 'checked' : ''}
          >
          <label>${todo.text}</label>
        </div>
        <div>
          <button data-action="edit">
            <span class="fa-solid fa-edit"></span>
          </button>
          <button data-action="delete">
            <span class="fa-solid fa-trash"></span>
          </button>
        </div>
      </div>
    `).join('')

    saveTodos()
  }

  addTodoForm.addEventListener('submit', e => {
    e.preventDefault()
    const text = addTodoInput.value.trim()
    if (!text) return alert('Input cannot be empty.')
    todos.push({ text, completed: false })
    addTodoInput.value = ''
    renderTodos()
  })

  todoList.addEventListener('change', e => {
    if (e.target.dataset.action !== 'toggle') return
    const idx = parseInt(e.target.closest('[data-index]').dataset.index)
    todos[idx].completed = e.target.checked
    renderTodos()
  })

  todoList.addEventListener('click', e => {
    const btn = e.target.closest('button[data-action]')
    if (!btn) return
    const idx = parseInt(btn.closest('[data-index]').dataset.index)

    if (btn.dataset.action === 'delete') {
      if (!confirm('Delete this task?')) return
      todos.splice(idx, 1)
    } else if (btn.dataset.action === 'edit') {
      const newText = prompt('New task name:', todos[idx].text)
      if (newText == null) return // cancelled
      if (!newText.trim()) return alert('Task name cannot be empty.')
      todos[idx].text = newText.trim()
    }

    renderTodos()
  })

  todoSearchInput.addEventListener('input', renderTodos)
  filterInput.addEventListener('change', renderTodos)

  renderTodos()


  // ─── NOTES ───────────────────────────────────────────────────────────────────

  const addNoteInput    = document.querySelector('.notes textarea')
  const addNoteForm     = document.querySelector('.notes form')
  const noteList        = document.querySelector('.note-list')
  const noteSearchInput = document.getElementById('note-search-input')

  let notes = JSON.parse(localStorage.getItem('notes') || '[]')

  function saveNotes() {
    localStorage.setItem('notes', JSON.stringify(notes))
  }

  function renderNotes() {
    const search = noteSearchInput.value.toLowerCase()

    const visible = notes
      .map((text, i) => ({ text, i }))
      .filter(({ text }) => !search || text.toLowerCase().includes(search))

    noteList.innerHTML = visible.map(({ text, i }) => `
      <div class="note" data-index="${i}">
        <span>${text}</span>
        <div>
          <button data-action="edit">
            <span class="fa-solid fa-edit"></span>
          </button>
          <button data-action="delete">
            <span class="fa-solid fa-trash"></span>
          </button>
        </div>
      </div>
    `).join('')

    saveNotes()
  }

  addNoteForm.addEventListener('submit', e => {
    e.preventDefault()
    const text = addNoteInput.value.trim()
    if (!text) return alert('Input cannot be empty.')
    notes.push(text)
    addNoteInput.value = ''
    renderNotes()
  })

  noteList.addEventListener('click', e => {
    const btn = e.target.closest('button[data-action]')
    if (!btn) return
    const idx = parseInt(btn.closest('[data-index]').dataset.index)

    if (btn.dataset.action === 'delete') {
      if (!confirm('Delete this note?')) return
      notes.splice(idx, 1)
    } else if (btn.dataset.action === 'edit') {
      const newText = prompt('New note:', notes[idx])
      if (newText == null) return
      if (!newText.trim()) return alert('Note cannot be empty.')
      notes[idx] = newText.trim()
    }

    renderNotes()
  })

  noteSearchInput.addEventListener('input', renderNotes)

  renderNotes()


  // ─── BUDGETING ───────────────────────────────────────────────────────────────

  const addIncomeForm    = document.querySelector('#add-income')
  const addIncomeInput   = document.querySelector('#add-income-input')
  const addIncomeAmount  = document.querySelector('#add-income-amount')
  const incomeList       = document.querySelector('.income-list')

  const addExpenseForm   = document.querySelector('#add-expense')
  const addExpenseInput  = document.querySelector('#add-expense-input')
  const addExpenseAmount = document.querySelector('#add-expense-amount')
  const expenseList      = document.querySelector('.expense-list')

  const netIncomeText    = document.querySelector('.net-income')

  let budgets = JSON.parse(localStorage.getItem('budgets') || '[]')

  const chart = new Chart(document.querySelector('canvas'), {
    type: 'pie',
    data: {
      labels: ['Income', 'Expenses'],
      datasets: [{
        data: [0, 0],
        backgroundColor: ['#00C853', '#FF1744'],
        borderWidth: 1,
        borderColor: '#7C3AED',
        offset: [0, 50],
      }]
    },
    options: {
      responsive: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { font: { family: 'Inter' } }
        }
      }
    }
  })

  function saveBudgets() {
    localStorage.setItem('budgets', JSON.stringify(budgets))
  }

  function renderBudgets() {
    let incomeTotal  = 0
    let expenseTotal = 0

    const incomesHTML  = []
    const expensesHTML = []

    budgets.forEach((budget, i) => {
      const amount = parseInt(budget.amount)
      if (amount > 0) {
        incomeTotal += amount
        incomesHTML.push(`
          <div class="income" data-index="${i}">
            <div>
              <span class="income-name">${budget.name}</span>
              <span class="income-amount">D${amount}</span>
            </div>
            <div>
              <button data-action="edit"><span class="fa-solid fa-edit"></span></button>
              <button data-action="delete"><span class="fa-solid fa-trash"></span></button>
            </div>
          </div>
        `)
      } else if (amount < 0) {
        expenseTotal += amount
        expensesHTML.push(`
          <div class="expense" data-index="${i}">
            <div>
              <span class="expense-name">${budget.name}</span>
              <span class="expense-amount">-D${Math.abs(amount)}</span>
            </div>
            <div>
              <button data-action="edit"><span class="fa-solid fa-edit"></span></button>
              <button data-action="delete"><span class="fa-solid fa-trash"></span></button>
            </div>
          </div>
        `)
      }
    })

    incomeList.innerHTML  = incomesHTML.join('')
    expenseList.innerHTML = expensesHTML.join('')

    const net = incomeTotal + expenseTotal
    netIncomeText.textContent = `${net < 0 ? '-' : ''}D${Math.abs(net)}`
    netIncomeText.style.color = net > 0 ? 'green' : net < 0 ? 'red' : 'black'

    chart.data.datasets[0].data = [incomeTotal, Math.abs(expenseTotal)]
    chart.update()

    saveBudgets()
  }

  function handleBudgetEdit(idx, isExpense) {
    const name = prompt('New name:', budgets[idx].name)
    if (name == null) return
    if (!name.trim()) return alert('Name cannot be empty.')

    const rawAmount = prompt('New amount:')
    if (rawAmount == null) return
    const amount = parseFloat(rawAmount)
    if (isNaN(amount) || amount <= 0) return alert('Amount must be a positive number.')

    budgets[idx].name   = name.trim()
    budgets[idx].amount = isExpense ? -amount : amount
    renderBudgets()
  }

  function handleBudgetDelete(idx) {
    if (!confirm('Delete this entry?')) return
    budgets.splice(idx, 1)
    renderBudgets()
  }

  function makeBudgetListHandler(isExpense) {
    return e => {
      const btn = e.target.closest('button[data-action]')
      if (!btn) return
      const idx = parseInt(btn.closest('[data-index]').dataset.index)
      if (btn.dataset.action === 'edit')   handleBudgetEdit(idx, isExpense)
      if (btn.dataset.action === 'delete') handleBudgetDelete(idx)
    }
  }

  incomeList.addEventListener('click',  makeBudgetListHandler(false))
  expenseList.addEventListener('click', makeBudgetListHandler(true))

  addIncomeForm.addEventListener('submit', e => {
    e.preventDefault()
    const name   = addIncomeInput.value.trim()
    const amount = parseFloat(addIncomeAmount.value)
    if (!name || !(amount > 0)) return alert('Name required and amount must be positive.')
    budgets.push({ name, amount })
    addIncomeInput.value  = ''
    addIncomeAmount.value = ''
    renderBudgets()
  })

  addExpenseForm.addEventListener('submit', e => {
    e.preventDefault()
    const name   = addExpenseInput.value.trim()
    const amount = parseFloat(addExpenseAmount.value)
    if (!name || !(amount > 0)) return alert('Name required and amount must be positive.')
    budgets.push({ name, amount: -amount })
    addExpenseInput.value  = ''
    addExpenseAmount.value = ''
    renderBudgets()
  })

  renderBudgets()
})