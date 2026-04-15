// ============================================================
//  Smart AI Cloud-Based Inventory Management System
//  Backend: Node.js + Express + Azure SQL
// ============================================================

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const { connectDB, getPool, sql } = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ───────────────────────────────────────────────
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// ── Routes ───────────────────────────────────────────────────

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running', timestamp: new Date().toISOString() });
});

// ── POST /add → Add a new product ───────────────────────────
app.post('/add', async (req, res) => {
  const { name, category, price, quantity, image_url } = req.body;

  if (!name || !category || !price || !quantity) {
    return res.status(400).json({ success: false, message: 'All fields (name, category, price, quantity) are required.' });
  }

  try {
    const pool = getPool();
    const result = await pool.request()
      .input('name', name)
      .input('category', category)
      .input('price', parseFloat(price))
      .input('quantity', parseInt(quantity))
      .input('image_url', sql.NVarChar, image_url || null)
      .query(`
        INSERT INTO Products (name, category, price, quantity, image_url)
        OUTPUT INSERTED.*
        VALUES (@name, @category, @price, @quantity, @image_url)
      `);

    res.status(201).json({ success: true, message: 'Product added successfully!', product: result.recordset[0] });
  } catch (err) {
    console.error('Error adding product:', err);
    res.status(500).json({ success: false, message: 'Database error while adding product.' });
  }
});

// ── GET /products → Get all products ────────────────────────
app.get('/products', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.request()
      .query(`SELECT * FROM Products ORDER BY created_at DESC`);

    res.json({ success: true, count: result.recordset.length, products: result.recordset });
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ success: false, message: 'Database error while fetching products.' });
  }
});

// ── PUT /update/:id → Update product details ─────────────────
app.put('/update/:id', async (req, res) => {
  const { id } = req.params;
  const { name, category, price, quantity, image_url } = req.body;

  try {
    const pool = getPool();

    // Check product exists
    const check = await pool.request()
      .input('id', parseInt(id))
      .query(`SELECT product_id FROM Products WHERE product_id = @id`);

    if (check.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const result = await pool.request()
      .input('id', parseInt(id))
      .input('name', name)
      .input('category', category)
      .input('price', parseFloat(price))
      .input('quantity', parseInt(quantity))
      .input('image_url', sql.NVarChar, image_url || null)
      .query(`
        UPDATE Products
        SET name = @name, category = @category, price = @price,
            quantity = @quantity, image_url = @image_url
        OUTPUT INSERTED.*
        WHERE product_id = @id
      `);

    res.json({ success: true, message: 'Product updated successfully!', product: result.recordset[0] });
  } catch (err) {
    console.error('Error updating product:', err);
    res.status(500).json({ success: false, message: 'Database error while updating product.' });
  }
});

// ── DELETE /delete/:id → Delete a product ───────────────────
app.delete('/delete/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const pool = getPool();

    const check = await pool.request()
      .input('id', parseInt(id))
      .query(`SELECT product_id FROM Products WHERE product_id = @id`);

    if (check.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    await pool.request()
      .input('id', parseInt(id))
      .query(`DELETE FROM Products WHERE product_id = @id`);

    res.json({ success: true, message: 'Product deleted successfully!' });
  } catch (err) {
    console.error('Error deleting product:', err);
    res.status(500).json({ success: false, message: 'Database error while deleting product.' });
  }
});

// ── POST /adjust-stock → Inbound/Outbound logic ─────────────
app.post('/adjust-stock', async (req, res) => {
  const { productId, type, amount } = req.body;
  const qty = parseInt(amount);

  if (!productId || !type || isNaN(qty) || qty <= 0) {
    return res.status(400).json({ success: false, message: 'Invalid data. Provide a positive amount and valid product ID.' });
  }
  if (!['inbound', 'outbound'].includes(type)) {
    return res.status(400).json({ success: false, message: 'Type must be inbound or outbound.' });
  }

  try {
    const pool = getPool();

    // Verify product exists and check current stock for outbound
    const check = await pool.request()
      .input('id', parseInt(productId))
      .query(`SELECT quantity FROM Products WHERE product_id = @id`);

    if (check.recordset.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const currentStock = check.recordset[0].quantity;
    if (type === 'outbound' && currentStock < qty) {
      return res.status(400).json({ success: false, message: `Insufficient stock. Can only outbound up to ${currentStock} units.` });
    }

    // Execute atomic update
    const operator = type === 'inbound' ? '+' : '-';
    const result = await pool.request()
      .input('id', parseInt(productId))
      .input('amount', qty)
      .query(`
        UPDATE Products
        SET quantity = quantity ${operator} @amount
        OUTPUT INSERTED.*
        WHERE product_id = @id
      `);

    res.json({ success: true, message: `Stock ${type} successful!`, product: result.recordset[0] });
  } catch (err) {
    console.error('Error adjusting stock:', err);
    res.status(500).json({ success: false, message: 'Database error while adjusting stock.' });
  }
});

// ── GET /stats → Dashboard statistics ───────────────────────
app.get('/stats', async (req, res) => {
  try {
    const pool = getPool();
    const result = await pool.request().query(`
      SELECT
        COUNT(*) AS total_products,
        SUM(quantity) AS total_stock,
        COUNT(DISTINCT category) AS total_categories,
        SUM(price * quantity) AS total_value,
        COUNT(CASE WHEN quantity < 5 THEN 1 END) AS low_stock_count
      FROM Products
    `);
    res.json({ success: true, stats: result.recordset[0] });
  } catch (err) {
    console.error('Error fetching stats:', err);
    res.status(500).json({ success: false, message: 'Error fetching statistics.' });
  }
});

// ── Catch-all → Serve frontend ───────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start server after DB connects ───────────────────────────
(async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`\n🚀 Smart Inventory Server started!`);
    console.log(`   Local:   http://localhost:${PORT}`);
    console.log(`   Health:  http://localhost:${PORT}/health\n`);
  });
})();
