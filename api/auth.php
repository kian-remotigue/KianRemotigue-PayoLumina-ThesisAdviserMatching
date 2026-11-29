<?php
// POST ?action=login | GET ?action=me | POST ?action=logout
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';

$action = $_GET['action'] ?? '';
switch ($_SERVER['REQUEST_METHOD']) {
    case 'POST':
        if ($action === 'login') {
            $b = json_in();
            $s = $pdo->prepare('SELECT * FROM users WHERE username = ?');
            $s->execute([$b['username'] ?? '']);
            $u = $s->fetch();
            if (!$u || !password_verify($b['password'] ?? '', $u['password_hash']))
                json_out(['error' => 'Wrong username or password'], 401);
            $_SESSION['user'] = ['id' => (int)$u['id'], 'username' => $u['username'],
                                 'name' => $u['name'], 'role' => $u['role']];
            json_out($_SESSION['user']);
        }
        if ($action === 'logout') { session_destroy(); json_out(['ok' => 'Logged out']); }
        json_out(['error' => 'Unknown action'], 400);
    case 'GET':
        json_out(require_login());
    default:
        json_out(['error' => 'Method not allowed'], 405);
}
