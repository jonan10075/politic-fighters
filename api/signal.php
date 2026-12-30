<?php
// Politic Fighters · servidor de salas para el modo online (PHP 7.0 o superior, sin base de datos).
// Solo presenta a los dos navegadores: guarda la «oferta» del anfitrión y la «respuesta» del invitado.
// La pelea va directa entre ellos (WebRTC) y no pasa por aquí.
//
//   POST {"op":"create"}                            → {"code":"ABCD"}
//   POST {"op":"offer"|"answer","code":"ABCD","sdp"} → {"ok":true}
//   GET  ?code=ABCD                                 → {"offer":...,"answer":...}
//
// Las salas se guardan como archivos en api/salas/ (se crea sola) y caducan a los 30 minutos.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const TTL = 1800;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O
$dir = __DIR__ . '/salas';
if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
if (!is_dir($dir) || !is_writable($dir)) { out(['error' => 'storage'], 500); }

function out($obj, $status = 200) { http_response_code($status); echo json_encode($obj); exit; }
function room_path($dir, $code) { return $dir . '/' . $code . '.json'; }
function valid_code($c) { return is_string($c) && preg_match('/^[A-Z]{4}$/', $c); }

// Limpieza de salas caducadas (de vez en cuando)
if (mt_rand(1, 20) === 1) {
  foreach (glob($dir . '/*.json') ?: [] as $f) { if (time() - filemtime($f) > TTL) { @unlink($f); } }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $code = strtoupper($_GET['code'] ?? '');
  if (!valid_code($code)) { out(['error' => 'no-room'], 404); }
  $p = room_path($dir, $code);
  if (!is_file($p) || time() - filemtime($p) > TTL) { out(['error' => 'no-room'], 404); }
  $r = json_decode(file_get_contents($p), true) ?: [];
  out(['offer' => $r['offer'] ?? null, 'answer' => $r['answer'] ?? null]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { out(['error' => 'bad-method'], 405); }
$raw = file_get_contents('php://input', false, null, 0, 65536);
$req = json_decode($raw, true);
if (!is_array($req)) { out(['error' => 'bad-json'], 400); }
$op = $req['op'] ?? '';

if ($op === 'create') {
  for ($i = 0; $i < 50; $i++) {
    $code = '';
    for ($k = 0; $k < 4; $k++) { $code .= LETTERS[random_int(0, strlen(LETTERS) - 1)]; }
    $p = room_path($dir, $code);
    if (!is_file($p) || time() - filemtime($p) > TTL) {
      file_put_contents($p, json_encode(['offer' => null, 'answer' => null]), LOCK_EX);
      out(['code' => $code]);
    }
  }
  out(['error' => 'full'], 503);
}

if ($op === 'offer' || $op === 'answer') {
  $code = strtoupper($req['code'] ?? '');
  $sdp = $req['sdp'] ?? null;
  if (!valid_code($code) || !is_string($sdp) || strlen($sdp) > 60000) { out(['error' => 'bad-op'], 400); }
  $p = room_path($dir, $code);
  if (!is_file($p)) { out(['error' => 'no-room'], 404); }
  $fh = fopen($p, 'c+');
  flock($fh, LOCK_EX);
  $r = json_decode(stream_get_contents($fh), true) ?: ['offer' => null, 'answer' => null];
  $r[$op] = $sdp;
  ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode($r)); fflush($fh);
  flock($fh, LOCK_UN); fclose($fh);
  out(['ok' => true]);
}

out(['error' => 'bad-op'], 400);
