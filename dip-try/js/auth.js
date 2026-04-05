/**
 * auth.js — Authentication logic for the landing page
 * Handles login, registration, role toggling, and redirects
 */

/* ============================================================
   Module state
   ============================================================ */
let currentRole = 'customer'; // 'customer' | 'mechanic'
let currentTab  = 'login';    // 'login' | 'register'

/* Demo accounts to show per role */
const DEMO_ACCOUNTS = {
  customer: [
    { name: 'Alex Morgan',  email: 'alex@demo.com',   password: 'demo1234' },
    { name: 'Priya Sharma', email: 'priya@demo.com',  password: 'demo1234' },
  ],
  mechanic: [
    { name: 'Carlos Rivera (General)',    email: 'carlos@demo.com', password: 'demo1234' },
    { name: 'Sarah Johnson (Body)',       email: 'sarah@demo.com',  password: 'demo1234' },
    { name: 'David Kim (Inspector)',      email: 'david@demo.com',  password: 'demo1234' },
  ],
};

/* ============================================================
   Modal open / close
   ============================================================ */
function openAuth(role = 'customer') {
  currentRole = role;
  _updateRoleUI();
  document.getElementById('auth-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
  setTimeout(() => document.getElementById('login-email')?.focus(), 300);
}

function closeAuth() {
  document.getElementById('auth-modal').classList.remove('open');
  document.body.style.overflow = '';
}

// Close on backdrop click
document.getElementById('auth-modal')?.addEventListener('click', (e) => {
  if (e.target === document.getElementById('auth-modal')) closeAuth();
});

// Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAuth();
});

/* ============================================================
   Role switching
   ============================================================ */
function switchRole(role) {
  currentRole = role;
  _updateRoleUI();
}

function _updateRoleUI() {
  document.getElementById('role-customer-btn').classList.toggle('active', currentRole === 'customer');
  document.getElementById('role-mechanic-btn').classList.toggle('active', currentRole === 'mechanic');

  const welcomeEl = document.getElementById('auth-welcome');
  if (welcomeEl) {
    welcomeEl.textContent = currentRole === 'customer'
      ? 'Welcome back! Sign in to your customer account.'
      : 'Welcome back! Sign in to your mechanic portal.';
  }

  // Show/hide mechanic extra fields in register form
  const extraFields = document.getElementById('mechanic-extra-fields');
  if (extraFields) {
    extraFields.classList.toggle('hidden', currentRole !== 'mechanic');
  }

  // Update demo accounts
  _renderDemoAccounts();
}

/* ============================================================
   Tab switching (Login / Register)
   ============================================================ */
function switchAuthTab(tab) {
  currentTab = tab;
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-register').classList.toggle('active', tab === 'register');
  document.getElementById('login-form-wrap').classList.toggle('hidden', tab !== 'login');
  document.getElementById('register-form-wrap').classList.toggle('hidden', tab !== 'register');
}

/* ============================================================
   Demo accounts
   ============================================================ */
function _renderDemoAccounts() {
  const container = document.getElementById('demo-creds-list');
  if (!container) return;

  const accounts = DEMO_ACCOUNTS[currentRole] || [];
  container.innerHTML = accounts.map(acc => `
    <div class="demo-cred-item" onclick="fillDemo('${acc.email}','${acc.password}')">
      <div class="demo-cred-info">
        <div class="demo-cred-name">${acc.name}</div>
        <div class="demo-cred-email">${acc.email}</div>
      </div>
      <button class="demo-cred-fill-btn" onclick="fillDemo('${acc.email}','${acc.password}'); event.stopPropagation();">Use</button>
    </div>
  `).join('');
}

function fillDemo(email, password) {
  document.getElementById('login-email').value    = email;
  document.getElementById('login-password').value = password;
  showToast('Demo credentials filled — click Sign In!', 'info');
}

/* ============================================================
   Form Validation Helpers
   ============================================================ */
function _validateField(inputEl, errorEl, validator) {
  const valid = validator(inputEl.value.trim());
  const group = inputEl.closest('.form-group');
  group.classList.toggle('has-error', !valid);
  inputEl.classList.toggle('error', !valid);
  return valid;
}

function _isEmail(v)  { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function _minLen(v,n) { return v.length >= n; }
function _notEmpty(v) { return v.length > 0; }

/* ============================================================
   Password strength meter
   ============================================================ */
document.getElementById('reg-password')?.addEventListener('input', function () {
  const val = this.value;
  let score = 0;
  if (val.length >= 8)   score++;
  if (/[A-Z]/.test(val)) score++;
  if (/[0-9]/.test(val)) score++;
  if (/[^A-Za-z0-9]/.test(val)) score++;

  const fill  = document.getElementById('pass-fill');
  const label = document.getElementById('pass-label');
  const colors = ['#e63946', '#f4a261', '#f4a261', '#2dc653', '#2dc653'];
  const labels = ['Weak', 'Fair', 'Fair', 'Strong', 'Strong'];

  if (fill)  { fill.style.width = `${score * 25}%`; fill.style.background = colors[score]; }
  if (label) { label.textContent = val.length === 0 ? 'Strength' : labels[score]; }
});

/* ============================================================
   Toggle password visibility
   ============================================================ */
function togglePassword(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPassword = inp.type === 'password';
  inp.type = isPassword ? 'text' : 'password';
  btn.textContent = isPassword ? '🙈' : '👁';
}

/* ============================================================
   LOGIN
   ============================================================ */
document.getElementById('login-form')?.addEventListener('submit', function (e) {
  e.preventDefault();

  const emailEl = document.getElementById('login-email');
  const passEl  = document.getElementById('login-password');

  let valid = true;
  valid = _validateField(emailEl, null, _isEmail) && valid;
  valid = _validateField(passEl, null, v => _minLen(v, 1)) && valid;
  if (!valid) return;

  const btn = document.getElementById('login-submit-btn');
  btn.classList.add('loading');
  btn.disabled = true;

  // Simulate async auth
  setTimeout(() => {
    const user = Storage.getUserByEmail(emailEl.value.trim());

    if (!user) {
      showToast('No account found with that email.', 'error');
      btn.classList.remove('loading');
      btn.disabled = false;
      return;
    }

    if (user.password !== passEl.value) {
      showToast('Incorrect password. Try again.', 'error');
      btn.classList.remove('loading');
      btn.disabled = false;
      return;
    }

    if (user.role !== currentRole) {
      showToast(`That account is registered as a ${user.role}. Switch the tab above.`, 'warning');
      btn.classList.remove('loading');
      btn.disabled = false;
      return;
    }

    // Success — store session & redirect
    Storage.setCurrentUser(user);
    showToast(`Welcome back, ${user.firstName}! Redirecting…`, 'success');

    setTimeout(() => {
      window.location.href = user.role === 'mechanic'
        ? 'mechanic-dashboard.html'
        : 'customer-dashboard.html';
    }, 800);
  }, 700);
});

/* ============================================================
   REGISTRATION
   ============================================================ */
document.getElementById('register-form')?.addEventListener('submit', function (e) {
  e.preventDefault();

  const firstName = document.getElementById('reg-firstname');
  const lastName  = document.getElementById('reg-lastname');
  const email     = document.getElementById('reg-email');
  const password  = document.getElementById('reg-password');
  const terms     = document.getElementById('reg-terms');

  let valid = true;
  valid = _validateField(firstName, null, _notEmpty) && valid;
  valid = _validateField(lastName,  null, _notEmpty) && valid;
  valid = _validateField(email,     null, _isEmail)  && valid;
  valid = _validateField(password,  null, v => _minLen(v, 8)) && valid;

  if (!terms.checked) {
    showToast('Please accept the Terms of Service.', 'warning');
    return;
  }

  // Mechanic-specific validation
  if (currentRole === 'mechanic') {
    const cert = document.getElementById('reg-cert');
    valid = _validateField(cert, null, _notEmpty) && valid;
  }

  if (!valid) return;

  const btn = document.getElementById('register-submit-btn');
  btn.classList.add('loading');
  btn.disabled = true;

  setTimeout(() => {
    const userData = {
      role:      currentRole,
      firstName: firstName.value.trim(),
      lastName:  lastName.value.trim(),
      email:     email.value.trim(),
      password:  password.value,
      phone:     document.getElementById('reg-phone')?.value?.trim() || '',
    };

    if (currentRole === 'mechanic') {
      userData.cert        = document.getElementById('reg-cert').value.trim();
      userData.speciality  = document.getElementById('reg-speciality').value;
      userData.rating      = 0;
      userData.jobsCompleted = 0;
    }

    const result = Storage.createUser(userData);

    if (result.error) {
      showToast(result.error, 'error');
      btn.classList.remove('loading');
      btn.disabled = false;
      return;
    }

    Storage.setCurrentUser(result.user);
    showToast(`Account created! Welcome to Dip Try, ${result.user.firstName}!`, 'success');

    setTimeout(() => {
      window.location.href = currentRole === 'mechanic'
        ? 'mechanic-dashboard.html'
        : 'customer-dashboard.html';
    }, 800);
  }, 900);
});

/* ============================================================
   Social Auth (Mock)
   ============================================================ */
function mockSocialAuth(provider) {
  showToast(`${provider.charAt(0).toUpperCase() + provider.slice(1)} sign-in is not connected in demo mode.`, 'info');
}

/* ============================================================
   Toast Notification System
   ============================================================ */
function showToast(message, type = 'info', duration = 4000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const id = 'toast_' + Date.now();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.id = id;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-msg">${message}</span>
    <button class="toast-close" onclick="dismissToast('${id}')" aria-label="Dismiss">✕</button>
  `;

  container.appendChild(toast);

  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration);
  }

  return id;
}

function dismissToast(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('fade-out');
  setTimeout(() => el.remove(), 350);
}

// Expose globally so inline handlers work across pages
window.showToast    = showToast;
window.dismissToast = dismissToast;
window.openAuth     = openAuth;
window.closeAuth    = closeAuth;
window.switchRole   = switchRole;
window.switchAuthTab = switchAuthTab;
window.fillDemo     = fillDemo;
window.togglePassword = togglePassword;
window.mockSocialAuth = mockSocialAuth;

/* ============================================================
   Init
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  _renderDemoAccounts();

  // If already logged in, redirect
  const user = Storage.getCurrentUser();
  if (user && window.location.pathname.endsWith('index.html') ||
      user && window.location.pathname === '/') {
    window.location.href = user.role === 'mechanic'
      ? 'mechanic-dashboard.html'
      : 'customer-dashboard.html';
  }
});
