(() => {
    document.querySelectorAll("[data-image-drop]").forEach((drop) => {
        const preview = drop.querySelector("[data-image-preview]");
        const prompt = drop.querySelector("[data-image-prompt]");
        const changeLabel = drop.querySelector("[data-image-change]");
        const viewButton = drop.querySelector("[data-image-view]");
        const picker =
            drop.querySelector("[data-image-picker]") ||
            (drop.htmlFor
                ? document.getElementById(drop.htmlFor)
                : drop.parentElement?.querySelector("[data-image-picker]"));
        let objectUrl = null;

        const showPreview = (src, alt = "Xem trước ảnh") => {
            if (!preview || !src) return;
            preview.src = src;
            preview.alt = alt;
            if (viewButton) viewButton.hidden = false;
            if (prompt) prompt.hidden = true;
            if (changeLabel) changeLabel.hidden = false;
            drop.classList.add("has-image");
            if (drop.matches(".promotion-image-manager") && changeLabel) {
                changeLabel.innerHTML = '<i class="fa-solid fa-rotate" aria-hidden="true"></i> Đổi ảnh';
            }
        };

        if (preview?.getAttribute('src')) showPreview(preview.getAttribute('src'), preview.alt);

        prompt?.addEventListener("click", () => picker?.click());
        changeLabel?.addEventListener("click", () => picker?.click());
        viewButton?.addEventListener("click", () => {
            if (!preview?.src) return;
            const dialog = document.createElement("dialog");
            dialog.className = "image-viewer-dialog";
            dialog.setAttribute("aria-label", "Xem ảnh lớn");
            const close = document.createElement("button");
            close.type = "button";
            close.className = "image-viewer-close";
            close.setAttribute("aria-label", "Đóng ảnh");
            close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
            const image = document.createElement("img");
            image.src = preview.src;
            image.alt = preview.alt || "Ảnh đã chọn";
            dialog.append(close, image);
            document.body.append(dialog);
            close.addEventListener("click", () => dialog.close());
            dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
            dialog.addEventListener("close", () => dialog.remove(), { once: true });
            dialog.showModal();
        });

        picker?.addEventListener("change", () => {
            const file = picker.files?.[0];
            if (!file) return;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            objectUrl = URL.createObjectURL(file);
            drop.dataset.selectedFileName = file.name;
            const fileName = drop.querySelector("[data-image-filename]");
            if (fileName) fileName.textContent = `Đã chọn: ${file.name}`;
            showPreview(objectUrl, file.name);
        });

        window.addEventListener("pagehide", () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        }, { once: true });
    });
})();
