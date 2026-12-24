<?php
/*
 * Pedidos de la tienda pública en Hostinger (sanbenitomza.com). Lo arma vista-previa/construir.mjs
 * en api/pedidos.php, con el catálogo y los datos del negocio adentro; el .htaccess manda acá:
 *
 *  POST /api/pedidos  (JSON)        → la página guarda el pedido que el cliente mandó por WhatsApp,
 *                                     con el mismo número que va en el mensaje. Responde { ok, numero }.
 *  POST /api/mcp/<llave>  (JSON-RPC) → el conector «Pedidos San Benito» (MCP) que AGL usa desde
 *                                     claude.ai para ver los pedidos y cambiarles el estado.
 *
 * Los precios y totales se calculan acá con el catálogo de la página (nunca los que manda el
 * navegador), igual que armarLineas() en src/lib/armar-pedido.ts.
 *
 * Dónde queda todo: en la carpeta «pedidos-san-benito», AFUERA de public_html (un nivel arriba),
 * para que nadie la pueda abrir desde internet y para que publicar la página no la borre.
 *   pedidos.json   los pedidos (con los datos del cliente: nunca se devuelven sin la llave)
 *   limites.json   cuántos pedidos mandó cada conexión (una huella, nunca la IP)
 *   sal.txt        la sal secreta de esa huella
 *
 * La llave del conector no está en el código: solo su huella SHA-256 (es una llave larga al azar,
 * así que la huella no sirve para adivinarla). Con el encabezado «x-prueba: 1» usa otra carpeta.
 */
declare(strict_types=1);

const POR_RATO = 20;       // pedidos por conexión cada 10 minutos (holgado: en el celu muchos clientes salen por la misma IP de la compañía)
const RATO = 600;
const POR_DIA = 150;       // y por día
const DIA = 86400;
const MAXIMO_GUARDADOS = 3000;
const HUELLA_MCP = '__HUELLA_MCP__';
const VERSIONES_MCP = ['2025-06-18', '2025-03-26', '2024-11-05'];

/** Catálogo (id → nombre, presentación, precio, promos, colores) y datos del negocio, del armado. */
function datosTienda(): array
{
    static $d = null;
    if ($d === null) {
        $d = json_decode((string) base64_decode('__DATOS_TIENDA__'), true);
        if (!is_array($d)) $d = ['productos' => [], 'negocio' => []];
    }
    return $d;
}

function responder($cuerpo, int $estado = 200, array $extra = []): void
{
    http_response_code($estado);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex');
    foreach ($extra as $k => $v) header("$k: $v");
    echo json_encode($cuerpo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function cortar(string $s, int $max): string
{
    return function_exists('mb_substr') ? mb_substr($s, 0, $max, 'UTF-8') : substr($s, 0, $max);
}

function largo(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

/** Texto de afuera: sin espacios de más y con largo máximo. */
function texto($v, int $max): string
{
    if (!is_string($v) && !is_int($v)) return '';
    $v = preg_replace('/\s+/u', ' ', trim((string) $v));
    return $v === null ? '' : cortar($v, $max);
}

/** La carpeta de los datos: afuera de public_html; si el hosting no deja, una carpeta cerrada adentro. */
function carpeta(bool $prueba): string
{
    $sufijo = $prueba ? '/prueba' : '';
    $afuera = dirname(__DIR__, 2) . '/pedidos-san-benito';
    if ((is_dir($afuera) || @mkdir($afuera, 0700, true)) && is_writable($afuera)) {
        $dir = $afuera . $sufijo;
        if (is_dir($dir) || @mkdir($dir, 0700, true)) return $dir;
    }
    $adentro = dirname(__DIR__) . '/.pedidos-san-benito';
    if (!is_dir($adentro)) @mkdir($adentro, 0700, true);
    if (!is_file("$adentro/.htaccess")) @file_put_contents("$adentro/.htaccess", "Require all denied\nDeny from all\n");
    $dir = $adentro . $sufijo;
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    if (!is_dir($dir) || !is_writable($dir)) responder(['error' => 'No pudimos guardar el pedido'], 500);
    return $dir;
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
    if (@file_put_contents($tmp, json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) === false || !@rename($tmp, $archivo)) {
        @unlink($tmp);
        throw new RuntimeException('No se pudo escribir ' . basename($archivo));
    }
}

/** Un cambio por vez: dos pedidos que llegan juntos no se pisan. */
function conCandado(string $dir, callable $hacer)
{
    $candado = fopen("$dir/.candado", 'c');
    if (!$candado || !flock($candado, LOCK_EX)) throw new RuntimeException('Sin candado');
    try {
        return $hacer();
    } finally {
        flock($candado, LOCK_UN);
        fclose($candado);
    }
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

function ahoraIso(): string
{
    return gmdate('Y-m-d\TH:i:s') . '.000Z';
}

/* ---------- Armar el pedido (lo mismo que armarLineas, pagoDelPedido y entregaDelPedido) ---------- */

/** Lo que cuesta llevar `cantidad`, con las promos por cantidad (igual que precioPara en formato.ts). */
function precioPara(array $p, int $cantidad): float
{
    $resto = $cantidad;
    $total = 0.0;
    $promos = $p['promos'] ?? [];
    usort($promos, function ($a, $b) {
        return $b[0] <=> $a[0];
    });
    foreach ($promos as $promo) {
        [$cant, $precio] = [(int) $promo[0], (float) $promo[1]];
        if ($cant < 1 || $precio >= $p['precio'] * $cant) continue;
        $veces = intdiv($resto, $cant);
        $total += $veces * $precio;
        $resto -= $veces * $cant;
    }
    return $total + $resto * $p['precio'];
}

const NOMBRE = '/^[\p{L}][\p{L}\' .-]{0,39}$/u';

/** Los datos del cliente revisados como en src/lib/clientes.ts. Devuelve [cliente, error]. */
function clienteValido($c): array
{
    if (!is_array($c)) return [null, 'Faltan tus datos'];
    $cliente = [
        'nombre' => texto($c['nombre'] ?? '', 60),
        'apellido' => texto($c['apellido'] ?? '', 60),
        'dni' => preg_replace('/\D/', '', texto($c['dni'] ?? '', 20)) ?? '',
        'telefono' => texto($c['telefono'] ?? '', 30),
        'domicilio' => texto($c['domicilio'] ?? '', 90),
        'localidad' => texto($c['localidad'] ?? '', 60),
    ];
    if (!preg_match(NOMBRE, $cliente['nombre'])) return [null, 'Revisá tu nombre'];
    if (!preg_match(NOMBRE, $cliente['apellido'])) return [null, 'Revisá tu apellido'];
    if (strlen($cliente['dni']) < 7 || strlen($cliente['dni']) > 8) return [null, 'Revisá el DNI'];
    $tel = preg_replace('/\D/', '', $cliente['telefono']) ?? '';
    if (strlen($tel) < 10 || strlen($tel) > 13) return [null, 'Revisá el celular'];
    if (largo($cliente['domicilio']) < 5 || !preg_match('/\p{L}/u', $cliente['domicilio'])) return [null, 'Revisá el domicilio'];
    if (largo($cliente['localidad']) < 3 || !preg_match('/\p{L}/u', $cliente['localidad'])) return [null, 'Revisá la localidad'];
    return [$cliente, ''];
}

/** Las líneas con los precios de la tienda. Devuelve [lineas, error]. */
function armarLineas($items): array
{
    if (!is_array($items) || !$items) return [null, 'El ticket está vacío'];
    if (count($items) > 80) return [null, 'El pedido tiene demasiados productos'];
    $productos = datosTienda()['productos'] ?? [];
    $lineas = [];
    foreach ($items as $item) {
        if (!is_array($item)) return [null, 'Revisá el ticket'];
        $id = texto($item['id'] ?? '', 80);
        $p = $productos[$id] ?? null;
        $cantidad = (int) round((float) ($item['cantidad'] ?? 0));
        if (!is_array($p)) return [null, 'Un producto del ticket ya no está disponible'];
        if ($cantidad < 1 || $cantidad > 99) return [null, 'Revisá las cantidades del ticket'];
        $color = '';
        if (!empty($p['colores'])) {
            $pedido = texto($item['color'] ?? '', 60);
            if (!in_array($pedido, $p['colores'], true)) return [null, 'Falta elegir un color'];
            $color = $pedido;
        }
        $subtotal = precioPara($p, $cantidad);
        $lineas[] = [
            'id' => $id,
            'nombre' => $p['nombre'],
            'presentacion' => implode(' · ', array_values(array_filter([$p['presentacion'] ?? '', $color !== '' ? "color $color" : '']))),
            'cantidad' => $cantidad,
            'precioUnitario' => $p['precio'],
            'subtotal' => $subtotal,
            'ahorro' => $p['precio'] * $cantidad - $subtotal,
        ];
    }
    return [$lineas, ''];
}

function pagoDelPedido($pago): array
{
    $negocio = datosTienda()['negocio'] ?? [];
    if (!is_string($pago) || !in_array($pago, $negocio['pagos'] ?? [], true)) return [];
    $cotizacion = (float) ($negocio['cotizacionUsd'] ?? 0);
    return $pago === 'usd' && $cotizacion > 0 ? ['pago' => $pago, 'cotizacionUsd' => $cotizacion] : ['pago' => $pago];
}

function entregaDelPedido($e): ?array
{
    if (!is_array($e)) return null;
    $negocio = datosTienda()['negocio'] ?? [];
    if (($e['tipo'] ?? '') === 'retiro') {
        $s = texto($e['sucursal'] ?? '', 80);
        return in_array($s, $negocio['sucursales'] ?? [], true) ? ['tipo' => 'retiro', 'sucursal' => $s] : null;
    }
    if (($e['tipo'] ?? '') === 'domicilio' && !empty($negocio['envioDomicilio'])) {
        return ['tipo' => 'domicilio', 'costo' => max(0, (int) round((float) ($negocio['costoEnvio'] ?? 0)))];
    }
    return null;
}

/** El número del mensaje de WhatsApp ("261220-153847"); si no vino uno válido, uno nuevo con la hora de Mendoza. */
function numeroDelPedido($n): string
{
    $n = is_string($n) ? trim($n) : '';
    if (preg_match('/^\d{6}-\d{4}(\d{2})?$/', $n)) return $n;
    $hora = new DateTime('now', new DateTimeZone('America/Argentina/Mendoza'));
    return $hora->format('ymd-Hi') . random_int(10, 99);
}

/* ---------- La página guarda un pedido ---------- */

function guardarPedido(array $datos, string $dir): array
{
    // El campo trampa lo llenan los robots: se les contesta que salió bien y no se guarda nada
    if (texto($datos['bot-field'] ?? '', 200) !== '') return ['ok' => true];

    [$cliente, $error] = clienteValido($datos['cliente'] ?? null);
    if (!$cliente) responder(['error' => $error], 400);
    [$lineas, $error] = armarLineas($datos['items'] ?? null);
    if (!$lineas) responder(['error' => $error], 400);
    $entrega = entregaDelPedido($datos['entrega'] ?? null);
    $pago = pagoDelPedido($datos['pago'] ?? null);
    $numero = numeroDelPedido($datos['numero'] ?? null);

    return conCandado($dir, function () use ($dir, $cliente, $lineas, $entrega, $pago, $numero) {
        // Tope por conexión, con una huella (nunca se guarda la IP)
        $sal = is_file("$dir/sal.txt") ? trim((string) file_get_contents("$dir/sal.txt")) : '';
        if ($sal === '') {
            $sal = bin2hex(random_bytes(24));
            if (@file_put_contents("$dir/sal.txt", $sal) === false) throw new RuntimeException('Sin sal');
        }
        $huella = substr(hash('sha256', $sal . ':' . ipCliente()), 0, 32);
        $ahora = time();
        $limites = leerJson("$dir/limites.json", []);
        foreach ($limites as $h => $veces) {
            $limites[$h] = array_values(array_filter((array) $veces, function ($t) use ($ahora) {
                return $ahora - (int) $t < DIA;
            }));
            if (!$limites[$h]) unset($limites[$h]);
        }
        $mias = $limites[$huella] ?? [];
        $recientes = array_filter($mias, function ($t) use ($ahora) {
            return $ahora - (int) $t < RATO;
        });
        if (count($recientes) >= POR_RATO || count($mias) >= POR_DIA) {
            responder(['error' => 'Mandaste varios pedidos seguidos. Esperá unos minutos'], 429, ['Retry-After' => '600']);
        }

        $guardados = leerJson("$dir/pedidos.json", ['lista' => []]);
        $lista = is_array($guardados['lista'] ?? null) ? $guardados['lista'] : [];
        // El mismo pedido otra vez (se tocó dos veces WhatsApp): ya está guardado
        $base = $numero;
        for ($i = 0; isset($lista[$numero]); $i++) {
            if (($lista[$numero]['cliente']['dni'] ?? '') === $cliente['dni'] && ($lista[$numero]['lineas'] ?? null) == $lineas) {
                return ['ok' => true, 'numero' => $numero];
            }
            $numero = $base . chr(98 + $i); // otro cliente con el mismo número: 261220-1538b
            if ($i > 20) responder(['error' => 'No se pudo guardar el pedido'], 500);
        }

        $envio = ($entrega['tipo'] ?? '') === 'domicilio' ? $entrega['costo'] : 0;
        $pedido = $pago + ($entrega ? ['entrega' => $entrega] : []) + [
            'numero' => $numero,
            'creado' => ahoraIso(),
            'estado' => 'pendiente',
            'listoEn' => null,
            'entregadoEn' => null,
            'cliente' => $cliente,
            'lineas' => $lineas,
            'total' => array_sum(array_column($lineas, 'subtotal')) + $envio,
            'ahorro' => array_sum(array_column($lineas, 'ahorro')),
            'origen' => 'web',
        ];
        $lista[$numero] = $pedido;
        // Solo los más nuevos
        if (count($lista) > MAXIMO_GUARDADOS) {
            uasort($lista, function ($a, $b) {
                return strcmp((string) ($b['creado'] ?? ''), (string) ($a['creado'] ?? ''));
            });
            $lista = array_slice($lista, 0, MAXIMO_GUARDADOS, true);
        }
        escribirJson("$dir/pedidos.json", ['lista' => $lista]);
        $limites[$huella] = array_merge($mias, [$ahora]);
        escribirJson("$dir/limites.json", $limites);
        return ['ok' => true, 'numero' => $numero];
    });
}

/* ---------- El conector de AGL (MCP) ---------- */

function herramientas(): array
{
    $estado = ['type' => 'string', 'enum' => ['pendiente', 'listo', 'entregado']];
    return [
        [
            'name' => 'ver_pedidos',
            'title' => 'Ver pedidos de sanbenitomza.com',
            'description' => 'Los pedidos que los clientes mandaron desde sanbenitomza.com, del más nuevo al más viejo, con sus productos, total, entrega, pago y datos del cliente.',
            'inputSchema' => [
                'type' => 'object',
                'properties' => ['limite' => ['type' => 'integer', 'minimum' => 1, 'maximum' => 600, 'description' => 'Cuántos pedidos traer (300 si no se dice)']],
                'additionalProperties' => false,
            ],
            'annotations' => ['title' => 'Ver pedidos', 'readOnlyHint' => true, 'openWorldHint' => false],
        ],
        [
            'name' => 'cambiar_estado_pedido',
            'title' => 'Cambiar el estado de un pedido',
            'description' => 'Marca un pedido de sanbenitomza.com como pendiente, listo o entregado.',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'numero' => ['type' => 'string', 'description' => 'Número del pedido, por ejemplo 261220-153847'],
                    'estado' => $estado,
                ],
                'required' => ['numero', 'estado'],
                'additionalProperties' => false,
            ],
            'annotations' => ['title' => 'Cambiar estado', 'readOnlyHint' => false, 'destructiveHint' => false, 'idempotentHint' => true, 'openWorldHint' => false],
        ],
    ];
}

function resultado(array $datos, bool $error = false): array
{
    $texto = json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    return ['content' => [['type' => 'text', 'text' => $texto]], 'structuredContent' => $datos, 'isError' => $error];
}

function usarHerramienta(string $nombre, array $args, string $dir): array
{
    if ($nombre === 'ver_pedidos') {
        $limite = max(1, min(600, (int) ($args['limite'] ?? 300)));
        $lista = array_values(leerJson("$dir/pedidos.json", ['lista' => []])['lista'] ?? []);
        usort($lista, function ($a, $b) {
            return strcmp((string) ($b['creado'] ?? ''), (string) ($a['creado'] ?? ''));
        });
        return resultado(['pedidos' => array_slice($lista, 0, $limite), 'total' => count($lista), 'leido' => ahoraIso()]);
    }
    if ($nombre === 'cambiar_estado_pedido') {
        $numero = texto($args['numero'] ?? '', 40);
        $estado = (string) ($args['estado'] ?? '');
        if (!in_array($estado, ['pendiente', 'listo', 'entregado'], true)) return resultado(['error' => 'Estado no válido'], true);
        return conCandado($dir, function () use ($dir, $numero, $estado) {
            $guardados = leerJson("$dir/pedidos.json", ['lista' => []]);
            if (!isset($guardados['lista'][$numero])) return resultado(['error' => "No existe el pedido N.º $numero"], true);
            $p = $guardados['lista'][$numero];
            $p['estado'] = $estado;
            if ($estado === 'listo') $p['listoEn'] = ahoraIso();
            if ($estado === 'entregado') $p['entregadoEn'] = ahoraIso();
            if ($estado === 'pendiente') {
                $p['listoEn'] = null;
                $p['entregadoEn'] = null;
            }
            $guardados['lista'][$numero] = $p;
            escribirJson("$dir/pedidos.json", $guardados);
            return resultado(['pedido' => $p]);
        });
    }
    return resultado(['error' => "No existe la herramienta $nombre"], true);
}

/** Un mensaje JSON-RPC. Devuelve la respuesta, o null si era un aviso (sin id). */
function atender($m, string $dir): ?array
{
    // Respuestas del cliente a pedidos del servidor: este servidor no pide nada, se ignoran
    if (is_array($m) && !isset($m['method']) && (array_key_exists('result', $m) || array_key_exists('error', $m))) return null;
    if (!is_array($m) || ($m['jsonrpc'] ?? '') !== '2.0' || !is_string($m['method'] ?? null)) {
        return ['jsonrpc' => '2.0', 'id' => is_array($m) ? ($m['id'] ?? null) : null, 'error' => ['code' => -32600, 'message' => 'Pedido JSON-RPC no válido']];
    }
    if (!array_key_exists('id', $m)) return null;
    $id = $m['id'];
    $params = is_array($m['params'] ?? null) ? $m['params'] : [];
    $ok = function ($r) use ($id) {
        return ['jsonrpc' => '2.0', 'id' => $id, 'result' => $r];
    };
    switch ($m['method']) {
        case 'initialize':
            $pedida = (string) ($params['protocolVersion'] ?? '');
            return $ok([
                'protocolVersion' => in_array($pedida, VERSIONES_MCP, true) ? $pedida : VERSIONES_MCP[0],
                'capabilities' => ['tools' => ['listChanged' => false]],
                'serverInfo' => ['name' => 'pedidos-san-benito', 'title' => 'Pedidos San Benito', 'version' => '1.0.0'],
                'instructions' => 'Pedidos que los clientes mandan desde sanbenitomza.com (la tienda San Benito). ver_pedidos los lista; cambiar_estado_pedido los marca como listos o entregados.',
            ]);
        case 'ping':
            return $ok(new stdClass());
        case 'tools/list':
            return $ok(['tools' => herramientas()]);
        case 'tools/call':
            $args = is_array($params['arguments'] ?? null) ? $params['arguments'] : [];
            return $ok(usarHerramienta((string) ($params['name'] ?? ''), $args, $dir));
        case 'resources/list':
            return $ok(['resources' => []]);
        case 'resources/templates/list':
            return $ok(['resourceTemplates' => []]);
        case 'prompts/list':
            return $ok(['prompts' => []]);
        default:
            return ['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => -32601, 'message' => 'Método desconocido']];
    }
}

function conector(string $llave, string $metodo): void
{
    // Sin la llave correcta, como si no existiera
    if (strlen(HUELLA_MCP) !== 64 || !hash_equals(HUELLA_MCP, hash('sha256', $llave))) responder(['error' => 'No existe'], 404);
    if ($metodo !== 'POST') responder(['error' => 'Método no permitido'], 405, ['Allow' => 'POST']);
    $crudo = (string) file_get_contents('php://input', false, null, 0, 200001);
    $datos = json_decode($crudo, true);
    if (!is_array($datos)) responder(['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32700, 'message' => 'JSON no válido']], 400);
    $dir = carpeta(($_SERVER['HTTP_X_PRUEBA'] ?? '') === '1');
    try {
        $lote = array_keys($datos) === range(0, count($datos) - 1) && $datos !== [];
        $respuestas = [];
        foreach ($lote ? $datos : [$datos] as $m) {
            $r = atender($m, $dir);
            if ($r !== null) $respuestas[] = $r;
        }
    } catch (Throwable $e) {
        responder(['jsonrpc' => '2.0', 'id' => null, 'error' => ['code' => -32603, 'message' => 'No se pudieron leer los pedidos']], 500);
    }
    if (!$respuestas) {
        http_response_code(202);
        header('Cache-Control: no-store');
        exit;
    }
    responder($lote ? $respuestas : $respuestas[0]);
}

/* ---------- Entrada ---------- */

$metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if (isset($_GET['mcp'])) conector((string) $_GET['mcp'], $metodo);

if ($metodo !== 'POST') responder(['error' => 'Método no permitido'], 405, ['Allow' => 'POST']);
$crudo = (string) file_get_contents('php://input', false, null, 0, 40001);
if (strlen($crudo) > 40000) responder(['error' => 'El pedido es demasiado largo'], 413);
$datos = json_decode($crudo, true);
if (!is_array($datos)) responder(['error' => 'No se entendió el pedido'], 400);
try {
    responder(guardarPedido($datos, carpeta(($_SERVER['HTTP_X_PRUEBA'] ?? '') === '1')));
} catch (Throwable $e) {
    responder(['error' => 'No pudimos guardar el pedido'], 500);
}
