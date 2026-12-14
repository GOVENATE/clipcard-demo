<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Lista de enlaces prohibidos que el admin administra desde "Enlaces": dominios, palabras y terminaciones raras.
// Solo frena enlaces nuevos; los que ya existen se marcan "Por revisar" y el admin decide si los bloquea.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('blocked_domains', function (Blueprint $t) {
            $t->id();
            $t->string('pattern', 120);
            $t->string('type', 10)->default('domain'); // domain | word | tld
            $t->string('reason', 60)->nullable();
            $t->boolean('active')->default(true);
            $t->timestamps();
            $t->unique(['type', 'pattern']);
        });
        $now = now();
        $rows = [];
        $add = function (string $type, string $reason, array $list) use (&$rows, $now) {
            foreach ($list as $p) $rows[] = ['type' => $type, 'pattern' => $p, 'reason' => $reason, 'active' => true, 'created_at' => $now, 'updated_at' => $now];
        };
        $add('domain', 'Adultos', ['spankbang.com', 'eporner.com', 'tnaflix.com', 'porntrex.com', 'motherless.com', 'manyvids.com', 'clips4sale.com', 'bongacams.com', 'myfreecams.com', 'camsoda.com', 'xvideos.es', 'xnxx.es', 'erome.com', 'nudevista.com']);
        $add('domain', 'Apuestas', ['betsson.com', 'betfair.com', 'williamhill.com', 'codere.com', 'winpot.mx', 'calientemx.com', 'rushbet.co', 'wplay.co', 'betplay.com.co', 'rivalo.co', 'zamba.co', 'yajuego.co', 'luckia.co', 'mercurio.bet']);
        $add('domain', 'Acortador', ['goo.su', 'v.gd', 'qr.net', 'clck.ru', 'linktr.ee.sh', 'shrtco.de', 'u.to', 'cli.re', 'urlz.fr', 'gg.gg', '1url.cz', 'x.gd']);
        $add('word', 'Adultos', ['sexo', 'porno', 'nude', 'nsfw', 'onlyfan', 'webcam-girls']);
        $add('word', 'Apuestas', ['casino', 'slots', 'tragamonedas', 'bet365', 'apuestas']);
        $add('word', 'Spam', ['free-money', 'gana-dinero', 'crypto-giveaway', 'airdrop', 'claim-reward', 'verify-account', 'login-secure']);
        // Terminaciones baratas muy usadas para spam y phishing (.xyz no: es la de ClipCard).
        $add('tld', 'Terminación sospechosa', ['top', 'click', 'loan', 'zip', 'mov', 'work', 'gq', 'tk', 'ml', 'cf', 'ga', 'buzz', 'rest', 'fit', 'country', 'kim', 'cam', 'bid', 'win', 'review', 'party', 'date', 'racing', 'download', 'stream', 'icu', 'cyou', 'sbs', 'cfd']);
        DB::table('blocked_domains')->insert($rows);
    }

    public function down(): void
    {
        Schema::dropIfExists('blocked_domains');
    }
};
