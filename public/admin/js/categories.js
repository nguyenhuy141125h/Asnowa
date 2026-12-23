(() => {
    const form = document.querySelector('#category-create-form');
    if (!form) return;

    const imageInput = document.querySelector('#category-image');
    const preview = document.querySelector('#category-image-preview');
    const previewMessage = document.querySelector('#image-preview-message');
    const submit = form.querySelector('button[type="submit"]');
    const submitLabel = submit.querySelector('[data-submit-label]');
    const idleSubmitLabel = submitLabel.textContent.trim();
    let imageUrl = null;

    imageInput.addEventListener('change', () => {
        if (imageUrl) URL.revokeObjectURL(imageUrl);
        imageUrl = null;
        preview.hidden = true;
        preview.removeAttribute('src');
        previewMessage.textContent = '';
        imageInput.setCustomValidity('');

        const file = imageInput.files[0];
        if (!file) return;

        let error = '';
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            error = 'Vui lòng chọn ảnh JPG, PNG hoặc WEBP.';
        } else if (file.size > 2 * 1024 * 1024) {
            error = 'Ảnh không được vượt quá 2 MB.';
        }

        if (error) {
            imageInput.setCustomValidity(error);
            previewMessage.textContent = error;
            return;
        }

        imageUrl = URL.createObjectURL(file);
        preview.src = imageUrl;
        preview.hidden = false;
    });

    form.addEventListener('submit', (event) => {
        if (!form.reportValidity() || submit.disabled) {
            event.preventDefault();
            return;
        }
        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
        submitLabel.textContent = 'Đang lưu…';
    });

    window.addEventListener('pageshow', () => {
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
        submitLabel.textContent = idleSubmitLabel;
    });
})();
