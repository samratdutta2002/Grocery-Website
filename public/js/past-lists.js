document.addEventListener('DOMContentLoaded', async () => {
    const listContainer = document.getElementById('past-lists-container');
    const loadingMessage = document.getElementById('loading-message');

    try {
        const response = await fetch('/api/past-lists');
        if (!response.ok) {
            if (response.status === 401) window.location.href = '/';
            throw new Error('Failed to fetch lists.');
        }

        const lists = await response.json();
        loadingMessage.style.display = 'none';

        if (lists.length === 0) {
            listContainer.innerHTML = '<p>You have not saved any lists yet.</p>';
            return;
        }

        lists.forEach(list => {
            const listEl = document.createElement('div');
            listEl.className = 'list-item';
            const listDate = new Date(list.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
            
            listEl.innerHTML = `
                <div>
                    <a href="/view-list.html?id=${list.id}">${list.list_name}</a>
                    <small style="display: block; color: #777;">Created on ${listDate}</small>
                </div>
                <div class="list-actions">
                    <button class="button button-danger delete-btn">Delete</button>
                </div>
            `;
            listContainer.appendChild(listEl);

            listEl.querySelector('.delete-btn').addEventListener('click', async () => {
                if (confirm(`Are you sure you want to delete "${list.list_name}"?`)) {
                    const deleteRes = await fetch(`/api/past-lists/${list.id}`, { method: 'DELETE' });
                    if (deleteRes.ok) {
                        listEl.remove();
                    } else {
                        alert('Failed to delete list.');
                    }
                }
            });
        });

    } catch (error) {
        loadingMessage.textContent = 'Error loading past lists.';
        console.error('Error:', error);
    }
});

