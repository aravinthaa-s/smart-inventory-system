/**
 * run-setup.js
 * Connects to Azure SQL and runs the setup: creates the Products table
 * and inserts sample data.
 *
 * Usage: node database/run-setup.js
 */

require('dotenv').config();
const sql = require('mssql');

const config = {
  server: process.env.DB_SERVER,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT) || 1433,
  options: {
    encrypt: true,          // Required for Azure SQL
    trustServerCertificate: false,
  },
};

const setupSQL = `
-- Create Products Table (if not exists)
IF NOT EXISTS (
  SELECT * FROM sysobjects WHERE name='Products' AND xtype='U'
)
CREATE TABLE Products (
  product_id  INT IDENTITY(1,1) PRIMARY KEY,
  name        NVARCHAR(200)    NOT NULL,
  category    NVARCHAR(100)    NOT NULL,
  price       DECIMAL(10, 2)   NOT NULL,
  quantity    INT              NOT NULL DEFAULT 0,
  image_url   NVARCHAR(500)    NULL,
  created_at  DATETIME2        DEFAULT GETDATE()
);
`;

const insertSQL = `
-- Insert sample data only if table is empty
IF NOT EXISTS (SELECT TOP 1 1 FROM Products)
BEGIN
  INSERT INTO Products (name, category, price, quantity) VALUES
    ('Wireless Bluetooth Headphones', 'Electronics',    2499.00, 50),
    ('USB-C Charging Cable (2m)',     'Electronics',     299.00, 120),
    ('Ergonomic Office Chair',        'Furniture',      8999.00, 10),
    ('Python Programming Book',       'Books',           799.00, 35),
    ('Running Shoes (Nike)',          'Sports',         4599.00,  3),
    ('Cotton T-Shirt (Pack of 3)',    'Clothing',        999.00, 80),
    ('Organic Green Tea (100g)',      'Food & Beverages', 249.00, 60),
    ('Hammer (500g)',                 'Tools',           350.00,  4);
  PRINT 'Sample data inserted successfully.';
END
ELSE
BEGIN
  PRINT 'Table already has data — skipping insert.';
END
`;

async function main() {
  let pool;
  try {
    console.log(`\n🔌 Connecting to Azure SQL...`);
    console.log(`   Server  : ${config.server}`);
    console.log(`   Database: ${config.database}`);
    console.log(`   User    : ${config.user}\n`);

    pool = await sql.connect(config);
    console.log('✅ Connected successfully!\n');

    // Step 1 — Create table
    console.log('📋 Step 1: Creating Products table...');
    await pool.request().query(setupSQL);
    console.log('✅ Table created (or already exists).\n');

    // Step 2 — Insert sample data
    console.log('📦 Step 2: Inserting sample data...');
    await pool.request().query(insertSQL);
    console.log('✅ Sample data inserted (or skipped if data already existed).\n');

    // Step 3 — Verify
    console.log('🔍 Step 3: Verifying — current Products table contents:\n');
    const result = await pool.request().query('SELECT * FROM Products ORDER BY product_id;');
    console.table(result.recordset);

    console.log(`\n🎉 Setup complete! ${result.recordset.length} row(s) in Products table.`);
  } catch (err) {
    console.error('\n❌ Error during setup:', err.message);
    if (err.code === 'ELOGIN') {
      console.error('   → Check your DB_USER / DB_PASSWORD in .env');
    } else if (err.code === 'ESOCKET') {
      console.error('   → Check DB_SERVER and firewall rules in Azure Portal');
    }
    process.exit(1);
  } finally {
    if (pool) await pool.close();
  }
}

main();
