// booklist.js — Manages the reading list (Read, Update, Delete)

// Global function to display a custom toast notification (replicated for modularity)
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return; // Stop if container does not exist

    const toast = document.createElement('div');
    // Use clean Unicode symbols for toast icon
    const icon = type === 'success' ? '✔' : '✖'; 

    toast.className = `toast ${type}`;
    // Inject message directly for clean display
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


window.addEventListener('DOMContentLoaded', () => {
  const listDiv = document.getElementById('readingList');
  const refreshBtn = document.getElementById('refreshBtn');
  const clearAllBtn = document.getElementById('clearAll');

  // Utility function to escape HTML characters
  function escapeHtml(str){
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  // Placeholder HTML for missing book cover
  function placeholderCover(){
    return `<div class="placeholder">BOOK</div>`; 
  }

  // Saves data to JSON via Electron API and re-renders the UI
  function saveAndRender(list){
    if (!(window.appAPI && window.appAPI.writeData)){
      showToast('App internal API not available.', 'error');
      return;
    }
    const ok = window.appAPI.writeData(list);
    if (!ok){
      showToast('Could not save data. Check filesystem permissions.', 'error');
      return;
    }
    render();
  }
  
  // Toggles book status (Update operation)
  function toggleStatus(id){
    const list = window.appAPI.readData().map(b => b.id === id ? {...b, status: b.status === 'read' ? 'unread' : 'read'} : b);
    saveAndRender(list);
    showToast('Status updated.');
  }

  // Saves the edited summary
  function saveSummary(id, newSummary) {
        const books = window.appAPI.readData();
        const updated = books.map(b => b.id === id ? {...b, summary: newSummary} : b);
        saveAndRender(updated);
        showToast('Summary saved!');
    }

  // Initiates inline editing for the summary field
  function editSummary(id){
    const row = document.querySelector(`.list-row[data-id="${id}"]`);
    if (!row) return;

    const controlsDiv = row.querySelector('.controls');
    const currentSummaryElement = row.querySelector('.summary-text-container');
    const book = window.appAPI.readData().find(b => b.id === id);

    if (!currentSummaryElement || !book) return;

    // Replace summary text with a textarea input
    const textarea = document.createElement('textarea');
    textarea.className = 'input summary-input'; 
    textarea.value = book.summary || '';
    textarea.style.width = '100%';
    textarea.style.height = '100px';
    textarea.style.marginTop = '8px';

    currentSummaryElement.innerHTML = '';
    currentSummaryElement.appendChild(textarea);
    
    // Update buttons: Edit -> Save, Toggle -> Cancel
    const editBtn = controlsDiv.querySelector('[data-action="edit"]');
    const toggleBtn = controlsDiv.querySelector('[data-action="toggle"]');

    editBtn.textContent = 'Save';
    editBtn.classList.remove('small-btn');
    editBtn.classList.add('btn-primary'); 
    editBtn.setAttribute('data-action', 'save');
    
    toggleBtn.textContent = 'Cancel';
    toggleBtn.classList.remove('read'); 
    toggleBtn.classList.add('danger'); 
    toggleBtn.setAttribute('data-action', 'cancel');

    // Replace controls to remove old listeners
    controlsDiv.replaceWith(controlsDiv.cloneNode(true)); 
    const newControlsDiv = row.querySelector('.controls');

    // Attach new listeners for Save and Cancel
    newControlsDiv.querySelector('[data-action="save"]').addEventListener('click', () => {
      saveSummary(id, textarea.value);
    });
    newControlsDiv.querySelector('[data-action="cancel"]').addEventListener('click', render); 
  }

  // Deletes a single book (Delete operation)
  function deleteBook(id){
    if (!confirm('Delete this book?')) return;
    const filtered = window.appAPI.readData().filter(b => b.id !== id);
    saveAndRender(filtered);
    showToast('Book deleted.');
  }

  // Core rendering function to display the list
  function render(){
    const books = (window.appAPI && window.appAPI.readData) ? window.appAPI.readData() : [];
    if (!books || books.length === 0){
      listDiv.innerHTML = '<p class="list-empty">No books yet. Add from Search page.</p>';
      return;
    }

    // Map books array to HTML structure
    listDiv.innerHTML = books.map(b => {
      const coverHtml = b.cover ? `<img src="${escapeHtml(b.cover)}" class="list-cover" alt="cover" onerror="this.onerror=null;this.closest('.list-row').querySelector('.list-cover').outerHTML=placeholderCover();">` : placeholderCover();
      const statusTag = b.status === 'read' ? '<span class="tag-read">read</span>' : '<span class="tag-unread">unread</span>';
      
      // Structure for summary (target for inline editing)
      const summaryText = b.summary ? `<div style="margin-top:8px;color:var(--muted);font-size:13px"><em>${escapeHtml(b.summary)}</em></div>` : `<div style="margin-top:8px;color:var(--muted);font-size:13px">(no summary)</div>`;

      return `
        <div class="list-row" data-id="${b.id}">
          ${coverHtml}
          <div class="meta">
            <b>${escapeHtml(b.title)}</b>
            <small>${escapeHtml(b.author)} • ${escapeHtml(b.year || '')}</small>
            <div style="margin-top:8px;">${statusTag}</div>
            <div class="summary-text-container">${summaryText}</div>
          </div>
          <div class="controls">
            <button class="btn small-btn read" data-action="toggle">Toggle</button>
            <button class="btn small-btn" data-action="edit">Edit</button>
            <button class="btn small-btn danger" data-action="delete">Delete</button>
          </div>
        </div>
      `;
    }).join('');

    // Attach event handlers to newly rendered elements
    document.querySelectorAll('.list-row').forEach(row => {
      const id = Number(row.getAttribute('data-id'));
      row.querySelector('[data-action="toggle"]').addEventListener('click', () => toggleStatus(id));
      row.querySelector('[data-action="edit"]').addEventListener('click', () => editSummary(id)); 
      row.querySelector('[data-action="delete"]').addEventListener('click', () => deleteBook(id));
    });
  }

  // Clears all books (Mass Delete operation)
  clearAllBtn.addEventListener('click', () => {
    if (!confirm('Clear all books?')) return;
    saveAndRender([]);
    showToast('All cleared.');
  });

  refreshBtn.addEventListener('click', render);

  // Initial render on load
  render();
});
