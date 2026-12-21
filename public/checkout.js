async function loadCheckout() {
  const root = document.getElementById('checkoutRoot');
  try {
    const { user } = await api('/api/auth/me');
    if (!user) {
      window.location.href = '/login?next=' + encodeURIComponent('/checkout');
      return;
    }
    const cart = await api('/api/cart');
    if (!cart.items.length) {
      root.innerHTML = `
        <div class="empty-state">
          <h2>Your cart is empty</h2>
          <p>Add some products before checking out.</p>
          <a class="btn btn-primary" href="/">Shop products</a>
        </div>`;
      return;
    }

    const itemsHtml = cart.items.map(i => `
      <div class="mini-item">
        <span>${escapeHtml(i.name)} × ${i.quantity}</span>
        <span>${formatPrice(i.price * i.quantity)}</span>
      </div>
    `).join('');

    root.innerHTML = `
      <div class="checkout-layout">
        <div class="form-card wide">
          <h2 style="font-family:'Playfair Display',Georgia,serif;font-size:28px;margin-bottom:6px;">Shipping details</h2>
          <p class="form-sub">Enter where you'd like your order delivered.</p>
          <div id="formError" class="form-error"></div>
          <form id="checkoutForm" novalidate>
            <div class="field">
              <label for="customerName">Full name</label>
              <input class="field-input" type="text" id="customerName" required value="${escapeHtml(user.name)}" placeholder="Recipient name">
            </div>
            <div class="field">
              <label for="address">Shipping address</label>
              <textarea class="field-input" id="address" required placeholder="Street address, city, state, ZIP"></textarea>
            </div>
            <p class="field-hint" style="margin-bottom:18px;">Payment: Cash on delivery (demo). No real payment is collected.</p>
            <button type="submit" class="btn btn-primary" id="placeOrderBtn">Place order</button>
          </form>
        </div>
        <div class="cart-summary">
          <h3>Order summary</h3>
          <div class="mini-items">${itemsHtml}</div>
          <div class="summary-row" style="margin-top:14px;"><span>Subtotal</span><span>${formatPrice(cart.total)}</span></div>
          <div class="summary-row"><span>Shipping</span><span>Free</span></div>
          <div class="summary-row total"><span>Total</span><span>${formatPrice(cart.total)}</span></div>
        </div>
      </div>
    `;

    document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = document.getElementById('formError');
      const btn = document.getElementById('placeOrderBtn');
      err.className = 'form-error';
      btn.disabled = true;
      btn.textContent = 'Placing order...';
      try {
        const customerName = document.getElementById('customerName').value.trim();
        const address = document.getElementById('address').value.trim();
        const data = await api('/api/orders', { method: 'POST', body: JSON.stringify({ customerName, address }) });
        root.innerHTML = `
          <div class="empty-state">
            <div class="success-icon">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
            </div>
            <h2>Order placed!</h2>
            <p>Thank you for your order. Your order number is <strong>#${data.orderId}</strong> and the total was <strong>${formatPrice(data.total)}</strong>.</p>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
              <a class="btn btn-primary" href="/orders">View my orders</a>
              <a class="btn btn-outline" href="/">Continue shopping</a>
            </div>
          </div>`;
        refreshCartBadge();
      } catch (ex) {
        err.textContent = ex.message;
        err.className = 'form-error show';
        btn.disabled = false;
        btn.textContent = 'Place order';
      }
    });
  } catch (e) {
    root.innerHTML = `<div class="empty-state"><h2>Something went wrong</h2><p>${escapeHtml(e.message)}</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', loadCheckout);
