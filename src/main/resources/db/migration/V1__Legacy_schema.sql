CREATE TABLE book (
    isbn VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255),
    cover VARCHAR(128),
    publisher VARCHAR(255),
    pages INT,
    available INT
) ENGINE=InnoDB;

CREATE TABLE order_details (
    booking_id VARCHAR(64) PRIMARY KEY,
    isbn VARCHAR(64),
    booking_date DATE,
    quantity INT,
    CONSTRAINT fk_order_book FOREIGN KEY (isbn) REFERENCES book(isbn)
) ENGINE=InnoDB;

CREATE TABLE `user` (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255),
    dob VARCHAR(64),
    address VARCHAR(255),
    password VARCHAR(255)
) ENGINE=InnoDB;
