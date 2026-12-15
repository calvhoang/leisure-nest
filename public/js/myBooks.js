// LeisureNest - My Books Client-Side JS

document.addEventListener("DOMContentLoaded", function() {

    console.log("My Books JavaScript loaded!");

    // Get search box
    const searchInput = document.querySelector("#collectionSearch");

    // Get reading status filter
    const statusFilter = document.querySelector("#statusFilter");

    // Get all book cards
    const bookItems = document.querySelectorAll(".book-item");


    // Function for searching and filtering books
    function filterBooks() {

        // Get user's search text
        const searchText = searchInput.value.toLowerCase();

        // Get selected reading status
        const selectedStatus = statusFilter.value;


        // Check each book
        bookItems.forEach(function(book) {

            // Get book title
            const titleElement = book.querySelector(".card-title");

            const title = titleElement.textContent.toLowerCase();

            // Get book reading status
            const bookStatus = book.dataset.status;


            // Check if title matches search
            const matchesSearch = title.includes(searchText);

            // Check if status matches filter
            const matchesStatus =
                selectedStatus === "all" ||
                bookStatus === selectedStatus;


            // Book must match BOTH conditions
            if (matchesSearch && matchesStatus) {

                book.style.display = "";

            } else {

                book.style.display = "none";

            }

        });

    }


    // Run filter whenever user types
    searchInput.addEventListener("input", filterBooks);


    // Run filter whenever status changes
    statusFilter.addEventListener("change", filterBooks);

});