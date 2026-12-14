<?php

namespace App\Support;

use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Support\Facades\Storage;

// Dónde se guardan los archivos que suben los negocios (logos, fotos, menús) y las plantillas de impresión.
// Depende de FILESYSTEM_DISK: "local" (en el servidor, por defecto) o "wasabi" (en la nube).
class Files
{
    public static function disk(): Filesystem
    {
        return Storage::disk(config('filesystems.default'));
    }
}
