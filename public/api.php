<?php
/**
 * Proxy de datos para Tu Compra.
 *
 *   api.php?datos=1    -> índice compacto de precios (dataset EasyCompra-datos,
 *                         5 cadenas, actualizado a diario).
 *   api.php?tiendas=1  -> ubicaciones de las tiendas físicas de las 5 cadenas
 *                         en España (OpenStreetMap vía Overpass), cambian poco.
 *
 * Descarga de las fuentes, reduce a los campos que usa la web y cachea en disco,
 * para no bajar megas en cada visita ni depender de que las fuentes estén libres.
 */

if (!ob_start('ob_gzhandler')) ob_start();
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

function pedir($url, $post = null) {
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        $opt = array(
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 120,
            CURLOPT_CONNECTTIMEOUT => 20,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_USERAGENT => 'tu-compra/1.0 (borja-prieto.com)',
            CURLOPT_ENCODING => '',
        );
        if ($post !== null) {
            $opt[CURLOPT_POST] = true;
            $opt[CURLOPT_POSTFIELDS] = $post;
        }
        curl_setopt_array($ch, $opt);
        $out = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($out !== false && $code >= 200 && $code < 300) ? $out : false;
    }
    return @file_get_contents($url);
}

// ---------------------------------------------------------------- PRECIOS
function servir_precios() {
    $BASE = 'https://raw.githubusercontent.com/elopositor/EasyCompra-datos/main/';
    $SUPERS = array('mercadona', 'carrefour', 'dia', 'lidl', 'alimerka');
    $CAMPOS = array('name', 'brand', 'unit_price', 'reference_price', 'reference_format', 'photo_url', 'id');
    $TTL = 21600; // 6 h

    header('Cache-Control: public, max-age=' . $TTL);
    $cache = sys_get_temp_dir() . '/tucompra_indice.json';
    if (is_file($cache) && (time() - filemtime($cache) < $TTL)) {
        echo file_get_contents($cache);
        return;
    }

    $indexRaw = pedir($BASE . 'index.json');
    $index = $indexRaw ? json_decode($indexRaw, true) : null;
    $actualizado = isset($index['updated_at']) ? $index['updated_at'] : null;
    $frescura = array();
    foreach ($SUPERS as $s) {
        if (isset($index['supermarkets'][$s]['fresh'])) $frescura[$s] = (bool) $index['supermarkets'][$s]['fresh'];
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
        if (is_file($cache)) { echo file_get_contents($cache); return; }
        http_response_code(502);
        echo '{"error":"upstream"}';
        return;
    }

    $salida = json_encode(array('actualizado' => $actualizado, 'frescura' => $frescura, 'productos' => $productos), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    @file_put_contents($cache, $salida);
    echo $salida;
}

// ---------------------------------------------------------------- TIENDAS
function super_de_marca($txt) {
    $b = mb_strtolower($txt, 'UTF-8');
    $b = strtr($b, array('á'=>'a','é'=>'e','í'=>'i','ó'=>'o','ú'=>'u','à'=>'a','ü'=>'u'));
    if (strpos($b, 'mercadona') !== false) return 'mercadona';
    if (strpos($b, 'carrefour') !== false) return 'carrefour';
    if (strpos($b, 'lidl') !== false) return 'lidl';
    if (strpos($b, 'alimerka') !== false) return 'alimerka';
    if (strpos($b, 'consum') !== false || strpos($b, 'charter') !== false) return 'consum';
    if (strpos($b, 'caprabo') !== false) return 'caprabo';
    if (strpos($b, 'eroski') !== false || strpos($b, 'vegalsa') !== false) return 'eroski';
    if (strpos($b, 'bonarea') !== false || strpos($b, 'bon area') !== false) return 'bonarea';
    if (strpos($b, 'gadis') !== false || strpos($b, 'claudio') !== false) return 'gadis';
    if (preg_match('/\bdia\b/', $b)) return 'dia';
    return null;
}

function servir_tiendas() {
    $TTL = 2592000; // 30 días: las tiendas cambian poco
    header('Cache-Control: public, max-age=' . $TTL);
    $cache = sys_get_temp_dir() . '/tucompra_tiendas.json';
    if (is_file($cache) && (time() - filemtime($cache) < $TTL)) {
        echo file_get_contents($cache);
        return;
    }

    $query = '[out:json][timeout:120];'
        . 'area["ISO3166-1"="ES"][admin_level=2]->.es;'
        . 'nwr["shop"="supermarket"]["brand"~"mercadona|carrefour|lidl|alimerka|dia|día|consum|charter|eroski|vegalsa|caprabo|bon.{0,2}rea|gadis|claudio",i](area.es);'
        . 'out tags center;';
    $endpoints = array(
        'https://overpass-api.de/api/interpreter',
        'https://overpass.kumi.systems/api/interpreter',
        'https://overpass.private.coffee/api/interpreter',
    );
    $raw = false;
    foreach ($endpoints as $ep) {
        $raw = pedir($ep, 'data=' . urlencode($query));
        if ($raw !== false && isset($raw[0]) && $raw[0] === '{') break;
        $raw = false;
    }
    if ($raw === false) {
        if (is_file($cache)) { echo file_get_contents($cache); return; }
        http_response_code(502);
        echo '{"error":"overpass"}';
        return;
    }

    $data = json_decode($raw, true);
    $raw = null;
    $elements = isset($data['elements']) ? $data['elements'] : array();
    $data = null;
    $tiendas = array();
    foreach ($elements as $e) {
        $tags = isset($e['tags']) ? $e['tags'] : array();
        $marca = isset($tags['brand']) ? $tags['brand'] : (isset($tags['name']) ? $tags['name'] : '');
        $s = super_de_marca($marca);
        if (!$s) continue;
        $lat = isset($e['lat']) ? $e['lat'] : (isset($e['center']['lat']) ? $e['center']['lat'] : null);
        $lon = isset($e['lon']) ? $e['lon'] : (isset($e['center']['lon']) ? $e['center']['lon'] : null);
        if ($lat === null || $lon === null) continue;
        $t = array('s' => $s, 'lat' => round($lat, 5), 'lon' => round($lon, 5));
        if (isset($tags['name'])) $t['n'] = $tags['name'];
        $tiendas[] = $t;
    }
    $elements = null;

    if (count($tiendas) === 0) {
        if (is_file($cache)) { echo file_get_contents($cache); return; }
        http_response_code(502);
        echo '{"error":"overpass-vacio"}';
        return;
    }

    $salida = json_encode(array('tiendas' => $tiendas), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    @file_put_contents($cache, $salida);
    echo $salida;
}

// ---------------------------------------------------------------- ROUTER
if (isset($_GET['tiendas'])) {
    servir_tiendas();
} elseif (isset($_GET['datos'])) {
    servir_precios();
} else {
    http_response_code(400);
    echo '{"error":"parametros"}';
}
