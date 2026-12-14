<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wifi_networks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('account_id')->nullable()->constrained()->nullOnDelete();
            $t->string('ssid', 64);
            $t->text('password')->nullable(); // cifrada (cast 'encrypted' en WifiNetwork)
            $t->timestamps();
            $t->index(['account_id', 'ssid']);
        });
        Schema::table('cards', fn (Blueprint $t) => $t->foreignId('wifi_network_id')->nullable()->constrained('wifi_networks')->nullOnDelete());

        // Las redes que ya están en tarjetas pasan al registro, para poder elegirlas.
        // La clave ya viene cifrada con la misma llave de la app, así que se copia tal cual.
        $seen = [];
        foreach (DB::table('cards')->whereNotNull('wifi_ssid')->orderBy('id')->get(['id', 'account_id', 'wifi_ssid', 'wifi_password']) as $c) {
            $key = ($c->account_id ?? 0).'|'.$c->wifi_ssid.'|'.$c->wifi_password;
            $seen[$key] ??= DB::table('wifi_networks')->insertGetId(['account_id' => $c->account_id, 'ssid' => $c->wifi_ssid, 'password' => $c->wifi_password, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('cards')->where('id', $c->id)->update(['wifi_network_id' => $seen[$key], 'wifi_ssid' => null, 'wifi_password' => null]);
        }
    }

    public function down(): void
    {
        Schema::table('cards', fn (Blueprint $t) => $t->dropConstrainedForeignId('wifi_network_id'));
        Schema::dropIfExists('wifi_networks');
    }
};
