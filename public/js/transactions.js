let supabaseClient;
let accessToken;
let allCategories = [];

function getTokyoTodayString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

async function initializeTransactionsPage() {
  try {
    const configResponse = await fetch('/api/config');
    if (!configResponse.ok) {
      throw new Error('Could not load Supabase configuration.');
    }
    const config = await configResponse.json();

    // Load Supabase reliably whether or not the HTML <script> tag loaded
    let createClientFn = window.supabase?.createClient;
    if (!createClientFn) {
      const cdnPath = ['https:/', 'esm.sh', '@supabase', 'supabase-js@2'].join('/');
      const mod = await import(cdnPath);
      createClientFn = mod.createClient;
    }

    supabaseClient = createClientFn(
      config.supabaseUrl,
      config.supabasePublishableKey
    );

    const { data, error } = await supabaseClient.auth.getSession();
    if (error || !data.session) {
      window.location.href = 'index.html';
      return;
    }

    accessToken = data.session.access_token;

    const dateInput = document.getElementById('transactionDate');
    const todayTokyo = getTokyoTodayString();
    dateInput.value = todayTokyo;
    dateInput.max = todayTokyo;

    document.getElementById('logoutButton').addEventListener('click', handleLogout);
    document.getElementById('type').addEventListener('change', renderCategoryOptions);
    document.getElementById('transactionForm').addEventListener('submit', handleAddTransaction);

    await loadCategories();
    await loadTransactions();
  } catch (err) {
    console.error('Transactions page initialization error:', err);
    alert('Unable to load the Transactions page: ' + err.message);
  }
}

async function loadCategories() {
  const categorySelect = document.getElementById('categoryId');

  try {
    const response = await fetch('/api/categories', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch categories.');
    }

    allCategories = await response.json();
    renderCategoryOptions();
  } catch (err) {
    console.error('Error loading categories:', err);
    categorySelect.innerHTML = '<option value="">Could not load categories</option>';
  }
}

function renderCategoryOptions() {
  const selectedType = document.getElementById('type').value;
  const categorySelect = document.getElementById('categoryId');
  const filtered = allCategories.filter((cat) => cat.type === selectedType);

  categorySelect.innerHTML = '';

  if (!filtered.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = `No ${selectedType} categories found (create one first)`;
    categorySelect.appendChild(option);
    return;
  }

  filtered.forEach((cat) => {
    const option = document.createElement('option');
    option.value = cat.id;
    option.textContent = cat.name;
    categorySelect.appendChild(option);
  });
}

async function loadTransactions() {
  const statusEl = document.getElementById('statusMessage');
  const tbody = document.getElementById('transactionsTableBody');

  try {
    const response = await fetch('/api/transactions', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch transactions.');
    }

    const transactions = await response.json();
    tbody.innerHTML = '';

    if (!transactions.length) {
      statusEl.textContent = 'No transactions recorded yet.';
      return;
    }

    statusEl.textContent = '';

    transactions.forEach((tx) => {
      const categoryName = tx.categories?.name || 'Uncategorized';
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${tx.date}</td>
        <td>${tx.type}</td>
        <td>${categoryName}</td>
        <td>${tx.description}</td>
        <td>${tx.payment_method}</td>
        <td>¥${Number(tx.amount).toLocaleString()}</td>
        <td>
          <button type="button" data-id="${tx.id}" class="delete-btn">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });

    document.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteTransaction(btn.dataset.id));
    });
  } catch (err) {
    console.error('Error loading transactions:', err);
    statusEl.textContent = 'Could not load transactions.';
  }
}

async function handleAddTransaction(event) {
  event.preventDefault();

  const categoryId = document.getElementById('categoryId').value;
  if (!categoryId) {
    alert('Please select a valid category first.');
    return;
  }

  const payload = {
    type: document.getElementById('type').value,
    category_id: categoryId,
    amount: parseInt(document.getElementById('amount').value, 10),
    description: document.getElementById('description').value.trim(),
    payment_method: document.getElementById('paymentMethod').value,
    date: document.getElementById('transactionDate').value,
    notes: document.getElementById('notes').value.trim()
  };

  try {
    const response = await fetch('/api/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to add transaction.');
    }

    event.target.reset();
    const dateInput = document.getElementById('transactionDate');
    dateInput.value = getTokyoTodayString();
    renderCategoryOptions();
    await loadTransactions();
  } catch (err) {
    console.error('Add transaction error:', err);
    alert(err.message);
  }
}

async function handleDeleteTransaction(id) {
  try {
    const response = await fetch(`/api/transactions/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to delete transaction.');
    }

    await loadTransactions();
  } catch (err) {
    console.error('Delete transaction error:', err);
    alert('Could not delete transaction.');
  }
}

async function handleLogout() {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    alert('Logout failed. Please try again.');
    return;
  }
  window.location.href = 'index.html';
}

document.addEventListener('DOMContentLoaded', initializeTransactionsPage);
