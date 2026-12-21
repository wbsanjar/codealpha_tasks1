let allProducts = [];

function productCard(p) {
  const out = p.stock <= 0;
  return `
    <article class="product-card">
      <a class="product-media" href="/product?id=${p.id}">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy">
      </a>
      <div class="product-body">
        <p class="product-category">${escapeHtml(p.category)}</p>
        <h3 class="product-name"><a href="/product?id=${p.id}">${escapeHtml(p.name)}</a></h3>
        <div class="product-bottom">
          <span class="product-price">${formatPrice(p.price)}</span>
          <button class="btn-add" data-id="${p.id}" ${out ? 'disabled' : ''}>${out ? 'Sold out' : 'Add to cart'}</button>
        </div>
      </div>
    </article>
  `;
}

function renderProducts(products) {
  const grid = document.getElementById('productGrid');
  if (!products.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg></div>
        <h2>No products found</h2>
        <p>Try adjusting your search or filter to find what you're looking for.</p>
      </div>`;
    return;
  }
  grid.innerHTML = products.map(productCard).join('');
  grid.querySelectorAll('.btn-add').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      btn.disabled = true;
      try {
        await api('/api/cart/add', { method: 'POST', body: JSON.stringify({ productId: id, quantity: 1 }) });
        await refreshCartBadge();
        showToast('Added to cart');
      } catch (e) {
        showToast(e.message, true);
      } finally {
        btn.disabled = false;
      }
    });
  });
}

function applyFilters() {
  const q = document.getElementById('searchInput').value.toLowerCase().trim();
  const cat = document.getElementById('categoryFilter').value;
  let list = allProducts;
  if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  if (cat) list = list.filter(p => p.category === cat);
  renderProducts(list);
}

async function loadShop() {
  const grid = document.getElementById('productGrid');
  try {
    const [products, categories] = await Promise.all([api('/api/products'), api('/api/categories')]);
    allProducts = products;
    const sel = document.getElementById('categoryFilter');
    categories.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      sel.appendChild(opt);
    });
    renderProducts(allProducts);
    document.getElementById('searchInput').addEventListener('input', applyFilters);
    sel.addEventListener('change', applyFilters);
  } catch (e) {
    grid.innerHTML = `<div class="empty-state"><h2>Could not load products</h2><p>${escapeHtml(e.message)}</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', loadShop);
