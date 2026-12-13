let supabaseClient;
let accessToken;

async function initializeDashboard() {
  try {
    const response = await fetch('/api/config');
    if (!response.ok) {
      throw new Error('Could not load Supabase configuration.');
    }

    const config = await response.json();

    supabaseClient = window.supabase.createClient(
      config.supabaseUrl,
      config.supabasePublishableKey
    );

    const { data, error } = await supabaseClient.auth.getSession();
    if (error || !data.session) {
      window.location.href = 'index.html';
      return;
    }

    accessToken = data.session.access_token;

    document.getElementById('logoutButton').addEventListener(
      'click',
      handleLogout
    );

    await loadDashboardSummary();
  } catch (error) {
    console.error('Dashboard initialization error:', error);
    alert('Unable to load the dashboard. Please try again.');
  }
}

async function loadDashboardSummary() {
  const incomeEl = document.getElementById('totalIncome');
  const expenseEl = document.getElementById('totalExpenses');
  const balanceEl = document.getElementById('balance');
  const recentEl = document.getElementById('recentMessage');

  try {
    const response = await fetch('/api/transactions', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to load transactions.');
    }

    const transactions = await response.json();

    let totalIncome = 0;
    let totalExpenses = 0;

    transactions.forEach((tx) => {
      const amount = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        totalIncome += amount;
      } else if (tx.type === 'expense') {
        totalExpenses += amount;
      }
    });

    const balance = totalIncome - totalExpenses;

    incomeEl.textContent = `¥${totalIncome.toLocaleString()}`;
    expenseEl.textContent = `¥${totalExpenses.toLocaleString()}`;
    balanceEl.textContent = `${balance < 0 ? '-' : ''}¥${Math.abs(balance).toLocaleString()}`;

    if (!transactions.length) {
      recentEl.textContent = 'No transactions yet. Go to Transactions to record your first entry!';
      return;
    }

    const recentFive = transactions.slice(0, 5);
    const table = document.createElement('table');
    table.innerHTML = `
      <thead>
        <tr>
          <th>Date</th>
          <th>Type</th>
          <th>Category</th>
          <th>Description</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        ${recentFive
          .map(
            (tx) => `
          <tr>
            <td>${tx.date}</td>
            <td>${tx.type}</td>
            <td>${tx.categories?.name || 'Uncategorized'}</td>
            <td>${tx.description}</td>
            <td>¥${Number(tx.amount).toLocaleString()}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    `;

    recentEl.replaceWith(table);
  } catch (err) {
    console.error('Dashboard summary error:', err);
    recentEl.textContent = 'Could not load dashboard summary.';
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

document.addEventListener('DOMContentLoaded', initializeDashboard);
