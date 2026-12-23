(() => {
    const form = document.querySelector('[data-inventory-live-create]');
    if (!form) return;

    const unitSelect = form.elements.namedItem('unit');
    const customUnitField = form.querySelector('[data-custom-unit-field]');
    const customUnitInput = form.elements.namedItem('custom_unit');
    const unitLabel = form.querySelector('[data-create-unit]');
    const unitCopy = form.querySelector('[data-create-unit-copy]');

    const updateUnit = () => {
        const isCustom = unitSelect.value === '__custom';
        customUnitField.hidden = !isCustom;
        customUnitInput.required = isCustom;
        const unit = (isCustom ? customUnitInput.value : unitSelect.value).trim() || 'đơn vị';
        unitLabel.textContent = unit;
        unitCopy.textContent = unit;
    };

    unitSelect.addEventListener('change', updateUnit);
    customUnitInput.addEventListener('input', updateUnit);
    updateUnit();
})();
