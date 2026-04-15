-- ============================================================
--  Smart Inventory Management System — Azure SQL Setup Script
--  Run this script ONCE in your Azure SQL Database
-- ============================================================

-- Create Products Table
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

-- ── Optional: Insert Sample Data ────────────────────────────
INSERT INTO Products (name, category, price, quantity) VALUES
  ('Wireless Bluetooth Headphones', 'Electronics',   2499.00, 50),
  ('USB-C Charging Cable (2m)',     'Electronics',    299.00, 120),
  ('Ergonomic Office Chair',        'Furniture',     8999.00, 10),
  ('Python Programming Book',       'Books',          799.00, 35),
  ('Running Shoes (Nike)',          'Sports',        4599.00,  3),
  ('Cotton T-Shirt (Pack of 3)',    'Clothing',       999.00, 80),
  ('Organic Green Tea (100g)',      'Food & Beverages', 249.00, 60),
  ('Hammer (500g)',                 'Tools',          350.00,  4);

-- ── Verify ──────────────────────────────────────────────────
SELECT * FROM Products;
