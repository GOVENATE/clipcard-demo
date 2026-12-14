<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $t) {
            $t->foreignId('activated_by')->nullable()->constrained('users')->nullOnDelete(); // vendedor que eligió el plan
            $t->timestamp('vendor_activated_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('cards', function (Blueprint $t) {
            $t->dropConstrainedForeignId('activated_by');
            $t->dropColumn('vendor_activated_at');
        });
    }
};
