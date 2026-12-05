<?php
// GET list
// POST assign a group | PUT reassign | DELETE remove an assignment  -> coordinator only (Rule 7)
require __DIR__ . '/_db.php';
require __DIR__ . '/_auth.php';
require __DIR__ . '/_rules.php';

$user = require_login();

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        $sql = 'SELECT s.id, s.group_id, g.name AS group_name, s.adviser_id, a.name AS adviser_name
                FROM assignments s JOIN users g ON g.id = s.group_id JOIN advisers a ON a.id = s.adviser_id';
        $args = [];
        if ($user['role'] === 'group')   { $sql .= ' WHERE s.group_id = ?'; $args[] = $user['id']; }
        if ($user['role'] === 'adviser') { $sql .= ' WHERE a.user_id = ?';  $args[] = $user['id']; }
        $s = $pdo->prepare($sql);
        $s->execute($args);
        json_out($s->fetchAll());

    case 'POST':   // body: { group_id, adviser_id }  (the coordinator assigns a group by hand)
        require_role('coordinator');                               // Rule 7
        $b = json_in();
        $group_id = (int)($b['group_id'] ?? 0);
        $adviser_id = (int)($b['adviser_id'] ?? 0);
        $s = $pdo->prepare("SELECT id FROM users WHERE id = ? AND role = 'group'");
        $s->execute([$group_id]);
        if (!$s->fetch()) json_out(['error' => 'Group not found'], 404);
        $s = $pdo->prepare('SELECT id FROM advisers WHERE id = ?');
        $s->execute([$adviser_id]);
        if (!$s->fetch()) json_out(['error' => 'Adviser not found'], 404);
        $pdo->beginTransaction();
        check_adviser_capacity($pdo, $adviser_id);                 // Rule 4 applies here too
        check_group_unassigned($pdo, $group_id);                   // Rule 5
        $pdo->prepare('INSERT INTO assignments (group_id, adviser_id) VALUES (?,?)')->execute([$group_id, $adviser_id]);
        $new_id = (int)$pdo->lastInsertId();
        // a pending request to this same adviser becomes accepted, the group's other pending ones are cancelled
        $pdo->prepare("UPDATE requests SET status='accepted' WHERE group_id=? AND adviser_id=? AND status='pending'")
            ->execute([$group_id, $adviser_id]);
        $pdo->prepare("UPDATE requests SET status='cancelled' WHERE group_id=? AND status='pending'")
            ->execute([$group_id]);
        $pdo->commit();
        json_out(['ok' => 'Group assigned', 'id' => $new_id], 201);

    case 'PUT':    // body: { group_id, adviser_id }
        require_role('coordinator');                               // Rule 7
        $b = json_in();
        $group_id = (int)($b['group_id'] ?? 0);
        $adviser_id = (int)($b['adviser_id'] ?? 0);
        $s = $pdo->prepare('SELECT adviser_id FROM assignments WHERE group_id = ?');
        $s->execute([$group_id]);
        $cur = $s->fetch();
        if (!$cur) json_out(['error' => 'That group has no assignment yet'], 404);
        if ((int)$cur['adviser_id'] === $adviser_id) json_out(['error' => 'Already assigned to this adviser'], 409);
        $pdo->beginTransaction();
        check_adviser_capacity($pdo, $adviser_id);                 // Rule 4 applies to reassign too
        $pdo->prepare('UPDATE assignments SET adviser_id = ? WHERE group_id = ?')->execute([$adviser_id, $group_id]);
        $pdo->commit();
        json_out(['ok' => 'Group reassigned']);

    case 'DELETE': // ?id=  (the assignment id)
        require_role('coordinator');                               // Rule 7
        $id = (int)($_GET['id'] ?? 0);
        $s = $pdo->prepare('DELETE FROM assignments WHERE id = ?');
        $s->execute([$id]);
        if ($s->rowCount() === 0) json_out(['error' => 'Assignment not found'], 404);
        json_out(['ok' => 'Assignment removed. The seat is free again.']);

    default:
        json_out(['error' => 'Method not allowed'], 405);
}