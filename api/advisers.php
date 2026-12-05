<?php
// GET list (anyone logged in)
// POST create | PUT edit name, field or limit | DELETE remove  -> coordinator only (Rule 7)
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
require __DIR__ . '/_rules.php';

// Checks name, field and limit. Stops with a 422 error if something is wrong.
function check_adviser_fields($name, $field, $max) {
    if ($name === '' || mb_strlen($name) > 100) json_out(['error' => 'Name is required (max 100 characters)'], 422);
    if ($field === '' || mb_strlen($field) > 100) json_out(['error' => 'Field is required (max 100 characters)'], 422);
    if ($max < 1 || $max > 20) json_out(['error' => 'Seat limit must be from 1 to 20'], 422);
}

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        require_login();
        $rows = $pdo->query('SELECT a.id, a.name, a.field, a.max_groups,
                (SELECT COUNT(*) FROM assignments x WHERE x.adviser_id = a.id) AS current_groups
                FROM advisers a ORDER BY a.id')->fetchAll();
        foreach ($rows as &$r) $r['slots_left'] = $r['max_groups'] - $r['current_groups'];
        json_out($rows);

    case 'POST':    // body: { name, field, max_groups, username, password }
        require_role('coordinator');                                   // Rule 7
        $b = json_in();
        $name = trim((string)($b['name'] ?? ''));
        $field = trim((string)($b['field'] ?? ''));
        $max = (int)($b['max_groups'] ?? 0);
        $username = trim((string)($b['username'] ?? ''));
        $password = (string)($b['password'] ?? '');
        check_adviser_fields($name, $field, $max);
        if (!preg_match('/^[A-Za-z0-9_.-]{3,30}$/', $username))
            json_out(['error' => 'Username: 3 to 30 letters, numbers, dot, dash or underscore'], 422);
        if (strlen($password) < 6) json_out(['error' => 'Password must be at least 6 characters'], 422);
        $s = $pdo->prepare('SELECT id FROM users WHERE username = ?');
        $s->execute([$username]);
        if ($s->fetch()) json_out(['error' => 'That username is already taken'], 409);
        try {
            $pdo->beginTransaction();   // the login and the adviser are saved together or not at all
            $pdo->prepare("INSERT INTO users (username, name, password_hash, role) VALUES (?,?,?,'adviser')")
                ->execute([$username, $name, password_hash($password, PASSWORD_DEFAULT)]);
            $user_id = (int)$pdo->lastInsertId();
            $pdo->prepare('INSERT INTO advisers (user_id, name, field, max_groups) VALUES (?,?,?,?)')
                ->execute([$user_id, $name, $field, $max]);
            $id = (int)$pdo->lastInsertId();
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            error_log($e->getMessage());
            json_out(['error' => 'Server error'], 500);
        }
        json_out(['ok' => 'Adviser added', 'id' => $id], 201);

    case 'PUT':     // body: { id, name?, field?, max_groups? }
        require_role('coordinator');                                   // Rule 7
        $b = json_in();
        $id = (int)($b['id'] ?? 0);
        $s = $pdo->prepare('SELECT * FROM advisers WHERE id = ?');
        $s->execute([$id]);
        $cur = $s->fetch();
        if (!$cur) json_out(['error' => 'Adviser not found'], 404);
        $name = array_key_exists('name', $b) ? trim((string)$b['name']) : $cur['name'];
        $field = array_key_exists('field', $b) ? trim((string)$b['field']) : $cur['field'];
        $max = array_key_exists('max_groups', $b) ? (int)$b['max_groups'] : (int)$cur['max_groups'];
        check_adviser_fields($name, $field, $max);
        if ($max < adviser_load($pdo, $id))                            // Rule 8
            json_out(['error' => 'Rule 8: limit cannot be lower than the groups the adviser already has'], 409);
        try {
            $pdo->beginTransaction();
            $pdo->prepare('UPDATE advisers SET name = ?, field = ?, max_groups = ? WHERE id = ?')
                ->execute([$name, $field, $max, $id]);
            // keep the login name equal to the adviser name (the adviser screen matches them)
            $pdo->prepare('UPDATE users SET name = ? WHERE id = ?')->execute([$name, $cur['user_id']]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            error_log($e->getMessage());
            json_out(['error' => 'Server error'], 500);
        }
        json_out(['ok' => 'Adviser updated']);

    case 'DELETE':  // ?id=
        require_role('coordinator');                                   // Rule 7
        $id = (int)($_GET['id'] ?? 0);
        $s = $pdo->prepare('SELECT user_id FROM advisers WHERE id = ?');
        $s->execute([$id]);
        $cur = $s->fetch();
        if (!$cur) json_out(['error' => 'Adviser not found'], 404);
        if (adviser_load($pdo, $id) > 0)
            json_out(['error' => 'This adviser still has groups. Reassign or remove them first.'], 409);
        try {
            $pdo->beginTransaction();
            $pdo->prepare('DELETE FROM requests WHERE adviser_id = ?')->execute([$id]);
            $pdo->prepare('DELETE FROM advisers WHERE id = ?')->execute([$id]);
            $pdo->prepare("DELETE FROM users WHERE id = ? AND role = 'adviser'")->execute([$cur['user_id']]);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            error_log($e->getMessage());
            json_out(['error' => 'Server error'], 500);
        }
        json_out(['ok' => 'Adviser deleted']);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}