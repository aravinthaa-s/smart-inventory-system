/* ============================================================
   Smart Inventory Management System — Frontend Logic
   All tabs fully synced with Azure SQL via Express API
   ============================================================ */

const API = '';   // Same-origin — served by Express

// ── Global State ─────────────────────────────────────────────
let allProducts    = [];   // Master cache (kept in sync with DB)
let deleteTargetId = null;

// ── Boot ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  await refreshAll();         // Pull everything fresh on load
});

// ─────────────────────────────────────────────────────────────
//  MASTER REFRESH — called after every mutation
// ─────────────────────────────────────────────────────────────
async function refreshAll() {
  await Promise.all([loadDashboard(), fetchAllProducts()]);
}

// ─────────────────────────────────────────────────────────────
//  NAVIGATION
// ─────────────────────────────────────────────────────────────
function setupNavigation() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      showSection(item.dataset.section);
      if (window.innerWidth < 768) {
        document.getElementById('sidebar').classList.remove('open');
      }
    });
  });

  document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
}

function showSection(name) {
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const target  = document.getElementById(`section-${name}`);
  const navItem = document.getElementById(`nav-${name}`);
  if (target)  target.classList.add('active');
  if (navItem) navItem.classList.add('active');

  const titles = {
    dashboard: '🏠 Dashboard',
    products:  '📋 All Products',
    add:       '➕ Add Product',
    stock:     '⚖️ Adjust Stock',
  };
  document.getElementById('pageTitle').textContent = titles[name] ?? name;

  // Re-render tabs that need live data
  if (name === 'dashboard') loadDashboard();
  if (name === 'products')  renderProductsTable(allProducts);
  if (name === 'stock')     populateStockDropdowns();
}

// ─────────────────────────────────────────────────────────────
//  FETCH — single source of truth for products list
// ─────────────────────────────────────────────────────────────
async function fetchAllProducts() {
  try {
    const res  = await fetch(`${API}/products`);
    const data = await res.json();
    if (!data.success) throw new Error(data.message);
    allProducts = data.products;
    renderProductsTable(allProducts);          // keep Products tab updated
  } catch (err) {
    console.error('fetchAllProducts:', err);
  }
}

// ─────────────────────────────────────────────────────────────
//  DASHBOARD
// ─────────────────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const [statsRes, prodRes] = await Promise.all([
      fetch(`${API}/stats`),
      fetch(`${API}/products`),
    ]);
    const statsData = await statsRes.json();
    const prodData  = await prodRes.json();

    // ── Stats cards ──
    if (statsData.success) {
      const s = statsData.stats;
      animateCount('statTotal',      s.total_products  ?? 0);
      animateCount('statStock',      s.total_stock     ?? 0);
      animateCount('statCategories', s.total_categories ?? 0);
      document.getElementById('statValue').textContent = `₹${formatNum(s.total_value || 0)}`;

      // Low stock banner
      const banner = document.getElementById('lowStockBanner');
      if ((s.low_stock_count || 0) > 0) {
        banner.classList.remove('hidden');
        document.getElementById('lowStockMsg').textContent =
          `⚠️ ${s.low_stock_count} product(s) running low on stock — restock soon!`;
      } else {
        banner.classList.add('hidden');
      }
    }

    // ── Recent products table (latest 5) ──
    if (prodData.success) {
      allProducts = prodData.products;  // sync cache
      const tbody = document.getElementById('dashboardTableBody');
      const recent = prodData.products.slice(0, 5);

      if (recent.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="loading-cell">No products yet. <a href="#" onclick="showSection('add')" style="color:var(--primary-light)">Add one!</a></td></tr>`;
        return;
      }

      tbody.innerHTML = recent.map((p, i) => `
        <tr>
          <td>${i + 1}</td>
          <td class="product-name">${esc(p.name)}</td>
          <td><span class="product-category">${esc(p.category)}</span></td>
          <td class="price-cell">₹${formatNum(p.price)}</td>
          <td class="quantity-cell ${p.quantity < 5 ? 'quantity-low' : ''}">${p.quantity}${p.quantity < 5 ? ' ⚠️' : ''}</td>
          <td>${stockBadge(p.quantity)}</td>
        </tr>
      `).join('');

      // ── Category breakdown mini-chart ──
      renderCategoryChart(prodData.products);
    }
  } catch (err) {
    console.error('loadDashboard:', err);
    showToast('Could not connect to the server.', 'error');
  }
}

// ── Animated count-up ──
function animateCount(id, target) {
  const el   = document.getElementById(id);
  const start = parseInt(el.textContent) || 0;
  const diff  = target - start;
  const steps = 20;
  let   i     = 0;
  const tid   = setInterval(() => {
    i++;
    el.textContent = Math.round(start + (diff * i) / steps);
    if (i >= steps) { el.textContent = target; clearInterval(tid); }
  }, 18);
}

// ── Category breakdown bar chart ──
function renderCategoryChart(products) {
  const container = document.getElementById('categoryChart');
  if (!container) return;

  const counts = {};
  products.forEach(p => { counts[p.category] = (counts[p.category] || 0) + 1; });
  const total  = products.length || 1;
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);

  const colorMap = {
    'Electronics': '#6366f1', 'Furniture': '#8b5cf6', 'Books': '#06b6d4',
    'Sports': '#22c55e', 'Clothing': '#f59e0b', 'Tools': '#ef4444',
    'Food & Beverages': '#f97316', 'Other': '#64748b',
  };

  container.innerHTML = sorted.map(([cat, count]) => {
    const pct   = Math.round((count / total) * 100);
    const color = colorMap[cat] || '#64748b';
    return `
      <div class="chart-row">
        <span class="chart-label">${esc(cat)}</span>
        <div class="chart-bar-wrap">
          <div class="chart-bar" style="width:${pct}%;background:${color}" title="${count} products"></div>
        </div>
        <span class="chart-count">${count}</span>
      </div>`;
  }).join('');
}

// ─────────────────────────────────────────────────────────────
//  PRODUCTS TAB
// ─────────────────────────────────────────────────────────────
async function loadProducts() {
  setTableLoading('productsTableBody', 7);
  await fetchAllProducts();
}

function renderProductsTable(products) {
  const tbody = document.getElementById('productsTableBody');
  if (!products || products.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="loading-cell">No products found. <a href="#" onclick="showSection('add')" style="color:var(--primary-light)">Add one!</a></td></tr>`;
    return;
  }
  tbody.innerHTML = products.map(p => `
    <tr id="row-${p.product_id}">
      <td><span class="id-badge">#${p.product_id}</span></td>
      <td class="product-name">${esc(p.name)}</td>
      <td><span class="product-category">${esc(p.category)}</span></td>
      <td class="price-cell">₹${formatNum(p.price)}</td>
      <td class="quantity-cell ${p.quantity === 0 ? 'quantity-out' : p.quantity < 5 ? 'quantity-low' : ''}">${p.quantity}${p.quantity < 5 && p.quantity > 0 ? ' ⚠️' : ''}</td>
      <td>${stockBadge(p.quantity)}</td>
      <td>${formatDate(p.created_at)}</td>
      <td>
        <div class="action-btns">
          <button class="btn btn-edit" onclick="openEditModal(${p.product_id})">✏️ Edit</button>
          <button class="btn btn-delete" onclick="openDeleteModal(${p.product_id}, '${esc(p.name).replace(/'/g,"\\'")}')">🗑️</button>
        </div>
      </td>
    </tr>
  `).join('');
}

// Quick client-side filter
function filterTable(query) {
  const q = query.toLowerCase();
  renderProductsTable(
    allProducts.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      String(p.price).includes(q)
    )
  );
}

// ─────────────────────────────────────────────────────────────
//  ADD PRODUCT
// ─────────────────────────────────────────────────────────────
async function addProduct(event) {
  event.preventDefault();
  const btn = document.getElementById('addBtn');
  setBtnLoading(btn, '⏳ Adding...');

  const payload = {
    name:      document.getElementById('productName').value.trim(),
    category:  document.getElementById('productCategory').value,
    price:     document.getElementById('productPrice').value,
    quantity:  document.getElementById('productQuantity').value,
    image_url: document.getElementById('productImageUrl').value.trim() || null,
  };

  try {
    const res  = await fetch(`${API}/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (data.success) {
      showToast(`✅ "${payload.name}" added successfully!`, 'success');
      document.getElementById('addForm').reset();
      await refreshAll();          // sync all tabs
    } else {
      showToast(`❌ ${data.message}`, 'error');
    }
  } catch (err) {
    showToast('❌ Server error. Check your connection.', 'error');
  } finally {
    resetBtn(btn, '<span class="btn-icon">➕</span> Add Product');
  }
}

function resetForm() {
  document.getElementById('addForm').reset();
}

// ─────────────────────────────────────────────────────────────
//  EDIT MODAL  (shared — works from Products tab AND Search tab)
// ─────────────────────────────────────────────────────────────
function openEditModal(id) {
  // Try cache first; if not found (edge case), fall back gracefully
  const product = allProducts.find(p => p.product_id === id);
  if (!product) { showToast('Product data unavailable. Refresh and try again.', 'error'); return; }

  document.getElementById('editId').value       = product.product_id;
  document.getElementById('editName').value     = product.name;
  document.getElementById('editCategory').value = product.category;
  document.getElementById('editPrice').value    = product.price;
  document.getElementById('editQuantity').value = product.quantity;
  document.getElementById('editImageUrl').value = product.image_url || '';

  document.getElementById('editModal').classList.remove('hidden');
  document.getElementById('editModal').scrollTop = 0;
}

function closeModal() {
  document.getElementById('editModal').classList.add('hidden');
}

async function updateProduct(event) {
  event.preventDefault();
  const id  = document.getElementById('editId').value;
  const btn = event.target.querySelector('[type="submit"]');
  setBtnLoading(btn, '⏳ Saving...');

  const payload = {
    name:      document.getElementById('editName').value.trim(),
    category:  document.getElementById('editCategory').value,
    price:     document.getElementById('editPrice').value,
    quantity:  document.getElementById('editQuantity').value,
    image_url: document.getElementById('editImageUrl').value.trim() || null,
  };

  try {
    const res  = await fetch(`${API}/update/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (data.success) {
      showToast(`✅ "${payload.name}" updated!`, 'success');
      closeModal();
      await refreshAll();          // sync all tabs
    } else {
      showToast(`❌ ${data.message}`, 'error');
    }
  } catch (err) {
    showToast('❌ Server error while updating.', 'error');
  } finally {
    resetBtn(btn, '💾 Save Changes');
  }
}

// ─────────────────────────────────────────────────────────────
//  DELETE MODAL
// ─────────────────────────────────────────────────────────────
function openDeleteModal(id, name) {
  deleteTargetId = id;
  document.getElementById('deleteProductName').textContent = name;
  document.getElementById('deleteModal').classList.remove('hidden');
}

function closeDeleteModal() {
  deleteTargetId = null;
  document.getElementById('deleteModal').classList.add('hidden');
}

async function confirmDelete() {
  if (!deleteTargetId) return;
  const btn = document.getElementById('confirmDeleteBtn');
  setBtnLoading(btn, '⏳ Deleting...');

  try {
    const res  = await fetch(`${API}/delete/${deleteTargetId}`, { method: 'DELETE' });
    const data = await res.json();

    if (data.success) {
      showToast('🗑️ Product deleted successfully!', 'success');
      closeDeleteModal();
      await refreshAll();          // sync all tabs
    } else {
      showToast(`❌ ${data.message}`, 'error');
    }
  } catch (err) {
    showToast('❌ Server error while deleting.', 'error');
  } finally {
    resetBtn(btn, '🗑️ Delete');
  }
}

// ─────────────────────────────────────────────────────────────
//  STOCK ADJUSTMENT TAB
// ─────────────────────────────────────────────────────────────
function populateStockDropdowns() {
  const inSelect = document.getElementById('inboundProduct');
  const outSelect = document.getElementById('outboundProduct');
  if (!inSelect || !outSelect) return;

  // Sort products alphabetically by name
  const sorted = [...allProducts].sort((a, b) => a.name.localeCompare(b.name));
  
  const options = `<option value="">Select Product...</option>` + 
    sorted.map(p => `<option value="${p.product_id}">${esc(p.name)} (ID: #${p.product_id})</option>`).join('');
  
  inSelect.innerHTML = options;
  outSelect.innerHTML = options;
}

async function handleStockAdjust(event, type) {
  event.preventDefault();
  
  const productId = document.getElementById(`${type}Product`).value;
  const qty = document.getElementById(`${type}Qty`).value;
  const btn = document.getElementById(`${type}Btn`);
  
  if (!productId || !qty) return;

  setBtnLoading(btn, '⏳ Processing...');

  const payload = {
    productId: productId,
    type: type,
    amount: qty
  };

  try {
    const res = await fetch(`${API}/adjust-stock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (data.success) {
      showToast(`✅ ${data.message}`, 'success');
      document.getElementById(`${type}Form`).reset();
      await refreshAll(); // update dashboard and products cache automatically
      populateStockDropdowns(); 
    } else {
      showToast(`❌ ${data.message}`, 'error');
    }
  } catch (err) {
    showToast('❌ Server error while adjusting stock.', 'error');
  } finally {
    const originalText = type === 'inbound' ? '📥 Process Inbound' : '📤 Process Outbound';
    resetBtn(btn, originalText);
  }
}

// ─────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────
function stockBadge(qty) {
  if (qty === 0) return `<span class="badge badge-out">Out of Stock</span>`;
  if (qty < 5)   return `<span class="badge badge-low">Low Stock</span>`;
  return               `<span class="badge badge-ok">In Stock</span>`;
}

function formatNum(n) {
  return parseFloat(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}

function setTableLoading(tbodyId, cols) {
  document.getElementById(tbodyId).innerHTML =
    `<tr><td colspan="${cols}" class="loading-cell"><span class="spinner"></span> Loading...</td></tr>`;
}

function setBtnLoading(btn, text) {
  if (!btn) return;
  btn._original = btn.innerHTML;
  btn.disabled  = true;
  btn.innerHTML = text;
}

function resetBtn(btn, text) {
  if (!btn) return;
  btn.disabled  = false;
  btn.innerHTML = btn._original || text;
}

let toastTimer;
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.innerHTML = message;
  toast.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3800);
}

// ── Close modals on backdrop click ──
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('editModal').addEventListener('click', function(e) {
    if (e.target === this) closeModal();
  });
  document.getElementById('deleteModal').addEventListener('click', function(e) {
    if (e.target === this) closeDeleteModal();
  });
  // Escape key closes modals
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeModal(); closeDeleteModal(); }
  });
});
