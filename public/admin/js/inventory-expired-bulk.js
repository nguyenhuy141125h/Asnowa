(() => {
    const form = document.querySelector("[data-expired-bulk-form]");
    if (!form) return;

    const boxes = [...form.querySelectorAll("[data-expired-batch]")];
    const selectAll = form.querySelector("[data-expired-select-all]");
    const countLabel = form.querySelector("[data-expired-selection-count]");
    const submit = form.querySelector("[data-expired-submit]");

    const update = () => {
        const selectedCount = boxes.filter((box) => box.checked).length;
        if (countLabel) countLabel.textContent = `${selectedCount} lô đã chọn`;
        if (submit) submit.disabled = selectedCount === 0;
        if (selectAll) {
            selectAll.checked = boxes.length > 0 && selectedCount === boxes.length;
            selectAll.indeterminate = selectedCount > 0 && selectedCount < boxes.length;
        }
    };

    boxes.forEach((box) => box.addEventListener("change", update));
    selectAll?.addEventListener("change", () => {
        boxes.forEach((box) => {
            box.checked = selectAll.checked;
        });
        update();
    });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const selected = boxes.filter((box) => box.checked);
        if (!selected.length) return;

        const destination = new URL(form.action, window.location.href);
        selected.forEach((box) => destination.searchParams.append(box.name, box.value));
        window.location.assign(destination.toString());
    });
    update();
})();
