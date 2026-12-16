import express from 'express';
import mysql from 'mysql2/promise';
import "dotenv/config";
import bcrypt from 'bcrypt';
import session from 'express-session';

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));

// For Express to get values using POST method
app.use(express.urlencoded({extended:true}));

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
app.post('/login', async (req,res) => {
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

    let match = await bcrypt.compare(password, passwordHash);
    if (match) {
        req.session.authenicated = true;
        res.redirect('/home');
    } else {
        res.redirect('/');
    }
});

app.get("/home", async (req,res) => {
    if (req.session.authenicated) {
        res.render("index");
    } else {
        res.redirect('/');
    }
});

// Displaying Add Book Page
app.get("/books/add", async (req,res) => {
    if (req.session.authenicated) {
        res.render("addBook");
    } else {
        res.redirect('/');
    }
});

// Page for My Books
app.get("/books/my", async function(req, res){
    if (req.session.authenicated) {
        res.render("myBooks");
    } else {
        res.redirect('/');
    }
});

// Display for Edit Book Page from My Books
app.get("/books/edit", async function(req,res) {

    if(req.session.authenicated) {
        res.render("editBook");
    } else {
        res.redirect("/");
    }
});

// Display Sign Up Page
app.get("/signup", async function(req,res) {
    res.render("signup");
});

// For sign up page
app.post("/signup", async function(req,res) {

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