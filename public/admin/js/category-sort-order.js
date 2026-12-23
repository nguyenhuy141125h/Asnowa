(() => {
    'use strict';

    const showToast = (message, type = 'success') => {
        let toast = document.querySelector('.snowa-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'snowa-toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.dataset.type = type;
        toast.classList.add('is-visible');
        window.clearTimeout(toast.hideTimer);
        toast.hideTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3000);
    };

    const getTarget = (event) => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        return target?.closest('[data-category-order-open], [data-category-order-cancel]');
    };

    document.addEventListener('click', (event) => {
        const target = getTarget(event);
        if (!target) return;

        const row = target.closest('.category-row');
        const editor = row?.querySelector('.category-order-editor');
        const trigger = row?.querySelector('[data-category-order-open]');
        const input = editor?.querySelector('input[name="sort_order"]');
        const feedback = editor?.querySelector('.category-order-feedback');
        if (!row || !editor || !input) return;

        if (target.hasAttribute('data-category-order-open')) {
            event.preventDefault();
            row.dataset.previousSortOrder = input.value;
            if (feedback) feedback.textContent = '';
            if (trigger) trigger.hidden = true;
            editor.hidden = false;
            input.focus();
            input.select();
            return;
        }

        event.preventDefault();
        input.value = row.dataset.previousSortOrder ?? row.dataset.sortOrder ?? input.value;
        editor.hidden = true;
        if (trigger) trigger.hidden = false;
        if (feedback) feedback.textContent = '';
    });

    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        const editor = event.target.closest?.('.category-order-editor');
        if (!editor) return;
        const cancel = editor.querySelector('[data-category-order-cancel]');
        cancel?.click();
    });

    const sortRows = (container) => {
        const rows = [...container.querySelectorAll('.category-row[data-sort-order]')];
        rows.sort((a, b) => {
            const orderDifference = Number(a.dataset.sortOrder) - Number(b.dataset.sortOrder);
            return orderDifference || Number(b.dataset.categoryId) - Number(a.dataset.categoryId);
        });
        rows.forEach((row) => container.appendChild(row));
    };

    document.addEventListener('submit', async (event) => {
        const form = event.target.closest?.('.category-order-editor');
        if (!form) return;

        event.preventDefault();
        const row = form.closest('.category-row');
        const input = form.querySelector('input[name="sort_order"]');
        const trigger = row?.querySelector('[data-category-order-open]');
        const display = trigger?.querySelector('[data-category-order-label]');
        const feedback = form.querySelector('.category-order-feedback');
        const saveButton = form.querySelector('button[type="submit"]');
        if (!row || !input || !form.action) return;

        const sortOrder = Number(input.value);
        if (!Number.isInteger(sortOrder) || sortOrder < 0) {
            input.setCustomValidity('Vui lòng nhập số thứ tự từ 0 trở lên.');
            input.reportValidity();
            input.setCustomValidity('');
            return;
        }

        const csrf = form.querySelector('input[name="_token"]')?.value;
        const originalText = saveButton?.textContent;
        if (saveButton) {
            saveButton.disabled = true;
            saveButton.setAttribute('aria-busy', 'true');
        }
        if (feedback) feedback.textContent = 'Đang lưu…';

        try {
            const response = await fetch(form.action, {
                method: 'PATCH',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': csrf || '',
                },
                body: JSON.stringify({ sort_order: sortOrder }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                const validationMessage = data.errors?.sort_order?.[0];
                throw new Error(validationMessage || data.message || 'Không thể cập nhật thứ tự.');
            }

            const savedOrder = Number(data.sort_order ?? sortOrder);
            row.dataset.sortOrder = String(savedOrder);
            input.value = String(savedOrder);
            row.dataset.previousSortOrder = String(savedOrder);
            if (display) display.textContent = `Thứ tự ${savedOrder}`;
            if (trigger) trigger.setAttribute('aria-label', `Sửa thứ tự ${savedOrder}`);
            form.hidden = true;
            if (trigger) trigger.hidden = false;
            if (feedback) feedback.textContent = 'Đã lưu';

            const container = row.parentElement;
            if (container) sortRows(container);
            showToast(data.message || 'Đã cập nhật thứ tự thành công.');
            window.dispatchEvent(new CustomEvent('snowa:status-updated', {
                detail: { categoryId: row.dataset.categoryId, sortOrder: savedOrder },
            }));
        } catch (error) {
            if (feedback) feedback.textContent = error.message || 'Có lỗi xảy ra, vui lòng thử lại.';
            showToast(error.message || 'Cập nhật thất bại. Vui lòng thử lại.', 'error');
        } finally {
            if (saveButton) {
                saveButton.disabled = false;
                saveButton.removeAttribute('aria-busy');
                if (originalText) saveButton.textContent = originalText;
            }
        }
    });
})();
