<?php
// GET list | POST send request (group) | PUT accept/decline (adviser) or withdraw (group)
// DELETE remove a request (group: own, not accepted | coordinator: any)
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
require __DIR__ . '/_rules.php';

$user = require_login();

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        $sql = 'SELECT r.id, r.group_id, g.name AS group_name, r.adviser_id, a.name AS adviser_name,
                       r.choice_order, r.status
                FROM requests r JOIN users g ON g.id = r.group_id JOIN advisers a ON a.id = r.adviser_id';
        $args = [];
        if ($user['role'] === 'group')   { $sql .= ' WHERE r.group_id = ?';  $args[] = $user['id']; }
        if ($user['role'] === 'adviser') { $sql .= ' WHERE a.user_id = ?';   $args[] = $user['id']; }
        $s = $pdo->prepare($sql . ' ORDER BY r.group_id, r.choice_order');
        $s->execute($args);
        json_out($s->fetchAll());

    case 'POST':   // Rule 6: only groups send requests
        require_role('group');
        $b = json_in();
        $adviser_id = (int)($b['adviser_id'] ?? 0);
        $order = (int)($b['choice_order'] ?? 0);
        $s = $pdo->prepare('SELECT id FROM advisers WHERE id = ?');
        $s->execute([$adviser_id]);
        if (!$s->fetch()) json_out(['error' => 'Adviser not found'], 404);
        check_group_unassigned($pdo, $user['id']);                 // Rule 5
        check_adviser_open($pdo, $adviser_id);                     // Rule 4: full advisers cannot get new requests
        check_request_limit($pdo, $user['id']);                    // Rule 1
        check_request_unique($pdo, $user['id'], $adviser_id, $order); // Rules 2, 3
        $pdo->prepare("INSERT INTO requests (group_id, adviser_id, choice_order) VALUES (?,?,?)")
            ->execute([$user['id'], $adviser_id, $order]);
        json_out(['ok' => 'Request sent', 'id' => (int)$pdo->lastInsertId()], 201);

    case 'PUT':    // body: { id, action: accept | decline | withdraw }
        $b = json_in();
        $id = (int)($b['id'] ?? 0);
        $action = $b['action'] ?? '';
        $s = $pdo->prepare('SELECT r.*, a.user_id AS adviser_user_id FROM requests r
                            JOIN advisers a ON a.id = r.adviser_id WHERE r.id = ?');
        $s->execute([$id]);
        $r = $s->fetch();
        if (!$r) json_out(['error' => 'Request not found'], 404);
        if ($r['status'] !== 'pending') json_out(['error' => 'Request is already ' . $r['status']], 409);

        if ($action === 'withdraw') {
            require_role('group');
            if ((int)$r['group_id'] !== $user['id'])
                json_out(['error' => 'Rule 6: you can only withdraw your own requests'], 403);
            $pdo->prepare("UPDATE requests SET status='withdrawn' WHERE id=?")->execute([$id]);
            json_out(['ok' => 'Request withdrawn']);
        }

        if ($action === 'accept' || $action === 'decline') {
            require_role('adviser');
            if ((int)$r['adviser_user_id'] !== $user['id'])        // Rule 6
                json_out(['error' => 'Rule 6: this request was not sent to you'], 403);
            if ($action === 'decline') {
                $pdo->prepare("UPDATE requests SET status='declined' WHERE id=?")->execute([$id]);
                json_out(['ok' => 'Request declined']);
            }
            // ACCEPT: one transaction, so two accepts can never exceed the limit
            $pdo->beginTransaction();
            check_adviser_capacity($pdo, (int)$r['adviser_id']);   // Rule 4 (KEY FEATURE)
            check_group_unassigned($pdo, (int)$r['group_id']);     // Rule 5
            $pdo->prepare("UPDATE requests SET status='accepted' WHERE id=?")->execute([$id]);
            $pdo->prepare('INSERT INTO assignments (group_id, adviser_id) VALUES (?,?)')
                ->execute([$r['group_id'], $r['adviser_id']]);
            $pdo->prepare("UPDATE requests SET status='cancelled'
                           WHERE group_id=? AND status='pending' AND id<>?")->execute([$r['group_id'], $id]);
            $pdo->commit();
            json_out(['ok' => 'Request accepted. Group assigned.']);
        }
        json_out(['error' => 'action must be accept, decline or withdraw'], 422);

    case 'DELETE': // ?id=
        $id = (int)($_GET['id'] ?? 0);
        $s = $pdo->prepare('SELECT group_id, status FROM requests WHERE id = ?');
        $s->execute([$id]);
        $r = $s->fetch();
        if (!$r) json_out(['error' => 'Request not found'], 404);
        if ($user['role'] === 'group') {
            if ((int)$r['group_id'] !== $user['id'])               // Rule 6
                json_out(['error' => 'Rule 6: you can only delete your own requests'], 403);
            if ($r['status'] === 'accepted')
                json_out(['error' => 'An accepted request cannot be deleted'], 409);
        } elseif ($user['role'] !== 'coordinator') {
            json_out(['error' => 'Your role is not allowed to do this'], 403);
        }
        $pdo->prepare('DELETE FROM requests WHERE id = ?')->execute([$id]);
        json_out(['ok' => 'Request deleted']);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}