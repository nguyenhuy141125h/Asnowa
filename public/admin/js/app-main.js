(() => {
    "use strict";

    const formatMoney = (value) =>
        new Intl.NumberFormat("vi-VN").format(value) + " ₫";
    let productCategoryFilter = "all";

    function filterProducts() {
        const query =
            document
                .querySelector(".page-products .inline-search input")
                ?.value.trim()
                .toLocaleLowerCase("vi") || "";
        let visible = 0;
        document
            .querySelectorAll(".page-products .product-cards .simple-card")
            .forEach((card) => {
                const matchesCategory =
                    productCategoryFilter === "all" ||
                    card.dataset.categoryId === productCategoryFilter;
                const productName = card.querySelector("h3")?.textContent || "";
                const matchesSearch = productName
                    .toLocaleLowerCase("vi")
                    .includes(query);
                card.hidden = !(matchesCategory && matchesSearch);
                if (!card.hidden) visible += 1;
            });
        const emptyState = document.querySelector(
            ".page-products .product-empty-state",
        );
        if (emptyState) emptyState.hidden = visible > 0;
    }

    function showToast(message) {
        let toast = document.querySelector(".app-toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.className = "app-toast";
            toast.setAttribute("role", "status");
            toast.setAttribute("aria-live", "polite");
            document.body.append(toast);
        }
        toast.textContent = message;
        toast.classList.add("visible");
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(
            () => toast.classList.remove("visible"),
            2800,
        );
    }

    function initPos() {
        const grid = document.querySelector(".pos-product-grid");
        const lines = document.querySelector(".pos-cart-lines");
        if (!grid || !lines) return;

        const posScreen = document.querySelector(".pos-screen");
        const draftPanel = document.querySelector("[data-pos-order-draft]");
        const currentTabButton = document.querySelector("[data-pos-current-tab]");
        const pickerToggle = document.querySelector("[data-pos-picker-toggle]");
        const pickerMenu = document.querySelector("[data-pos-picker-menu]");
        const picker = pickerToggle?.parentElement;
        const addTabButton = document.querySelector("[data-pos-add-tab]");
        const tabCountBadge = document.querySelector("[data-pos-tab-count]");
        const pendingPaymentWarning = document.querySelector("[data-pending-payment-warning]");
        const completedPanel = document.querySelector("#pos-order-completed-dialog");
        const maxOpenTabs = 8;
        const serverPendingTab = Number(posScreen?.dataset.pendingTab || 0);
        const completedTab = Number(posScreen?.dataset.completedTab || 0);
        const completedNewOrderButton = document.querySelector("[data-order-completed-new-order]");
        const draftStorageKey = `snowa-pos-drafts-v1:${posScreen?.dataset.posUser || "guest"}`;
        let activeTab = 0;
        let restoringDraft = false;
        let saveDraft = () => {};

        let paymentMethod = "cash";
        document.querySelectorAll(".pos-payment-options button").forEach((button) => {
            button.setAttribute("aria-pressed", button.dataset.paymentMethod === paymentMethod ? "true" : "false");
            button.addEventListener("click", () => {
                const requestedMethod = button.dataset.paymentMethod || "cash";
                if (requestedMethod === "momo" && pendingTab && activeTab !== pendingTab) {
                    if (pendingPaymentWarning) {
                        pendingPaymentWarning.textContent = `Đơn ${pendingTab} đang chờ MoMo xác nhận. Vui lòng mở tab Đơn ${pendingTab} và xử lý đơn đó trước khi tạo yêu cầu thanh toán MoMo mới.`;
                        pendingPaymentWarning.hidden = false;
                    }
                    return;
                }
                if (pendingPaymentWarning) pendingPaymentWarning.hidden = true;
                paymentMethod = requestedMethod;
                document.querySelectorAll(".pos-payment-options button").forEach((option) => {
                    const selected = option === button;
                    option.classList.toggle("chosen", selected);
                    option.setAttribute("aria-pressed", selected ? "true" : "false");
                });
                saveDraft();
            });
        });
        const catalogFilter = document.querySelector("#pos-catalog-filter");
        catalogFilter?.addEventListener("submit", (event) => {
            if (catalogFilter.matches("[data-ajax-filter]")) return;
            event.preventDefault();
            const destination = new URL(catalogFilter.action, window.location.href);
            new FormData(catalogFilter).forEach((value, name) => {
                const normalizedValue = String(value).trim();
                if (normalizedValue) destination.searchParams.set(name, normalizedValue);
                else destination.searchParams.delete(name);
            });
            window.location.assign(destination.toString());
        });

        const cards = grid.querySelectorAll(".pos-product");
        const lineTemplate = document.querySelector("#pos-cart-line-template");
        const emptyMessage = document.querySelector(".pos-empty-note");
        const pendingMomoSummary = document.querySelector("[data-momo-pending-summary]");
        const subtotalLabel = document.querySelector(
            ".pos-totals > div:first-child b",
        );
        const discountToggle = document.querySelector("[data-discount-toggle]");
        const discountPanel = document.querySelector("[data-discount-panel]");
        const discountInput = document.querySelector("[data-discount-input]");
        const couponToggle = document.querySelector("[data-coupon-toggle]");
        const couponToggleLabel = couponToggle?.querySelector("[data-coupon-toggle-label]");
        const couponPanel = document.querySelector("[data-coupon-panel]");
        const couponList = document.querySelector(".pos-coupon-list");
        const discountValueLabel = document.querySelector("[data-discount-value]");
        const pointsPanel = document.querySelector("[data-points-panel]");
        const pointsBalanceLabel = pointsPanel?.querySelector("[data-points-balance]");
        const pointsInput = pointsPanel?.querySelector("[data-points-input]");
        const pointsMaxButton = pointsPanel?.querySelector("[data-points-max]");
        const pointsHint = pointsPanel?.querySelector("[data-points-hint]");
        const pointsSummary = document.querySelector("[data-points-summary]");
        const pointsDiscountLabel = pointsSummary?.querySelector("[data-points-discount]");
        let promotions = [];
        try { promotions = JSON.parse(posScreen?.dataset.promotions || "[]"); } catch {}
        const orderContext = document.querySelector("[data-order-context]");
        const orderStatus = document.querySelector("[data-order-status]");
        const orderTitle = document.querySelector("[data-order-title]");
        const orderCode = document.querySelector("[data-order-code]");
        const checkoutButton = document.querySelector(".pos-checkout");
        const orderSubmitForm = document.querySelector("#pos-order-submit");
        const paymentConfirmDialog = document.querySelector("#pos-payment-confirm-dialog");
        const paymentConfirmHost = document.querySelector("[data-pos-payment-confirm-inline]");
        paymentConfirmHost?.append(paymentConfirmDialog);
        const paymentConfirmTotal = paymentConfirmDialog?.querySelector("[data-payment-confirm-total]");
        const paymentConfirmCustomer = paymentConfirmDialog?.querySelector("[data-payment-confirm-customer]");
        const confirmPaymentButton = paymentConfirmDialog?.querySelector("[data-confirm-payment]");
        const serviceModeButtons = [
            ...document.querySelectorAll("[data-service-mode]"),
        ];
        const customerName = document.querySelector(
            ".pos-customer-entry strong",
        );
        const customerNote = document.querySelector(
            ".pos-customer-entry small",
        );
        const modifierDialog = document.querySelector("#pos-modifier-dialog");
        const modifierForm = modifierDialog?.querySelector("form");
        const modifierExtraLabel = modifierDialog?.querySelector(
            "[data-modifier-extra]",
        );
        const modifierProductName = modifierDialog?.querySelector(
            "[data-modifier-product-name]",
        );
        modifierDialog?.querySelector("[data-dialog-close]")?.addEventListener("click", () => {
            if (modifierDialog.open) modifierDialog.close();
            editingLine = null;
        });
        modifierDialog?.addEventListener("click", (event) => {
            if (event.target === modifierDialog) {
                if (modifierDialog.open) modifierDialog.close();
                editingLine = null;
            }
        });
        let serviceMode = "dine-in";
        let orderPaid = Boolean(completedPanel);
        let orderLocked = Boolean(completedPanel);
        let manualDiscountEnabled = false;
        let couponPickerOpen = false;
        let selectedCodePromotion = null;
        let currentDiscountAmount = 0;
        let selectedCustomerPoints = 0;
        let selectedCustomer = null;
        let maximumRedeemablePoints = 0;
        let currentPointsToUse = 0;
        let orderNote = "";
        let editingLine = null;

        const selectedToppings = (line) => {
            try {
                return JSON.parse(line.dataset.toppings || "[]");
            } catch {
                return [];
            }
        };

        const updateModifierExtra = () => {
            if (!modifierForm || !modifierExtraLabel) return;
            const sizeExtra = Number(
                modifierForm.querySelector('input[name="size"]:checked')?.dataset.extra || 0,
            );
            const toppingsExtra = [...modifierForm.querySelectorAll('input[name="toppings"]:checked')]
                .reduce((sum, input) => sum + Number(input.dataset.price || 0), 0);
            modifierExtraLabel.textContent = formatMoney(sizeExtra + toppingsExtra);
        };

        modifierForm?.addEventListener("change", updateModifierExtra);

        const lineUnitPrice = (line) =>
            Number(line.dataset.price || 0) +
            Number(line.dataset.sizeExtra || 0) +
            selectedToppings(line).reduce(
                (sum, topping) => sum + Number(topping.price || 0),
                0,
            );

        const renderLineOptions = (line) => {
            const small = line.querySelector(".pos-line-name small");
            const button = line.querySelector(".pos-line-customize");
            if (!small || !button) return;
            const toppings = selectedToppings(line);
            const toppingNames = toppings.map((topping) => topping.name);
            const preparation = line.dataset.preparation
                ? [line.dataset.preparation]
                : [];
            const customNote = String(line.dataset.customNote || "").trim();
            if (customNote) {
                preparation.push(`Ghi ch\u00fa: ${customNote}`);
                small.title = customNote;
            } else {
                small.removeAttribute("title");
            }
            const iceLabel = line.dataset.iceLabel || "Bình thường";
            const sweetnessLabel = line.dataset.sweetnessLabel || "Bình thường";
            small.textContent = [
                line.dataset.variantName || "Tiêu chuẩn",
                ...(line.dataset.productType === "drink"
                    ? [`Đá: ${iceLabel}`, `Đường: ${sweetnessLabel}`]
                    : []),
                ...toppingNames,
                ...preparation,
            ].join(" · ");
            button.textContent =
                "Sửa tùy chọn";
        };

        const syncItemNote = (line) => {
            const notes = [];
            if (line.dataset.productType === "drink") {
                notes.push(
                    `Đá: ${line.dataset.iceLabel || "Bình thường"}; Đường: ${line.dataset.sweetnessLabel || "Bình thường"}`,
                );
            }
            const customNote = String(line.dataset.customNote || "").trim();
            if (customNote) notes.push(customNote);
            line.dataset.itemNote = notes.join("; ");
        };

        const openModifier = (line) => {
            if (!modifierDialog) {
                showToast("Không tìm thấy hộp thoại tùy chọn món trên trang POS.");
                return;
            }
            editingLine = line;
            if (!modifierDialog.open) modifierDialog.showModal();
            try {
            if (modifierProductName)
                modifierProductName.textContent =
                    line.querySelector(".pos-line-name strong")
                        ?.textContent || "Tùy chỉnh món";
            if (modifierForm) {
                let variants = [];
                let allowedToppings = [];
                try { variants = JSON.parse(line.dataset.variants || "[]"); } catch {}
                try { allowedToppings = JSON.parse(line.dataset.allowedToppings || "[]"); } catch {}
                const sizes = modifierForm.querySelector("[data-modifier-sizes]");
                const toppingOptions = modifierForm.querySelector("[data-modifier-toppings]");
                const currentToppings = selectedToppings(line);
                const basePrice = Number(line.dataset.basePrice || line.dataset.price || 0);
                if (sizes) {
                    sizes.replaceChildren();
                    variants.forEach((variant) => {
                        const label = document.createElement("label");
                        label.className = "modifier-choice";
                        const input = document.createElement("input");
                        input.type = "radio";
                        input.name = "size";
                        input.value = String(variant.id);
                        input.dataset.label = variant.name;
                        input.dataset.extra = String(Number(variant.price) - basePrice);
                        input.checked = String(variant.id) === line.dataset.variantId;
                        const name = document.createElement("span");
                        const title = document.createElement("strong");
                        title.textContent = variant.name;
                        name.append(title);
                        const extra = document.createElement("b");
                        const difference = Number(variant.price) - basePrice;
                        extra.textContent = `${difference > 0 ? "+" : ""}${formatMoney(difference)}`;
                        label.append(input, name, extra);
                        sizes.append(label);
                    });
                }
                if (toppingOptions) {
                    toppingOptions.replaceChildren();
                    allowedToppings.forEach((topping) => {
                        const label = document.createElement("label");
                        label.className = "modifier-topping";
                        const input = document.createElement("input");
                        input.type = "checkbox";
                        input.name = "toppings";
                        input.value = String(topping.id);
                        input.dataset.label = topping.name;
                        input.dataset.price = String(topping.price);
                        input.checked = currentToppings.some((item) => String(item.id) === String(topping.id));
                        const name = document.createElement("span");
                        name.textContent = topping.name;
                        const price = document.createElement("b");
                        price.textContent = `+${formatMoney(topping.price)}`;
                        label.append(input, name, price);
                        toppingOptions.append(label);
                    });
                }
                const isDrink = line.dataset.productType === "drink";
                modifierForm.querySelector(".modifier-ice-group").hidden = !isDrink;
                modifierForm.querySelector(".modifier-sweetness-group").hidden = !isDrink;
                modifierForm.querySelector(".modifier-toppings-group").hidden = allowedToppings.length === 0;
                modifierForm
                    .querySelectorAll('input[name="ice_level"]')
                    .forEach((input) => {
                        input.checked = input.value === (line.dataset.ice || "normal");
                    });
                modifierForm
                    .querySelectorAll('input[name="sweetness_level"]')
                    .forEach((input) => {
                        input.checked = input.value === (line.dataset.sweetness || "normal");
                    });
                const itemNoteInput = modifierForm.querySelector('[name="item_note"]');
                if (itemNoteInput) itemNoteInput.value = line.dataset.customNote || "";
                updateModifierExtra();
            }
            } catch (error) {
                console.error("Không thể nạp tùy chọn món:", error);
                showToast("Không thể nạp tùy chọn món. Vui lòng tải lại trang.");
            }
        };

        const prepareCartLine = (line) => {
            line.dataset.preparation ||= "";
            line.dataset.variantName ||= "Tiêu chuẩn";
            line.dataset.basePrice ||= line.dataset.price || "0";
            line.dataset.sizeExtra ||= "0";
            line.dataset.ice ||= "normal";
            line.dataset.iceLabel ||= "Bình thường";
            line.dataset.sweetness ||= "normal";
            line.dataset.sweetnessLabel ||= "Bình thường";
            line.dataset.toppings ||= "[]";
            line.dataset.customNote ||= "";
            syncItemNote(line);
            if (line.dataset.customizable !== "1") return;
            const name = line.querySelector(".pos-line-name");
            if (!name || name.querySelector(".pos-line-customize")) return;
            const button = document.createElement("button");
            button.type = "button";
            button.className = "pos-line-customize";
            button.dataset.customizeItem = "";
            button.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                openModifier(line);
            });
            button.textContent = "+ Tùy chỉnh món";
            button.setAttribute(
                "aria-label",
                `Chọn size hoặc topping cho ${line.querySelector(".pos-line-name strong")?.textContent || "món này"}`,
            );
            name.append(button);
            renderLineOptions(line);
        };

        const renderServiceMode = () => {
            const takeaway = serviceMode === "takeaway";
            posScreen?.classList.toggle("is-takeaway", takeaway);
            serviceModeButtons.forEach((button) => {
                const active = button.dataset.serviceMode === serviceMode;
                button.classList.toggle("selected", active);
                button.setAttribute("aria-pressed", String(active));
            });
            if (orderStatus)
                orderStatus.textContent = orderPaid
                    ? "HOÀN THÀNH"
                    : "GIỎ HÀNG · CHƯA TẠO ĐƠN";
            if (orderContext) {
                const icon = document.createElement("i");
                icon.className = takeaway
                    ? "fa-solid fa-bag-shopping"
                    : "fa-solid fa-chair";
                icon.setAttribute("aria-hidden", "true");
                const details = takeaway ? " Mang đi" : " Tại quán";
                orderContext.replaceChildren(
                    icon,
                    document.createTextNode(details),
                );
            }
        };

        const lineQuantity = (line) => Number(line.querySelector("[data-qty-value]")?.value || 0);
        const currentCartSubtotal = () => [...lines.querySelectorAll(".pos-cart-line")].reduce(
            (sum, line) => sum + lineQuantity(line) * lineUnitPrice(line),
            0,
        );
        const syncPromotionButtons = () => {
            couponList?.querySelectorAll("[data-apply-promotion]").forEach((button) => {
                const selected = String(selectedCodePromotion?.id || "") === button.dataset.applyPromotion;
                button.setAttribute("aria-pressed", selected ? "true" : "false");
                button.classList.toggle("is-applied", selected);
                const selectedLabel = button.querySelector(".pos-coupon-selected-label");
                if (selectedLabel) selectedLabel.hidden = !selected;
                button.disabled = orderPaid;
            });
        };
        const codeDiscountFor = (promotion, subtotal) => {
            let amount = promotion.discount_type === "percent"
                ? subtotal * Number(promotion.discount_value || 0) / 100
                : Number(promotion.discount_value || 0);
            if (promotion.maximum_discount !== null) amount = Math.min(amount, Number(promotion.maximum_discount));
            return Math.max(0, Math.min(subtotal, Math.round(amount)));
        };

        const updateCart = () => {
            let subtotal = 0;
            let count = 0;
            lines.querySelectorAll(".pos-cart-line").forEach((line) => {
                const quantity = lineQuantity(line);
                const unitPrice = lineUnitPrice(line);
                const lineTotal = quantity * unitPrice;
                subtotal += lineTotal;
                count += 1;
                const priceLabel = line.querySelector(".pos-line-price");
                if (priceLabel) priceLabel.textContent = formatMoney(lineTotal);
            });
            if (selectedCodePromotion && (
                subtotal < Number(selectedCodePromotion.minimum_subtotal || 0)
                || (selectedCodePromotion.usage_limit !== null && Number(selectedCodePromotion.usages_count || 0) >= Number(selectedCodePromotion.usage_limit))
            )) {
                selectedCodePromotion = null;
                showToast("Mã giảm giá không còn đủ điều kiện cho đơn này.");
            }
            currentDiscountAmount = selectedCodePromotion
                ? codeDiscountFor(selectedCodePromotion, subtotal)
                : manualDiscountEnabled
                    ? Math.min(subtotal, Math.max(0, Math.round(Number(discountInput?.value || 0))))
                    : 0;
            if (manualDiscountEnabled && discountInput) {
                discountInput.max = String(Math.round(subtotal));
                if (Number(discountInput.value || 0) > subtotal) {
                    discountInput.value = String(Math.round(subtotal));
                }
            }
            const totalBeforePoints = Math.max(0, Math.round(subtotal - currentDiscountAmount));
            maximumRedeemablePoints = Math.min(selectedCustomerPoints, Math.floor(totalBeforePoints));
            currentPointsToUse = Math.min(
                Math.max(0, Math.floor(Number(pointsInput?.value || 0))),
                maximumRedeemablePoints,
            );
            if (pointsInput) {
                pointsInput.max = String(maximumRedeemablePoints);
                pointsInput.disabled = selectedCustomerPoints <= 0;
                if (Number(pointsInput.value || 0) !== currentPointsToUse) {
                    pointsInput.value = String(currentPointsToUse);
                }
            }
            if (pointsPanel) pointsPanel.hidden = !selectedCustomerField?.value;
            if (pointsHint) {
                const number = new Intl.NumberFormat("vi-VN");
                pointsHint.textContent = `Khách có ${number.format(selectedCustomerPoints)} điểm. Có thể dùng tối đa ${number.format(maximumRedeemablePoints)} điểm (1 điểm = 1đ).`;
            }
            const total = Math.max(0, totalBeforePoints - currentPointsToUse);
            if (pointsSummary) pointsSummary.hidden = currentPointsToUse <= 0;
            if (pointsDiscountLabel) {
                pointsDiscountLabel.textContent = `−${formatMoney(currentPointsToUse)} · ${new Intl.NumberFormat("vi-VN").format(currentPointsToUse)} điểm`;
            }
            if (subtotalLabel)
                subtotalLabel.textContent = formatMoney(subtotal);
            if (discountToggle) {
                discountToggle.setAttribute("aria-pressed", manualDiscountEnabled ? "true" : "false");
                discountToggle.disabled = orderPaid;
            }
            if (couponToggle) {
                couponToggle.setAttribute("aria-expanded", couponPickerOpen ? "true" : "false");
                couponToggle.classList.toggle("is-selected", Boolean(selectedCodePromotion));
                couponToggle.disabled = orderPaid;
            }
            if (couponToggleLabel) couponToggleLabel.textContent = selectedCodePromotion
                ? `Mã: ${selectedCodePromotion.code}`
                : "Mã giảm giá";
            if (couponPanel) couponPanel.hidden = !couponPickerOpen || manualDiscountEnabled;
            if (discountPanel) discountPanel.hidden = !manualDiscountEnabled || Boolean(selectedCodePromotion);
            if (discountValueLabel) discountValueLabel.textContent = currentDiscountAmount > 0
                ? `−${formatMoney(currentDiscountAmount)}`
                : "0 ₫";
            syncPromotionButtons();
            document
                .querySelectorAll(
                    ".pos-grand-total strong,.pos-checkout strong",
                )
                .forEach((label) => {
                    label.textContent = formatMoney(total);
                });
            if (emptyMessage) emptyMessage.hidden = count > 0;
            saveDraft();
        };

        const addProduct = (card, chosenVariant = null) => {
            let variants = [];
            try { variants = JSON.parse(card.dataset.variants || "[]"); } catch {}
            const variant = chosenVariant || variants[0];
            if (!variant) {
                showToast("Sản phẩm chưa có size hoặc giá bán đang hoạt động.");
                return;
            }
            const name = card.dataset.productName || "Sản phẩm";
            const productId = card.dataset.product || "";
            const price = Number(variant.price || 0);
            let addedLine = null;
            if (lineTemplate) {
                const line = lineTemplate.content.firstElementChild.cloneNode(true);
                addedLine = line;
                line.dataset.product = productId;
                line.dataset.productName = name;
                line.dataset.productType = card.dataset.productType || "other";
                line.dataset.customizable = card.dataset.customizable || "0";
                line.dataset.variants = card.dataset.variants || "[]";
                line.dataset.allowedToppings = card.dataset.toppings || "[]";
                line.dataset.variantId = String(variant.id);
                line.dataset.isPromotionGift = "0";
                line.dataset.variantName = variant.name || "Tiêu chuẩn";
                line.dataset.price = String(price);
                line.dataset.basePrice = String(price);
                const miniArt = line.querySelector(".pos-mini-art");
                const cardImage = card.querySelector(".pos-product-art img");
                miniArt.dataset.product = productId;
                if (["mango", "tiramisu", "matcha"].includes(card.dataset.menuKey)) {
                    const crop = document.createElement("span");
                    crop.className = `pos-menu-photo pos-menu-${card.dataset.menuKey}`;
                    miniArt.replaceChildren(crop);
                } else if (cardImage) {
                    const image = document.createElement("img");
                    image.src = cardImage.src;
                    image.alt = "";
                    miniArt.replaceChildren(image);
                } else {
                    miniArt.textContent = card.querySelector(".pos-product-art")?.textContent.trim() || "";
                }
                line.querySelector(".pos-line-name strong").textContent = name;
                line.querySelector(".pos-line-name small").textContent = variant.name || "Tiêu chuẩn";
                line.querySelector(".pos-line-price").textContent = formatMoney(price);
                line.querySelector("[data-remove-item]").setAttribute(
                    "aria-label",
                    `Xóa ${name}`,
                );
                line.querySelector("[data-qty-minus]").setAttribute(
                    "aria-label",
                    `Giảm ${name}`,
                );
                line.querySelector("[data-qty-plus]").setAttribute(
                    "aria-label",
                    `Tăng ${name}`,
                );
                prepareCartLine(line);
                lines.append(line);
            }
            updateCart();
            return addedLine;
        };

        document.querySelector(".pos-addons-grid")?.addEventListener("click", (event) => {
            const card = event.target.closest(".pos-addon-card");
            if (!card || card.disabled) return;
            if (orderLocked || orderPaid || activeTab === pendingTab) {
                showToast("Hãy tạo đơn mới để thêm topping.");
                return;
            }
            const toppingId = card.dataset.toppingId;
            const existing = [...lines.querySelectorAll(".pos-cart-line")]
                .find((line) => line.dataset.toppingId === toppingId);
            if (existing) {
                const quantity = existing.querySelector("[data-qty-value]");
                quantity.value = String(Number(quantity.value || 0) + 1);
                updateCart();
                return;
            }
            if (!lineTemplate) return;
            const line = lineTemplate.content.firstElementChild.cloneNode(true);
            const name = card.dataset.toppingName || "Topping";
            const price = Number(card.dataset.toppingPrice || 0);
            line.dataset.toppingId = toppingId;
            line.dataset.productName = name;
            line.dataset.price = String(price);
            line.dataset.customizable = "0";
            line.querySelector(".pos-line-name strong").textContent = name;
            line.querySelector(".pos-line-name small").textContent = "Topping gọi thêm";
            line.querySelector(".pos-line-price").textContent = formatMoney(price);
            const image = card.querySelector(".pos-addon-art img");
            const miniArt = line.querySelector(".pos-mini-art");
            if (image) {
                const thumbnail = document.createElement("img");
                thumbnail.src = image.src;
                thumbnail.alt = "";
                miniArt.replaceChildren(thumbnail);
            } else miniArt.textContent = "✦";
            line.querySelector("[data-remove-item]").setAttribute("aria-label", `Xóa ${name}`);
            line.querySelector("[data-qty-minus]").setAttribute("aria-label", `Giảm ${name}`);
            line.querySelector("[data-qty-plus]").setAttribute("aria-label", `Tăng ${name}`);
            lines.append(line);
            updateCart();
        });

        grid.addEventListener("click", (event) => {
            const card = event.target.closest(".pos-product");
            if (!card) return;
            event.preventDefault();
            if (orderLocked || orderPaid || activeTab === pendingTab) return;
            addProduct(card);
        });

        modifierForm?.addEventListener("submit", (event) => {
            event.preventDefault();
            if (!editingLine) return;

            const selectedSize = modifierForm.querySelector('input[name="size"]:checked');
            if (!selectedSize) {
                showToast("Vui lòng chọn size cho món.");
                return;
            }

            const selectedVariant = JSON.parse(editingLine.dataset.variants || "[]")
                .find((variant) => String(variant.id) === selectedSize.value);
            if (!selectedVariant) {
                showToast("Không tìm thấy giá của size đã chọn.");
                return;
            }

            editingLine.dataset.variantId = String(selectedVariant.id);
            editingLine.dataset.variantName = selectedVariant.name;
            editingLine.dataset.sizeExtra = String(selectedVariant.price - Number(editingLine.dataset.basePrice || 0));
            editingLine.dataset.toppings = JSON.stringify(
                [...modifierForm.querySelectorAll('input[name="toppings"]:checked')].map((input) => ({
                    id: Number(input.value),
                    name: input.dataset.label || "",
                    price: Number(input.dataset.price || 0),
                })),
            );

            const ice = modifierForm.querySelector('input[name="ice_level"]:checked');
            const sweetness = modifierForm.querySelector('input[name="sweetness_level"]:checked');
            editingLine.dataset.ice = ice?.value || "normal";
            editingLine.dataset.iceLabel = ice?.dataset.label || "Bình thường";
            editingLine.dataset.sweetness = sweetness?.value || "normal";
            editingLine.dataset.sweetnessLabel = sweetness?.dataset.label || "Bình thường";
            editingLine.dataset.customNote = modifierForm.querySelector('[name="item_note"]')?.value.trim() || "";

            syncItemNote(editingLine);
            renderLineOptions(editingLine);
            updateCart();
            modifierDialog?.close();
            editingLine = null;
        });

        serviceModeButtons.forEach((button) =>
            button.addEventListener("click", () => {
                if (orderPaid) {
                    showToast("Hãy tạo đơn mới nếu muốn đổi hình thức phục vụ.");
                    return;
                }
                serviceMode =
                    button.dataset.serviceMode === "takeaway"
                        ? "takeaway"
                        : "dine-in";
                renderServiceMode();
                saveDraft();
            }),
        );

        lines.addEventListener("click", (event) => {
            const line = event.target.closest(".pos-cart-line");
            if (!line) return;
            if (event.target.closest("[data-customize-item]")) {
                openModifier(line);
                return;
            }
            const quantity = line.querySelector("[data-qty-value]");
            if (event.target.closest("[data-qty-plus]"))
                quantity.value = String(Number(quantity.value || 0) + 1);
            else if (event.target.closest("[data-qty-minus]")) {
                const next = Number(quantity.value || 0) - 1;
                if (next < 1) line.remove();
                else quantity.value = String(next);
            } else if (event.target.closest("[data-remove-item]"))
                line.remove();
            else return;
            updateCart();
        });

        lines.addEventListener("input", (event) => {
            if (event.target.matches("[data-qty-value]")) updateCart();
        });
        lines.addEventListener("change", (event) => {
            if (!event.target.matches("[data-qty-value]")) return;
            const value = Math.max(1, Math.trunc(Number(event.target.value) || 1));
            event.target.value = String(value);
            updateCart();
        });

        checkoutButton?.addEventListener("click", () => {
            if (!lines.querySelector(".pos-cart-line")) {
                showToast("Vui lòng chọn ít nhất một món trước khi thanh toán.");
                return;
            }
            if (paymentConfirmTotal)
                paymentConfirmTotal.textContent = document.querySelector(".pos-grand-total strong")?.textContent || "0 ₫";
            const paymentMethodLabel = paymentConfirmDialog?.querySelector("[data-payment-confirm-method]");
            if (paymentMethodLabel) {
                paymentMethodLabel.textContent = paymentMethod === "momo"
                    ? "Chuyển khoản / MoMo QR"
                    : "Tiền mặt";
            }
            if (paymentConfirmCustomer) {
                paymentConfirmCustomer.textContent = selectedCustomer
                    ? `${selectedCustomer.name} · ${selectedCustomer.phone} · sẽ tích điểm khi thanh toán`
                    : "Khách lẻ · chưa tích điểm";
            }
            const paymentConfirmTitle = paymentConfirmDialog?.querySelector("#pos-payment-confirm-title");
            const paymentConfirmHint = paymentConfirmDialog?.querySelector(".dialog-hint");
            const paymentConfirmAction = paymentConfirmDialog?.querySelector("[data-confirm-payment]");
            if (paymentConfirmTitle) {
                paymentConfirmTitle.innerHTML = paymentMethod === "momo"
                    ? '<i class="fa-solid fa-qrcode" aria-hidden="true"></i> Tạo thanh toán MoMo'
                    : '<i class="fa-solid fa-receipt" aria-hidden="true"></i> Xác nhận thanh toán';
            }
            if (paymentConfirmHint) {
                paymentConfirmHint.textContent = paymentMethod === "momo"
                    ? "Tạo đơn chờ thanh toán và mở mã QR MoMo cho khách."
                    : "Kiểm tra số tiền và phương thức trước khi hoàn tất đơn.";
            }
            if (paymentConfirmAction) {
                paymentConfirmAction.innerHTML = paymentMethod === "momo"
                    ? '<i class="fa-solid fa-qrcode" aria-hidden="true"></i> Tạo mã QR'
                    : '<i class="fa-solid fa-check" aria-hidden="true"></i> Xác nhận thanh toán';
            }
            if (paymentConfirmHost) paymentConfirmHost.hidden = false;
            orderLocked = true;
            syncOrderControls();
            posScreen.classList.add("is-order-locked");
            draftPanel.hidden = true;
            document.querySelector(".pos-order-head").hidden = true;
            paymentConfirmDialog?.show();
            paymentConfirmHost?.scrollIntoView({ block: "nearest" });
        });

        paymentConfirmDialog?.addEventListener("close", () => {
            if (paymentConfirmHost) paymentConfirmHost.hidden = true;
            draftPanel.hidden = activeTab === pendingTab;
            document.querySelector(".pos-order-head").hidden = false;
            orderLocked = orderPaid;
            syncOrderControls();
            posScreen.classList.toggle("is-order-locked", orderLocked);
        });
        posScreen.addEventListener("pos:tab-changed", () => {
            if (paymentConfirmDialog?.open) paymentConfirmDialog.close();
        });
        paymentConfirmDialog?.querySelectorAll("[data-cancel-payment]").forEach((button) =>
            button.addEventListener("click", () => paymentConfirmDialog.close()),
        );
        paymentConfirmDialog?.addEventListener("click", (event) => {
            if (event.target === paymentConfirmDialog) paymentConfirmDialog.close();
        });

        confirmPaymentButton?.addEventListener("click", () => {
            if (!orderSubmitForm || !lines.querySelector(".pos-cart-line")) {
                paymentConfirmDialog?.close();
                showToast("Đơn hàng chưa có món để thanh toán.");
                return;
            }

            orderSubmitForm.querySelectorAll("[data-pos-generated]").forEach((field) => field.remove());
            const addOrderField = (name, value) => {
                const field = document.createElement("input");
                field.type = "hidden";
                field.name = name;
                field.value = String(value ?? "");
                field.dataset.posGenerated = "";
                orderSubmitForm.append(field);
            };

            addOrderField("order_type", serviceMode);
            addOrderField("draft_tab", activeTab);
            addOrderField("payment_method", paymentMethod);
            addOrderField("promotion_id", selectedCodePromotion?.id || "");
            addOrderField("promotion_code", selectedCodePromotion?.code || "");
            addOrderField("discount_amount", selectedCodePromotion ? 0 : currentDiscountAmount);
            addOrderField("points_to_use", currentPointsToUse);
            addOrderField("note", orderNote);
            lines.querySelectorAll(".pos-cart-line").forEach((line, index) => {
                if (line.dataset.toppingId) addOrderField(`items[${index}][topping_id]`, line.dataset.toppingId);
                else addOrderField(`items[${index}][product_variant_id]`, line.dataset.variantId);
                addOrderField(`items[${index}][quantity]`, lineQuantity(line) || 1);
                addOrderField(`items[${index}][note]`, line.dataset.itemNote || "");
                selectedToppings(line).forEach((topping, toppingIndex) => {
                    addOrderField(`items[${index}][topping_ids][${toppingIndex}]`, topping.id);
                });
            });

            confirmPaymentButton.disabled = true;
            confirmPaymentButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang lưu đơn...';
            orderSubmitForm.requestSubmit();
        });
        const openDialog = (selector) =>
            document.querySelector(selector)?.showModal();
        const customerDialog = document.querySelector("#pos-customer-dialog");
        const customerSearchForm = customerDialog?.querySelector(".pos-customer-search");
        const customerCreateForm = customerDialog?.querySelector("[data-customer-create-form]");
        const customerResults = customerDialog?.querySelector("[data-customer-results]");
        const customerFeedback = customerDialog?.querySelector("[data-customer-feedback]");
        const selectedCustomerField = document.querySelector('#pos-order-submit [name="customer_id"]');
        const customerAction = document.querySelector("[data-customer-action]");
        const setCustomer = (customer = null) => {
            selectedCustomer = customer
                ? { name: String(customer.name || "").trim(), phone: String(customer.phone || "").trim() }
                : null;
            if (selectedCustomerField) selectedCustomerField.value = customer?.id || "";
            selectedCustomerPoints = Math.max(0, Number(customer?.points_balance || 0));
            currentPointsToUse = 0;
            if (pointsInput) pointsInput.value = "0";
            if (pointsBalanceLabel) pointsBalanceLabel.textContent = new Intl.NumberFormat("vi-VN").format(selectedCustomerPoints);
            if (customerName) customerName.textContent = customer?.name || "Kh\u00e1ch l\u1ebb";
            if (customerNote) {
                customerNote.textContent = customer
                    ? `${customer.phone} \u00b7 ${customer.points_balance || 0} \u0111i\u1ec3m th\u00e0nh vi\u00ean`
                    : "\u0110\u01a1n ch\u01b0a g\u1eafn h\u1ed3 s\u01a1 kh\u00e1ch h\u00e0ng";
            }
            if (customerAction) customerAction.textContent = customer ? "\u0110\u1ed5i kh\u00e1ch" : "T\u00ecm kh\u00e1ch";
            updateCart();
        };
        pointsInput?.addEventListener("input", () => {
            currentPointsToUse = Math.max(0, Math.floor(Number(pointsInput.value || 0)));
            updateCart();
        });
        pointsMaxButton?.addEventListener("click", () => {
            if (!selectedCustomerField?.value) return;
            pointsInput.value = String(maximumRedeemablePoints);
            currentPointsToUse = maximumRedeemablePoints;
            updateCart();
        });
        const openCustomerDialog = () => {
            customerSearchForm?.reset();
            if (customerResults) {
                customerResults.replaceChildren();
                customerResults.hidden = true;
            }
            if (customerCreateForm) {
                customerCreateForm.reset();
                customerCreateForm.hidden = true;
            }
            if (customerFeedback) customerFeedback.textContent = "Nh\u1eadp t\u00ean ho\u1eb7c \u00edt nh\u1ea5t 2 s\u1ed1 \u0111i\u1ec7n tho\u1ea1i \u0111\u1ec3 t\u00ecm.";
            customerDialog?.showModal();
            customerSearchForm?.querySelector('[name="q"]')?.focus();
        };
        customerDialog?.querySelector("[data-dialog-close]")?.addEventListener("click", () => {
            customerDialog.close();
        });
        customerDialog?.addEventListener("click", (event) => {
            if (event.target === customerDialog) customerDialog.close();
        });
        document.querySelector(".pos-customer-entry")?.addEventListener("click", openCustomerDialog);
        customerSearchForm?.addEventListener("submit", async (event) => {
            event.preventDefault();
            const query = String(new FormData(customerSearchForm).get("q") || "").trim();
            if (query.length < 2) {
                if (customerFeedback) customerFeedback.textContent = "Nh\u1eadp t\u00ean ho\u1eb7c \u00edt nh\u1ea5t 2 k\u00fd t\u1ef1 \u0111\u1ec3 t\u00ecm.";
                return;
            }
            if (customerFeedback) customerFeedback.textContent = "\u0110ang t\u00ecm h\u1ed3 s\u01a1 kh\u00e1ch h\u00e0ng...";
            const queryUrl = new URL(customerDialog.dataset.searchUrl, window.location.href);
            queryUrl.searchParams.set("q", query);
            try {
                const response = await fetch(queryUrl, { headers: { Accept: "application/json" } });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Kh\u00f4ng th\u1ec3 t\u00ecm kh\u00e1ch h\u00e0ng l\u00fac n\u00e0y.");
                const customers = data.customers || [];
                customerResults.replaceChildren();
                customers.forEach((customer) => {
                    const result = document.createElement("button");
                    result.type = "button";
                    result.className = "pos-customer-result";
                    result.dataset.pickCustomer = "";
                    result.dataset.id = String(customer.id);
                    result.dataset.name = customer.name;
                    result.dataset.phone = customer.phone;
                    result.dataset.pointsBalance = String(customer.points_balance || 0);
                    const avatar = document.createElement("span");
                    avatar.className = "pos-customer-avatar";
                    avatar.textContent = customer.name.trim().charAt(0).toUpperCase();
                    const identity = document.createElement("span");
                    identity.className = "pos-customer-result-name";
                    const name = document.createElement("strong");
                    name.textContent = customer.name;
                    const phone = document.createElement("small");
                    phone.textContent = customer.phone;
                    identity.append(name, phone);
                    const points = document.createElement("span");
                    points.className = "pos-customer-loyalty";
                    points.textContent = `${customer.points_balance || 0} \u0111i\u1ec3m`;
                    const arrow = document.createElement("i");
                    arrow.className = "fa-solid fa-chevron-right";
                    arrow.setAttribute("aria-hidden", "true");
                    result.append(avatar, identity, points, arrow);
                    customerResults.append(result);
                });
                customerResults.hidden = customers.length === 0;
                if (customerFeedback) customerFeedback.textContent = customers.length
                    ? `T\u00ecm th\u1ea5y ${customers.length} kh\u00e1ch h\u00e0ng. Ch\u1ecdn h\u1ed3 s\u01a1 ph\u00f9 h\u1ee3p.`
                    : "Ch\u01b0a c\u00f3 kh\u00e1ch h\u00e0ng ph\u00f9 h\u1ee3p. B\u1ea1n c\u00f3 th\u1ec3 th\u00eam h\u1ed3 s\u01a1 m\u1edbi.";
            } catch (error) {
                if (customerFeedback) customerFeedback.textContent = error.message;
                if (customerResults) customerResults.hidden = true;
            }
        });
        customerResults?.addEventListener("click", (event) => {
            const result = event.target.closest("[data-pick-customer]");
            if (!result) return;
            setCustomer({
                id: result.dataset.id,
                name: result.dataset.name,
                phone: result.dataset.phone,
                points_balance: result.dataset.pointsBalance,
            });
            customerDialog.close();
            showToast(`\u0110\u00e3 g\u1eafn kh\u00e1ch ${result.dataset.name} v\u00e0o \u0111\u01a1n h\u00e0ng.`);
        });
        customerDialog?.querySelector("[data-clear-customer]")?.addEventListener("click", () => {
            setCustomer();
            customerDialog.close();
        });
        customerDialog?.querySelector("[data-new-customer-toggle]")?.addEventListener("click", () => {
            if (!customerCreateForm) return;
            customerCreateForm.hidden = !customerCreateForm.hidden;
            const query = customerSearchForm?.querySelector('[name="q"]')?.value || "";
            const phone = customerCreateForm.querySelector('[name="phone"]');
            if (phone && !customerCreateForm.hidden && /^\+?[0-9\s()-]+$/.test(query)) phone.value = query;
            if (!customerCreateForm.hidden) customerCreateForm.querySelector('[name="name"]')?.focus();
        });
        customerCreateForm?.addEventListener("submit", async (event) => {
            event.preventDefault();
            const formData = new FormData(customerCreateForm);
            try {
                const response = await fetch(customerDialog.dataset.createUrl, {
                    method: "POST",
                    headers: {
                        Accept: "application/json",
                        "X-CSRF-TOKEN": String(formData.get("_token") || ""),
                    },
                    body: formData,
                });
                const data = await response.json();
                if (!response.ok) {
                    const validationMessage = Object.values(data.errors || {}).flat()[0];
                    throw new Error(validationMessage || data.message || "Kh\u00f4ng th\u1ec3 l\u01b0u kh\u00e1ch h\u00e0ng.");
                }
                setCustomer(data.customer);
                customerCreateForm.reset();
                customerDialog.close();
                showToast(`\u0110\u00e3 th\u00eam v\u00e0 g\u1eafn ${data.customer.name} v\u00e0o \u0111\u01a1n.`);
            } catch (error) {
                if (customerFeedback) customerFeedback.textContent = error.message;
            }
        });
        discountToggle?.addEventListener("click", () => {
            if (orderPaid) return;
            selectedCodePromotion = null;
            couponPickerOpen = false;
            manualDiscountEnabled = !manualDiscountEnabled;
            if (!manualDiscountEnabled && discountInput) discountInput.value = "0";
            updateCart();
            if (manualDiscountEnabled) discountInput?.focus();
        });
        couponToggle?.addEventListener("click", () => {
            if (orderPaid) return;
            if (manualDiscountEnabled) {
                manualDiscountEnabled = false;
                if (discountInput) discountInput.value = "0";
            }
            couponPickerOpen = !couponPickerOpen;
            updateCart();
        });
        discountInput?.addEventListener("input", updateCart);
        discountInput?.addEventListener("blur", () => {
            discountInput.value = String(Math.max(0, Math.round(Number(discountInput.value || 0))));
            updateCart();
        });
        pointsInput?.addEventListener("blur", () => {
            pointsInput.value = String(Math.max(0, Math.floor(Number(pointsInput.value || 0))));
            updateCart();
        });
        couponList?.addEventListener("click", (event) => {
            const button = event.target.closest("[data-apply-promotion]");
            if (!button) return;
            if (orderPaid) return;
            const promotion = promotions.find((item) => String(item.id) === button.dataset.applyPromotion);
            if (!promotion || !promotion.code) return;
            if (String(selectedCodePromotion?.id || "") === String(promotion.id)) {
                selectedCodePromotion = null;
                showToast("Đã bỏ mã giảm giá khỏi đơn.");
            } else {
                const subtotal = currentCartSubtotal();
                if (!lines.querySelector(".pos-cart-line")) {
                    showToast("Thêm món vào giỏ trước khi áp dụng mã.");
                    return;
                }
                if (subtotal < Number(promotion.minimum_subtotal || 0)) {
                    showToast(`Đơn cần từ ${formatMoney(Number(promotion.minimum_subtotal || 0))} để dùng mã này.`);
                    return;
                }
                if (promotion.usage_limit !== null && Number(promotion.usages_count || 0) >= Number(promotion.usage_limit)) {
                    showToast("Mã giảm giá đã hết lượt sử dụng.");
                    return;
                }
                selectedCodePromotion = promotion;
                manualDiscountEnabled = false;
                couponPickerOpen = true;
                if (discountInput) discountInput.value = "0";
                showToast(`Đã áp dụng mã ${promotion.code}.`);
            }
            updateCart();
        });
        const noteDialog = document.querySelector("#pos-note-dialog");
        document.querySelector(".pos-note")?.addEventListener("click", () => openDialog("#pos-note-dialog"));
        noteDialog?.querySelectorAll("[data-dialog-close]").forEach((button) => {
            button.addEventListener("click", (event) => {
                event.preventDefault();
                noteDialog.close();
            });
        });
        noteDialog?.addEventListener("click", (event) => {
            if (event.target === noteDialog) noteDialog.close();
        });
        noteDialog?.querySelector("form")?.addEventListener("submit", (event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const note = String(values.get("note") || "").trim();
            orderNote = note;
            const noteText = document.querySelector(".pos-note span");
            if (noteText)
                noteText.textContent = note
                    ? "Ghi chú: " + note
                    : "Thêm ghi chú cho đơn";
            saveDraft();
            showToast(
                note
                    ? "Ghi chú đã được thêm tạm thời."
                    : "Đã xóa ghi chú tạm thời.",
            );
            noteDialog.close();
        });

        const blankDraft = () => ({
            lines: [], serviceMode: "dine-in", paymentMethod: "cash", customer: null,
            promotionId: null, manualDiscountEnabled: false, couponPickerOpen: false,
            discountValue: "0", pointsToUse: 0, note: "",
        });
        let storedDrafts = {};
        try { storedDrafts = JSON.parse(sessionStorage.getItem(draftStorageKey)) ?? {}; } catch {}
        const validTabId = (value) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 999999;
        const savedIds = Array.isArray(storedDrafts.tabIds) ? storedDrafts.tabIds : [1];
        if (!Array.isArray(storedDrafts.tabIds) && (storedDrafts.drafts?.[2]?.lines?.length || Number(storedDrafts.activeTab) === 2)) {
            savedIds.push(2);
        }
        const finishedTabs = new Set([completedTab, Number(storedDrafts.pendingTab)]);
        finishedTabs.delete(serverPendingTab);
        const savedOpenTabIds = [...new Set(savedIds.filter(validTabId).map(Number))]
            .filter((id) => !finishedTabs.has(id)).slice(0, maxOpenTabs);
        if (validTabId(serverPendingTab) && !savedOpenTabIds.includes(serverPendingTab)) savedOpenTabIds.push(serverPendingTab);
        if (!savedOpenTabIds.length) savedOpenTabIds.push(1);
        const tabIdMap = new Map();
        const assignedTabIds = new Set(tabIdMap.values());
        let nextAvailableTab = 1;
        savedOpenTabIds.forEach((oldTab) => {
            if (tabIdMap.has(oldTab)) return;
            while (assignedTabIds.has(nextAvailableTab)) nextAvailableTab += 1;
            tabIdMap.set(oldTab, nextAvailableTab++);
            assignedTabIds.add(tabIdMap.get(oldTab));
        });
        const tabIds = savedOpenTabIds.map((oldTab) => tabIdMap.get(oldTab));
        const pendingTab = tabIdMap.get(serverPendingTab) || 0;
        const drafts = Object.fromEntries([...tabIdMap].map(([oldTab, currentTab]) => [
            currentTab,
            oldTab === serverPendingTab || finishedTabs.has(oldTab) ? blankDraft() : storedDrafts.drafts?.[oldTab] || blankDraft(),
        ]));

        const captureLine = (line) => {
            const art = line.querySelector(".pos-mini-art");
            return {
                data: { ...line.dataset },
                name: line.querySelector(".pos-line-name strong")?.textContent || "",
                quantity: line.querySelector("[data-qty-value]")?.value || "1",
                image: art?.querySelector("img")?.src || "",
                artClass: art?.querySelector("span")?.className || "",
                artText: art?.querySelector("span, img") ? "" : art?.textContent || "",
            };
        };
        const captureDraft = () => ({
            lines: [...lines.querySelectorAll(".pos-cart-line")].map(captureLine),
            serviceMode, paymentMethod,
            customer: selectedCustomerField?.value ? {
                id: selectedCustomerField.value, name: selectedCustomer?.name || "",
                phone: selectedCustomer?.phone || "", points_balance: selectedCustomerPoints,
            } : null,
            promotionId: selectedCodePromotion?.id || null,
            manualDiscountEnabled, couponPickerOpen,
            discountValue: discountInput?.value || "0",
            pointsToUse: pointsInput?.value || "0", note: orderNote,
        });
        const storeDrafts = () => {
            try { sessionStorage.setItem(draftStorageKey, JSON.stringify({ activeTab, tabIds, pendingTab: serverPendingTab, drafts })); } catch {}
            if (currentTabButton) currentTabButton.textContent = `Đơn ${activeTab}`;
            if (tabCountBadge) {
                const count = tabIds.length;
                tabCountBadge.textContent = `${count} đơn đang mở`;
                tabCountBadge.setAttribute("aria-label", `${count} đơn hàng đang mở`);
            }
            pickerMenu?.querySelectorAll("[data-pos-picker-tab]").forEach((button) => {
                const tab = Number(button.dataset.posPickerTab);
                const count = drafts[tab]?.lines?.length || 0;
                const detail = tab === pendingTab ? " · Đang chờ thanh toán" : count ? ` · ${count} dòng` : "";
                button.textContent = `Đơn ${tab}${detail}`;
                button.setAttribute("aria-current", tab === activeTab ? "true" : "false");
            });
            syncOrderControls();
        };
        const syncOrderControls = () => {
            const locked = orderLocked || orderPaid;
            posScreen.classList.toggle("is-order-locked", locked);
            if (currentTabButton) currentTabButton.disabled = locked;
            if (pickerToggle) pickerToggle.disabled = locked;
            if (addTabButton) addTabButton.disabled = locked || tabIds.length >= maxOpenTabs;
            pickerMenu?.querySelectorAll("[data-pos-picker-tab], .pos-order-picker-remove").forEach((button) => {
                button.disabled = locked;
            });
        };
        saveDraft = () => {
            if (orderPaid || restoringDraft || !tabIds.includes(activeTab) || activeTab === pendingTab) return;
            drafts[activeTab] = captureDraft();
            storeDrafts();
        };
        const renderTabOptions = () => {
            if (!pickerMenu) return;
            pickerMenu.replaceChildren();
            tabIds.forEach((tab) => {
                const row = document.createElement("div");
                row.className = "pos-order-picker-row";
                const select = document.createElement("button");
                select.type = "button";
                select.className = "pos-order-picker-item";
                select.dataset.posPickerTab = String(tab);
                select.disabled = orderLocked || orderPaid;
                select.addEventListener("click", () => {
                    showTab(tab);
                    closePicker();
                    currentTabButton?.focus();
                });
                row.append(select);
                if (tabIds.length > 1 && tab !== pendingTab) {
                    const remove = document.createElement("button");
                    remove.type = "button";
                    remove.className = "pos-order-picker-remove";
                    remove.setAttribute("aria-label", `Đóng đơn ${tab}`);
                    remove.title = `Đóng đơn ${tab}`;
                    remove.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
                    remove.addEventListener("click", () => closeTab(tab));
                    row.append(remove);
                }
                pickerMenu.append(row);
            });
        };
        const closePicker = () => {
            if (pickerMenu) pickerMenu.hidden = true;
            pickerToggle?.setAttribute("aria-expanded", "false");
        };
        const restoreLine = (saved) => {
            if (!lineTemplate || !saved || typeof saved !== "object") return;
            const line = lineTemplate.content.firstElementChild.cloneNode(true);
            Object.entries(saved.data || {}).forEach(([key, value]) => {
                if (/^[a-zA-Z][a-zA-Z0-9]*$/.test(key) && typeof value === "string") line.dataset[key] = value;
            });
            line.querySelector(".pos-line-name strong").textContent = String(saved.name || "");
            line.querySelector("[data-qty-value]").value = String(Math.max(1, Math.min(999, Math.trunc(Number(saved.quantity) || 1))));
            const art = line.querySelector(".pos-mini-art");
            if (saved.image) {
                const image = document.createElement("img"); image.src = saved.image; image.alt = ""; art.replaceChildren(image);
            } else if (saved.artClass && /^pos-menu-photo pos-menu-(mango|tiramisu|matcha)$/.test(saved.artClass)) {
                const crop = document.createElement("span"); crop.className = saved.artClass; art.replaceChildren(crop);
            } else art.textContent = String(saved.artText || "");
            prepareCartLine(line);
            lines.append(line);
        };
        const showTab = (tab) => {
            if (!tabIds.includes(tab)) return;
            if (activeTab !== pendingTab) saveDraft();
            activeTab = tab;
            if (pendingPaymentWarning) pendingPaymentWarning.hidden = true;
            const isPending = tab === pendingTab;
            posScreen.dataset.activeTab = String(isPending ? serverPendingTab : tab);
            posScreen.classList.toggle("is-pending-tab", isPending);
            posScreen.classList.toggle("is-completed-tab", orderPaid);
            if (draftPanel) draftPanel.hidden = isPending;
            if (pendingMomoSummary) pendingMomoSummary.hidden = !isPending;
            if (orderTitle) orderTitle.textContent = isPending ? "Đơn đang thanh toán" : "Giỏ hàng";
            if (orderStatus) orderStatus.hidden = !isPending;
            if (!isPending) {
                restoringDraft = true;
                const draft = drafts[tab] || blankDraft();
                lines.replaceChildren();
                (Array.isArray(draft.lines) ? draft.lines.slice(0, 100) : []).forEach(restoreLine);
                serviceMode = draft.serviceMode === "takeaway" ? "takeaway" : "dine-in";
                paymentMethod = draft.paymentMethod === "momo" && !pendingTab ? "momo" : "cash";
                document.querySelectorAll(".pos-payment-options button").forEach((button) => {
                    const selected = button.dataset.paymentMethod === paymentMethod;
                    button.classList.toggle("chosen", selected);
                    button.setAttribute("aria-pressed", String(selected));
                    if (button.dataset.paymentMethod === "momo") button.disabled = false;
                });
                setCustomer(draft.customer || null);
                selectedCodePromotion = promotions.find((item) => String(item.id) === String(draft.promotionId)) || null;
                manualDiscountEnabled = Boolean(draft.manualDiscountEnabled);
                couponPickerOpen = Boolean(draft.couponPickerOpen);
                if (discountInput) discountInput.value = draft.discountValue || "0";
                if (pointsInput) pointsInput.value = draft.pointsToUse || "0";
                orderNote = String(draft.note || "");
                const noteText = document.querySelector(".pos-note span");
                if (noteText) noteText.textContent = orderNote ? `Ghi chú: ${orderNote}` : "Thêm ghi chú cho đơn";
                const noteField = noteDialog?.querySelector('[name="note"]');
                if (noteField) noteField.value = orderNote;
                renderServiceMode();
                updateCart();
                restoringDraft = false;
                saveDraft();
            }
            storeDrafts();
            posScreen.dispatchEvent(new CustomEvent("pos:tab-changed", { detail: { tab, isPending } }));
        };
        posScreen.addEventListener("pos:show-pending-tab", () => {
            if (pendingTab && tabIds.includes(pendingTab)) showTab(pendingTab);
        });
        const closeTab = (tab) => {
            if (orderLocked || orderPaid || tab === pendingTab || tabIds.length < 2 || !tabIds.includes(tab)) return;
            saveDraft();
            const draft = drafts[tab] || blankDraft();
            const hasChanges = Boolean(draft.lines?.length || draft.customer || draft.note || draft.promotionId
                || Number(draft.discountValue) || Number(draft.pointsToUse));
            if (hasChanges && !window.confirm(`Đóng đơn ${tab} và bỏ các món đã chọn?`)) return;
            const index = tabIds.indexOf(tab);
            tabIds.splice(index, 1);
            delete drafts[tab];
            const wasActive = activeTab === tab;
            if (wasActive) activeTab = 0;
            renderTabOptions();
            showTab(wasActive ? tabIds[Math.min(index, tabIds.length - 1)] : activeTab);
            if (pickerMenu?.hidden) pickerToggle?.focus();
            else pickerMenu?.querySelector(`[data-pos-picker-tab="${activeTab}"]`)?.focus();
        };
        addTabButton?.addEventListener("click", () => {
            if (orderLocked || orderPaid) return;
            if (tabIds.length >= maxOpenTabs) return;
            let tab = 1;
            while (tabIds.includes(tab)) tab += 1;
            tabIds.push(tab);
            drafts[tab] = blankDraft();
            renderTabOptions();
            showTab(tab);
            closePicker();
            currentTabButton?.focus();
        });
        currentTabButton?.addEventListener("click", () => {
            if (orderLocked || orderPaid) return;
            closePicker();
            showTab(activeTab);
        });
        pickerToggle?.addEventListener("click", () => {
            if (orderLocked || orderPaid) return;
            if (!pickerMenu) return;
            pickerMenu.hidden = !pickerMenu.hidden;
            pickerToggle.setAttribute("aria-expanded", String(!pickerMenu.hidden));
            if (!pickerMenu.hidden) pickerMenu.querySelector("[data-pos-picker-tab]")?.focus();
        });
        document.addEventListener("click", (event) => {
            if (!event.composedPath().includes(picker)) closePicker();
        });
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Escape" || pickerMenu?.hidden) return;
            closePicker();
            pickerToggle?.focus();
        });
        renderTabOptions();
        const restoredActiveTab = tabIdMap.get(Number(storedDrafts.activeTab));
        const initialTab = tabIds.includes(restoredActiveTab)
            ? restoredActiveTab
            : tabIds.includes(pendingTab) ? pendingTab : tabIds[0];
        showTab(initialTab);
        completedNewOrderButton?.addEventListener("click", () => {
            completedPanel?.querySelector("[data-order-completed-close]")?.click();
            completedPanel?.remove();
            orderPaid = false;
            orderLocked = false;
            let newTab = validTabId(completedTab) && !tabIds.includes(completedTab)
                ? completedTab
                : 1;
            while (tabIds.includes(newTab)) newTab += 1;
            tabIds.push(newTab);
            drafts[newTab] = blankDraft();
            renderTabOptions();
            showTab(newTab);
            closePicker();
            syncOrderControls();
        });
        window.addEventListener("beforeunload", saveDraft);
    }

    function initTables() {
        const page = document.querySelector(".page-tables");
        if (!page) return;
        const statuses = {
            vacant: {
                label: "Trống",
                icon: "fa-solid fa-chair",
                className: "",
            },
            serving: {
                label: "Đang phục vụ",
                icon: "fa-solid fa-utensils",
                className: "busy",
            },
            booked: {
                label: "Đặt trước",
                icon: "fa-regular fa-clock",
                className: "booked",
            },
            cleaning: {
                label: "Cần dọn",
                icon: "fa-solid fa-broom",
                className: "cleaning",
            },
        };
        const tabs = page.querySelector(".table-floor-tabs");
        const floorPanels = page.querySelector(".floor-panels");
        const detailCode = page.querySelector("[data-detail-code]");
        const detailZone = page.querySelector("[data-detail-zone]");
        const detailSeats = page.querySelector("[data-detail-seats]");
        const detailState = page.querySelector("[data-detail-state]");
        const detailStatus = page.querySelector("[data-detail-status]");
        const statusEditor = page.querySelector(".table-status-editor");
        const detailAction = page.querySelector(".table-detail-action");
        const detailHint = page.querySelector(".table-detail-hint");
        const statusSelect = page.querySelector("[data-status-select]");
        const statusPicker = page.querySelector("[data-status-picker]");
        const statusTrigger = page.querySelector("#table-status-trigger");
        const statusTriggerLabel = page.querySelector(
            "[data-status-trigger-label]",
        );
        const statusTriggerIcon = page.querySelector(
            "[data-status-trigger-icon]",
        );
        const statusMenu = page.querySelector("[data-status-menu]");
        const bookingTimeWrap = page.querySelector("[data-booking-time-wrap]");
        const bookingTimeInput = page.querySelector(
            "[data-booking-time-input]",
        );
        const updateButton = page.querySelector("[data-update-table-status]");
        const deleteRule = page.querySelector("[data-delete-rule]");
        const floorDialog = page.querySelector("#table-floor-dialog");
        const tableDialog = page.querySelector("#table-create-dialog");
        const floorForm = floorDialog?.querySelector("[data-table-floor-form]");
        const tableForm = tableDialog?.querySelector(
            "[data-table-create-form]",
        );
        const tableFloorSelect = tableForm?.querySelector(
            "[data-table-floor-select]",
        );
        let selectedTile = null;
        let floorButtons = [];
        let floors = [];
        let tiles = [];

        const refreshElements = () => {
            floorButtons = [
                ...page.querySelectorAll(
                    ".table-floor-tabs [data-floor-target]",
                ),
            ];
            floors = [...page.querySelectorAll(".floor-card[data-floor]")];
            tiles = [...page.querySelectorAll(".table-tile")];
        };

        const getStatus = (tile) =>
            tile.dataset.status ||
            (tile.classList.contains("busy")
                ? "serving"
                : tile.classList.contains("booked")
                  ? "booked"
                  : tile.classList.contains("cleaning")
                    ? "cleaning"
                    : "vacant");

        const syncDeleteAvailability = (tile) => {
            const blocked = !tile || ["serving", "booked"].includes(getStatus(tile));
            if (deleteTableButton) deleteTableButton.disabled = blocked;
            if (deleteRule) {
                deleteRule.textContent = !tile
                    ? "Chọn một bàn để xem thao tác có thể dùng."
                    : blocked
                      ? "Bàn đang phục vụ hoặc đã đặt trước; hãy cập nhật trạng thái trước khi xóa."
                      : "Bàn này có thể xóa khỏi sơ đồ trong phiên hiện tại.";
            }
        };

        const updateTile = (tile, status, bookingTime = "") => {
            const config = statuses[status];
            if (!config) return;
            tile.dataset.status = status;
            tile.dataset.bookingTime = status === "booked" ? bookingTime : "";
            tile.classList.remove("busy", "booked", "cleaning");
            if (config.className) tile.classList.add(config.className);
            const icon = tile.querySelector(".tile-top i");
            if (icon) icon.className = config.icon;
            const label = tile.querySelector("small");
            if (label) label.textContent = config.label;
            const meta = tile.querySelector("em");
            if (meta)
                meta.textContent =
                    status === "booked" && bookingTime
                        ? `${bookingTime} · ${tile.dataset.seats}`
                        : tile.dataset.seats || "";
        };

        const updateFloorCounts = () => {
            floors.forEach((floor) => {
                const count = floor.querySelectorAll(".table-tile").length;
                const tab = floorButtons.find(
                    (button) =>
                        button.dataset.floorTarget === floor.dataset.floor,
                );
                const tabCount = tab?.querySelector("small");
                const panelCount = floor.querySelector(
                    ".floor-card-head > span",
                );
                if (tabCount) tabCount.textContent = `${count} bàn`;
                if (panelCount) panelCount.textContent = `${count} bàn`;
            });
        };

        const deleteFloorButton = page.querySelector("[data-delete-floor]");
        const deleteTableButton = page.querySelector("[data-delete-table]");

        const removeSelectedFloor = () => {
            const activeButton = tabs?.querySelector("[data-floor-target].active");
            const floorId = activeButton?.dataset.floorTarget;
            const floor = floors.find((item) => item.dataset.floor === floorId);
            if (!floor) return;
            if (floors.length <= 1) {
                showToast("Cần giữ lại ít nhất một khu vực.");
                return;
            }
            if ([...floor.querySelectorAll(".table-tile")].some((tile) => ["serving", "booked"].includes(getStatus(tile)))) {
                showToast("Hãy kết thúc đơn hoặc hủy lịch đặt trước trong khu vực này trước khi xóa.");
                return;
            }
            const name = floor.querySelector("h3")?.textContent.trim() || "khu vực này";
            if (!window.confirm(`Xóa ${name} và các bàn thuộc khu vực này?`)) return;
            const nextFloor = floors.find((item) => item !== floor);
            floor.remove();
            activeButton.remove();
            refreshElements();
            updateFloorCounts();
            updateCounts();
            activateFloor(nextFloor.dataset.floor);
            showToast(`Đã xóa ${name} khỏi giao diện hiện tại.`);
        };

        const removeSelectedTable = () => {
            if (!selectedTile) return;
            const status = getStatus(selectedTile);
            if (["serving", "booked"].includes(status)) {
                showToast("Không thể xóa bàn đang phục vụ hoặc đã có lịch đặt trước.");
                return;
            }
            const code = selectedTile.querySelector("strong")?.textContent.trim() || "bàn này";
            if (!window.confirm(`Xóa bàn ${code} khỏi sơ đồ?`)) return;
            const floor = selectedTile.closest(".floor-card");
            selectedTile.remove();
            selectedTile = null;
            refreshElements();
            updateFloorCounts();
            updateCounts();
            activateFloor(floor.dataset.floor);
            showToast(`Đã xóa bàn ${code} khỏi giao diện hiện tại.`);
        };

        const updateCounts = () => {
            const counts = {
                total: tiles.length,
                vacant: 0,
                serving: 0,
                booked: 0,
                cleaning: 0,
            };
            tiles.forEach((tile) => {
                counts[getStatus(tile)] += 1;
            });
            Object.entries(counts).forEach(([status, count]) => {
                const counter = page.querySelector(
                    `[data-table-count="${status}"]`,
                );
                if (counter) counter.textContent = count;
            });
        };

        const syncBookingTime = () => {
            if (bookingTimeWrap && statusSelect)
                bookingTimeWrap.hidden = statusSelect.value !== "booked";
        };

        const renderStatusPicker = (status) => {
            const config = statuses[status] || statuses.vacant;
            if (statusPicker) statusPicker.dataset.status = status;
            if (statusTriggerLabel)
                statusTriggerLabel.textContent = config.label;
            if (statusTriggerIcon) statusTriggerIcon.className = config.icon;
            page.querySelectorAll("[data-status-option]").forEach((option) => {
                const selected = option.dataset.statusOption === status;
                option.classList.toggle("selected", selected);
                option.setAttribute("aria-selected", String(selected));
            });
        };

        const selectTile = (tile) => {
            if (!tile) return;
            selectedTile = tile;
            syncDeleteAvailability(tile);
            if (statusEditor) statusEditor.hidden = false;
            if (detailAction) detailAction.hidden = false;
            if (detailHint) detailHint.hidden = false;
            tiles.forEach((item) => {
                item.classList.toggle("is-selected", item === tile);
                item.setAttribute(
                    "aria-pressed",
                    item === tile ? "true" : "false",
                );
            });
            const floor = tile.closest(".floor-card");
            const state = getStatus(tile);
            const status = statuses[state].label;
            if (detailCode)
                detailCode.textContent =
                    tile.querySelector("strong")?.textContent || "";
            if (detailZone)
                detailZone.textContent =
                    floor?.querySelector("h3")?.textContent || "";
            if (detailSeats) detailSeats.textContent = tile.dataset.seats || "";
            if (detailState) detailState.textContent = status;
            if (detailStatus) {
                detailStatus.className = "detail-status " + state;
                detailStatus.textContent = status;
            }
            if (statusSelect) statusSelect.value = state;
            renderStatusPicker(state);
            if (bookingTimeInput)
                bookingTimeInput.value = tile.dataset.bookingTime || "";
            syncBookingTime();
        };

        const activateFloor = (floorId, preferredTile = null) => {
            floorButtons.forEach((button) => {
                const active = button.dataset.floorTarget === floorId;
                button.classList.toggle("active", active);
                button.setAttribute("aria-pressed", String(active));
            });
            floors.forEach((floor) => {
                floor.hidden = floor.dataset.floor !== floorId;
            });
            const firstTile =
                preferredTile?.closest(".floor-card")?.dataset.floor === floorId
                    ? preferredTile
                    : page.querySelector(
                          `.floor-card[data-floor="${floorId}"] .table-tile`,
                      );
            if (firstTile) {
                selectTile(firstTile);
            } else {
                selectedTile = null;
                syncDeleteAvailability(null);
                if (statusEditor) statusEditor.hidden = true;
                if (detailAction) detailAction.hidden = true;
                if (detailHint) detailHint.hidden = true;
                if (detailCode) detailCode.textContent = "Chưa có bàn";
                if (detailZone)
                    detailZone.textContent =
                        page.querySelector(
                            `.floor-card[data-floor="${floorId}"] h3`,
                        )?.textContent || "";
                if (detailSeats) detailSeats.textContent = "—";
                if (detailState) detailState.textContent = "Chưa có bàn";
                if (detailStatus) {
                    detailStatus.className = "detail-status";
                    detailStatus.textContent = "Chưa có bàn";
                }
                if (statusSelect) statusSelect.value = "vacant";
                renderStatusPicker("vacant");
                syncBookingTime();
            }
        };

        const bindFloorButton = (button) =>
            button.addEventListener("click", () =>
                activateFloor(button.dataset.floorTarget),
            );

        const addFloorToPage = ({ id, name, description }) => {
            if (
                !id ||
                !name ||
                page.querySelector(`.floor-card[data-floor="${id}"]`)
            )
                return null;
            const tab = document.createElement("button");
            tab.type = "button";
            tab.dataset.floorTarget = id;
            tab.append(document.createTextNode(name));
            const tabCount = document.createElement("small");
            tabCount.textContent = "0 bàn";
            tab.append(tabCount);
            tabs.append(tab);

            const floor = document.createElement("section");
            floor.className = "floor-card";
            floor.dataset.floor = id;
            floor.setAttribute("aria-label", `Sơ đồ bàn ${name}`);
            floor.hidden = true;
            const head = document.createElement("div");
            head.className = "floor-card-head";
            const headingCopy = document.createElement("div");
            const heading = document.createElement("h3");
            heading.textContent = name;
            const descriptionText = document.createElement("p");
            descriptionText.textContent = description || "Khu vực mới";
            const count = document.createElement("span");
            count.textContent = "0 bàn";
            headingCopy.append(heading, descriptionText);
            head.append(headingCopy, count);
            const grid = document.createElement("div");
            grid.className = "table-grid";
            floor.append(head, grid);
            floorPanels.append(floor);
            refreshElements();
            return floor;
        };

        const addTableToFloor = ({ floorId, code, seats }) => {
            const floor = floors.find((item) => item.dataset.floor === floorId);
            if (
                !floor ||
                !/^[A-Z0-9-]{2,8}$/.test(code) ||
                tiles.some(
                    (tile) =>
                        tile.querySelector("strong")?.textContent.trim() ===
                        code,
                )
            )
                return null;
            const tile = document.createElement("button");
            tile.type = "button";
            tile.className = "table-tile";
            tile.dataset.seats = `${seats} chỗ`;
            tile.dataset.status = "vacant";
            tile.setAttribute("aria-pressed", "false");
            const top = document.createElement("span");
            top.className = "tile-top";
            const icon = document.createElement("i");
            icon.className = statuses.vacant.icon;
            icon.setAttribute("aria-hidden", "true");
            const dot = document.createElement("span");
            dot.className = "tile-dot";
            top.append(icon, dot);
            const codeLabel = document.createElement("strong");
            codeLabel.textContent = code;
            const stateLabel = document.createElement("small");
            stateLabel.textContent = statuses.vacant.label;
            const seatLabel = document.createElement("em");
            seatLabel.textContent = `${seats} chỗ`;
            tile.append(top, codeLabel, stateLabel, seatLabel);
            floor.querySelector(".table-grid").append(tile);
            refreshElements();
            return tile;
        };

        refreshElements();
        floorButtons.forEach(bindFloorButton);
        tiles.forEach((tile) =>
            tile.addEventListener("click", () => selectTile(tile)),
        );
        updateFloorCounts();
        updateCounts();
        const initialFloorId =
            page.querySelector(".table-floor-tabs .active")?.dataset
                .floorTarget || floors[0]?.dataset.floor;
        activateFloor(
            initialFloorId,
            page.querySelector(".table-tile.is-selected"),
        );

        page.querySelector("[data-add-floor]")?.addEventListener("click", () =>
            floorDialog?.showModal(),
        );
        deleteFloorButton?.addEventListener("click", removeSelectedFloor);
        deleteTableButton?.addEventListener("click", removeSelectedTable);
        page.querySelector("[data-add-table]")?.addEventListener(
            "click",
            () => {
                if (tableFloorSelect) {
                    tableFloorSelect.replaceChildren();
                    floors.forEach((floor) => {
                        const option = document.createElement("option");
                        option.value = floor.dataset.floor;
                        option.textContent =
                            floor.querySelector("h3")?.textContent ||
                            floor.dataset.floor;
                        option.selected = !floor.hidden;
                        tableFloorSelect.append(option);
                    });
                }
                tableDialog?.showModal();
            },
        );
        statusTrigger?.addEventListener("click", () => {
            const isOpen =
                statusTrigger.getAttribute("aria-expanded") === "true";
            statusTrigger.setAttribute("aria-expanded", String(!isOpen));
            if (statusMenu) statusMenu.hidden = isOpen;
            if (statusPicker) statusPicker.classList.toggle("is-open", !isOpen);
        });
        statusMenu?.addEventListener("click", (event) => {
            const option = event.target.closest("[data-status-option]");
            if (!option || !statusSelect) return;
            statusSelect.value = option.dataset.statusOption;
            renderStatusPicker(statusSelect.value);
            statusMenu.hidden = true;
            statusTrigger?.setAttribute("aria-expanded", "false");
            statusPicker?.classList.remove("is-open");
            statusSelect.dispatchEvent(new Event("change", { bubbles: true }));
        });
        statusPicker?.addEventListener("keydown", (event) => {
            if (event.key !== "Escape" || statusMenu?.hidden) return;
            statusMenu.hidden = true;
            statusTrigger?.setAttribute("aria-expanded", "false");
            statusPicker.classList.remove("is-open");
            statusTrigger?.focus();
        });
        document.addEventListener("click", (event) => {
            if (!statusPicker?.contains(event.target)) {
                if (statusMenu) statusMenu.hidden = true;
                statusTrigger?.setAttribute("aria-expanded", "false");
                statusPicker?.classList.remove("is-open");
            }
        });
        floorForm?.addEventListener("submit", (event) => {
            if (event.currentTarget.matches("[data-server-form]")) return;
            event.preventDefault();
            const values = new FormData(floorForm);
            const name = String(values.get("name") || "")
                .trim()
                .slice(0, 40);
            const description =
                String(values.get("description") || "")
                    .trim()
                    .slice(0, 80) || "Khu vực mới";
            if (!name) return;
            if (
                floors.some(
                    (floor) =>
                        floor
                            .querySelector("h3")
                            ?.textContent.toLocaleLowerCase("vi") ===
                        name.toLocaleLowerCase("vi"),
                )
            ) {
                showToast("Tên khu vực này đã tồn tại.");
                return;
            }
            const id = `custom-floor-${Date.now().toString(36)}`;
            const floor = addFloorToPage({ id, name, description });
            if (!floor) return;
            const tab = floorButtons.find(
                (button) => button.dataset.floorTarget === id,
            );
            if (tab) bindFloorButton(tab);
            updateFloorCounts();
            activateFloor(id);
            floorDialog.close();
            floorForm.reset();
            showToast("Đã thêm khu vực cho phiên làm việc này.");
        });
        tableForm?.addEventListener("submit", (event) => {
            if (event.currentTarget.matches("[data-server-form]")) return;
            event.preventDefault();
            const values = new FormData(tableForm);
            const floorId = String(values.get("floor") || "");
            const code = String(values.get("code") || "")
                .trim()
                .toUpperCase();
            const seats = Math.max(
                1,
                Math.min(20, Number(values.get("seats")) || 4),
            );
            if (!/^[A-Z0-9-]{2,8}$/.test(code)) {
                showToast("Mã bàn gồm 2–8 ký tự chữ hoặc số.");
                return;
            }
            if (
                tiles.some(
                    (tile) =>
                        tile
                            .querySelector("strong")
                            ?.textContent.trim()
                            .toUpperCase() === code,
                )
            ) {
                showToast("Mã bàn này đã được sử dụng.");
                return;
            }
            const tile = addTableToFloor({ floorId, code, seats });
            if (!tile) return;
            tile.addEventListener("click", () => selectTile(tile));
            updateFloorCounts();
            updateCounts();
            activateFloor(floorId);
            selectTile(tile);
            tableDialog.close();
            tableForm.reset();
            const seatsInput = tableForm.querySelector('[name="seats"]');
            if (seatsInput) seatsInput.value = "4";
            showToast(`Đã thêm bàn ${code} cho phiên làm việc này.`);
        });
        statusSelect?.addEventListener("change", syncBookingTime);
        updateButton?.addEventListener("click", () => {
            if (!selectedTile || !statusSelect || !statuses[statusSelect.value])
                return;
            updateTile(
                selectedTile,
                statusSelect.value,
                bookingTimeInput?.value || "",
            );
            updateCounts();
            selectTile(selectedTile);
            showToast(
                `Đã cập nhật bàn ${selectedTile.querySelector("strong")?.textContent.trim()} trong phiên này.`,
            );
        });
    }

    function initProductCategories() {
        const page = document.querySelector(
            ".page-products, .page-product-categories",
        );
        if (!page) return;

        const defaults = [
            {
                id: "coffee",
                name: "Cà phê",
                description: "Cà phê và thức uống matcha",
            },
            { id: "tea", name: "Trà", description: "Trà trái cây và trà tươi" },
            {
                id: "bingsu",
                name: "Bingsu",
                description: "Món đá bào mát lạnh",
            },
            {
                id: "cake",
                name: "Bánh",
                description: "Bánh ngọt dùng tại quán",
            },
        ];
        const icons = {
            coffee: "fa-mug-hot",
            tea: "fa-leaf",
            bingsu: "fa-ice-cream",
            cake: "fa-cake-candles",
        };
        const productCounts = { coffee: 3, tea: 2, bingsu: 1, cake: 2 };
        const cards = [...page.querySelectorAll(".product-cards .simple-card")];
        const grid = page.querySelector("#product-category-grid");
        const tabs = page.querySelector(".product-filters");
        const dialog =
            page.querySelector("#product-category-dialog") ||
            document.querySelector("#product-category-dialog");
        const form = dialog?.querySelector("form");
        let categories = defaults.map((category) => ({ ...category }));

        cards.forEach((card) => {
            const originalName = card
                .querySelector("p")
                ?.textContent.split("·")[0]
                .trim();
            card.dataset.categoryId =
                defaults.find((category) => category.name === originalName)
                    ?.id || "";
        });

        const countFor = (id) =>
            page.classList.contains("page-product-categories")
                ? productCounts[id] || 0
                : cards.filter((card) => card.dataset.categoryId === id).length;
        const render = () => {
            grid?.replaceChildren();
            tabs?.replaceChildren();

            const addTab = (id, label, count) => {
                if (!tabs) return;
                const button = document.createElement("button");
                button.type = "button";
                button.dataset.categoryId = id;
                button.classList.toggle("active", productCategoryFilter === id);
                button.textContent = `${label} · ${count}`;
                tabs.append(button);
            };
            addTab("all", "Tất cả", cards.length);

            categories.forEach((category) => {
                const count = countFor(category.id);
                addTab(category.id, category.name, count);
                if (!grid) return;

                const article = document.createElement("article");
                article.className = "product-category-card";
                article.dataset.categoryId = category.id;
                const icon = document.createElement("span");
                icon.className = "product-category-icon";
                icon.innerHTML = `<i class="fa-solid ${icons[category.id] || "fa-layer-group"}" aria-hidden="true"></i>`;
                const copy = document.createElement("div");
                copy.className = "product-category-copy";
                const name = document.createElement("strong");
                name.textContent = category.name;
                const description = document.createElement("p");
                description.textContent =
                    category.description || "Danh mục sản phẩm";
                const total = document.createElement("span");
                total.className = "product-category-count";
                total.textContent = `${count} sản phẩm`;
                copy.append(name, description, total);
                const actions = document.createElement("div");
                actions.className = "product-category-actions";
                const edit = document.createElement("button");
                edit.type = "button";
                edit.dataset.categoryAction = "edit";
                edit.setAttribute(
                    "aria-label",
                    `Sửa danh mục ${category.name}`,
                );
                edit.innerHTML =
                    '<i class="fa-solid fa-pen" aria-hidden="true"></i>';
                actions.append(edit);
                if (count === 0) {
                    const remove = document.createElement("button");
                    remove.type = "button";
                    remove.dataset.categoryAction = "remove";
                    remove.setAttribute(
                        "aria-label",
                        `Xóa danh mục ${category.name}`,
                    );
                    remove.innerHTML =
                        '<i class="fa-solid fa-trash-can" aria-hidden="true"></i>';
                    actions.append(remove);
                }
                article.append(icon, copy, actions);
                grid.append(article);
            });

            const categoryTotal = page.querySelector("[data-category-total]");
            const productTotal = page.querySelector("[data-product-total]");
            if (categoryTotal)
                categoryTotal.textContent = String(categories.length);
            if (productTotal)
                productTotal.textContent = String(
                    Object.values(productCounts).reduce(
                        (total, count) => total + count,
                        0,
                    ),
                );

            cards.forEach((card) => {
                const category = categories.find(
                    (item) => item.id === card.dataset.categoryId,
                );
                const description = card.querySelector("p");
                if (category && description)
                    description.textContent = category.name;
            });
            filterProducts();
        };

        tabs?.addEventListener("click", (event) => {
            const button = event.target.closest("button[data-category-id]");
            if (!button) return;
            productCategoryFilter = button.dataset.categoryId;
            tabs.querySelectorAll("button").forEach((item) =>
                item.classList.toggle("active", item === button),
            );
            filterProducts();
        });

        page.querySelector(".product-category-add")?.addEventListener(
            "click",
            () => {
                form?.reset();
                if (form) {
                    form.elements.id.value = "";
                    form.elements.name.setCustomValidity("");
                }
                const title = dialog?.querySelector(
                    "#product-category-dialog-title",
                );
                if (title)
                    title.innerHTML =
                        '<i class="fa-solid fa-layer-group" aria-hidden="true"></i> Thêm danh mục';
            },
        );

        grid?.addEventListener("click", (event) => {
            const button = event.target.closest("button[data-category-action]");
            const article = button?.closest("[data-category-id]");
            const category = categories.find(
                (item) => item.id === article?.dataset.categoryId,
            );
            if (!category) return;
            if (button.dataset.categoryAction === "remove") {
                if (countFor(category.id)) return;
                categories = categories.filter(
                    (item) => item.id !== category.id,
                );
                if (productCategoryFilter === category.id)
                    productCategoryFilter = "all";
                render();
                showToast(`Đã xóa danh mục ${category.name} trong phiên này.`);
                return;
            }
            if (!form || !dialog) return;
            form.elements.id.value = category.id;
            form.elements.name.value = category.name;
            form.elements.name.setCustomValidity("");
            form.elements.description.value = category.description;
            const title = dialog.querySelector(
                "#product-category-dialog-title",
            );
            if (title)
                title.innerHTML =
                    '<i class="fa-solid fa-pen" aria-hidden="true"></i> Sửa danh mục';
            dialog.showModal();
        });

        form?.addEventListener("submit", (event) => {
            if (event.currentTarget.matches("[data-server-form]")) return;
            event.preventDefault();
            const id = form.elements.id.value;
            const name = form.elements.name.value.trim().replace(/\s+/g, " ");
            const description = form.elements.description.value.trim();
            if (!name) return;
            if (
                categories.some(
                    (category) =>
                        category.id !== id &&
                        category.name.toLocaleLowerCase("vi") ===
                            name.toLocaleLowerCase("vi"),
                )
            ) {
                form.elements.name.setCustomValidity(
                    "Danh mục này đã tồn tại.",
                );
                form.elements.name.reportValidity();
                return;
            }
            form.elements.name.setCustomValidity("");
            if (id) {
                const category = categories.find((item) => item.id === id);
                if (category) Object.assign(category, { name, description });
            } else {
                categories.push({
                    id: `custom-${Date.now()}`,
                    name,
                    description,
                });
            }
            render();
            dialog.close();
            showToast("Đã cập nhật danh mục trong phiên này.");
        });
        form?.elements.name.addEventListener("input", () =>
            form.elements.name.setCustomValidity(""),
        );
        render();
    }

    function initSearch() {
        document.querySelectorAll(".inline-search input").forEach((input) => {
            if (input.form?.matches("[data-ajax-search]")) return;
            input.addEventListener("input", () => {
                const query = input.value.trim().toLocaleLowerCase("vi");
                const page = document.body.className;
                if (page.includes("page-customers")) {
                    const tier =
                        document
                            .querySelector(".customer-tier-tabs .active")
                            ?.textContent.trim() || "T\u1ea5t c\u1ea3";
                    document
                        .querySelectorAll(".customer-table tbody tr")
                        .forEach((row) => {
                            const matchesText = row.textContent
                                .toLocaleLowerCase("vi")
                                .includes(query);
                            const matchesTier =
                                tier === "T\u1ea5t c\u1ea3" ||
                                row.dataset.tier === tier;
                            row.hidden = !matchesText || !matchesTier;
                        });
                    return;
                }
                if (page.includes("page-products")) {
                    return;
                }
                document
                    .querySelectorAll(".data-table tbody tr,.simple-card")
                    .forEach((row) => {
                        row.hidden = !row.textContent
                            .toLocaleLowerCase("vi")
                            .includes(query);
                    });
            });
        });
    }

    function initProducts() {
        const page = document.querySelector(".page-products");
        const list = page?.querySelector(".product-cards");
        const dialog = page?.querySelector("#product-edit-dialog");
        const form = dialog?.querySelector("[data-product-edit-form]");
        if (!page || !list || !dialog || !form) return;

        let editingRow = null;
        list.addEventListener("click", (event) => {
            const button = event.target.closest(".product-row-action");
            const row = button?.closest(".product-row");
            if (!button || !row || button.classList.contains("product-row-delete"))
                return;

            editingRow = row;
            form.elements.name.value =
                row.querySelector(".product-row-info h3")?.textContent.trim() || "";
            form.elements.category.value =
                row.querySelector(".product-row-info p")?.textContent.trim() || "Khác";
            form.elements.price.value =
                (row.querySelector(".card-price")?.textContent || "").replace(/\D/g, "");
            form.elements.status.value =
                row.querySelector(".product-status-pill")?.textContent.trim() || "Đang bán";
            dialog.showModal();
        });

        form.addEventListener("submit", (event) => {
            if (event.currentTarget.matches("[data-server-form]")) return;
            event.preventDefault();
            if (!editingRow) return;
            const name = String(form.elements.name.value || "").trim();
            const category = String(form.elements.category.value || "Khác");
            const price = Math.max(0, Number(form.elements.price.value) || 0);
            const status = String(form.elements.status.value || "Đang bán");
            if (!name) return;

            const title = editingRow.querySelector(".product-row-info h3");
            const group = editingRow.querySelector(".product-row-info p");
            const priceLabel = editingRow.querySelector(".card-price");
            const statusLabel = editingRow.querySelector(".product-status-pill");
            if (title) title.textContent = name;
            if (group) group.textContent = category;
            if (priceLabel) priceLabel.textContent = formatMoney(price);
            if (statusLabel) {
                statusLabel.classList.toggle("is-hidden", status !== "Đang bán");
                statusLabel.innerHTML = `<i aria-hidden="true"></i> ${status}`;
            }
            const editButton = editingRow.querySelector(
                ".product-row-action:not(.product-row-delete)",
            );
            const deleteButton = editingRow.querySelector(".product-row-delete");
            editButton?.setAttribute("aria-label", `Sửa ${name}`);
            deleteButton?.setAttribute("aria-label", `Xóa ${name}`);
            dialog.close();
            editingRow = null;
            showToast("Đã cập nhật sản phẩm trong trang hiện tại.");
        });
    }

    function initCategories() {
        document.querySelectorAll(".segmented button").forEach((button) =>
            button.addEventListener("click", () => {
                if (button.closest(".product-filters")) return;
                button.parentElement
                    .querySelectorAll("button")
                    .forEach((item) =>
                        item.classList.remove("active", "selected"),
                    );
                button.classList.add("active");
                const page = document.body.className;
                if (page.includes("page-products")) {
                    const category = button.textContent
                        .split("\u00b7")[0]
                        .trim();
                    const query =
                        document
                            .querySelector(".inline-search input")
                            ?.value.trim()
                            .toLocaleLowerCase("vi") || "";
                    document
                        .querySelectorAll(".product-cards .simple-card")
                        .forEach((card) => {
                            card.hidden =
                                !card.textContent
                                    .toLocaleLowerCase("vi")
                                    .includes(query) ||
                                (category !== "T\u1ea5t c\u1ea3" &&
                                    !card.textContent.includes(category));
                        });
                } else if (page.includes("page-inventory")) {
                    const isStockTab =
                        button ===
                        button.parentElement.querySelector(
                            "button:first-child",
                        );
                    if (!isStockTab) {
                        const dialog =
                            document.querySelector("#inventory-dialog");
                        const title = dialog?.querySelector(".dialog-top h2");
                        const hint = dialog?.querySelector(".dialog-hint");
                        if (title)
                            title.innerHTML =
                                '<i class="fa-solid fa-boxes-stacked" aria-hidden="true"></i> ' +
                                button.textContent.trim();
                        if (hint)
                            hint.textContent =
                                "Thao t\u00e1c m\u00f4 ph\u1ecfng, d\u1eef li\u1ec7u ch\u1ec9 t\u1ea1m th\u1eddi tr\u00ean giao di\u1ec7n.";
                        dialog?.showModal();
                    }
                } else if (page.includes("page-orders")) {
                    const status = button.textContent.split("\u00b7")[0].trim();
                    document
                        .querySelectorAll(".data-table tbody tr")
                        .forEach((row) => {
                            row.hidden =
                                status !== "T\u1ea5t c\u1ea3" &&
                                !row.textContent.includes(status);
                        });
                }
            }),
        );
    }

    function initDialogs() {
        document.querySelectorAll("[data-open-dialog]").forEach((button) =>
            button.addEventListener("click", (event) => {
                event.preventDefault();
                document.getElementById(button.dataset.openDialog)?.showModal();
            }),
        );
        document.querySelectorAll("[data-dialog-close]").forEach((button) =>
            button.addEventListener("click", () => {
                const dialog = button.closest("dialog");
                if (dialog?.open) dialog.close();
            }),
        );
    }

    function initReports() {
        // Reports use server-rendered presets, filters, and export links.
    }

    function initCustomers() {
        const buttons = [
            ...document.querySelectorAll(".customer-tier-tabs button"),
        ];
        const rows = [...document.querySelectorAll(".customer-table tbody tr")];
        buttons.forEach((button) =>
            button.addEventListener("click", () => {
                buttons.forEach((item) =>
                    item.classList.toggle("active", item === button),
                );
                document
                    .querySelector(".customer-search input")
                    ?.dispatchEvent(new Event("input", { bubbles: true }));
            }),
        );
        document
            .querySelectorAll(".customer-table-footer button")
            .forEach((button) =>
                button.addEventListener("click", () => {
                    if (!button.classList.contains("current"))
                        showToast(
                            "Danh s\u00e1ch ph\u00e2n trang ch\u1ec9 l\u00e0 b\u1ea3n xem tr\u01b0\u1edbc.",
                        );
                }),
            );
    }

    function initSettings() {
        const fields = [
            ...document.querySelectorAll(
                ".setting-form input, .setting-form select, .setting-form textarea",
            ),
        ];
        const editButton = document.querySelector("[data-settings-edit]");
        const saveButton = document.querySelector(".settings-save-preview");
        const actualSaveButton = document.querySelector(
            ".setting-form .settings-save",
        );
        if (actualSaveButton) actualSaveButton.hidden = false;
        fields.forEach((field) => {
            field.readOnly = false;
            field.removeAttribute("aria-readonly");
        });
        editButton?.addEventListener("click", () => {
            fields.forEach((field) => {
                field.readOnly = false;
                field.removeAttribute("aria-readonly");
            });
            if (actualSaveButton) actualSaveButton.hidden = false;
            editButton.innerHTML =
                '<i class="fa-solid fa-pen"></i> Ch\u1ec9nh s\u1eeda';
            fields[0]?.focus();
            showToast(
                "B\u1ea1n c\u00f3 th\u1ec3 ch\u1ec9nh s\u1eeda th\u00f4ng tin tr\u00ean trang n\u00e0y.",
            );
        });
        editButton?.addEventListener("click", () => {
            const editing = editButton.dataset.editing === "true";
            if (editing) {
                document.querySelector(".setting-form")?.reset();
                fields.forEach((field) => {
                    field.readOnly = true;
                    field.setAttribute("aria-readonly", "true");
                });
                if (actualSaveButton) actualSaveButton.hidden = true;
                editButton.dataset.editing = "false";
                editButton.innerHTML =
                    '<i class="fa-solid fa-pen" aria-hidden="true"></i> Chỉnh sửa';
            } else {
                editButton.dataset.editing = "true";
                editButton.innerHTML =
                    '<i class="fa-solid fa-xmark" aria-hidden="true"></i> Hủy chỉnh sửa';
            }
        });
        saveButton?.addEventListener("click", () => {
            fields.forEach((field) => {
                field.readOnly = true;
                field.setAttribute("aria-readonly", "true");
            });
            if (editButton)
                editButton.innerHTML =
                    '<i class="fa-solid fa-pen"></i> Ch\u1ec9nh s\u1eeda';
            showToast(
                "Đ\u00e3 c\u1eadp nh\u1eadt b\u1ea3n xem tr\u01b0\u1edbc. Th\u00f4ng tin ch\u01b0a \u0111\u01b0\u1ee3c l\u01b0u.",
            );
        });
        document
            .querySelectorAll(".icon-button,.notification-button")
            .forEach((button) => {
                if (button.closest("form[data-server-form]")) return;
                button.addEventListener("click", () =>
                    showToast(
                        "Kh\u00f4ng c\u00f3 th\u00f4ng b\u00e1o m\u1edbi.",
                    ),
                );
            });
    }

    function initDashboardChart() {
        const plot = document.querySelector(".home-dashboard .chart-plot");
        if (!plot) return;
        const tooltip = plot.querySelector("[data-chart-tooltip]");
        const tooltipDate = tooltip?.querySelector("[data-chart-tooltip-date]");
        const tooltipValue = tooltip?.querySelector(
            "[data-chart-tooltip-value]",
        );
        const bars = [...plot.querySelectorAll(".revenue-bar")];
        if (!tooltip || !tooltipDate || !tooltipValue || !bars.length) return;
        let activeBar = null;

        const hideTooltip = (bar) => {
            if (
                activeBar &&
                activeBar !== bar &&
                (activeBar.matches(":hover") ||
                    document.activeElement === activeBar)
            )
                return;
            if (
                bar &&
                (bar.matches(":hover") || document.activeElement === bar)
            )
                return;
            activeBar = null;
            bars.forEach((item) => item.classList.remove("is-active"));
            tooltip.setAttribute("aria-hidden", "true");
        };

        const showTooltip = (bar) => {
            activeBar = bar;
            const plotRect = plot.getBoundingClientRect();
            const barRect = bar
                .querySelector(".revenue-bar-fill")
                .getBoundingClientRect();
            const pointX = barRect.left - plotRect.left + barRect.width / 2;
            const pointY = barRect.top - plotRect.top;

            tooltipDate.textContent = bar.dataset.date || "";
            tooltipValue.textContent = bar.dataset.value || "";
            tooltip.style.left = `${Math.min(Math.max(pointX, tooltip.offsetWidth / 2 + 5), plotRect.width - tooltip.offsetWidth / 2 - 5)}px`;
            tooltip.style.top = `${Math.max(pointY, tooltip.offsetHeight + 12)}px`;
            tooltip.setAttribute("aria-hidden", "false");
            bars.forEach((item) =>
                item.classList.toggle("is-active", item === bar),
            );
        };

        bars.forEach((bar) => {
            bar.addEventListener("pointerenter", () => showTooltip(bar));
            bar.addEventListener("focus", () => showTooltip(bar));
            bar.addEventListener("pointerleave", () => hideTooltip(bar));
            bar.addEventListener("blur", () => hideTooltip(bar));
        });
    }

    function init() {
        initDashboardChart();
        initPos();
        initTables();
        initProductCategories();
        initProducts();
        initSearch();
        initCategories();
        initDialogs();
        initSettings();
        initCustomers();
        initReports();
    }

    document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", init)
        : init();
})();
