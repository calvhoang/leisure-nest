import express from 'express';
import mysql from 'mysql2/promise';
import "dotenv/config";

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));

// For Express to get values using POST method
app.use(express.urlencoded({extended:true}));

// Setting up database connection pool
const pool = mysql.createPool({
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
    res.render("index")
});

// Displaying Add Book Page
app.get("/books/add", async (req,res) => {

    res.render("addBook");
});

// Page for My Books
app.get("/books/my", async function(req, res){

    res.render("myBooks");
});



// For Database Error
app.get("/dbTest", async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error");
    }
}); // dbTest


//Web Host
app.listen(3000, () => {
    console.log(`Server running at http://localhost:3000`);
});