(() => {
    const modes = [...document.querySelectorAll("[data-promotion-mode]")];
    const codeFields = document.querySelector("[data-promotion-code-fields]");
    if (!modes.length || !codeFields) return;
    const discountType = codeFields.querySelector("[data-discount-type]");
    const discountValue = codeFields.querySelector('[name="discount_value"]');
    const discountHint = codeFields.querySelector("[data-discount-value-hint]");

    const syncDiscountType = () => {
        if (!discountType || !discountValue) return;
        const isPercent = discountType.value === "percent";
        discountValue.max = isPercent ? "100" : "999999999";
        discountValue.placeholder = isPercent ? "Ví dụ: 15" : "Ví dụ: 20.000";
        if (discountHint) discountHint.textContent = isPercent
            ? "Nhập phần trăm giảm (tối đa 100%)."
            : "Nhập số tiền giảm bằng đồng.";
    };

    const syncMode = (clearWhenHidden = false) => {
        const isCodePromotion = modes.find((input) => input.checked)?.value === "code";
        codeFields.hidden = !isCodePromotion;
        codeFields.querySelectorAll("input, select").forEach((field) => {
            field.disabled = !isCodePromotion;
            if (!isCodePromotion && clearWhenHidden) field.value = "";
        });
    };

    syncMode();
    modes.forEach((input) => input.addEventListener("change", () => syncMode(true)));
    syncDiscountType();
    discountType?.addEventListener("change", syncDiscountType);
})();
