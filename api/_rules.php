<?php
// Helper: the business rules from README.md. Never called directly.
const MAX_REQUESTS_PER_GROUP = 3;   // Rule 1

// How many groups an adviser currently has (rows in assignments)
function adviser_load($pdo, $adviser_id) {
    $s = $pdo->prepare('SELECT COUNT(*) FROM assignments WHERE adviser_id = ?');
    $s->execute([$adviser_id]);
    return (int)$s->fetchColumn();
}

// Rule 1: a group may have at most 3 pending requests
function check_request_limit($pdo, $group_id) {
    $s = $pdo->prepare("SELECT COUNT(*) FROM requests WHERE group_id=? AND status='pending'");
    $s->execute([$group_id]);
    if ((int)$s->fetchColumn() >= MAX_REQUESTS_PER_GROUP)
        json_out(['error' => 'Rule 1: a group can have only 3 pending requests'], 409);
}

// Rule 2: choice_order must be 1-3 and not reused by the group's pending requests
// Rule 3: the group cannot request the same adviser twice
function check_request_unique($pdo, $group_id, $adviser_id, $order) {
    if ($order < 1 || $order > 3)
        json_out(['error' => 'choice_order must be 1, 2 or 3'], 422);
    $s = $pdo->prepare("SELECT adviser_id, choice_order FROM requests WHERE group_id=? AND status='pending'");
    $s->execute([$group_id]);
    foreach ($s->fetchAll() as $r) {
        if ((int)$r['choice_order'] === $order)
            json_out(['error' => "Rule 2: choice #$order is already used"], 409);
        if ((int)$r['adviser_id'] === $adviser_id)
            json_out(['error' => 'Rule 3: you already requested this adviser'], 409);
    }
}

// NEW: a full adviser is hidden from new requests, so PHP refuses a new request to a full adviser
function check_adviser_open($pdo, $adviser_id) {
    $s = $pdo->prepare('SELECT max_groups FROM advisers WHERE id = ?');
    $s->execute([$adviser_id]);
    $max = $s->fetchColumn();
    if ($max !== false && adviser_load($pdo, $adviser_id) >= (int)$max)
        json_out(['error' => "Rule 4: this adviser is full ($max of $max groups) and cannot receive new requests"], 409);
}

//  Adviser cannot exceed max_groups.
// Call INSIDE a transaction; it locks the adviser row so two accepts cannot both slip in.
function check_adviser_capacity($pdo, $adviser_id) {
    $s = $pdo->prepare('SELECT max_groups FROM advisers WHERE id = ? FOR UPDATE');
    $s->execute([$adviser_id]);
    $max = $s->fetchColumn();
    if ($max === false) { $pdo->rollBack(); json_out(['error' => 'Adviser not found'], 404); }
    if (adviser_load($pdo, $adviser_id) >= (int)$max) {
        $pdo->rollBack();
        json_out(['error' => "Rule 4: adviser is already at the maximum of $max group(s)"], 409);
    }
}

// A group can have only one adviser
function check_group_unassigned($pdo, $group_id) {
    $s = $pdo->prepare('SELECT COUNT(*) FROM assignments WHERE group_id = ?');
    $s->execute([$group_id]);
    if ((int)$s->fetchColumn() > 0) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        json_out(['error' => 'Rule 5: this group already has an adviser'], 409);
    }
}