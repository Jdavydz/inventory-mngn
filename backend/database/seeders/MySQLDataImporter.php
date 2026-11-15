<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class MySQLDataImporter extends Seeder {
    public function run(): void {
        $exportFile = database_path( 'sqlite_export.json' );

        if ( !file_exists( $exportFile ) ) {
            $this->command->error( '❌ Export file not found!' );
            $this->command->error( 'Please run: php artisan db:seed --class=SQLiteDataExporter' );
            return;
        }

        $this->command->info( "📂 Loading data from: {$exportFile}" );
        $data = json_decode( File::get( $exportFile ), true );

        $this->command->newLine();
        $this->command->info( '🚀 Starting import to MySQL...\n' );

        // Disable foreign key checks temporarily
        DB::statement( 'SET FOREIGN_KEY_CHECKS=0;' );

        foreach ( $data as $table => $rows ) {
            if ( empty( $rows ) ) {
                $this->command->warn( "⏭️  {$table}: no data" );
                continue;
            }

            try {
                // Convert stdClass objects to arrays
                $rows = array_map( function( $row ) {
                    return ( array ) $row;
                }
                , $rows );

                // Insert in chunks to avoid memory issues
                $imported = 0;
                foreach ( array_chunk( $rows, 100 ) as $chunk ) {
                    DB::table( $table )->insert( $chunk );
                    $imported += count( $chunk );
                }

                $this->command->info( "✅ {$table}: {$imported} rows imported" );
            } catch ( \Exception $e ) {
                $this->command->error( "❌ {$table}: {$e->getMessage()}" );
            }
        }

        // Re-enable foreign key checks
        DB::statement( 'SET FOREIGN_KEY_CHECKS=1;' );

        $this->command->newLine();
        $this->command->info( '✅ Data import complete!' );
        $this->command->newLine();
        $this->command->info( '🔍 Verify your data with:' );
        $this->command->info( 'php artisan tinker' );
        $this->command->info( ">>> DB::table('users')->count()" );
        $this->command->info( ">>> DB::table('sales')->count()" );
    }
}
