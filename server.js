const express = require('express');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function getUserSupabaseClient(token) {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    {
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    }
  );
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Missing authorization token.' });
    }

    const supabase = getUserSupabaseClient(token);
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid or expired session.' });
    }

    req.user = data.user;
    req.supabase = supabase;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Authentication check failed.' });
  }
}

app.get('/api/health', (req, res) => {
  res.json({ message: 'Personal Expense Tracker server is running!' });
});

app.get('/api/config', (req, res) => {
  res.json({
    supabaseUrl: process.env.SUPABASE_URL,
    supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY
  });
});

// GET categories
app.get('/api/categories', requireAuth, async (req, res) => {
  const { data, error } = await req.supabase
    .from('categories')
    .select('id, name, type')
    .order('type', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    console.error('GET /api/categories Supabase error:', error);
    return res.status(400).json({ error: error.message });
  }

  res.json(data);
});

// POST a new category
app.post('/api/categories', requireAuth, async (req, res) => {
  const { name, type } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Category name is required.' });
  }

  const { data, error } = await req.supabase
    .from('categories')
    .insert([
      {
        user_id: req.user.id,
        name: name.trim(),
        type
      }
    ])
    .select();

  if (error) {
    console.error('POST /api/categories Supabase error:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'This category already exists for that type.' });
    }
    return res.status(400).json({ error: error.message });
  }

  res.status(201).json(data[0]);
});

// DELETE a category
app.delete('/api/categories/:id', requireAuth, async (req, res) => {
  const { id } = req.params;

  const { error } = await req.supabase
    .from('categories')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('DELETE /api/categories Supabase error:', error);
    if (error.code === '23503') {
      return res.status(400).json({ error: 'Cannot delete a category that is used by existing transactions.' });
    }
    return res.status(400).json({ error: error.message });
  }

  res.json({ message: 'Category deleted.' });
});

// GET transactions
app.get('/api/transactions', requireAuth, async (req, res) => {
  const { data, error } = await req.supabase
    .from('transactions')
    .select(`
      id,
      type,
      amount,
      description,
      category_id,
      date,
      payment_method,
      notes,
      categories ( name )
    `)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('GET /api/transactions Supabase error:', error);
    return res.status(400).json({ error: error.message });
  }

  res.json(data);
});

// POST a new transaction
app.post('/api/transactions', requireAuth, async (req, res) => {
  const { type, amount, description, category_id, date, payment_method, notes } = req.body;

  const parsedAmount = parseInt(amount, 10);
  if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
    return res.status(400).json({ error: 'Amount must be a positive whole number.' });
  }

  const { data, error } = await req.supabase
    .from('transactions')
    .insert([
      {
        user_id: req.user.id,
        type,
        amount: parsedAmount,
        description,
        category_id,
        date,
        payment_method,
        notes: notes || null
      }
    ])
    .select();

  if (error) {
    console.error('POST /api/transactions Supabase error:', error);
    return res.status(400).json({ error: error.message });
  }

  res.status(201).json(data[0]);
});

// DELETE a transaction
app.delete('/api/transactions/:id', requireAuth, async (req, res) => {
  const { id } = req.params;

  const { error } = await req.supabase
    .from('transactions')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('DELETE /api/transactions Supabase error:', error);
    return res.status(400).json({ error: error.message });
  }

  res.json({ message: 'Transaction deleted.' });
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
