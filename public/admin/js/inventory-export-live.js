(() => {
    const form = document.querySelector('[data-live-export]');
    if (!form) return;

    const body = form.querySelector('[data-live-export-rows]');
    const addButton = form.querySelector('[data-export-add]');
    const quantityFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 });
    const reasonFields = Array.from(form.querySelectorAll('[name="reason"]'));
    let nextIndex = Math.max(-1, ...Array.from(body.querySelectorAll('[data-export-item]'), (field) => Number(field.name.match(/items\[(\d+)\]/)?.[1] ?? -1))) + 1;

    const batchesFor = (option) => {
        try { return JSON.parse(option?.dataset.batches || '[]'); } catch { return []; }
    };

    const daysUntil = (date) => {
        if (!date) return null;
        const [year, month, day] = date.split('-').map(Number);
        if (!year || !month || !day) return null;
        const today = new Date();
        const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
        return Math.round((Date.UTC(year, month - 1, day) - todayUtc) / 86400000);
    };

    const batchIsExpired = (batch) => {
        const days = daysUntil(batch.expiresOn);
        return Boolean(batch.expired) || (days !== null && days < 0);
    };

    const usedBatchIds = (currentRow) => new Set(
        Array.from(body.rows)
            .filter((row) => row !== currentRow)
            .map((row) => row.querySelector('[data-export-batch]')?.value)
            .filter(Boolean)
            .map(String)
    );

    const syncItemOptions = (select, reason, row) => {
        const usedBatches = usedBatchIds(row);
        Array.from(select.options).forEach((option) => {
            if (!option.value) return;
            const baseLabel = option.dataset.baseLabel || option.textContent;
            option.dataset.baseLabel = baseLabel;
            const allMatchingBatches = batchesFor(option).filter((batch) =>
                batchIsExpired(batch) === (reason === 'expired')
            );
            const matchingBatches = allMatchingBatches.filter((batch) => !usedBatches.has(String(batch.id)));
            option.disabled = matchingBatches.length === 0;
            option.classList.toggle('is-unavailable', option.disabled);

            if (option.disabled) {
                option.textContent = allMatchingBatches.length > 0
                    ? `${baseLabel} — đã chọn hết ${allMatchingBatches.length} lô phù hợp`
                    : `${baseLabel} — không có lô ${reason === 'expired' ? 'hết hạn' : 'phù hợp'}`;
            } else if (matchingBatches.length < allMatchingBatches.length) {
                option.textContent = `${baseLabel} — còn ${matchingBatches.length} lô khác`;
            } else {
                option.textContent = baseLabel;
            }
        });
        if (select.selectedOptions[0]?.disabled) select.value = '';
    };

    const updateRow = (row, preserveBatch = false) => {
        const itemSelect = row.querySelector('[data-export-item]');
        const batchSelect = row.querySelector('[data-export-batch]');
        const batchStock = row.querySelector('[data-export-batch-stock]');
        const totalStock = row.querySelector('[data-export-total-stock]');
        const quantity = row.querySelector('[data-export-quantity]');
        const expiryQuantityNote = row.querySelector('[data-expiry-quantity-note]');
        const reason = form.querySelector('[name="reason"]:checked')?.value || 'waste';
        const usedBatches = usedBatchIds(row);
        syncItemOptions(itemSelect, reason, row);
        const itemOption = itemSelect?.selectedOptions[0];
        const previousBatch = preserveBatch ? (batchSelect.dataset.initialBatch || batchSelect.value) : '';
        const batches = batchesFor(itemOption);

        totalStock.textContent = itemOption?.dataset.stock
            ? `Tổng tồn: ${quantityFormat.format(Number(itemOption.dataset.stock))} ${itemOption.dataset.unit}`
            : '';

        batchSelect.replaceChildren(new Option(itemOption?.value ? 'Chọn lô xuất' : 'Chọn nguyên liệu trước', ''));
        batches.forEach((batch) => {
            const days = daysUntil(batch.expiresOn);
            const expired = batchIsExpired(batch);
            if (expired !== (reason === 'expired')) return;
            if (usedBatches.has(String(batch.id))) return;
            const expiry = batch.expires ? `HSD ${batch.expires}` : 'Không có HSD';
            const status = expired
                ? `Quá hạn ${Math.max(1, Math.abs(days ?? 0))} ngày`
                : days === null ? '' : days === 0 ? 'Hết hạn hôm nay' : `Còn ${days} ngày`;
            const parts = [status, batch.name || 'Lô chưa đặt tên', expiry, batch.receipt ? `Phiếu ${batch.receipt}` : '', `Còn ${quantityFormat.format(Number(batch.remaining))} ${itemOption?.dataset.unit || ''}`].filter(Boolean);
            const label = parts.join('  —  ');
            const option = new Option(label, batch.id);
            option.dataset.remaining = batch.remaining;
            option.dataset.expired = expired ? '1' : '0';
            option.className = expired ? 'is-expired' : 'is-valid';
            batchSelect.add(option);
        });
        batchSelect.disabled = !itemOption?.value || batchSelect.options.length < 2;
        if (itemOption?.value && batchSelect.options.length < 2) batchSelect.options[0].textContent = 'Không còn lô phù hợp với lý do xuất';
        if (previousBatch && Array.from(batchSelect.options).some((option) => option.value === String(previousBatch))) {
            batchSelect.value = previousBatch;
        }
        delete batchSelect.dataset.initialBatch;

        const selectedBatch = batchSelect.selectedOptions[0];
        const remaining = Number(selectedBatch?.dataset.remaining || 0);
        batchStock.textContent = selectedBatch?.value ? `${quantityFormat.format(remaining)} ${itemOption?.dataset.unit || ''}` : '';
        quantity.disabled = !selectedBatch?.value;
        quantity.max = selectedBatch?.value ? String(remaining) : '';
        if (selectedBatch?.value && quantity.value !== '' && Number(quantity.value) > remaining) {
            quantity.value = String(remaining);
        }
        if (reason === 'expired' && selectedBatch?.value) {
            quantity.value = String(remaining);
        }
        if (!selectedBatch?.value && (!preserveBatch || previousBatch)) quantity.value = '';
        if (expiryQuantityNote) expiryQuantityNote.hidden = reason !== 'expired' || !selectedBatch?.value;

        row.classList.toggle('has-expired-batch', selectedBatch?.dataset.expired === '1');
    };

    const updateAllRows = () => Array.from(body.rows).forEach((row) => updateRow(row, true));

    addButton?.addEventListener('click', () => {
        const row = body.rows[0].cloneNode(true);
        row.querySelectorAll('input, select').forEach((field) => {
            field.name = field.name.replace(/items\[\d+\]/, `items[${nextIndex}]`);
            field.value = '';
            if (field.matches('[data-export-batch]')) field.dataset.initialBatch = '';
        });
        nextIndex += 1;
        body.append(row);
        updateAllRows();
        updateRemoveButtons();
        row.querySelector('[data-export-item]')?.focus();
    });

    const updateRemoveButtons = () => {
        Array.from(body.querySelectorAll('[data-export-remove]')).forEach((button) => {
            button.disabled = body.rows.length < 2;
            button.title = button.disabled ? 'Phiếu cần ít nhất một dòng nguyên liệu' : 'Bỏ nguyên liệu này';
        });
    };

    body.addEventListener('change', (event) => {
        const row = event.target.closest('tr');
        if (!row) return;
        if (event.target.matches('[data-export-item]')) {
            row.querySelector('[data-export-quantity]').value = '';
            updateAllRows();
        } else if (event.target.matches('[data-export-batch]')) {
            updateAllRows();
        }
        updateRemoveButtons();
    });

    body.addEventListener('input', (event) => {
        const quantity = event.target.closest('[data-export-quantity]');
        if (!quantity || quantity.disabled || quantity.value === '') return;

        const maximum = Number(quantity.max);
        const entered = Number(quantity.value);
        if (Number.isFinite(maximum) && Number.isFinite(entered) && entered > maximum) {
            quantity.value = String(maximum);
        }
    });

    reasonFields.forEach((field) => field.addEventListener('change', updateAllRows));
    body.addEventListener('click', (event) => {
        const remove = event.target.closest('[data-export-remove]');
        if (!remove || body.rows.length < 2) return;
        remove.closest('tr').remove();
        updateAllRows();
        updateRemoveButtons();
    });

    updateAllRows();
    updateRemoveButtons();
})();
