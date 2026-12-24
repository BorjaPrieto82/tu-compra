<?php
/**
 * Proxy para el dataset público EasyCompra-datos (precios de supermercados
 * españoles), que se actualiza a diario. Descarga los JSON de cada cadena,
 * arma un índice compacto con solo los campos que usa la web y lo cachea en
 * disco. Así la web no descarga ~9 MB ni depende de GitHub en cada visita.
 *
 *   api.php?datos=1  -> índice compacto de todas las cadenas
 */

if (!ob_start('ob_gzhandler')) ob_start();
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

$BASE = 'https://raw.githubusercontent.com/elopositor/EasyCompra-datos/main/';
$SUPERS = array('mercadona', 'carrefour', 'dia', 'lidl', 'alimerka');
$CAMPOS = array('name', 'brand', 'unit_price', 'reference_price', 'reference_format', 'photo_url', 'id');
$TTL = 21600; // 6 h: el dataset se actualiza una vez al día

if (!isset($_GET['datos'])) {
    http_response_code(400);
    echo '{"error":"parametros"}';
    exit;
}

header('Cache-Control: public, max-age=' . $TTL);

$cache = sys_get_temp_dir() . '/tucompra_indice.json';
if (is_file($cache) && (time() - filemtime($cache) < $TTL)) {
    echo file_get_contents($cache);
    exit;
}

function pedir($url) {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, array(
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 25,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_USERAGENT => 'tu-compra/1.0 (borja-prieto.com)',
            CURLOPT_ENCODING => '',
        ));
        $out = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($out !== false && $code >= 200 && $code < 300) ? $out : false;
    }
    return @file_get_contents($url);
}

$indexRaw = pedir($BASE . 'index.json');
$index = $indexRaw ? json_decode($indexRaw, true) : null;
$actualizado = isset($index['updated_at']) ? $index['updated_at'] : null;
$frescura = array();
foreach ($SUPERS as $s) {
    if (isset($index['supermarkets'][$s]['fresh'])) {
        $frescura[$s] = (bool) $index['supermarkets'][$s]['fresh'];
    }
}

$productos = array();
foreach ($SUPERS as $s) {
    $raw = pedir($BASE . $s . '.json');
    if ($raw === false) continue;
    $arr = json_decode($raw, true);
    $raw = null;
    if (!is_array($arr)) continue;
    $items = isset($arr[0]) ? $arr : (isset($arr['products']) ? $arr['products'] : (isset($arr['items']) ? $arr['items'] : array()));
    $arr = null;
    foreach ($items as $p) {
        if (empty($p['unit_price'])) continue;
        $out = array('s' => $s);
        foreach ($CAMPOS as $c) {
            if (isset($p[$c]) && $p[$c] !== '') $out[$c] = $p[$c];
        }
        $productos[] = $out;
    }
    $items = null;
}

if (count($productos) === 0) {
    // No pudimos armar nada nuevo: si hay caché viejo, mejor servirlo.
    if (is_file($cache)) { echo file_get_contents($cache); exit; }
    http_response_code(502);
    echo '{"error":"upstream"}';
    exit;
}

$salida = json_encode(
    array('actualizado' => $actualizado, 'frescura' => $frescura, 'productos' => $productos),
    JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
);
@file_put_contents($cache, $salida);
echo $salida;
