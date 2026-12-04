<?php
// Helper: database + JSON helpers. Never called directly.
// The database settings now come from the SAME places as db.php:
//   1. ../../config.php   -> created for you on the server (staging and production)
//   2. config.local.php   -> your laptop (optional)
//   3. XAMPP defaults     -> used only if neither file exists (local database payolumina_kian)
session_start();
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: http://localhost:5173'); // React (Vite) on your laptop
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

function json_out($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}
function json_in() {
    $d = json_decode(file_get_contents('php://input'), true);
    return is_array($d) ? $d : [];
}

function load_config(): array {
    $server = __DIR__ . '/../../config.php';
    if (is_file($server)) return require $server;
    $local = __DIR__ . '/config.local.php';
    if (is_file($local)) return require $local;
    return ['db_host' => 'localhost', 'db_name' => 'payolumina_kian', 'db_user' => 'root', 'db_pass' => ''];
}

try {
    $c = load_config();
    $pdo = new PDO(
        "mysql:host={$c['db_host']};dbname={$c['db_name']};charset=utf8mb4",
        $c['db_user'], $c['db_pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
    );
} catch (Exception $e) {
    error_log('DB connection failed: ' . $e->getMessage()); // details go to the server log, not the browser
    json_out(['error' => 'Database connection failed'], 500);
}