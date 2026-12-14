<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// Piloto: no hay cobro real. Las ventas que se registraron con dinero pasan a cortesía ($0).
return new class extends Migration
{
    public function up(): void
    {
        DB::table('sales')->where('method', '!=', 'gratis')->update(['method' => 'gratis', 'price' => 0, 'deposited_at' => null]);
    }

    public function down(): void {}
};
