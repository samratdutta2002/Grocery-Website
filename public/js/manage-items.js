document.addEventListener('DOMContentLoaded', () => {
    // --- STATE ---
    let allItems = [];
    let allCategories = [];

    // --- DOM ELEMENTS ---
    const itemListContainer = document.getElementById('item-list');
    const loadingMessage = document.getElementById('loading-message');
    const addForm = document.getElementById('add-item-form');
    const editModal = document.getElementById('edit-item-modal');
    const editForm = document.getElementById('edit-item-form');
    
    // --- HELPER FUNCTIONS ---
    const updateUnitDropdown = (unitsInput, unitSelect) => {
        const units = unitsInput.value.split(',').map(u => u.trim()).filter(Boolean);
        const currentSelection = unitSelect.value;
        unitSelect.innerHTML = '';
        units.forEach(unit => {
            const option = document.createElement('option');
            option.value = unit;
            option.textContent = unit;
            unitSelect.appendChild(option);
        });
        if (units.includes(currentSelection)) {
            unitSelect.value = currentSelection;
        }
    };

    const populateCategoryDropdowns = (selectElements) => {
        selectElements.forEach(select => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">-- Select a Category --</option>';
            allCategories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat;
                option.textContent = cat;
                select.appendChild(option);
            });
            select.innerHTML += '<option value="add_new">++ Add New Category ++</option>';
            if (allCategories.includes(currentValue)) {
                select.value = currentValue;
            }
        });
    };
    
    // --- RENDER FUNCTION ---
    const render = () => {
        itemListContainer.innerHTML = '';
        if (allItems.length === 0) {
            itemListContainer.innerHTML = '<p>No items found. Add one above.</p>';
        }
        allItems.forEach(item => {
            const itemEl = document.createElement('div');
            itemEl.className = 'grocery-item';
            itemEl.innerHTML = `
                <div class="item-details">
                    <span class="item-name">${item.name}</span>
                    <small class="item-category">Category: ${item.category}</small>
                </div>
                <div class="item-actions">
                    <button class="button button-secondary edit-btn">Edit</button>
                    <button class="button button-danger delete-btn">Delete</button>
                </div>
            `;
            itemEl.querySelector('.edit-btn').addEventListener('click', () => openEditModal(item));
            itemEl.querySelector('.delete-btn').addEventListener('click', () => deleteItem(item.id, item.name));
            itemListContainer.appendChild(itemEl);
        });

        populateCategoryDropdowns([
            document.getElementById('add-category'),
            document.getElementById('edit-category')
        ]);
    };

    // --- API & DATA LOGIC ---
    const fetchDataAndRender = async () => {
        try {
            loadingMessage.style.display = 'block';
            const response = await fetch('/api/grocery-items');
            if (!response.ok) throw new Error('Could not fetch items.');
            allItems = await response.json();
            allCategories = [...new Set(allItems.map(item => item.category))].sort();
            render();
        } catch (error) {
            itemListContainer.innerHTML = `<p class="error-message">${error.message}</p>`;
        } finally {
            loadingMessage.style.display = 'none';
        }
    };

    const openEditModal = (item) => {
        document.getElementById('edit-item-id').value = item.id;
        document.getElementById('edit-name').value = item.name;
        document.getElementById('edit-units').value = item.units.join(', ');
        document.getElementById('edit-default-quantity').value = item.default_quantity;
        
        const unitSelect = document.getElementById('edit-default-unit');
        updateUnitDropdown(document.getElementById('edit-units'), unitSelect);
        unitSelect.value = item.default_unit;

        document.getElementById('edit-category').value = item.category;
        document.getElementById('edit-new-category-container').style.display = 'none';
        
        editModal.style.display = 'flex';
    };

    const deleteItem = async (id, name) => {
        if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
        
        const response = await fetch(`/api/grocery-items/${id}`, { method: 'DELETE' });
        if (response.ok) {
            fetchDataAndRender();
        } else {
            alert('Failed to delete item.');
        }
    };
    
    // --- EVENT LISTENERS ---
    addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(addForm);
        const category = formData.get('category') === 'add_new' ? formData.get('new_category') : formData.get('category');
        const newItem = {
            name: formData.get('name'),
            units: formData.get('units').split(',').map(u => u.trim()).filter(Boolean),
            default_quantity: formData.get('default_quantity'),
            default_unit: formData.get('default_unit'),
            category
        };
        const response = await fetch('/api/grocery-items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newItem)
        });
        if (response.ok) {
            addForm.reset();
            document.getElementById('add-new-category-container').style.display = 'none';
            fetchDataAndRender();
        } else {
            alert('Failed to add item.');
        }
    });

    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-item-id').value;
        const formData = new FormData(editForm);
        const category = formData.get('category') === 'add_new' ? formData.get('new_category') : formData.get('category');
        const updatedItem = {
            name: formData.get('name'),
            units: formData.get('units').split(',').map(u => u.trim()).filter(Boolean),
            default_quantity: formData.get('default_quantity'),
            default_unit: formData.get('default_unit'),
            category
        };
        const response = await fetch(`/api/grocery-items/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedItem)
        });
        if (response.ok) {
            editModal.style.display = 'none';
            fetchDataAndRender();
        } else {
            alert('Failed to update item.');
        }
    });

    // Dynamic UI listeners
    document.getElementById('add-units').addEventListener('input', (e) => updateUnitDropdown(e.target, document.getElementById('add-default-unit')));
    document.getElementById('edit-units').addEventListener('input', (e) => updateUnitDropdown(e.target, document.getElementById('edit-default-unit')));
    document.getElementById('add-category').addEventListener('change', (e) => {
        document.getElementById('add-new-category-container').style.display = e.target.value === 'add_new' ? 'block' : 'none';
    });
    document.getElementById('edit-category').addEventListener('change', (e) => {
        document.getElementById('edit-new-category-container').style.display = e.target.value === 'add_new' ? 'block' : 'none';
    });
    editModal.querySelector('.close-button').addEventListener('click', () => editModal.style.display = 'none');
    
    // --- INITIALIZATION ---
    fetchDataAndRender();
});

