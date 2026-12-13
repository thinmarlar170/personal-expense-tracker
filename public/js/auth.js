let supabaseClient;
let isSignUpMode = false;

async function initializeAuth() {
  try {
    const response = await fetch('/api/config');
    if (!response.ok) {
      throw new Error('Could not load Supabase configuration.');
    }
    const config = await response.json();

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

    // If user is already logged in, go straight to Dashboard
    const { data } = await supabaseClient.auth.getSession();
    if (data?.session) {
      window.location.href = 'dashboard.html';
      return;
    }

    document.getElementById('loginForm').addEventListener('submit', handleAuthSubmit);
    document.getElementById('toggleAuthMode').addEventListener('click', toggleAuthMode);
  } catch (err) {
    console.error('Auth initialization error:', err);
    showMessage('Unable to initialize login system. Please refresh.', true);
  }
}

function toggleAuthMode() {
  isSignUpMode = !isSignUpMode;

  const subtitleEl = document.getElementById('authSubtitle');
  const submitBtn = document.getElementById('loginButton');
  const togglePrompt = document.getElementById('togglePrompt');
  const toggleBtn = document.getElementById('toggleAuthMode');

  showMessage('', false);

  if (isSignUpMode) {
    subtitleEl.textContent = 'Create a new account to track your expenses.';
    submitBtn.textContent = 'Create Account';
    togglePrompt.textContent = 'Already have an account?';
    toggleBtn.textContent = 'Log In';
  } else {
    subtitleEl.textContent = 'Welcome back! Please log in.';
    submitBtn.textContent = 'Log In';
    togglePrompt.textContent = "Don't have an account?";
    toggleBtn.textContent = 'Create Account';
  }
}

async function handleAuthSubmit(event) {
  event.preventDefault();

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const submitBtn = document.getElementById('loginButton');

  submitBtn.disabled = true;
  showMessage(isSignUpMode ? 'Creating your account...' : 'Logging in...', false);

  try {
    if (isSignUpMode) {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password
      });

      if (error) {
        throw error;
      }

      if (data?.session) {
        window.location.href = 'dashboard.html';
      } else {
        showMessage('Account created! Please check your email to confirm, then log in.', false);
        toggleAuthMode();
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        throw error;
      }

      window.location.href = 'dashboard.html';
    }
  } catch (err) {
    console.error('Authentication error:', err);
    showMessage(err.message || 'Authentication failed. Please try again.', true);
  } finally {
    submitBtn.disabled = false;
  }
}

function showMessage(text, isError) {
  const msgEl = document.getElementById('loginMessage');
  msgEl.textContent = text;
  msgEl.style.color = isError ? '#dc2626' : '#16a34a';
}

document.addEventListener('DOMContentLoaded', initializeAuth);
