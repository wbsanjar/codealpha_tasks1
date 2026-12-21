let currentProduct = null;
let qty = 1;

function renderProduct(p) {
  currentProduct = p;
  document.title = p.name + ' - ShopEase';
  document.getElementById('crumbName').textContent = p.name;
  const out = p.stock <= 0;
  const stockLabel = out ? '<span class="stock-out">Out of stock</span>'
    : p.stock < 6 ? `<span class="stock-low">Only ${p.stock} left in stock</span>`
    : `<span class="stock-ok">In stock</span>`;

  document.getElementById('productDetail').innerHTML = `
    <div class="detail-media">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}">
    </div>
    <div class="detail-info">
      <span class="product-category">${escapeHtml(p.category)}</span>
      <h1>${escapeHtml(p.name)}</h1>
      <p class="detail-price">${formatPrice(p.price)}</p>
      <p class="detail-desc">${escapeHtml(p.description)}</p>
      <div class="detail-meta">
        <span>${stockLabel}</span>
        <span>Category: ${escapeHtml(p.category)}</span>
      </div>
      <div class="detail-actions">
        <div class="qty-control" ${out ? 'style="opacity:0.5"' : ''}>
          <button class="qty-btn" id="qtyDec" aria-label="Decrease quantity" ${out ? 'disabled' : ''}>−</button>
          <span class="qty-val" id="qtyVal">1</span>
          <button class="qty-btn" id="qtyInc" aria-label="Increase quantity" ${out ? 'disabled' : ''}>+</button>
        </div>
        <button class="btn btn-primary" id="addToCartBtn" ${out ? 'disabled' : ''}>${out ? 'Sold out' : 'Add to cart'}</button>
      </div>
    </div>
  `;

  const qtyVal = document.getElementById('qtyVal');
  const dec = document.getElementById('qtyDec');
  const inc = document.getElementById('qtyInc');
  const addBtn = document.getElementById('addToCartBtn');
  if (dec) dec.addEventListener('click', () => { if (qty > 1) { qty--; qtyVal.textContent = qty; } });
  if (inc) inc.addEventListener('click', () => { if (qty < p.stock) { qty++; qtyVal.textContent = qty; } });
  if (addBtn && !out) addBtn.addEventListener('click', async () => {
    addBtn.disabled = true;
    try {
      await api('/api/cart/add', { method: 'POST', body: JSON.stringify({ productId: p.id, quantity: qty }) });
      await refreshCartBadge();
      showToast('Added to cart');
      qty = 1; qtyVal.textContent = '1';
    } catch (e) {
      showToast(e.message, true);
    } finally {
      addBtn.disabled = false;
    }
  });
}

async function loadProduct() {
  const id = getParam('id');
  const container = document.getElementById('productDetail');
  if (!id) {
    container.innerHTML = `<div class="empty-state"><h2>Product not found</h2><p>The product you're looking for doesn't exist.</p><a class="btn btn-primary" href="/">Back to shop</a></div>`;
    return;
  }
  try {
    const p = await api('/api/products/' + encodeURIComponent(id));
    renderProduct(p);
  } catch (e) {
    container.innerHTML = `<div class="empty-state"><h2>Product not found</h2><p>${escapeHtml(e.message)}</p><a class="btn btn-primary" href="/">Back to shop</a></div>`;
  }
}

document.addEventListener('DOMContentLoaded', loadProduct);
