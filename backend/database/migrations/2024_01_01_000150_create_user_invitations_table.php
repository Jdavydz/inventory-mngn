<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create( 'user_invitations', function ( Blueprint $table ) {
            $table->id();
            $table->string( 'token', 64 )->unique();
            $table->string( 'email' );
            $table->string( 'name' )->nullable();
            $table->string( 'role' )->default( 'cashier' );
            $table->foreignId( 'invited_by' )->constrained( 'users' )->cascadeOnDelete();
            $table->timestamp( 'expires_at' );
            $table->timestamp( 'accepted_at' )->nullable();
            $table->timestamps();
        } );
    }

    public function down(): void {
        Schema::dropIfExists( 'user_invitations' );
    }
};
