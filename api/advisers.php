<?php
// GET list (anyone logged in) | PUT change max_groups (coordinator only, Rule 7)
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
require __DIR__ . '/_rules.php';

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        require_login();
        $rows = $pdo->query('SELECT a.id, a.name, a.field, a.max_groups,
                (SELECT COUNT(*) FROM assignments x WHERE x.adviser_id = a.id) AS current_groups
                FROM advisers a ORDER BY a.id')->fetchAll();
        foreach ($rows as &$r) $r['slots_left'] = $r['max_groups'] - $r['current_groups'];
        json_out($rows);
    case 'PUT':
        require_role('coordinator');                       // Rule 7
        $b = json_in();
        $id = (int)($b['id'] ?? 0);
        $max = (int)($b['max_groups'] ?? 0);
        if ($id < 1 || $max < 1) json_out(['error' => 'id and max_groups (>=1) are required'], 422);
        if ($max < adviser_load($pdo, $id))                // Rule 8
            json_out(['error' => 'Rule 8: limit cannot be lower than the groups the adviser already has'], 409);
        $pdo->prepare('UPDATE advisers SET max_groups = ? WHERE id = ?')->execute([$max, $id]);
        json_out(['ok' => 'Limit updated']);
    default:
        json_out(['error' => 'Method not allowed'], 405);
}
