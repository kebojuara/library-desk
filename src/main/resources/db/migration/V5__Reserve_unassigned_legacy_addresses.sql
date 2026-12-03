ALTER TABLE `user`
    ADD COLUMN legacy_login_email VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
    ADD INDEX ix_legacy_login_email (legacy_login_email);

UPDATE `user`
SET legacy_login_email = LOWER(TRIM(address))
WHERE email IS NULL AND address IS NOT NULL;
