// renderer.js — Handles OpenLibrary API search and book addition

const apiBase = 'https://openlibrary.org/search/authors.json?q=';

// Global function to display a custom toast notification
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return; // Stop if container does not exist

    const toast = document.createElement('div');
    // Use clean Unicode symbols for the toast icon
    const icon = type === 'success' ? '✔' : '✖'; 

    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-icon">${icon}</span> ${message}`;

    container.appendChild(toast);

    // Trigger CSS transition to show the toast
    setTimeout(() => {
        toast.classList.add('show');
    }, 10); 

    // Hide and remove the toast after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        toast.addEventListener('transitionend', () => {
            container.removeChild(toast);
        }, { once: true });
    }, 3000);
}

// Function to add a book to the list (Create operation)
async function addBook(book) {
    try {
        // Read existing data via the Electron bridge
        const list = window.appAPI.readData() || [];
        const entry = {
            // Unique ID for CRUD operations
            id: Date.now(), 
            title: book.title,
            author: book.author || 'Unknown',
            edition: book.edition || 'N/A',
            year: book.year || 'N/A',
            cover: book.cover || '', 
            status: 'unread',
            summary: ''
        };
        
        list.push(entry);
        
        // Write the updated list to the JSON file
        const ok = window.appAPI.writeData(list);
        
        if (ok) {
            showToast(`"${entry.title}" added to the reading list.`); 
        } else {
            showToast('Could not save book. Try again.', 'error');
        }
    } catch (e) {
        console.error('Add Book Error:', e);
        showToast('Unexpected error when adding book.', 'error');
    }
}

window.addEventListener('DOMContentLoaded', () => {
  const searchBtn = document.getElementById('searchBtn');
  const authorInput = document.getElementById('authorInput');
  const resultsDiv = document.getElementById('results');

  // Input focus handling: Ensure input is focused on load or window focus
  if (authorInput) {
    authorInput.focus(); 
    // Fallback: Focus input again when window gains focus
    window.addEventListener('focus', () => {
      authorInput.focus();
    });
  }

  searchBtn.addEventListener('click', async () => {
    const q = authorInput.value.trim();
    resultsDiv.innerHTML = ''; 
    if (!q) {
      resultsDiv.innerHTML = '<p>Please enter an author name.</p>';
      return;
    }

    resultsDiv.innerHTML = '<p>Searching author...</p>';

    try {
        // API call 1: Search for the author
        const res = await fetch(apiBase + encodeURIComponent(q));
        const data = await res.json();

        if (!data.docs || data.docs.length === 0) {
          resultsDiv.innerHTML = '<p>No authors found.</p>';
          return;
        }

        const author = data.docs[0];
        let key = author.key;
        // API call 2: Fetch works by the author
        if (!key.startsWith('/authors/')) key = '/authors/' + key;
        const worksUrl = `https://openlibrary.org${key}/works.json?limit=20`;

        const worksRes = await fetch(worksUrl);
        const worksData = await worksRes.json();

        const entries = worksData.entries || [];
        if (entries.length === 0) {
          resultsDiv.innerHTML = `<p>No works found for author: ${author.name}</p>`;
          return;
        }

        // Map data to HTML for display
        resultsDiv.innerHTML = entries.slice(0, 6).map(work => {
          const title = (work.title || 'Untitled').replace(/'/g, "&#39;");
          const edition = work.edition_count ?? work.revision ?? 'N/A';
          const year =
            work.first_publish_year ||
            (work.created && work.created.value ? new Date(work.created.value).getFullYear() : null) ||
            (work.last_modified && work.last_modified.value ? new Date(work.last_modified.value).getFullYear() : 'N/A');

          const coverId = (work.covers && work.covers.length) ? work.covers[0] : null;
          const coverUrl = coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : '';

          return `
            <div class="book-item">
              <img class="book-cover" src="${coverUrl || 'placeholder.jpg'}" alt="cover" onerror="this.style.display='none'">
              <div class="book-meta">
                <h3>${title}</h3>
                <p>Edition: ${edition} • Year: ${year}</p>
              </div>
              <div class="item-actions">
                <button class="small-btn add"
                  data-title="${title}"
                  data-author="${author.name || 'Unknown'}"
                  data-edition="${edition}"
                  data-year="${year}"
                  data-cover="${coverUrl}">
                  Add
                </button>
              </div>
          </div>
          `;
        }).join('');

        // Attach event listeners to all newly rendered "Add" buttons
        document.querySelectorAll('.small-btn.add').forEach(btn => {
          btn.addEventListener('click', async () => {
            const title = btn.getAttribute('data-title');
            const authorName = btn.getAttribute('data-author');
            const edition = btn.getAttribute('data-edition');
            const year = btn.getAttribute('data-year');
            const cover = btn.getAttribute('data-cover') || '';
            addBook({ title, author: authorName, edition, year, cover });
          });
        });

    } catch (err) {
      console.error('Fetch Error:', err);
      resultsDiv.innerHTML = '<p style="color:red;">Error fetching data. Check internet connection or try again later.</p>';
      showToast('Error fetching data. Please try again.', 'error'); 
    }
  });
});
