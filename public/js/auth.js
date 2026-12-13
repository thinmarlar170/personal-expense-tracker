
let supabaseClient;

// Load Supabase configuration from our server
async function initializeSupabase() {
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

  } catch (error) {
    console.error('Supabase initialization error:', error);
    document.getElementById('loginMessage').textContent =
      'Unable to connect. Please try again later.';
  }
}

// Handle login form submission
async function handleLogin(event) {
  event.preventDefault();

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const loginButton = document.getElementById('loginButton');
  const loginMessage = document.getElementById('loginMessage');

  loginButton.disabled = true;
  loginButton.textContent = 'Logging in...';
  loginMessage.textContent = '';

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) {
      throw error;
    }

    loginMessage.textContent = 'Login successful! Redirecting...';

    window.location.href = 'dashboard.html';

  } catch (error) {
    console.error('Login error:', error.message);

    loginMessage.textContent =
      'Login failed. Please check your email and password.';

    loginButton.disabled = false;
    loginButton.textContent = 'Log In';
  }
}

// Initialize Supabase and connect the login form
document.addEventListener('DOMContentLoaded', async () => {
  await initializeSupabase();

  document.getElementById('loginForm').addEventListener(
    'submit',
    handleLogin
  );
});
