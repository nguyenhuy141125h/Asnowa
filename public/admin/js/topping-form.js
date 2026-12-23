(() => {
    const form = document.querySelector('.topping-form');
    if (!form) return;
    const content = form.querySelector('[data-topping-recipes]');
    const rows = form.querySelector('[data-recipe-rows]');
    const template = form.querySelector('[data-recipe-template]');
    const empty = form.querySelector('[data-recipe-empty]');
    const add = form.querySelector('[data-recipe-add]');
    let nextIndex = Math.max(-1, ...[...rows.querySelectorAll('[data-recipe-item]')]
        .map(select => Number(select.name.match(/recipes\[(\d+)\]/)?.[1] ?? -1))) + 1;

    const refresh = () => {
        const tracked = form.querySelector('[name="inventory_mode"]:checked')?.value === 'tracked';
        content.hidden = !tracked;
        rows.querySelectorAll('select, input').forEach(field => { field.disabled = !tracked; });
        empty.hidden = rows.querySelector('[data-recipe-row]') !== null;

        const chosen = new Set([...rows.querySelectorAll('[data-recipe-item]')].map(select => select.value).filter(Boolean));
        rows.querySelectorAll('[data-recipe-item]').forEach(select => {
            select.querySelectorAll('option').forEach(option => {
                option.disabled = Boolean(option.value && option.value !== select.value && chosen.has(option.value));
            });
            const option = select.selectedOptions[0];
            const row = select.closest('[data-recipe-row]');
            row.querySelector('[data-recipe-unit]').textContent = option?.dataset.unit || '';
            row.querySelector('[data-recipe-stock]').textContent = option?.dataset.stock
                ? `${Number(option.dataset.stock).toLocaleString('vi-VN', { maximumFractionDigits: 3 })} ${option.dataset.unit}`
                : '—';
        });
        add.disabled = ![...template.content.querySelectorAll('option[value]')].some(option =>
            option.value && !chosen.has(option.value)
        );
    };

    add.addEventListener('click', () => {
        const row = template.content.firstElementChild.cloneNode(true);
        row.querySelector('[data-recipe-item]').name = `recipes[${nextIndex}][inventory_item_id]`;
        row.querySelector('input').name = `recipes[${nextIndex}][quantity]`;
        nextIndex += 1;
        rows.append(row);
        refresh();
        row.querySelector('select').focus();
    });
    rows.addEventListener('change', event => {
        if (event.target.matches('[data-recipe-item]')) refresh();
    });
    rows.addEventListener('click', event => {
        if (!event.target.closest('[data-recipe-remove]')) return;
        event.target.closest('[data-recipe-row]').remove();
        refresh();
    });
    form.querySelectorAll('[name="inventory_mode"]').forEach(radio => radio.addEventListener('change', refresh));
    refresh();
})();
