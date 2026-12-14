<?php

namespace App\Services;

use App\Mail\AccountReport;
use App\Models\Account;
use App\Models\AccountSnapshot;
use App\Models\Card;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Mail;

// Reportes por correo (semanal y mensual).
// Incluyen el periodo, el periodo anterior y cómo estaba la cuenta cuando empezó.
class AccountReports
{
    // Regresa [desde, hasta, desde anterior, hasta anterior].
    // "week" es la semana pasada (lunes a domingo) y "month" el mes pasado.
    public static function range(string $period, ?Carbon $today = null): array
    {
        $today = ($today ?? now())->copy();

        if ($period === 'week') {
            $from = $today->copy()->startOfWeek(Carbon::MONDAY)->subWeek();
            $to = $from->copy()->endOfWeek(Carbon::SUNDAY);
            $prevFrom = $from->copy()->subWeek();
            $prevTo = $from->copy()->subSecond();

            return [$from, $to, $prevFrom, $prevTo];
        }

        $from = $today->copy()->startOfMonth()->subMonthNoOverflow();
        $to = $from->copy()->endOfMonth();
        $prevFrom = $from->copy()->subMonthNoOverflow();
        $prevTo = $prevFrom->copy()->endOfMonth();

        return [$from, $to, $prevFrom, $prevTo];
    }

    // El correo de la cuenta o, si no tiene, el del usuario dueño.
    public static function recipient(Account $account): ?string
    {
        $email = trim((string) $account->email);
        if ($email === '') {
            $email = trim((string) User::whereKey($account->user_id)->value('email'));
        }

        if (filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $email;
        }

        return null;
    }

    public static function build(Account $account, string $period, ?Carbon $today = null): array
    {
        [$from, $to, $prevFrom, $prevTo] = self::range($period, $today);
        [$cardIds, $pageIds] = AccountSnapshot::scope($account->id);
        $start = AccountSnapshot::capture($account->id);

        // La foto inicial se toma cuando se liga la tarjeta. Si en ese momento todavía no teníamos
        // las reseñas de Google, quedó vacía, así que la completo con el punto de partida de cada negocio.
        $startStats = $start->stats;
        if (empty($startStats['googleCount']) || ($startStats['googleRating'] ?? null) === null) {
            $startStats = [...$startStats, ...PageStats::baseline($pageIds)];
        }

        return [
            'account' => $account->name,
            'period' => $period,
            'from' => $from,
            'to' => $to,
            'current' => PageStats::period($cardIds, $pageIds, $from, $to),
            'previous' => PageStats::period($cardIds, $pageIds, $prevFrom, $prevTo),
            'start' => ['date' => $start->taken_at, 'stats' => $startStats],
            // Desde que empezó hasta el final del periodo.
            'sinceStart' => PageStats::period($cardIds, $pageIds, $start->taken_at, $to),
            'now' => PageStats::period($cardIds, $pageIds, null, $to),
        ];
    }

    // Manda el reporte a cada cuenta que tenga tarjetas y un correo válido.
    // Regresa [enviados, omitidos].
    public static function sendAll(string $period, ?int $accountId = null): array
    {
        $sent = 0;
        $skipped = 0;

        $query = Card::whereNotNull('account_id');
        if ($accountId) {
            $query->where('account_id', $accountId);
        }
        $accountIds = $query->distinct()->pluck('account_id');

        $accounts = Account::whereIn('id', $accountIds)->orderBy('id');
        $accounts->each(function (Account $account) use ($period, &$sent, &$skipped) {
            $email = self::recipient($account);
            if (! $email) {
                $skipped++;

                return;
            }

            try {
                Mail::to($email)->send(new AccountReport(self::build($account, $period)));
                $sent++;
            } catch (\Throwable $e) {
                report($e);
                $skipped++;
            }
        });

        return [$sent, $skipped];
    }
}
