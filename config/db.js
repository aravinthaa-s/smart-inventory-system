// ============================================================
//  Database Configuration — Azure SQL via mssql
// ============================================================
require('dotenv').config();   // ✅ ADD THIS LINE

const sql = require('mssql');

const dbConfig = {
  server: process.env.DB_SERVER || 'your-server.database.windows.net',
  database: process.env.DB_NAME || 'InventoryDB',
  user: process.env.DB_USER || 'your-username',
  password: process.env.DB_PASSWORD || 'your-password',
  port: parseInt(process.env.DB_PORT) || 1433,
  options: {
    encrypt: true,           // Required for Azure SQL
    trustServerCertificate: false,
    enableArithAbort: true,
    connectTimeout: 30000,
    requestTimeout: 30000,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let pool = null;

// ── Connect to Azure SQL ─────────────────────────────────────
async function connectDB() {
  try {
    console.log('⏳ Connecting to Azure SQL Database...');
    pool = await sql.connect(dbConfig);
    console.log('✅ Connected to Azure SQL Database successfully!');

    // Auto-create table if it does not exist
    await pool.request().query(`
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
    `);
    console.log('✅ Products table verified/created.');
  } catch (err) {
    console.error('❌ Database connection failed:', err.message);
    console.error('   Make sure your .env credentials are correct.');
    process.exit(1);
  }
}

// ── Return the active pool ───────────────────────────────────
function getPool() {
  if (!pool) {
    throw new Error('Database not connected. Call connectDB() first.');
  }
  return pool;
}

module.exports = { connectDB, getPool, sql };
