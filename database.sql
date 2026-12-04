-- PayoLumina: Thesis Adviser Matching
-- Import in phpMyAdmin (Import tab). Creates its OWN database.
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS assignments, requests, advisers, users;
SET FOREIGN_KEY_CHECKS = 1;

-- Login accounts for all 3 roles. A student group logs in as a 'group' user.
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('coordinator','adviser','group') NOT NULL
);

CREATE TABLE advisers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  field VARCHAR(100) NOT NULL,
  max_groups TINYINT NOT NULL DEFAULT 2,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,                 -- users.id of the group
  adviser_id INT NOT NULL,
  choice_order TINYINT NOT NULL,         -- 1, 2 or 3
  status ENUM('pending','accepted','declined','withdrawn','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id) REFERENCES users(id),
  FOREIGN KEY (adviser_id) REFERENCES advisers(id),
  INDEX (group_id, status),
  INDEX (adviser_id, status)
);

CREATE TABLE assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL UNIQUE,          -- one group can have only one adviser
  adviser_id INT NOT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id) REFERENCES users(id),
  FOREIGN KEY (adviser_id) REFERENCES advisers(id)
);

-- Replace the whole users INSERT in database.sql with this one.
-- The passwords are already hashed, so you do NOT need _setup_passwords.php anymore.
-- coordinator: coord@123 | advisers: adviser@123 | groups: group@123
INSERT INTO users (id, username, name, password_hash, role) VALUES
(1,'coordinator','Research Coordinator','$2y$10$xuxw/qfUeEyNqJmwBAnt5eyY5GfrqBYB.n6X4oWkLdkb.WH9pBsfO','coordinator'),
(2,'adviser1','Dr. Santos','$2y$10$Uarwi9Jms8HTppMMcKCrK.HiwB5HMNWfDd5y0Qb45mojQ/L/YS5Zm','adviser'),
(3,'adviser2','Prof. Reyes','$2y$10$Uarwi9Jms8HTppMMcKCrK.HiwB5HMNWfDd5y0Qb45mojQ/L/YS5Zm','adviser'),
(4,'adviser3','Engr. Cruz','$2y$10$Uarwi9Jms8HTppMMcKCrK.HiwB5HMNWfDd5y0Qb45mojQ/L/YS5Zm','adviser'),
(5,'adviser4','Dr. Lim','$2y$10$Uarwi9Jms8HTppMMcKCrK.HiwB5HMNWfDd5y0Qb45mojQ/L/YS5Zm','adviser'),
(6,'group1','Group 1 - Alpha','$2y$10$VzUwQB39mL10Meew6Nigz.6.kfV01sVJBAt970qRpuGM000yh2vhi','group'),
(7,'group2','Group 2 - Beta','$2y$10$VzUwQB39mL10Meew6Nigz.6.kfV01sVJBAt970qRpuGM000yh2vhi','group'),
(8,'group3','Group 3 - Gamma','$2y$10$VzUwQB39mL10Meew6Nigz.6.kfV01sVJBAt970qRpuGM000yh2vhi','group'),
(9,'group4','Group 4 - Delta','$2y$10$VzUwQB39mL10Meew6Nigz.6.kfV01sVJBAt970qRpuGM000yh2vhi','group'),
(10,'group5','Group 5 - Epsilon','$2y$10$VzUwQB39mL10Meew6Nigz.6.kfV01sVJBAt970qRpuGM000yh2vhi','group');

INSERT INTO advisers (id, user_id, name, field, max_groups) VALUES
(1,2,'Dr. Santos','Web Development',1),   -- limit 1 -> will be FULL
(2,3,'Prof. Reyes','Data Science',2),
(3,4,'Engr. Cruz','Networking',2),
(4,5,'Dr. Lim','Mobile Apps',2);

-- Group 1 already accepted by Dr. Santos -> Dr. Santos is now FULL (1/1)
INSERT INTO requests (id, group_id, adviser_id, choice_order, status) VALUES
(1,6,1,1,'accepted'),
-- Group 2 asks the FULL adviser -> adviser accept should FAIL (409)
(2,7,1,1,'pending'),
-- Group 3 already has 3 pending requests -> a 4th should FAIL (409)
(3,8,1,1,'pending'),
(4,8,2,2,'pending'),
(5,8,3,3,'pending');
-- Group 4 and Group 5 have no requests -> their first request should PASS (201)

INSERT INTO assignments (group_id, adviser_id) VALUES (6,1);-- End of PayoLumina database
