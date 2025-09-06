document.addEventListener('DOMContentLoaded', async () => {
    const listNameEl = document.getElementById('list-name');
    const listView = document.getElementById('grocery-list-view');
    const downloadBtn = document.getElementById('download-pdf-btn');
    const { jsPDF } = window.jspdf;

    const params = new URLSearchParams(window.location.search);
    const listId = params.get('id');

    if (!listId) {
        window.location.href = '/past-lists.html';
        return;
    }

    let currentList = null;

    try {
        const response = await fetch(`/api/past-lists/${listId}`);
        if (!response.ok) {
            if (response.status === 401) window.location.href = '/';
            throw new Error('List not found.');
        }
        currentList = await response.json();
        
        listNameEl.textContent = currentList.list_name;
        document.title = `${currentList.list_name} - Grocery App`;
        
        if (currentList.items.length > 0) {
            currentList.items.forEach(item => {
                const li = document.createElement('li');
                li.textContent = `${item.name} - ${item.quantity} ${item.unit}`;
                listView.appendChild(li);
            });
        } else {
            listView.innerHTML = '<li>This list is empty.</li>';
        }

    } catch (error) {
        listNameEl.textContent = 'Error';
        listView.innerHTML = `<li>${error.message}</li>`;
    }

    downloadBtn.addEventListener('click', () => {
        if (!currentList || currentList.items.length === 0) {
            alert('Cannot download an empty list.');
            return;
        }

        const doc = new jsPDF();
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text(currentList.list_name, 105, 20, null, null, 'center');
        
        doc.setLineWidth(0.5);
        doc.line(20, 25, 190, 25);
        
        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');

        let yPosition = 40;
        currentList.items.forEach((item, index) => {
            if (yPosition > 280) { // Add new page
                doc.addPage();
                yPosition = 20;
            }
            const itemText = `${index + 1}. ${item.name} - ${item.quantity} ${item.unit}`;
            doc.text(itemText, 20, yPosition);
            yPosition += 10;
        });

        const filename = `${currentList.list_name.replace(/ /g, '_')}.pdf`;
        doc.save(filename);
    });
});

