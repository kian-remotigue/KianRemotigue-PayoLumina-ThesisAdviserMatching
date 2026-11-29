<?php
// Helper: who is logged in, and are they allowed?
function current_user() {
    return $_SESSION['user'] ?? null;
}
function require_login() {
    $u = current_user();
    if (!$u) json_out(['error' => 'Please log in first'], 401);
    return $u;
}
function require_role($roles) {
    $u = require_login();
    if (!in_array($u['role'], (array)$roles, true)) {
        json_out(['error' => 'Your role is not allowed to do this'], 403);
    }
    return $u;
}
