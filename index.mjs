import express from 'express';
import mysql from 'mysql2/promise';
import "dotenv/config";
import bcrypt from 'bcrypt';
import session from 'express-session';

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));

// For Express to get values using POST method
app.use(express.urlencoded({ extended: true }));

// Session Settings
app.set('trust proxy', 1);
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true
}));

// Setting up database connection
const conn = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT,
    connectionLimit: 10,
    waitForConnections: true,
});

// Webpage Routes starting from here!!
// Homepage
app.get('/', async (req, res) => {
    res.render('login')
});

// Login
app.post('/login', async (req, res) => {
    let username = req.body.username;
    let password = req.body.password;
    let passwordHash = "";

    let sql = `SELECT *
            FROM users
            WHERE username = ?`;

    const [rows] = await conn.query(sql, [username]);
    if (rows.length > 0) {
        passwordHash = rows[0].password_hash;
    }
    let match = false;

    // Only compare password if the username exists
    if (passwordHash) {
        match = await bcrypt.compare(password, passwordHash);
    }

    if (match) {
        req.session.authenticated = true;

        // Records which user is logged in for later use
        req.session.user_id = rows[0].user_id;

        res.redirect('/home');

    } else {
        res.redirect('/');
    }
});

app.get("/home", async (req, res) => {
    if (req.session.authenticated) {
        res.render("index");
    } else {
        res.redirect('/');
    }
});

// Displaying Add Book Page
app.get("/books/add", async (req, res) => {
    if (req.session.authenticated) {
        res.render("addBook", {
            books: [],
            searchTitle: "",
            searchAuthor: ""
        });
    } else {
        res.redirect('/');
    }
});

//searching the API for a book
app.get("/books/search", async (req, res) => {

    const { title, author } = req.query;

    if (!title || !author) {
        return res.status(400).send("Book title and author are required.");
    }

    const searchQuery = `intitle:${title} inauthor:${author}`;

    const googleUrl = new URL(
        "https://www.googleapis.com/books/v1/volumes"
    );

    googleUrl.searchParams.set("q", searchQuery);
    googleUrl.searchParams.set("maxResults", "10");
    googleUrl.searchParams.set(
        "key",
        process.env.GOOGLE_BOOKS_API_KEY
    );

    try {
        const response = await fetch(googleUrl);
        const data = await response.json();

        if (!response.ok) {
            console.error(data);
            return res.status(response.status).send("Google Books search failed.");
        }

        const books = (data.items ?? []).map(item => {
            const info = item.volumeInfo ?? {};

            const isbn13 = info.industryIdentifiers?.find(
                identifier => identifier.type === "ISBN_13"
            )?.identifier;

            const isbn10 = info.industryIdentifiers?.find(
                identifier => identifier.type === "ISBN_10"
            )?.identifier;

            const rawThumbnail =
                info.imageLinks?.thumbnail ??
                info.imageLinks?.smallThumbnail ??
                null;

            const thumbnail =
                rawThumbnail
                    ? rawThumbnail.replace("http://", "https://")
                    : null;

            return {
                googleBooksId: item.id,
                title: info.title ?? "Unknown title",
                author: info.authors?.join(", ") ?? "Unknown author",
                isbn: isbn13 ?? isbn10 ?? null,
                thumbnail: thumbnail,
                description: info.description ?? "",
                publishedDate: info.publishedDate ?? "",
                pageCount: info.pageCount ?? null
            };
        });

        res.render("addBook", {
            books: books,
            searchTitle: title,
            searchAuthor: author
        });

    } catch (error) {
        console.error(error);
        res.status(500).send("Error contacting Google Books.");
    }

});

// Page for My Books
app.get("/books/my", async function (req, res) {
    if (!req.session.authenticated || !req.session.user_id) {
        return res.redirect("/");
    }

    try {
        const sql = `
        SELECT
            ub.user_book_id,
            ub.status,
            ub.rating,
            ub.favorite,
            ub.date_added,
            b.book_id,
            b.google_books_id,
            b.title,
            b.author,
            b.isbn,
            b.description,
            b.published_date,
            b.page_count
        FROM user_books ub
        JOIN books b
            ON ub.book_id = b.book_id
        WHERE ub.user_id = ?
        ORDER BY ub.date_added DESC, ub.user_book_id DESC`;

        const [books] = await conn.query(sql, [req.session.user_id]);

        // LibriVox audiobook search
        let audiobooks = [];

        if (req.query.librivoxTitle) {

            let librivoxTitle = req.query.librivoxTitle;

            // Remove extra "by Author" text from some Google Books titles
            if (librivoxTitle.includes(" by ")) {
                librivoxTitle = librivoxTitle.split(" by ")[0];
            }

            const librivoxUrl = new URL(
                `https://librivox.org/api/feed/audiobooks/title/${encodeURIComponent("^" + librivoxTitle)}`
            );

            librivoxUrl.searchParams.set("format", "json");
            librivoxUrl.searchParams.set("limit", "3");

            const librivoxResponse = await fetch(librivoxUrl);

            if (librivoxResponse.ok) {

                const librivoxData = await librivoxResponse.json();

                audiobooks = (librivoxData.books ?? []).map(book => ({
                    title: book.title,
                    authors: (book.authors ?? [])
                        .map(author =>
                            `${author.first_name} ${author.last_name}`
                        )
                        .join(", "),
                    duration: book.totaltime,
                    librivoxUrl: book.url_librivox
                }));

            }
        }

        res.render("myBooks", { books: books, audiobooks: audiobooks, searchTitle: req.query.librivoxTitle || "" });
    } catch (error) {
        console.error(error);
        res.status(500).send("Error loading my books list.")
    }
});

//Actually adding the book to the database
app.post("/books/add", async (req, res) => {

    //If a user is not logged in/authenticated return to home page
    if (!req.session.authenticated || !req.session.user_id) {
        return res.redirect("/");
    }

    const { selectedBookId, status, rating } = req.body;
    const favorite = req.body.favorite === "1" ? 1 : 0;
    const userId = req.session.user_id;

    if (!selectedBookId || !status) {
        return res.status(400).send("A book and reading status are required.")
    }

    try {
        //checking if a book is already in the database
        const [existingBooks] = await conn.query(
            `SELECT book_id
            FROM books
            WHERE google_books_id = ?`,
            [selectedBookId]
        );

        let bookId;
        //if a book already exists reuse its record
        if (existingBooks.length > 0) {
            bookId = existingBooks[0].book_id;

            //else get all the info and add the record
        } else {
            const googleUrl = new URL(
                `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(selectedBookId)}`
            );

            googleUrl.searchParams.set(
                "key",
                process.env.GOOGLE_BOOKS_API_KEY
            );

            const response = await fetch(googleUrl);
            const volume = await response.json();

            if (!response.ok) {
                console.error(volume);
                return res.status(response.status).send("Could not retrieve book info.");
            }

            const info = volume.volumeInfo ?? {};

            const isbn13 = info.industryIdentifiers?.find(
                identifier => identifier.type === "ISBN_13"
            )?.identifier;

            const isbn10 = info.industryIdentifiers?.find(
                identifier => identifier.type === "ISBN_10"
            )?.identifier;

            const isbn = isbn13 ?? isbn10 ?? null;

            const [newBook] = await conn.query(
                `INSERT INTO books
                (google_books_id, isbn, title, author, description, published_date, page_count)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    selectedBookId,
                    isbn,
                    info.title ?? "Unknown title",
                    info.authors?.join(", ") ?? "Unkown author",
                    info.description ?? null,
                    info.publishedDate ?? null,
                    info.pageCount ?? null
                ]
            );

            bookId = newBook.insertId;
        }

        //adding the book to the user's library
        await conn.query(
            `INSERT INTO user_books
            (user_id, book_id, status, rating, favorite, date_added)
            VALUES (?, ?, ?, ?, ?, CURDATE())`,
            [
                userId,
                bookId,
                status,
                rating ? Number(rating) : null,
                favorite
            ]
        );

        res.redirect("/books/add");

    } catch (error) {
        console.error(error);
        res.status(500).send("Error saving book.")
    }
});



// Display selected book on Edit Book page
app.get("/books/edit/:id", async function (req, res) {

    // Make sure user is logged in
    if (!req.session.authenticated || !req.session.user_id) {
        return res.redirect("/");
    }

    const userBookId = req.params.id;
    const userId = req.session.user_id;

    try {

        // Get selected book and user's collection information
        const sql = `
            SELECT
                ub.user_book_id,
                ub.status,
                ub.rating,
                ub.favorite,
                ub.date_started,
                ub.date_finished,
                b.title
            FROM user_books ub
            JOIN books b
                ON ub.book_id = b.book_id
            WHERE ub.user_book_id = ?
            AND ub.user_id = ?
        `;

        const [rows] = await conn.query(sql, [
            userBookId,
            userId
        ]);

        // Book does not belong to this user or does not exist
        if (rows.length === 0) {
            return res.redirect("/books/my");
        }

        // Display pre-filled Edit Book page
        res.render("editBook", {
            book: rows[0]
        });

    } catch (error) {

        console.error(error);
        res.status(500).send("Unable to load book.");

    }

});


// Update selected book entry
app.post("/books/edit/:id", async function (req, res) {

    // Make sure user is logged in
    if (!req.session.authenticated || !req.session.user_id) {
        return res.redirect("/");
    }

    const userBookId = req.params.id;
    const userId = req.session.user_id;

    // Get updated form values
    const status = req.body.status;
    const rating = req.body.rating;
    const favorite = req.body.favorite === "1" ? 1 : 0;
    const dateStarted = req.body.dateStarted || null;
    const dateFinished = req.body.dateFinished || null;

    try {

        const sql = `
            UPDATE user_books
            SET status = ?,
                rating = ?,
                favorite = ?,
                date_started = ?,
                date_finished = ?
            WHERE user_book_id = ?
            AND user_id = ?
        `;

        await conn.query(sql, [
            status,
            rating ? Number(rating) : null,
            favorite,
            dateStarted,
            dateFinished,
            userBookId,
            userId
        ]);

        // Return to My Books after updating
        res.redirect("/books/my");

    } catch (error) {

        console.error(error);
        res.status(500).send("Unable to update book.");

    }

});

// Display Sign Up Page
app.get("/signup", async function (req, res) {
    res.render("signup");
});

// For sign up page
app.post("/signup", async function (req, res) {

    let username = req.body.username;
    let email = req.body.email;
    let password = req.body.password;

    // Storing Hash Password
    let passwordHash = await bcrypt.hash(password, 10);

    let sql = `INSERT INTO users
                (username, email, password_hash)
                VALUES (?,?,?)`;

    let params = [
        username,
        email,
        passwordHash
    ];

    await conn.query(sql, params);

    res.redirect("/");

});


//Web Host
app.listen(3000, () => {
    console.log(`Server running at http://localhost:3000`);
});