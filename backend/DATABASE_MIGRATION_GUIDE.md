# Database Migration Guide: SQLite → MySQL
**Preserve All Data - Zero Data Loss**

---

## ✅ Current Status
- ✅ SQLite backup created: `backend/database_backup.sql`
- ✅ All migrations applied to SQLite
- ✅ Current data preserved

---

## 🎯 Migration Strategy

Laravel's Eloquent ORM is database-agnostic. The **same PHP code** works with both SQLite and MySQL. We only need to:
1. Change database configuration
2. Export data from SQLite
3. Import data to MySQL

---

## 📋 Step-by-Step Migration

### **Step 1: Install MySQL (if not already installed)**

**macOS:**
```bash
brew install mysql
brew services start mysql

# Secure installation
mysql_secure_installation
```

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install mysql-server
sudo systemctl start mysql
sudo mysql_secure_installation
```

---

### **Step 2: Create MySQL Database**

```bash
# Connect to MySQL as root
mysql -u root -p

# Inside MySQL console:
CREATE DATABASE inventory_management CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Create user (optional but recommended)
CREATE USER 'inventory_user'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON inventory_management.* TO 'inventory_user'@'localhost';
FLUSH PRIVILEGES;

# Verify database was created
SHOW DATABASES;

# Exit
EXIT;
```

---

### **Step 3: Update Laravel Configuration**

**Edit `backend/.env`:**

```env
# BEFORE (SQLite):
DB_CONNECTION=sqlite

# AFTER (MySQL):
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=inventory_management
DB_USERNAME=inventory_user
DB_PASSWORD=your_secure_password

# Or use root:
# DB_USERNAME=root
# DB_PASSWORD=your_root_password
```

---

### **Step 4: Run Migrations on MySQL**

This creates all tables in MySQL with the same structure:

```bash
cd backend

# Clear config cache
php artisan config:clear

# Verify MySQL connection
php artisan tinker
>>> DB::connection()->getDatabaseName()
# Should output: "inventory_management"
>>> exit

# Run all migrations (creates empty tables)
php artisan migrate
```

---

### **Step 5: Export Data from SQLite**

We'll use a Laravel script to export data:

**Create file: `backend/database/seeders/SQLiteDataExporter.php`**

```php
<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class SQLiteDataExporter extends Seeder
{
    public function run(): void
    {
        $sqliteDb = database_path('database.sqlite');
        
        if (!file_exists($sqliteDb)) {
            $this->command->error('SQLite database not found!');
            return;
        }

        // Connect to SQLite
        config(['database.connections.sqlite_backup' => [
            'driver' => 'sqlite',
            'database' => $sqliteDb,
        ]]);

        $tables = [
            'users',
            'locations',
            'products',
            'categories',
            'customers',
            'suppliers',
            'stock_items',
            'sales',
            'sale_items',
            'purchases',
            'purchase_items',
            'expenses',
            'cash_transactions',
            'stock_transfers',
            'transfer_items',
            'accounts',
            'journal_entries',
            'journal_entry_lines',
            'customer_receipts',
            'supplier_payments',
            'credit_notes',
            'credit_note_items',
            'debit_notes',
            'debit_note_items',
            'accounting_periods',
            'settings',
        ];

        $exportData = [];

        foreach ($tables as $table) {
            try {
                $data = DB::connection('sqlite_backup')->table($table)->get()->toArray();
                $exportData[$table] = $data;
                $this->command->info("Exported {$table}: " . count($data) . " rows");
            } catch (\Exception $e) {
                $this->command->warn("Skipped {$table}: " . $e->getMessage());
            }
        }

        // Save to JSON file
        $exportFile = database_path('sqlite_export.json');
        File::put($exportFile, json_encode($exportData, JSON_PRETTY_PRINT));
        
        $this->command->info("\n✅ Data exported to: {$exportFile}");
    }
}
```

**Run the exporter:**

```bash
# Temporarily switch back to SQLite in .env
DB_CONNECTION=sqlite

# Clear cache
php artisan config:clear

# Export data
php artisan db:seed --class=SQLiteDataExporter
```

---

### **Step 6: Import Data to MySQL**

**Create file: `backend/database/seeders/MySQLDataImporter.php`**

```php
<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class MySQLDataImporter extends Seeder
{
    public function run(): void
    {
        $exportFile = database_path('sqlite_export.json');
        
        if (!file_exists($exportFile)) {
            $this->command->error('Export file not found! Run SQLiteDataExporter first.');
            return;
        }

        $data = json_decode(File::get($exportFile), true);

        // Disable foreign key checks temporarily
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        foreach ($data as $table => $rows) {
            if (empty($rows)) {
                $this->command->info("Skipped {$table}: no data");
                continue;
            }

            try {
                // Convert stdClass objects to arrays
                $rows = array_map(function($row) {
                    return (array) $row;
                }, $rows);

                // Insert in chunks to avoid memory issues
                foreach (array_chunk($rows, 100) as $chunk) {
                    DB::table($table)->insert($chunk);
                }
                
                $this->command->info("Imported {$table}: " . count($rows) . " rows");
            } catch (\Exception $e) {
                $this->command->error("Failed to import {$table}: " . $e->getMessage());
            }
        }

        // Re-enable foreign key checks
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $this->command->info("\n✅ Data import complete!");
    }
}
```

**Run the importer:**

```bash
# Switch to MySQL in .env
DB_CONNECTION=mysql

# Clear cache
php artisan config:clear

# Import data
php artisan db:seed --class=MySQLDataImporter
```

---

### **Step 7: Verify Data Migration**

```bash
php artisan tinker

# Check record counts
>>> DB::table('users')->count()
>>> DB::table('sales')->count()
>>> DB::table('purchases')->count()
>>> DB::table('journal_entries')->count()

# Verify a specific user
>>> DB::table('users')->first()

# Test accounting integrity
>>> $entries = DB::table('journal_entries')->get();
>>> $balanced = $entries->groupBy('id')->map(function($lines) {
...     $debit = $lines->where('type', 'debit')->sum('amount');
...     $credit = $lines->where('type', 'credit')->sum('amount');
...     return $debit == $credit;
... })->all();
>>> // All should be true
```

---

### **Step 8: Test Application**

```bash
# Start Laravel server
php artisan serve

# In another terminal, start frontend
cd ../app
npm run dev

# Login and verify:
# - All users can login
# - Sales/purchases display correctly
# - Reports show correct data
# - Accounting is balanced
```

---

### **Step 9: Backup MySQL Database**

Once verified, create a MySQL backup:

```bash
mysqldump -u inventory_user -p inventory_management > backup_mysql_$(date +%Y%m%d).sql
```

---

## 🔥 Quick Migration (Alternative Method)

If you prefer a simpler approach using Laravel's built-in database tools:

```bash
# 1. Export to CSV files
php artisan tinker
>>> $tables = ['users', 'sales', 'purchases', /* ... */];
>>> foreach($tables as $t) { 
...     DB::connection('sqlite')->table($t)->get()->each(function($row) use ($t) {
...         // Export to CSV or process directly
...     });
... }

# 2. Switch to MySQL and import
```

---

## ⚠️ Important Notes

### **Foreign Keys:**
- SQLite is lenient with foreign keys
- MySQL is strict - ensure referential integrity is maintained
- The import script disables foreign key checks temporarily

### **Date Formats:**
- SQLite stores dates as strings
- MySQL has native DATE/DATETIME types
- Laravel handles conversion automatically

### **Auto-Increment:**
- MySQL auto-increment starts from the highest ID + 1
- No manual adjustment needed

### **Testing Checklist:**
- [ ] All users can login
- [ ] Sales transactions load correctly
- [ ] Purchase orders display properly
- [ ] Accounting reports are accurate
- [ ] Trial balance is balanced
- [ ] Delete functionality works (period lock validation)
- [ ] No foreign key errors

---

## 📞 Rollback Plan

If anything goes wrong:

```bash
# 1. Stop application
# 2. Switch back to SQLite in .env
DB_CONNECTION=sqlite

# 3. Clear cache
php artisan config:clear

# 4. Restart application
php artisan serve
```

Your original SQLite database is untouched in `backend/database/database.sqlite`!
