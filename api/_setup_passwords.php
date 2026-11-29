<?php
// RUN ONCE in the browser: http://localhost/YOUR-FOLDER/api/_setup_passwords.php
// Sets the demo passwords (hashed). Delete this file after running if you like.
require __DIR__ . '/_db.php';
$pw = ['coordinator' => 'coord@123', 'adviser' => 'adviser@123', 'group' => 'group@123'];
$st = $pdo->prepare('UPDATE users SET password_hash = ? WHERE role = ?');
foreach ($pw as $role => $plain) $st->execute([password_hash($plain, PASSWORD_DEFAULT), $role]);
json_out(['ok' => 'Passwords set', 'logins' => $pw]);
