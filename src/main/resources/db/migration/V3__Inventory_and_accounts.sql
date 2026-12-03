ALTER TABLE book
    ADD CONSTRAINT ck_book_available CHECK (available IS NULL OR available >= 0);

UPDATE book SET available = 0 WHERE available IS NULL;
ALTER TABLE book MODIFY available INT NOT NULL;

ALTER TABLE `user`
    ADD COLUMN email VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
    ADD COLUMN role VARCHAR(16) NOT NULL DEFAULT 'MEMBER',
    ADD CONSTRAINT uk_user_email UNIQUE (email);

ALTER TABLE order_details
    ADD COLUMN owner_id VARCHAR(64) NULL,
    ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'LEGACY',
    ADD COLUMN closed_at DATETIME(6) NULL,
    ADD COLUMN request_key VARCHAR(36) NULL,
    ADD CONSTRAINT fk_booking_owner FOREIGN KEY (owner_id) REFERENCES `user`(id),
    ADD CONSTRAINT uk_booking_request UNIQUE (owner_id, request_key),
    ADD CONSTRAINT ck_booking_status CHECK (
        status = 'LEGACY' AND owner_id IS NULL AND closed_at IS NULL
        OR status = 'LEGACY_CLOSED' AND owner_id IS NULL AND closed_at IS NOT NULL
        OR owner_id IS NOT NULL AND isbn IS NOT NULL AND quantity IS NOT NULL AND quantity > 0
            AND booking_date IS NOT NULL AND
            (status = 'ACTIVE' AND closed_at IS NULL OR status = 'CANCELLED' AND closed_at IS NOT NULL)
    );

CREATE INDEX ix_booking_owner_date ON order_details (owner_id, booking_date);
