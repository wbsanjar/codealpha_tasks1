async function loadOrders() {
  const root = document.getElementById('ordersRoot');
  try {
    const { user } = await api('/api/auth/me');
    if (!user) {
      window.location.href = '/login?next=' + encodeURIComponent('/orders');
      return;
    }
    const orders = await api('/api/orders');
    if (!orders.length) {
      root.innerHTML = `
        <div class="empty-state">
          <h2>No orders yet</h2>
          <p>When you place an order, it will appear here.</p>
          <a class="btn btn-primary" href="/">Start shopping</a>
        </div>`;
      return;
    }
    root.innerHTML = orders.map(o => {
      const date = new Date(o.created_at + 'Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      const items = (o.items || []).map(i => `
        <div class="order-line">
          <span>${escapeHtml(i.name)} × ${i.quantity}</span>
          <span>${formatPrice(i.price * i.quantity)}</span>
        </div>`).join('');
      return `
        <div class="order-card">
          <div class="order-card-head">
            <div>
              <p class="order-id">Order #${o.id}</p>
              <p class="order-date">${date} &middot; ${escapeHtml(o.customer_name)}</p>
              <p class="order-date" style="margin-top:4px;">${escapeHtml(o.address)}</p>
            </div>
            <span class="order-status">${escapeHtml(o.status)}</span>
          </div>
          <div>${items}</div>
          <div class="order-total-row"><span>Total</span><span>${formatPrice(o.total)}</span></div>
        </div>`;
    }).join('');
  } catch (e) {
    root.innerHTML = `<div class="empty-state"><h2>Could not load orders</h2><p>${escapeHtml(e.message)}</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', loadOrders);
