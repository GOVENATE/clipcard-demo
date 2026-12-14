<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

// Reporte semanal o mensual de una cuenta: escaneos, clics de la mini web y reseñas, contra la foto de arranque.
class AccountReport extends Mailable
{
    public function __construct(public array $report) {}

    public function envelope(): Envelope
    {
        $label = $this->report['period'] === 'week' ? 'semanal' : 'mensual';
        return new Envelope(subject: "Tu reporte {$label} de ClipCard · {$this->report['account']}");
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.account-report');
    }
}
