<?php
// GET list of student groups and whether each one already has an adviser (coordinator only)
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';

require_role('coordinator');                                       // Rule 7
if ($_SERVER['REQUEST_METHOD'] !== 'GET') json_out(['error' => 'Method not allowed'], 405);

json_out($pdo->query("SELECT u.id, u.name,
        (SELECT COUNT(*) FROM assignments s WHERE s.group_id = u.id) AS assigned
        FROM users u WHERE u.role = 'group' ORDER BY u.id")->fetchAll());