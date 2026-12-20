<?php
/*
 * «Tu opinión» en Hostinger (sanbenitomza.com). Hace lo mismo que la función de Netlify
 * (funciones/opiniones.ts): guarda cada opinión y devuelve el resumen que dibuja el gráfico.
 * La arma vista-previa/construir.mjs en api/opiniones.php; el .htaccess manda /api/opiniones acá.
 *
 *  GET  /api/opiniones           → { total, promedio, estrellas[5], mejor[], mejorar[] }
 *  POST /api/opiniones  (JSON)   → guarda la opinión y devuelve { ok, resumen }
 *
 * Dónde queda todo: en la carpeta «opiniones-san-benito», AFUERA de public_html (un nivel arriba),
 * para que nadie la pueda abrir desde internet y para que publicar la página no la borre.
 *   opiniones.csv   cada opinión completa (se abre con Excel o Google Sheets)
 *   resumen.json    solo las cuentas que muestra el gráfico
 *   limites.json    cuántas opiniones mandó cada conexión en el día (una huella, nunca la IP)
 *   sal.txt         la sal secreta de esa huella
 * Los textos y los nombres nunca se devuelven: se leen en el archivo CSV.
 *
 * Contra el spam: el campo trampa «bot-field», un tope de opiniones por día y por conexión y límites
 * de largo en cada campo. Con el encabezado «x-prueba: 1» (o ?prueba=1 al leer) usa otra carpeta,
 * para probar sin ensuciar.
 */
declare(strict_types=1);

const POR_DIA = 4;
const DIA = 86400;
// Las mismas opciones y en el mismo orden que src/lib/opiniones.ts (las completa el armado)
const LO_MEJOR = ['La atención', 'Los precios', 'Las ofertas', 'La variedad', 'La rapidez', 'La calidad', 'El orden y la limpieza', 'La página web'];
const A_MEJORAR = ['La atención', 'Los precios', 'La variedad', 'Los tiempos del pedido', 'Los horarios', 'El orden y la limpieza', 'La página web', 'Envío a domicilio'];

function responder($cuerpo, int $estado = 200, array $extra = []): void
{
    http_response_code($estado);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    foreach ($extra as $k => $v) header("$k: $v");
    echo json_encode($cuerpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function cortar(string $s, int $max): string
{
    return function_exists('mb_substr') ? mb_substr($s, 0, $max, 'UTF-8') : substr($s, 0, $max);
}

function texto($v, int $max): string
{
    if (!is_string($v)) return '';
    $v = preg_replace('/[^\S\n]+/u', ' ', $v);
    if ($v === null) return '';
    $v = preg_replace('/\n{3,}/', "\n\n", $v);
    return trim(cortar(trim((string) $v), $max));
}

/** Qué opciones se marcaron, como un número (un bit por opción). */
function mascara($elegidas, array $opciones): int
{
    if (!is_array($elegidas)) return 0;
    $m = 0;
    foreach ($elegidas as $e) {
        $i = array_search((string) $e, $opciones, true);
        if ($i !== false) $m |= 1 << $i;
    }
    return $m;
}

/** La carpeta de los datos: afuera de public_html; si el hosting no deja, una carpeta cerrada adentro. */
function carpeta(bool $prueba): array
{
    $sufijo = $prueba ? '/prueba' : '';
    $afuera = dirname(__DIR__, 2) . '/opiniones-san-benito';
    if ((is_dir($afuera) || @mkdir($afuera, 0700, true)) && is_writable($afuera)) {
        $dir = $afuera . $sufijo;
        if (is_dir($dir) || @mkdir($dir, 0700, true)) return [$dir, 'afuera'];
    }
    $adentro = dirname(__DIR__) . '/.opiniones-san-benito';
    if (!is_dir($adentro)) @mkdir($adentro, 0700, true);
    if (!is_file("$adentro/.htaccess")) @file_put_contents("$adentro/.htaccess", "Require all denied\nDeny from all\n");
    $dir = $adentro . $sufijo;
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    if (!is_dir($dir) || !is_writable($dir)) responder(['error' => 'No pudimos guardar la opinión'], 500);
    return [$dir, 'adentro'];
}

function leerJson(string $archivo, $vacio)
{
    if (!is_file($archivo)) return $vacio;
    $d = json_decode((string) @file_get_contents($archivo), true);
    return is_array($d) ? $d : $vacio;
}

/** Escribe de una vez (archivo temporal y cambio de nombre): quien lee nunca ve un archivo a medias. */
function escribirJson(string $archivo, $datos): void
{
    $tmp = $archivo . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($tmp, json_encode($datos, JSON_UNESCAPED_UNICODE)) === false || !@rename($tmp, $archivo)) {
        @unlink($tmp);
        throw new RuntimeException('No se pudo escribir ' . basename($archivo));
    }
}

function cuentasVacias(): array
{
    return [
        'estrellas' => [0, 0, 0, 0, 0],
        'mejor' => array_fill(0, count(LO_MEJOR), 0),
        'mejorar' => array_fill(0, count(A_MEJORAR), 0),
        'suma' => 0,
    ];
}

function resumen(array $c): array
{
    $total = array_sum($c['estrellas']);
    $lista = function (array $nombres, array $cuentas): array {
        $l = [];
        foreach ($nombres as $i => $nombre) {
            $n = (int) ($cuentas[$i] ?? 0);
            if ($n > 0) $l[] = ['nombre' => $nombre, 'cantidad' => $n, 'i' => $i];
        }
        usort($l, function ($x, $y) {
            return $y['cantidad'] <=> $x['cantidad'] ?: $x['i'] <=> $y['i'];
        });
        return array_map(function ($m) {
            return ['nombre' => $m['nombre'], 'cantidad' => $m['cantidad']];
        }, $l);
    };
    return [
        'total' => $total,
        'promedio' => $total ? round($c['suma'] / $total, 1) : 0,
        'estrellas' => array_map('intval', $c['estrellas']),
        'mejor' => $lista(LO_MEJOR, $c['mejor']),
        'mejorar' => $lista(A_MEJORAR, $c['mejorar']),
    ];
}

/** Una celda del CSV, sin que Excel la tome como fórmula. */
function celda(string $v): string
{
    if ($v !== '' && strpos("=+-@\t\r", $v[0]) !== false) $v = "'" . $v;
    return '"' . str_replace('"', '""', $v) . '"';
}

/** La conexión de quien manda (detrás del CDN de Hostinger, la última dirección que agregó el CDN). */
function ipCliente(): string
{
    foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_REAL_IP'] as $h) {
        $v = trim((string) ($_SERVER[$h] ?? ''));
        if ($v !== '' && filter_var($v, FILTER_VALIDATE_IP)) return $v;
    }
    $xff = array_values(array_filter(array_map('trim', explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')))));
    $ultima = $xff ? end($xff) : '';
    if ($ultima !== '' && filter_var($ultima, FILTER_VALIDATE_IP)) return $ultima;
    return (string) ($_SERVER['REMOTE_ADDR'] ?? 'sin-ip');
}

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($metodo === 'GET' || $metodo === 'HEAD') {
    [$dir] = carpeta(isset($_GET['prueba']));
    responder(resumen(leerJson("$dir/resumen.json", cuentasVacias()) + cuentasVacias()));
}

if ($metodo !== 'POST') responder(['error' => 'Método no permitido'], 405, ['Allow' => 'GET, POST']);

$crudo = (string) file_get_contents('php://input', false, null, 0, 12001);
if (strlen($crudo) > 12000) responder(['error' => 'La opinión es demasiado larga'], 413);
$datos = json_decode($crudo, true);
if (!is_array($datos)) responder(['error' => 'No se entendió la opinión'], 400);

$prueba = ($_SERVER['HTTP_X_PRUEBA'] ?? '') === '1';
[$dir, $lugar] = carpeta($prueba);

// El campo trampa lo llenan los robots: se les contesta que salió bien y no se guarda nada
if (texto($datos['bot-field'] ?? '', 200) !== '') {
    responder(['ok' => true, 'resumen' => resumen(leerJson("$dir/resumen.json", cuentasVacias()) + cuentasVacias())]);
}

$estrellas = (int) round((float) ($datos['estrellas'] ?? 0));
if ($estrellas < 1 || $estrellas > 5) responder(['error' => 'Faltan las estrellas'], 400);

try {
    // Una opinión por vez: dos que llegan juntas no se pisan
    $candado = fopen("$dir/.candado", 'c');
    if (!$candado || !flock($candado, LOCK_EX)) throw new RuntimeException('Sin candado');

    $sal = is_file("$dir/sal.txt") ? trim((string) file_get_contents("$dir/sal.txt")) : '';
    if ($sal === '') {
        $sal = bin2hex(random_bytes(24));
        if (@file_put_contents("$dir/sal.txt", $sal) === false) throw new RuntimeException('Sin sal');
    }
    $ip = ipCliente();
    $huella = substr(hash('sha256', "$sal:$ip"), 0, 32);
    $ahora = time();
    $limites = leerJson("$dir/limites.json", []);
    foreach ($limites as $h => $veces) {
        $limites[$h] = array_values(array_filter((array) $veces, function ($t) use ($ahora) {
            return $ahora - (int) $t < DIA;
        }));
        if (!$limites[$h]) unset($limites[$h]);
    }
    if (count($limites[$huella] ?? []) >= POR_DIA) {
        responder(['error' => 'Ya recibimos tus opiniones de hoy. ¡Gracias!'], 429);
    }
    $limites[$huella][] = $ahora;

    $mm = mascara($datos['lo_mejor'] ?? null, LO_MEJOR);
    $mr = mascara($datos['a_mejorar'] ?? null, A_MEJORAR);
    $elegidas = function (array $opciones, int $m): array {
        return array_values(array_filter($opciones, function ($i) use ($m) {
            return ($m & (1 << $i)) !== 0;
        }, ARRAY_FILTER_USE_KEY));
    };
    $sucursal = texto($datos['sucursal'] ?? '', 80);
    $fila = [
        gmdate('Y-m-d\TH:i:s\Z', $ahora),
        (string) $estrellas,
        $sucursal !== '' ? $sucursal : 'Sin especificar',
        implode(', ', $elegidas(LO_MEJOR, $mm)),
        implode(', ', $elegidas(A_MEJORAR, $mr)),
        texto($datos['opinion'] ?? '', 1500),
        texto($datos['cambios'] ?? '', 1500),
        texto($datos['nombre'] ?? '', 60),
    ];
    $csv = "$dir/opiniones.csv";
    $nuevo = !is_file($csv);
    $linea = ($nuevo ? "\xEF\xBB\xBF" . implode(',', array_map('celda', ['Fecha (UTC)', 'Estrellas', 'Sucursal', 'Lo mejor', 'Para mejorar', 'Qué opina', 'Qué cambiaría o agregaría', 'Nombre'])) . "\r\n" : '')
        . implode(',', array_map('celda', $fila)) . "\r\n";
    if (@file_put_contents($csv, $linea, FILE_APPEND) === false) throw new RuntimeException('Sin CSV');

    $c = leerJson("$dir/resumen.json", cuentasVacias()) + cuentasVacias();
    $c['estrellas'][$estrellas - 1] = (int) ($c['estrellas'][$estrellas - 1] ?? 0) + 1;
    $c['suma'] = (int) $c['suma'] + $estrellas;
    foreach (LO_MEJOR as $i => $_) if ($mm & (1 << $i)) $c['mejor'][$i] = (int) ($c['mejor'][$i] ?? 0) + 1;
    foreach (A_MEJORAR as $i => $_) if ($mr & (1 << $i)) $c['mejorar'][$i] = (int) ($c['mejorar'][$i] ?? 0) + 1;
    escribirJson("$dir/resumen.json", $c);
    escribirJson("$dir/limites.json", $limites);

    flock($candado, LOCK_UN);
    fclose($candado);

    $respuesta = ['ok' => true, 'resumen' => resumen($c)];
    // En la prueba: dónde quedó guardado y qué conexión vio (la de quien prueba), para revisar el tope
    if ($prueba) {
        $respuesta['prueba'] = [
            'lugar' => $lugar,
            'ip' => $ip,
            'remote_addr' => $_SERVER['REMOTE_ADDR'] ?? '',
            'x_forwarded_for' => $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '',
            'x_real_ip' => $_SERVER['HTTP_X_REAL_IP'] ?? '',
        ];
    }
    responder($respuesta, 201);
} catch (Throwable $e) {
    error_log('opiniones: ' . $e->getMessage());
    responder(['error' => 'No pudimos guardar la opinión'], 500);
}
