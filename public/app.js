async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function formatPrice(n) {
  return '$' + Number(n).toFixed(2);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(msg, isError) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { t.className = 'toast'; }, 2600);
}

async function refreshCartBadge() {
  try {
    const cart = await api('/api/cart');
    const badge = document.getElementById('cartBadge');
    if (badge) badge.textContent = cart.count || 0;
    return cart;
  } catch (e) {
    return { items: [], count: 0, total: 0 };
  }
}

async function initAuthArea() {
  const area = document.getElementById('authArea');
  if (!area) return null;
  try {
    const { user } = await api('/api/auth/me');
    if (user) {
      area.innerHTML = `
        <span class="user-greet">Hi, ${escapeHtml(user.name.split(' ')[0])}</span>
        <span class="sep">/</span>
        <button class="link-btn" id="logoutBtn">Logout</button>
      `;
      document.getElementById('logoutBtn').addEventListener('click', async () => {
        await api('/api/auth/logout', { method: 'POST' });
        window.location.href = '/';
      });
      document.querySelectorAll('.auth-only').forEach(el => el.classList.remove('hidden'));
      document.querySelectorAll('.guest-only').forEach(el => el.classList.add('hidden'));
    } else {
      area.innerHTML = `
        <a href="/login">Sign in</a>
        <span class="sep">/</span>
        <a href="/register">Register</a>
      `;
      document.querySelectorAll('.auth-only').forEach(el => el.classList.add('hidden'));
      document.querySelectorAll('.guest-only').forEach(el => el.classList.remove('hidden'));
    }
    return user;
  } catch (e) {
    area.innerHTML = `<a href="/login">Sign in</a>`;
    return null;
  }
}

function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

document.addEventListener('DOMContentLoaded', () => {
  initAuthArea();
  refreshCartBadge();
});
