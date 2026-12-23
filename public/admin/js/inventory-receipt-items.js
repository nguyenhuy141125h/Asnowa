(() => {
    const form = document.querySelector('[data-live-receipt-form]');
    if (!form) return;

    const body = form.querySelector('[data-live-receipt-rows]');
    const money = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
    let nextIndex = Math.max(-1, ...Array.from(body.querySelectorAll('[data-live-item]'),
        (field) => Number(field.name.match(/items\[(\d+)\]/)?.[1] ?? -1))) + 1;

    const update = () => {
        let total = 0;
        Array.from(body.rows).forEach((row) => {
            const selected = row.querySelector('[data-live-item]')?.selectedOptions[0];
            row.querySelector('[data-live-unit]').textContent = selected?.dataset.unit || '—';
            const quantity = Number(row.querySelector('[data-live-quantity]')?.value) || 0;
            const price = Number(row.querySelector('[data-live-price]')?.value) || 0;
            const lineTotal = selected?.value ? quantity * price : 0;
            row.querySelector('[data-live-line-total]').textContent = `${money.format(lineTotal)} ₫`;
            total += lineTotal;
        });
        form.querySelector('[data-live-count]').textContent = String(Array.from(body.querySelectorAll('[data-live-item]'))
            .filter((select) => select.value).length);
        form.querySelector('[data-live-total]').textContent = `${money.format(total)} ₫`;
        form.querySelector('[data-live-add]').disabled = body.rows.length >= 100;
    };

    form.querySelector('[data-live-add]')?.addEventListener('click', () => {
        if (body.rows.length >= 100) return;
        const row = body.rows[0].cloneNode(true);
        row.querySelectorAll('input, select').forEach((field) => {
            field.name = field.name.replace(/items\[\d+\]/, `items[${nextIndex}]`);
            field.value = field.matches('[data-live-quantity]') ? '1' : '';
        });
        nextIndex += 1;
        body.append(row);
        update();
    });
    body.addEventListener('input', update);
    body.addEventListener('change', update);
    body.addEventListener('click', (event) => {
        if (!event.target.closest('[data-live-remove]') || body.rows.length < 2) return;
        event.target.closest('tr').remove();
        update();
    });
    update();
})();
