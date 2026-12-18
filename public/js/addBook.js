// LeisureNest- Add Book Client-Side JS

document.addEventListener("DOMContentLoaded", function() {

    console.log("Add Book JavaScript Loaded!");

    // Get Add Book form
    const addBookForm = document.querySelector('form[action="/books/add"]');

    // Get input for Book Title
    const titleInput = document.querySelector("#title");

    // Validating form before submission
    addBookForm.addEventListener("submit", function(event) {

        // To remove extra spaces from title
        const title = titleInput.value.trim();

        // Get selected Rating
        const selectedRating = document.querySelector('input[name="rating"]:checked');

        // To check if title is blank
        if (title === "") {

            event.preventDefault();
            alert("Book title is empty. Please Enter a book title.");
            titleInput.focus();
            return;

        }

        // Check is user selected a rating
        if (selectedRating === null) {

            event.preventDefault();
            alert("Please select rating from 1 to 10.");
            return;

        }

    });

});