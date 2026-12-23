(() => {
    const page = document.querySelector(".page-create-product");
    if (!page) return;

    const form = page.querySelector(".create-product-form");
    if (!form) return;
    const selectAllToppings = form.querySelector('[data-topping-select-all]');
    const toppingChoices = [...form.querySelectorAll('[data-product-topping]')];
    const updateSelectAllToppings = () => {
        if (!selectAllToppings || toppingChoices.length === 0) return;
        const selectedCount = toppingChoices.filter((input) => input.checked).length;
        selectAllToppings.checked = selectedCount === toppingChoices.length;
        selectAllToppings.indeterminate = selectedCount > 0 && selectedCount < toppingChoices.length;
    };
    selectAllToppings?.addEventListener('change', () => {
        toppingChoices.forEach((input) => { input.checked = selectAllToppings.checked; });
        updateSelectAllToppings();
    });
    toppingChoices.forEach((input) => input.addEventListener('change', updateSelectAllToppings));
    updateSelectAllToppings();

    const initialRecipes = JSON.parse(form.dataset.initialRecipes || "{}");
    const skuPreview = form.querySelector('[data-product-sku]');
    const categoryInput = form.querySelector('[name="category_id"]');
    const miscSaleTypeField = form.querySelector('[data-misc-sale-type-field]');
    const miscSaleTypeInput = form.querySelector('[data-misc-sale-type]');
    const saleUnitInput = form.querySelector('[name="unit"]');
    const updateMiscSaleTypeField = () => {
        const isMisc = categoryInput?.selectedOptions[0]?.hasAttribute('data-misc-category') ?? false;
        if (miscSaleTypeField) miscSaleTypeField.hidden = !isMisc;
        if (miscSaleTypeInput) {
            miscSaleTypeInput.disabled = !isMisc;
            miscSaleTypeInput.required = isMisc;
        }
    };
    const updateSkuPreview = () => {
        if (!skuPreview) return;
        const categoryType = categoryInput?.selectedOptions[0]?.dataset.saleType || 'other';
        const isMisc = categoryInput?.selectedOptions[0]?.hasAttribute('data-misc-category') ?? false;
        const type = isMisc ? miscSaleTypeInput?.value : categoryType;
        skuPreview.value = type === 'food' ? skuPreview.dataset.skuFood
            : type === 'drink' ? skuPreview.dataset.skuDrink : '';
    };
    categoryInput?.addEventListener('change', () => {
        updateMiscSaleTypeField();
        updateSkuPreview();
    });
    miscSaleTypeInput?.addEventListener('change', updateSkuPreview);
    updateMiscSaleTypeField();
    updateSkuPreview();

    const recipeSaleUnit = form.querySelector('[data-recipe-sale-unit]');
    const updateRecipeSaleUnit = () => {
        if (recipeSaleUnit && saleUnitInput) {
            recipeSaleUnit.textContent = saleUnitInput.selectedOptions[0]?.textContent.trim().toLocaleLowerCase('vi') || 'đơn vị';
        }
    };
    saleUnitInput?.addEventListener('change', updateRecipeSaleUnit);
    updateRecipeSaleUnit();

    const updateSizePrices = () => {
        const selectedSizes = new Set(
            Array.from(form.querySelectorAll('input[name="size[]"]:checked')).map(
                (input) => input.value,
            ),
        );
        if (selectedSizes.size === 0) {
            const standardSize = form.querySelector('input[name="size[]"][value="standard"]');
            if (standardSize) {
                standardSize.checked = true;
                selectedSizes.add('standard');
            }
        }
        const priceTable = form.querySelector(".size-price-table");
        if (priceTable) priceTable.hidden = selectedSizes.size === 0;

        form.querySelectorAll("[data-size-price]").forEach((row) => {
            const isSelected = selectedSizes.has(row.dataset.sizePrice);
            row.hidden = !isSelected;
            const priceInput = row.querySelector('.size-price-input');
            if (priceInput) {
                priceInput.disabled = !isSelected;
                priceInput.required = isSelected;
            }
        });
        form.querySelectorAll('[data-custom-size-check]').forEach((input) => {
            const name = input.closest('.custom-size-tile')?.querySelector('.custom-size-name');
            if (name) name.required = input.checked;
        });
    };
    form.querySelectorAll('input[name="size[]"]').forEach((input) => {
        input.addEventListener("change", () => {
            updateSizePrices();
            updateRecipeSizes();
        });
    });
    updateSizePrices();

    const recipeSection = form.querySelector('[aria-labelledby="recipe-title"]');
    const recipeContent = recipeSection?.querySelector(
        ".recipe-tracking-content",
    );
    const recipeTabs = recipeSection?.querySelector(".recipe-size-tabs");
    const inventoryPicker = recipeSection?.querySelector(
        ".recipe-inventory-select",
    );
    const addIngredientButton = recipeSection?.querySelector(
        ".recipe-add-button",
    );
    const recipeRows = recipeSection?.querySelector(".recipe-table tbody");
    const recipeEmptyState = recipeSection?.querySelector(
        ".recipe-empty-state",
    );
    const recipeSizes = () => Array.from(form.querySelectorAll('input[name="size[]"]')).map((input) => ({
        id: input.value,
        label: input.closest('.custom-size-tile')?.querySelector('.custom-size-name')?.value.trim()
            || input.dataset.sizeLabel
            || input.closest('.size-tile')?.querySelector('span')?.textContent.trim()
            || 'Size mới',
    }));
    let inventoryItems = [];
    let recipeIngredients = [];
    let activeRecipeSize = null;

    const selectedRecipeSizes = () => {
        const selected = new Set(
            Array.from(form.querySelectorAll('input[name="size[]"]:checked')).map(
                (input) => input.value,
            ),
        );
        return recipeSizes().filter((size) => selected.has(size.id));
    };

    const renderRecipeRows = () => {
        if (!recipeRows || !recipeEmptyState) return;
        recipeRows.replaceChildren();
        recipeEmptyState.hidden = recipeIngredients.length > 0;
        if (recipeEmptyState) {
            recipeEmptyState.textContent = selectedRecipeSizes().length
                ? "Chọn nguyên liệu bên dưới để thêm vào công thức cho size đang chọn."
                : "Chọn ít nhất một size ở phần Tùy chọn phục vụ để khai báo định lượng.";
        }

        recipeIngredients.forEach((item, index) => {
            const row = document.createElement("tr");
            const nameCell = document.createElement("td");
            const name = document.createElement("strong");
            name.textContent = item.name;
            const unitLabel = document.createElement("small");
            unitLabel.textContent = `Đơn vị: ${item.unit}`;
            nameCell.append(name, unitLabel);

            const quantityCell = document.createElement("td");
            const quantity = document.createElement("div");
            quantity.className = "recipe-quantity";
            const quantityInput = document.createElement("input");
            quantityInput.type = "number";
            quantityInput.min = "0";
            quantityInput.step = "any";
            quantityInput.placeholder = "0";
            quantityInput.value = item.quantities[activeRecipeSize] ?? "";
            quantityInput.setAttribute(
                "aria-label",
                `Lượng dùng ${item.name} cho ${recipeSizes().find((size) => size.id === activeRecipeSize)?.label ?? "size đang chọn"}`,
            );
            quantityInput.addEventListener("input", () => {
                item.quantities[activeRecipeSize] = quantityInput.value;
            });
            const quantityUnit = document.createElement("span");
            quantityUnit.textContent = item.unit;
            quantity.append(quantityInput, quantityUnit);
            quantityCell.append(quantity);

            const stockCell = document.createElement("td");
            const stock = document.createElement("span");
            stock.className = "recipe-stock";
            stock.textContent = `${item.stock} ${item.unit}`;
            stockCell.append(stock);

            const actionCell = document.createElement("td");
            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.className = "recipe-remove";
            removeButton.setAttribute("aria-label", `Bỏ ${item.name} khỏi công thức`);
            removeButton.innerHTML =
                '<i class="fa-regular fa-trash-can" aria-hidden="true"></i>';
            removeButton.addEventListener("click", () => {
                recipeIngredients.splice(index, 1);
                renderRecipeRows();
            });
            actionCell.append(removeButton);
            row.append(nameCell, quantityCell, stockCell, actionCell);
            recipeRows.append(row);
        });
    };

    const updateRecipeSizes = () => {
        if (!recipeTabs) return;
        const sizes = selectedRecipeSizes();
        if (!sizes.some((size) => size.id === activeRecipeSize)) {
            activeRecipeSize = sizes[0]?.id ?? null;
        }
        recipeTabs.replaceChildren();
        sizes.forEach((size) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "recipe-size-tab";
            button.role = "tab";
            button.textContent = size.label;
            button.setAttribute("aria-selected", String(size.id === activeRecipeSize));
            button.addEventListener("click", () => {
                activeRecipeSize = size.id;
                updateRecipeSizes();
                renderRecipeRows();
            });
            recipeTabs.append(button);
        });
        recipeTabs.hidden = sizes.length === 0;
        if (addIngredientButton) {
            addIngredientButton.disabled = sizes.length === 0 || !inventoryPicker?.value;
        }
        renderRecipeRows();
    };

    const updateRecipeMode = () => {
        const isTracked =
            recipeSection?.querySelector('input[name="inventory-mode"]:checked')
                ?.value === "tracked";
        if (recipeContent) recipeContent.hidden = !isTracked;
        recipeSection?.querySelectorAll(".recipe-mode").forEach((choice) => {
            choice.classList.toggle(
                "selected",
                choice.querySelector('input[name="inventory-mode"]')?.checked ??
                    false,
            );
        });
    };

    const loadInventoryItems = async () => {
        if (!inventoryPicker || inventoryItems.length) return;

        const tableWrap = recipeSection?.querySelector(".recipe-table-wrap");
        const inventoryUrl = tableWrap?.dataset.inventoryUrl;
        if (!inventoryUrl) return;

        inventoryPicker.disabled = true;
        if (addIngredientButton) addIngredientButton.disabled = true;
        inventoryPicker.innerHTML = '<option value="">Đang tải nguyên liệu…</option>';

        try {
            const response = await fetch(inventoryUrl, {
                headers: { "X-Requested-With": "XMLHttpRequest" },
            });
            if (!response.ok) throw new Error("Không thể tải danh sách nguyên liệu.");

            inventoryItems = (await response.json()).map((item) => ({
                id: item.id,
                name: item.name,
                unit: item.unit,
                stock: new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(Number(item.current_stock)),
            }));
            const savedIds = new Set(Object.values(initialRecipes).flatMap((quantities) => Object.keys(quantities)));
            recipeIngredients = inventoryItems.filter((item) => savedIds.has(String(item.id))).map((item) => ({
                ...item,
                key: String(item.id),
                quantities: Object.fromEntries(Object.entries(initialRecipes).map(([size, quantities]) => [size, quantities[item.id] ?? ""])),
            }));
            renderRecipeRows();

            inventoryPicker.innerHTML = "";
            const placeholder = document.createElement("option");
            placeholder.value = "";
            placeholder.textContent = inventoryItems.length
                ? "Chọn nguyên liệu…"
                : "Chưa có nguyên liệu trong kho";
            inventoryPicker.append(placeholder);

            inventoryItems.forEach((item, index) => {
                const option = document.createElement("option");
                option.value = String(index);
                option.textContent = `${item.name} · ${item.stock} ${item.unit}`;
                inventoryPicker.append(option);
            });

            inventoryPicker.disabled = inventoryItems.length === 0;
            if (addIngredientButton) addIngredientButton.disabled = true;
            if (recipeEmptyState && inventoryItems.length === 0) {
                recipeEmptyState.textContent = "Chưa có nguyên liệu trong kho.";
            }
        } catch {
            inventoryPicker.innerHTML =
                '<option value="">Không tải được nguyên liệu kho</option>';
            if (recipeEmptyState) {
                recipeEmptyState.textContent =
                    "Không tải được danh sách nguyên liệu trong kho.";
            }
        }
    };

    recipeSection
        ?.querySelectorAll('input[name="inventory-mode"]')
        .forEach((input) => {
            input.addEventListener("change", () => {
                updateRecipeMode();
                if (input.value === "tracked" && input.checked) {
                    loadInventoryItems();
                }
            });
        });
    const sizeRow = form.querySelector('[data-product-size-row]');
    const addSizeButton = form.querySelector('[data-add-product-size]');
    const nextCustomSizeKey = () => {
        const used = new Set(Array.from(form.querySelectorAll('input[name="size[]"]')).map((input) => input.value));
        let index = 1;
        while (used.has(`custom_${index}`)) index++;
        return `custom_${index}`;
    };
    addSizeButton?.addEventListener('click', () => {
        const key = nextCustomSizeKey();
        const tile = document.createElement('label');
        tile.className = 'size-tile custom-size-tile';
        tile.dataset.customSize = key;
        const check = document.createElement('input');
        check.type = 'checkbox'; check.name = 'size[]'; check.value = key; check.checked = true;
        check.dataset.customSizeCheck = ''; check.dataset.sizeLabelInput = key;
        const name = document.createElement('input');
        name.className = 'custom-size-name'; name.type = 'text'; name.name = `variant_names[${key}]`;
        name.maxLength = 50; name.placeholder = 'Tên size'; name.required = true; name.setAttribute('aria-label', 'Tên size mới');
        name.dataset.customSizeName = key;
        const remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'custom-size-remove'; remove.dataset.removeCustomSize = key;
        remove.setAttribute('aria-label', 'Xóa size mới'); remove.textContent = '×';
        tile.append(check, name, remove);
        sizeRow.insertBefore(tile, addSizeButton);

        const priceRow = document.createElement('label');
        priceRow.dataset.sizePrice = key;
        priceRow.innerHTML = `<span><strong data-custom-price-label="${key}">Size mới</strong><small>Giá bán cho size này</small></span><span class="size-price-input-wrap"><input class="size-price-input" type="number" name="variant_prices[${key}]" min="0" step="1" aria-label="Giá bán size mới" required><b>₫</b></span>`;
        form.querySelector('.size-price-table').append(priceRow);
        name.addEventListener('input', () => {
            const label = priceRow.querySelector(`[data-custom-price-label="${key}"]`);
            if (label) label.textContent = name.value.trim() || 'Size mới';
            updateRecipeSizes();
        });
        check.addEventListener('change', () => { updateSizePrices(); updateRecipeSizes(); });
        updateSizePrices();
        updateRecipeSizes();
        name.focus();
    });
    sizeRow?.addEventListener('click', (event) => {
        const remove = event.target.closest('[data-remove-custom-size]');
        if (!remove) return;
        const key = remove.dataset.removeCustomSize;
        form.querySelector(`[data-custom-size="${key}"]`)?.remove();
        form.querySelector(`[data-size-price="${key}"]`)?.remove();
        updateSizePrices();
        updateRecipeSizes();
    });
    form.querySelectorAll('[data-custom-size-name]').forEach((name) => name.addEventListener('input', () => {
        const key = name.dataset.customSizeName;
        const label = form.querySelector(`[data-custom-price-label="${key}"]`);
        if (label) label.textContent = name.value.trim() || 'Size mới';
        updateRecipeSizes();
    }));

    updateRecipeMode();
    updateRecipeSizes();
    if (recipeSection?.querySelector('input[name="inventory-mode"][value="tracked"]:checked')) loadInventoryItems();

    inventoryPicker?.addEventListener('change', () => {
        inventoryPicker.setCustomValidity('');
        if (addIngredientButton) addIngredientButton.disabled = !inventoryPicker.value;
    });

    addIngredientButton?.addEventListener("click", () => {
        if (!recipeRows || !inventoryPicker) return;
        if (inventoryPicker.value === '') return;
        const item = inventoryItems[Number(inventoryPicker.value)];
        if (!item) return;

        const itemKey = String(item.id);
        const alreadyAdded = recipeIngredients.some(
            (ingredient) => ingredient.key === itemKey,
        );
        if (alreadyAdded) {
            inventoryPicker.setCustomValidity("Nguyên liệu này đã được thêm.");
            inventoryPicker.reportValidity();
            return;
        }
        inventoryPicker.setCustomValidity("");
        recipeIngredients.push({
            ...item,
            key: itemKey,
            quantities: {},
        });
        renderRecipeRows();
        inventoryPicker.value = "";
        addIngredientButton.disabled = true;
    });

    form.addEventListener("submit", () => {
        form.querySelectorAll('[data-recipe-field]').forEach((field) => field.remove());
        if (form.querySelector('input[name="inventory-mode"]:checked')?.value !== 'tracked') return;
        for (const size of selectedRecipeSizes()) {
            for (const item of recipeIngredients) {
                const quantity = item.quantities[size.id];
                if (quantity === undefined || quantity === "") continue;
                const field = document.createElement('input');
                field.type = 'hidden';
                field.dataset.recipeField = '';
                field.name = `recipes[${size.id}][${item.id}]`;
                field.value = quantity;
                form.append(field);
            }
        }
    });

})();
