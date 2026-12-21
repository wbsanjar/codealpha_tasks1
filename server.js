const path = require('path');
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { init, run, get, all } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 24 * 7 }
}));
app.use(express.static(path.join(__dirname, 'public')));

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Authentication required' });
  next();
}

function getCart(req) {
  if (!req.session.cart) req.session.cart = [];
  return req.session.cart;
}

function cartSummary(cart) {
  const count = cart.reduce((s, i) => s + i.quantity, 0);
  const total = cart.reduce((s, i) => s + i.quantity * i.price, 0);
  return { count, total: Number(total.toFixed(2)) };
}

app.get('/api/products', async (req, res) => {
  try {
    const { q, category } = req.query;
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];
    if (q) { sql += ' AND (name LIKE ? OR description LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    if (category) { sql += ' AND category = ?'; params.push(category); }
    sql += ' ORDER BY id DESC';
    const products = await all(sql, params);
    res.json(products);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load products' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await get('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load product' });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    const rows = await all('SELECT DISTINCT category FROM products ORDER BY category');
    res.json(rows.map(r => r.category));
  } catch (e) {
    res.status(500).json({ error: 'Failed to load categories' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields are required' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    const existing = await get('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
    if (existing) return res.status(409).json({ error: 'Email already registered' });
    const hash = await bcrypt.hash(password, 10);
    const result = await run('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [name.trim(), email.toLowerCase().trim(), hash]);
    req.session.user = { id: result.lastID, name: name.trim(), email: email.toLowerCase().trim() };
    res.json({ user: req.session.user });
  } catch (e) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const user = await get('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    req.session.user = { id: user.id, name: user.name, email: user.email };
    res.json({ user: req.session.user });
  } catch (e) {
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

app.get('/api/cart', async (req, res) => {
  const cart = getCart(req);
  // refresh product info/prices
  const detailed = [];
  for (const item of cart) {
    const p = await get('SELECT id, name, price, image, stock FROM products WHERE id = ?', [item.productId]);
    if (p) detailed.push({ productId: p.id, name: p.name, price: p.price, image: p.image, stock: p.stock, quantity: item.quantity });
  }
  req.session.cart = detailed.map(d => ({ productId: d.productId, quantity: d.quantity, price: d.price, name: d.name, image: d.image, stock: d.stock }));
  res.json({ items: detailed, ...cartSummary(req.session.cart) });
});

app.post('/api/cart/add', async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const qty = Math.max(1, parseInt(quantity || 1, 10));
    const product = await get('SELECT id, name, price, image, stock FROM products WHERE id = ?', [productId]);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    const cart = getCart(req);
    const existing = cart.find(i => i.productId === product.id);
    const newQty = (existing ? existing.quantity : 0) + qty;
    if (newQty > product.stock) return res.status(400).json({ error: 'Not enough stock available' });
    if (existing) {
      existing.quantity = newQty;
      existing.price = product.price;
    } else {
      cart.push({ productId: product.id, name: product.name, price: product.price, image: product.image, stock: product.stock, quantity: qty });
    }
    res.json({ items: cart, ...cartSummary(cart) });
  } catch (e) {
    res.status(500).json({ error: 'Could not add to cart' });
  }
});

app.post('/api/cart/update', async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const qty = parseInt(quantity, 10);
    const cart = getCart(req);
    const item = cart.find(i => i.productId === Number(productId));
    if (!item) return res.status(404).json({ error: 'Item not in cart' });
    if (qty <= 0) {
      req.session.cart = cart.filter(i => i.productId !== Number(productId));
    } else {
      const product = await get('SELECT stock, price FROM products WHERE id = ?', [productId]);
      if (!product) return res.status(404).json({ error: 'Product not found' });
      if (qty > product.stock) return res.status(400).json({ error: 'Not enough stock available' });
      item.quantity = qty;
      item.price = product.price;
    }
    res.json({ items: req.session.cart, ...cartSummary(req.session.cart) });
  } catch (e) {
    res.status(500).json({ error: 'Could not update cart' });
  }
});

app.post('/api/cart/remove', (req, res) => {
  const { productId } = req.body;
  const cart = getCart(req);
  req.session.cart = cart.filter(i => i.productId !== Number(productId));
  res.json({ items: req.session.cart, ...cartSummary(req.session.cart) });
});

app.post('/api/orders', requireAuth, async (req, res) => {
  try {
    const { customerName, address } = req.body;
    if (!customerName || !address) return res.status(400).json({ error: 'Name and address are required' });
    const cart = getCart(req);
    if (cart.length === 0) return res.status(400).json({ error: 'Cart is empty' });

    // validate stock
    for (const item of cart) {
      const p = await get('SELECT stock, price, name FROM products WHERE id = ?', [item.productId]);
      if (!p) return res.status(400).json({ error: `Product unavailable: ${item.name}` });
      if (item.quantity > p.stock) return res.status(400).json({ error: `Not enough stock for ${p.name}` });
      item.price = p.price; // trust DB price
    }
    const total = Number(cart.reduce((s, i) => s + i.price * i.quantity, 0).toFixed(2));
    const order = await run(
      'INSERT INTO orders (user_id, total, status, customer_name, address) VALUES (?, ?, ?, ?, ?)',
      [req.session.user.id, total, 'placed', customerName.trim(), address.trim()]
    );
    for (const item of cart) {
      await run('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [order.lastID, item.productId, item.quantity, item.price]);
      await run('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.productId]);
    }
    req.session.cart = [];
    res.json({ orderId: order.lastID, total });
  } catch (e) {
    res.status(500).json({ error: 'Order processing failed' });
  }
});

app.get('/api/orders', requireAuth, async (req, res) => {
  try {
    const orders = await all('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', [req.session.user.id]);
    for (const o of orders) {
      o.items = await all(
        `SELECT oi.quantity, oi.price, p.name, p.image FROM order_items oi
         JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
        [o.id]
      );
    }
    res.json(orders);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load orders' });
  }
});

// SPA-ish fallback to main pages
app.get(['/product', '/cart', '/checkout', '/login', '/register', '/orders'], (req, res) => {
  const map = { '/product': 'product.html', '/cart': 'cart.html', '/checkout': 'checkout.html', '/login': 'login.html', '/register': 'register.html', '/orders': 'orders.html' };
  res.sendFile(path.join(__dirname, 'public', map[req.path]));
});

init().then(() => {
  app.listen(PORT, () => console.log(`Store running at http://localhost:${PORT}`));
}).catch(err => {
  console.error('Failed to init DB', err);
  process.exit(1);
});
