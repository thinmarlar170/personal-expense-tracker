let supabaseClient;
let accessToken;

async function initializeCategoriesPage() {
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
    document.getElementById('categoryForm').addEventListener('submit', handleAddCategory);

    await loadCategories();
  } catch (err) {
    console.error('Categories page initialization error:', err);
    alert('Unable to load the Categories page: ' + err.message);
  }
}

async function loadCategories() {
  const statusEl = document.getElementById('statusMessage');
  const tbody = document.getElementById('categoriesTableBody');

  try {
    const response = await fetch('/api/categories', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch categories.');
    }

    const categories = await response.json();
    tbody.innerHTML = '';

    if (!categories.length) {
      statusEl.textContent = 'No categories created yet. Add one above!';
      return;
    }

    statusEl.textContent = '';

    categories.forEach((cat) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${cat.type}</td>
        <td>${cat.name}</td>
        <td>
          <button type="button" data-id="${cat.id}" class="delete-btn">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });

    document.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteCategory(btn.dataset.id));
    });
  } catch (err) {
    console.error('Error loading categories:', err);
    statusEl.textContent = 'Could not load categories.';
  }
}

async function handleAddCategory(event) {
  event.preventDefault();

  const payload = {
    type: document.getElementById('type').value,
    name: document.getElementById('name').value.trim()
  };

  try {
    const response = await fetch('/api/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to add category.');
    }

    event.target.reset();
    await loadCategories();
  } catch (err) {
    console.error('Add category error:', err);
    alert(err.message);
  }
}

async function handleDeleteCategory(id) {
  try {
    const response = await fetch(`/api/categories/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to delete category.');
    }

    await loadCategories();
  } catch (err) {
    console.error('Delete category error:', err);
    alert(err.message);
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

document.addEventListener('DOMContentLoaded', initializeCategoriesPage);
