/**
 * upload.js — Multi-image file picker with preview grid.
 * Attaches to #imageFileInput / #previewGrid / #uploadCount.
 * Exposes window.getSelectedFiles() for admin.js to read.
 */

(function () {
    // selectedFiles is a mutable array we manage manually
    // (FileList is read-only, so we maintain our own array)
    let selectedFiles = [];

    const fileInput   = document.getElementById('imageFileInput');
    const previewGrid = document.getElementById('previewGrid');
    const uploadCount = document.getElementById('uploadCount');

    if (!fileInput) return; // not on admin page

    fileInput.addEventListener('change', () => {
        const newFiles = Array.from(fileInput.files);
        newFiles.forEach(file => {
            // Avoid duplicates by name+size
            const isDupe = selectedFiles.some(f => f.name === file.name && f.size === file.size);
            if (!isDupe) selectedFiles.push(file);
        });
        // Reset input so same file can be re-added after removal
        fileInput.value = '';
        renderPreviews();
    });

    function renderPreviews() {
        previewGrid.innerHTML = '';

        selectedFiles.forEach((file, index) => {
            const item = document.createElement('div');
            item.className = 'preview-item';

            const img = document.createElement('img');
            img.alt = file.name;

            const reader = new FileReader();
            reader.onload = (e) => { img.src = e.target.result; };
            reader.readAsDataURL(file);

            const removeBtn = document.createElement('button');
            removeBtn.className = 'preview-item__remove';
            removeBtn.type = 'button';
            removeBtn.textContent = '✕';
            removeBtn.setAttribute('aria-label', `Remove ${file.name}`);
            removeBtn.addEventListener('click', () => {
                selectedFiles.splice(index, 1);
                renderPreviews();
            });

            item.appendChild(img);
            item.appendChild(removeBtn);
            previewGrid.appendChild(item);
        });

        const count = selectedFiles.length;
        uploadCount.textContent = count === 0
            ? 'No photos selected'
            : `${count} photo${count !== 1 ? 's' : ''} selected`;
    }

    // Expose to admin.js
    window.getSelectedFiles = () => selectedFiles;
})();
