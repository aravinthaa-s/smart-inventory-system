# 📦 Smart AI Cloud-Based Inventory Management System

A full-stack inventory management web application built with **Node.js**, **Express**, and **Azure SQL Database**, designed for cloud deployment on **Microsoft Azure App Service**.

---

## 🗂️ Project Folder Structure

```
smart-inventory-system/
├── config/
│   └── db.js               ← Azure SQL connection & auto table creation
├── database/
│   └── setup.sql           ← SQL script to create table & insert sample data
├── public/
│   ├── index.html          ← Dashboard UI (single-page app)
│   ├── style.css           ← Dark-mode premium stylesheet
│   └── app.js              ← Frontend fetch API logic
├── .env.example            ← Copy this to .env and fill in your credentials
├── .gitignore
├── package.json
├── server.js               ← Main Express server (all API endpoints)
├── web.config              ← Azure App Service IIS/iisnode configuration
└── README.md
```

---

## 🚀 Local Setup Instructions

### Step 1 — Prerequisites
- [Node.js v18+](https://nodejs.org/) installed
- An **Azure SQL Database** created (or SQL Server locally for testing)
- Azure SQL firewall rule allowing your IP

### Step 2 — Clone & Install Dependencies

```bash
cd smart-inventory-system
npm install
```

### Step 3 — Configure Environment Variables

```bash
# Copy the example file
copy .env.example .env
```

Edit `.env` with your actual Azure SQL credentials:
```env
DB_SERVER=your-server.database.windows.net
DB_NAME=InventoryDB
DB_USER=your-admin-username
DB_PASSWORD=YourStrongPassword123!
DB_PORT=1433
PORT=3000
```

### Step 4 — Set Up Database (Optional — Auto-Created)

The app **automatically creates** the `Products` table on first run.

To also insert sample data, run `database/setup.sql` in:
- Azure Portal → Query Editor, **OR**
- Azure Data Studio / SSMS

### Step 5 — Run the App Locally

```bash
npm start
```

Open your browser → **http://localhost:3000**

For auto-restart during development:
```bash
npm run dev
```

---

## ☁️ API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `GET`  | `/health` | Server health check |
| `POST` | `/add` | Add a new product |
| `GET`  | `/products` | Fetch all products |
| `PUT`  | `/update/:id` | Update a product by ID |
| `DELETE` | `/delete/:id` | Delete a product by ID |
| `GET`  | `/search?name=&category=` | Search by name or category |
| `GET`  | `/stats` | Dashboard statistics |

### Example: Add Product (POST /add)
```json
{
  "name": "Wireless Mouse",
  "category": "Electronics",
  "price": 999.99,
  "quantity": 50,
  "image_url": "https://yourstorage.blob.core.windows.net/images/mouse.jpg"
}
```

---

## 🗄️ Database Schema

```sql
CREATE TABLE Products (
  product_id  INT IDENTITY(1,1) PRIMARY KEY,
  name        NVARCHAR(200)    NOT NULL,
  category    NVARCHAR(100)    NOT NULL,
  price       DECIMAL(10, 2)   NOT NULL,
  quantity    INT              NOT NULL DEFAULT 0,
  image_url   NVARCHAR(500)    NULL,
  created_at  DATETIME2        DEFAULT GETDATE()
);
```

---

## ☁️ Deploy to Azure App Service

### Step 1 — Create Azure Resources (Azure Portal)

1. **Azure SQL Database**
   - Go to → *Create a resource → Azure SQL → Single Database*
   - Note your server name, DB name, username, password

2. **Azure App Service**
   - Go to → *Create a resource → App Service*
   - Runtime stack: **Node 18 LTS**
   - OS: **Windows** (for iisnode) or **Linux**

### Step 2 — Set Environment Variables in Azure

Azure Portal → Your App Service → **Configuration → Application Settings**

Add these key-value pairs:
```
DB_SERVER    = your-server.database.windows.net
DB_NAME      = InventoryDB
DB_USER      = your-username
DB_PASSWORD  = YourPassword
DB_PORT      = 1433
NODE_ENV     = production
```

### Step 3 — Deploy via ZIP (Easiest Method)

```bash
# Install Azure CLI if needed
# https://learn.microsoft.com/en-us/cli/azure/install-azure-cli

az login
az webapp deploy --resource-group YOUR_RG --name YOUR_APP_NAME --src-path . --type zip
```

### Step 4 — Deploy via GitHub Actions (CI/CD)

1. Push your code to GitHub (do NOT commit `.env`)
2. Azure Portal → App Service → **Deployment Center**
3. Select **GitHub** as source → authorize → select repo/branch
4. Azure auto-generates a GitHub Actions workflow → click **Save**

### Step 5 — Verify Deployment

Visit: `https://YOUR_APP_NAME.azurewebsites.net/health`

Expected response:
```json
{ "status": "OK", "message": "Server is running" }
```

---

## ✨ Features

| Feature | Details |
|---------|---------|
| 📊 Dashboard | Live stats — total products, stock, categories, inventory value |
| ⚠️ Low Stock Alert | Auto-banner when any product quantity < 5 |
| ➕ Add Product | Form with name, category, price, quantity, image URL |
| 📋 View Products | Sortable table with real-time quantity status badges |
| ✏️ Edit Product | Modal popup for inline editing |
| 🗑️ Delete Product | Confirmation dialog before delete |
| 🔍 Search | Filter by name and/or category |
| 📷 Image URL | Azure Blob Storage–ready image URL field |
| ☁️ Azure Ready | `web.config` for Azure App Service + env vars support |

---

## 🧰 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Node.js + Express.js |
| Database | Azure SQL (Microsoft SQL Server via `mssql`) |
| Cloud | Microsoft Azure App Service + Azure SQL |
| Styling | Custom dark-mode CSS (glassmorphism design) |

---

## 🛡️ Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `DB_SERVER` | Azure SQL server hostname | `myserver.database.windows.net` |
| `DB_NAME` | Database name | `InventoryDB` |
| `DB_USER` | SQL login username | `sqladmin` |
| `DB_PASSWORD` | SQL login password | `MyPass123!` |
| `DB_PORT` | SQL port (default 1433) | `1433` |
| `PORT` | App server port | `3000` |

---

## 📸 Screenshots

> Run locally and visit `http://localhost:3000` to see the full dashboard with:
> - Statistics cards at the top
> - Low-stock warning banner (when qty < 5)
> - Products table with Edit/Delete buttons
> - Add product form
> - Live search by name or category

---

*Built for Cloud Computing Mini Project — Demonstrates CRUD operations with Azure SQL Database*
