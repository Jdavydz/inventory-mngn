<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class SQLiteDataExporter extends Seeder {
    public function run(): void {
        $sqliteDb = database_path( 'database.sqlite' );

        if ( !file_exists( $sqliteDb ) ) {
            $this->command->error( 'SQLite database not found!' );
            return;
        }

        // Connect to SQLite
        config( [ 'database.connections.sqlite_backup' => [
            'driver' => 'sqlite',
            'database' => $sqliteDb,
        ] ] );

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

        $this->command->info( '🔍 Exporting data from SQLite...\n' );

        foreach ( $tables as $table ) {
            try {
                $data = DB::connection( 'sqlite_backup' )->table( $table )->get()->toArray();
                $exportData[ $table ] = $data;

                $count = count( $data );
                if ( $count > 0 ) {
                    $this->command->info( "✅ {$table}: {$count} rows" );
                } else {
                    $this->command->warn( "⚠️  {$table}: empty" );
                }
            } catch ( \Exception $e ) {
                $this->command->error( "❌ {$table}: {$e->getMessage()}" );
            }
        }

        // Save to JSON file
        $exportFile = database_path( 'sqlite_export.json' );
        File::put( $exportFile, json_encode( $exportData, JSON_PRETTY_PRINT ) );

        $fileSize = number_format( filesize( $exportFile ) / 1024, 2 );
        $this->command->newLine();
        $this->command->info( '✅ Data exported successfully!' );
        $this->command->info( "📁 File: {$exportFile}" );
        $this->command->info( "📊 Size: {$fileSize} KB" );
        $this->command->newLine();
        $this->command->info( 'Next step: Switch to MySQL in .env and run:' );
        $this->command->info( 'php artisan db:seed --class=MySQLDataImporter' );
    }
}
