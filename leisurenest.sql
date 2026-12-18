-- =========================================
-- LeisureNest Database
-- =========================================
DROP TABLE IF EXISTS user_books;
DROP TABLE IF EXISTS books;
DROP TABLE IF EXISTS users;


-- =========================================
-- Users Table
-- =========================================

CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(72) NOT NULL
);

-- Testing user for development
INSERT INTO users (username, email, password_hash)
VALUES ('admin', 'demo@leisurenest.com', '$2a$10$kGYaF2N48qeaWdmpNmjZy./6zyIZnWitxBaRlNlxcwjxLexOg.REG');


-- =========================================
-- Book Table
-- =========================================

CREATE TABLE books (
    book_id INT AUTO_INCREMENT PRIMARY KEY,
    google_books_id VARCHAR(100),
    isbn VARCHAR(20),
    title VARCHAR(255) NOT NULL,
    author VARCHAR(255) DEFAULT NULL,
    description TEXT,
    published_date VARCHAR(50),
    page_count INT
);


-- =========================================
-- User Book Table
-- =========================================

CREATE TABLE user_books (
    user_book_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    book_id INT NOT NULL,
    status VARCHAR(50) NOT NULL,
    rating INT,
    favorite BOOLEAN DEFAULT FALSE,
    date_added DATE,
    date_started DATE,
    date_finished DATE,

    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (book_id) REFERENCES books(book_id)
);

