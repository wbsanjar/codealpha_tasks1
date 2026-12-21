function renderCart(cart) {
  const root = document.getElementById('cartRoot');
  if (!cart.items.length) {
    root.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg></div>
        <h2>Your cart is empty</h2>
        <p>Looks like you haven't added anything yet. Discover something you'll love.</p>
        <a class="btn btn-primary" href="/">Start shopping</a>
      </div>`;
    return;
  }

  const itemsHtml = cart.items.map(item => `
    <div class="cart-item" data-id="${item.productId}">
      <a href="/product?id=${item.productId}">
        <img class="cart-item-img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}">
      </a>
      <div class="cart-item-info">
        <h3 class="cart-item-name"><a href="/product?id=${item.productId}">${escapeHtml(item.name)}</a></h3>
        <p class="cart-item-price">${formatPrice(item.price)} each</p>
        <div class="cart-item-controls">
          <div class="qty-control">
            <button class="qty-btn qty-dec" aria-label="Decrease quantity">−</button>
            <span class="qty-val">${item.quantity}</span>
            <button class="qty-btn qty-inc" aria-label="Increase quantity">+</button>
          </div>
          <button class="remove-btn">Remove</button>
        </div>
      </div>
      <div class="cart-item-total">${formatPrice(item.price * item.quantity)}</div>
    </div>
  `).join('');

  root.innerHTML = `
    <div class="cart-layout">
      <div class="cart-list">${itemsHtml}</div>
      <div class="cart-summary">
        <h3>Order summary</h3>
        <div class="summary-row"><span>Items</span><span>${cart.count}</span></div>
        <div class="summary-row"><span>Subtotal</span><span>${formatPrice(cart.total)}</span></div>
        <div class="summary-row"><span>Shipping</span><span>Free</span></div>
        <div class="summary-row total"><span>Total</span><span>${formatPrice(cart.total)}</span></div>
        <a class="btn btn-primary btn-block" href="/checkout">Proceed to checkout</a>
        <a class="btn btn-outline btn-block" href="/">Continue shopping</a>
      </div>
    </div>
  `;

  root.querySelectorAll('.cart-item').forEach(row => {
    const id = Number(row.dataset.id);
    row.querySelector('.qty-dec').addEventListener('click', () => updateQty(id, Number(row.querySelector('.qty-val').textContent) - 1));
    row.querySelector('.qty-inc').addEventListener('click', () => updateQty(id, Number(row.querySelector('.qty-val').textContent) + 1));
    row.querySelector('.remove-btn').addEventListener('click', () => removeItem(id));
  });
}

async function updateQty(productId, quantity) {
  try {
    if (quantity <= 0) return removeItem(productId);
    const cart = await api('/api/cart/update', { method: 'POST', body: JSON.stringify({ productId, quantity }) });
    renderCart(cart);
    refreshCartBadge();
  } catch (e) { showToast(e.message, true); }
}

async function removeItem(productId) {
  try {
    const cart = await api('/api/cart/remove', { method: 'POST', body: JSON.stringify({ productId }) });
    renderCart(cart);
    refreshCartBadge();
    showToast('Item removed');
  } catch (e) { showToast(e.message, true); }
}

async function loadCart() {
  try {
    const cart = await api('/api/cart');
    renderCart(cart);
  } catch (e) {
    document.getElementById('cartRoot').innerHTML = `<div class="empty-state"><h2>Could not load cart</h2><p>${escapeHtml(e.message)}</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', loadCart);
