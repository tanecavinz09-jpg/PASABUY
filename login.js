// LOGIN PAGE SCRIPT

const DB = {
  get(key, fallback) {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

function $(id) {
  return document.getElementById(id);
}

let isSignup = false; // false = Log In mode, true = Sign Up mode

// Fill in the username if "Remember Me" was used before
const rememberedUser = localStorage.getItem('pb_remember');
if (rememberedUser) {
  $('username').value = rememberedUser;
  $('remember').checked = true;
}

// Show a message under the form (green if success is true)
function showMessage(text, success) {
  $('msg').textContent = text;
  $('msg').className = success ? 'msg ok' : 'msg';
}

// Switch the form between Log In and Sign Up
function setMode(signup) {
  isSignup = signup;
  $('formTitle').textContent = signup ? 'Create your account' : 'Welcome back';
  $('formIntro').textContent = signup ? 'Join the community and start finding great picks.' : 'Sign in to continue to Online Pasabuy.';
  $('submitText').textContent = signup ? 'Create account' : 'Log in';
  $('roleRow').hidden = !signup;
  $('emailRow').hidden = !signup;
  $('email').required = signup;
  $('usernameLabel').textContent = signup ? 'Username' : 'Email address';
  $('username').type = signup ? 'text' : 'email';
  $('username').name = signup ? 'username' : 'email';
  $('username').autocomplete = signup ? 'username' : 'email';
  $('username').placeholder = signup ? 'Choose a username' : 'you@example.com';
  if (!signup) $('email').value = '';
  $('switchText').textContent = signup ? 'Already a member?' : 'New to Online Pasabuy?';
  $('switchLink').textContent = signup ? 'Log in' : 'Create an account';
  $('password').autocomplete = signup ? 'new-password' : 'current-password';
  $('togglePw').textContent = 'Show';
  $('togglePw').setAttribute('aria-label', 'Show password');
  $('togglePw').title = 'Show password';
  $('password').type = 'password';
  showMessage('');
}

// Show / hide password
$('togglePw').onclick = function () {
  const box = $('password');
  const showPassword = box.type === 'password';
  box.type = showPassword ? 'text' : 'password';
  this.textContent = showPassword ? 'Hide' : 'Show';
  this.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
  this.title = showPassword ? 'Hide password' : 'Show password';
};

$('switchLink').onclick = function (event) {
  event.preventDefault();
  setMode(!isSignup);
};

// Create a new account
async function submitAuth(action, data) {
  $('submitBtn').disabled = true;
  showMessage(action === 'signup' ? 'Creating your account...' : 'Signing in...');
  try {
    const response = await fetch('auth_api.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action: action }, data))
    });
    const result = await response.json();
    if (!response.ok) {
      showMessage(result.error || 'Authentication failed.');
      return;
    }

    if (action === 'signup') {
      $('username').value = data.email;
      $('password').value = '';
      setMode(false);
      showMessage('Account created. Log in below.', true);
      return;
    }

    if ($('remember').checked) {
      localStorage.setItem('pb_remember', data.email);
    } else {
      localStorage.removeItem('pb_remember');
    }

    DB.set('pb_session', result.user);
    location.href = result.user.role === 'customer' ? 'customer.html' : 'pasabuyer.html';
  } catch (error) {
    console.error('Authentication request failed:', error);
    showMessage('Unable to reach the server. Open the site through XAMPP (http://localhost), not as a file.');
  } finally {
    $('submitBtn').disabled = false;
  }
}

// Form submit
$('authForm').onsubmit = function (event) {
  event.preventDefault();

  const username = $('username').value.trim();
  const email = $('email').value.trim();
  const password = $('password').value;

  if (isSignup) {
    submitAuth('signup', {
      username: username,
      email: email,
      password: password,
      role: $('role').value
    });
  } else {
    submitAuth('login', { email: username, password: password });
  }
};
