let supabaseClient;
let accessToken;
let allTransactions = [];

function getTokyoCurrentMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit'
  }).format(new Date()).slice(0, 7);
}

async function initializeSummaryPage() {
  try {
    const configResponse = await fetch('/api/config');
    if (!configResponse.ok) {
      throw new Error('Could not load Supabase configuration.');
    }
    const config = await configResponse.json();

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

    document.getElementById('logoutButton').addEventListener('click', handleLogout);
    document.getElementById('monthFilter').addEventListener('change', renderSummary);

    await fetchTransactionsForSummary();
  } catch (err) {
    console.error('Summary page initialization error:', err);
    alert('Unable to load the Summary page: ' + err.message);
  }
}

async function fetchTransactionsForSummary() {
  try {
    const response = await fetch('/api/transactions', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch transactions.');
    }

    allTransactions = await response.json();
    populateMonthDropdown();
    renderSummary();
  } catch (err) {
    console.error('Error loading summary transactions:', err);
    document.getElementById('expenseStatus').textContent = 'Could not load summary data.';
    document.getElementById('incomeStatus').textContent = 'Could not load summary data.';
  }
}

function populateMonthDropdown() {
  const monthSelect = document.getElementById('monthFilter');
  const currentMonth = getTokyoCurrentMonth();
  const monthsSet = new Set([currentMonth]);

  allTransactions.forEach((tx) => {
    if (tx.date && tx.date.length >= 7) {
      monthsSet.add(tx.date.slice(0, 7));
    }
  });

  const sortedMonths = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));

  monthSelect.innerHTML = '<option value="all">All Time</option>';
  sortedMonths.forEach((month) => {
    const option = document.createElement('option');
    option.value = month;
    option.textContent = month === currentMonth ? `${month} (Current Month)` : month;
    monthSelect.appendChild(option);
  });

  monthSelect.value = currentMonth;
}

function renderSummary() {
  const selectedMonth = document.getElementById('monthFilter').value;

  const filtered = selectedMonth === 'all'
    ? allTransactions
    : allTransactions.filter((tx) => tx.date && tx.date.startsWith(selectedMonth));

  let totalIncome = 0;
  let totalExpenses = 0;

  const expenseGroups = {};
  const incomeGroups = {};

  filtered.forEach((tx) => {
    const amount = Number(tx.amount) || 0;
    const categoryName = tx.categories?.name || 'Uncategorized';

    if (tx.type === 'expense') {
      totalExpenses += amount;
      if (!expenseGroups[categoryName]) {
        expenseGroups[categoryName] = { count: 0, total: 0 };
      }
      expenseGroups[categoryName].count += 1;
      expenseGroups[categoryName].total += amount;
    } else if (tx.type === 'income') {
      totalIncome += amount;
      if (!incomeGroups[categoryName]) {
        incomeGroups[categoryName] = { count: 0, total: 0 };
      }
      incomeGroups[categoryName].count += 1;
      incomeGroups[categoryName].total += amount;
    }
  });

  const netBalance = totalIncome - totalExpenses;

  document.getElementById('summaryIncome').textContent = `¥${totalIncome.toLocaleString()}`;
  document.getElementById('summaryExpenses').textContent = `¥${totalExpenses.toLocaleString()}`;
  document.getElementById('summaryBalance').textContent = `${netBalance < 0 ? '-' : ''}¥${Math.abs(netBalance).toLocaleString()}`;

  renderCategoryTable(
    expenseGroups,
    totalExpenses,
    'expenseCategoryBody',
    'expenseStatus',
    'No expenses recorded for this period.'
  );

  renderCategoryTable(
    incomeGroups,
    totalIncome,
    'incomeCategoryBody',
    'incomeStatus',
    'No income recorded for this period.'
  );
}

function renderCategoryTable(groups, grandTotal, tbodyId, statusId, emptyMessage) {
  const tbody = document.getElementById(tbodyId);
  const statusEl = document.getElementById(statusId);
  const entries = Object.entries(groups).sort((a, b) => b[1].total - a[1].total);

  tbody.innerHTML = '';

  if (!entries.length) {
    statusEl.textContent = emptyMessage;
    return;
  }

  statusEl.textContent = '';

  entries.forEach(([categoryName, info]) => {
    const percentage = grandTotal > 0 ? ((info.total / grandTotal) * 100).toFixed(1) : '0.0';
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${categoryName}</td>
      <td>${info.count}</td>
      <td>¥${info.total.toLocaleString()}</td>
      <td>${percentage}%</td>
    `;
    tbody.appendChild(row);
  });
}

async function handleLogout() {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    alert('Logout failed. Please try again.');
    return;
  }
  window.location.href = 'index.html';
}

document.addEventListener('DOMContentLoaded', initializeSummaryPage);
