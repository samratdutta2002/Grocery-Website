document.addEventListener('DOMContentLoaded', async () => {
    // --- DOM ELEMENT REFERENCES ---
    const itemsContainer = document.getElementById('items-container');
    const searchInput = document.getElementById('item-search');
    const saveListBtn = document.getElementById('save-list-btn');

    // --- STATE MANAGEMENT ---
    // This is the "memory" that holds the user's selections.
    // The key is the item ID, and the value is an object with the selection details.
    // e.g., { 5: { name: 'Milk', quantity: 2, unit: 'litre' } }
    const selectionState = new Map(); 
    let allItems = []; // Master list of all available grocery items.

    // --- INITIALIZATION ---
    // Redirect user to login page if they are not authenticated.
    const sessionRes = await fetch('/api/session');
    if (!(await sessionRes.json()).authenticated) {
        window.location.href = '/';
        return;
    }
    
    /**
     * Fetches all grocery items from the server and triggers the initial render.
     */
    const initialize = async () => {
        try {
            const response = await fetch('/api/grocery-items');
            if (!response.ok) throw new Error('Failed to fetch items');
            allItems = await response.json();
            renderItems(allItems);
        } catch (error) {
            itemsContainer.innerHTML = `<p class="error-message">${error.message}</p>`;
        }
    };

    /**
     * Renders a list of items to the DOM, grouped by category.
     * It checks the `selectionState` to restore any user selections.
     * @param {Array} itemsToRender The array of item objects to display.
     */
    const renderItems = (itemsToRender) => {
        itemsContainer.innerHTML = '';
        const groupedItems = itemsToRender.reduce((acc, item) => {
            (acc[item.category] = acc[item.category] || []).push(item);
            return acc;
        }, {});

        for (const category in groupedItems) {
            const categoryHeader = document.createElement('h2');
            categoryHeader.className = 'category-header';
            categoryHeader.textContent = category;
            itemsContainer.appendChild(categoryHeader);

            groupedItems[category].forEach(item => {
                const isSelected = selectionState.has(item.id);
                const selection = isSelected ? selectionState.get(item.id) : {};

                const itemEl = document.createElement('div');
                itemEl.className = 'item-entry';
                itemEl.innerHTML = `
                    <input type="checkbox" id="check-${item.id}" data-item-id="${item.id}" ${isSelected ? 'checked' : ''}>
                    <label for="check-${item.id}" class="item-name">${item.name}</label>
                    <input type="number" class="item-quantity" min="1" value="${isSelected ? selection.quantity : item.default_quantity}" ${!isSelected ? 'disabled' : ''}>
                    <select class="item-unit" ${!isSelected ? 'disabled' : ''}>
                        ${item.units.map(u => `<option value="${u}" ${u === (isSelected ? selection.unit : item.default_unit) ? 'selected' : ''}>${u}</option>`).join('')}
                    </select>
                `;
                itemsContainer.appendChild(itemEl);
            });
        }
    };

    // --- EVENT HANDLERS ---

    /**
     * Handles all clicks and changes within the items container to update the state.
     */
    itemsContainer.addEventListener('change', (e) => {
        const target = e.target;
        const entry = target.closest('.item-entry');
        if (!entry) return;

        const checkbox = entry.querySelector('input[type="checkbox"]');
        const itemId = parseInt(checkbox.dataset.itemId, 10);
        const qtyInput = entry.querySelector('.item-quantity');
        const unitSelect = entry.querySelector('.item-unit');
        const itemName = entry.querySelector('.item-name').textContent;

        if (checkbox.checked) {
            // Add or update the item in our selection "memory"
            selectionState.set(itemId, {
                name: itemName,
                quantity: qtyInput.value,
                unit: unitSelect.value
            });
            // Ensure controls are enabled
            qtyInput.disabled = false;
            unitSelect.disabled = false;
        } else {
            // Remove the item from our selection "memory"
            selectionState.delete(itemId);
            // Disable controls
            qtyInput.disabled = true;
            unitSelect.disabled = true;
        }
    });

    /**
     * Filters the items based on the search input and re-renders the list.
     */
    searchInput.addEventListener('input', () => {
        const searchTerm = searchInput.value.toLowerCase();
        const filteredItems = allItems.filter(item => item.name.toLowerCase().includes(searchTerm));
        renderItems(filteredItems);
    });

    /**
     * Saves the current list by reading from the `selectionState`.
     */
    saveListBtn.addEventListener('click', async () => {
        if (selectionState.size === 0) {
            return alert('Please select at least one item.');
        }

        // Convert the Map of selections into an array for the API
        const selectedItems = Array.from(selectionState.values());

        const date = new Date();
        const month = date.toLocaleString('default', { month: 'long' });
        const year = date.getFullYear();
        const listName = `Grocery List - ${month} ${year}`;
        
        const response = await fetch('/api/save-list', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ listName, items: selectedItems })
        });
        
        if (response.ok) {
            alert('List saved successfully!');
            window.location.href = '/past-lists.html';
        } else {
            alert('Failed to save list.');
        }
    });

    // --- INITIAL LOAD ---
    initialize();
});

