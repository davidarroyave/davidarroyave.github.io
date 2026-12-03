(() => {
    const allCollections = Array.isArray(window.PHOTO_COLLECTIONS)
        ? window.PHOTO_COLLECTIONS
        : [];
    const collections = allCollections.filter((collection) => collection.showInGallery !== false);

    function createElement(tagName, className, text) {
        const element = document.createElement(tagName);
        if (className) element.className = className;
        if (text) element.textContent = text;
        return element;
    }

    function getCoverPhoto(collection) {
        return collection.images.find((photo) => photo.src === collection.cover)
            || collection.images[0];
    }

    function initializePhotoGallery() {
        const gallery = document.querySelector("[data-photo-gallery]");
        if (!gallery) return;

        const filterContainer = gallery.querySelector("[data-category-filters]");
        const collectionGrid = gallery.querySelector("[data-collection-grid]");
        const photoPanel = gallery.querySelector("[data-photo-panel]");
        const photoGrid = gallery.querySelector("[data-photo-grid]");
        const activeCategory = gallery.querySelector("[data-active-category]");
        const activeTitle = gallery.querySelector("[data-active-title]");
        const activeCount = gallery.querySelector("[data-active-count]");
        const status = gallery.querySelector("[data-gallery-status]");
        const closeGalleryButton = gallery.querySelector("[data-close-gallery]");
        const lightbox = document.querySelector("[data-lightbox]");
        const lightboxImage = lightbox?.querySelector("[data-lightbox-image]");
        const lightboxCaption = lightbox?.querySelector("[data-lightbox-caption]");
        const lightboxPosition = lightbox?.querySelector("[data-lightbox-position]");
        const previousButton = lightbox?.querySelector("[data-lightbox-previous]");
        const nextButton = lightbox?.querySelector("[data-lightbox-next]");
        const closeLightboxButton = lightbox?.querySelector("[data-lightbox-close]");
        const statCollections = gallery.querySelector("[data-stat-collections]");
        const statCategories = gallery.querySelector("[data-stat-categories]");
        const statPhotos = gallery.querySelector("[data-stat-photos]");

        let selectedCategory = "All photos";
        let activeCollection = null;
        let activePhotos = [];
        let activePhotoIndex = 0;
        let lightboxReturnTarget = null;

        const totalPhotos = collections.reduce(
            (total, collection) => total + collection.count,
            0
        );
        const categories = [...new Set(collections.map((collection) => collection.category))];

        if (statCollections) statCollections.textContent = String(collections.length);
        if (statCategories) statCategories.textContent = String(categories.length);
        if (statPhotos) statPhotos.textContent = String(totalPhotos);

        function updateFilterState() {
            filterContainer.querySelectorAll("[data-category]").forEach((button) => {
                button.setAttribute(
                    "aria-pressed",
                    String(button.dataset.category === selectedCategory)
                );
            });

            let visibleCount = 0;
            collectionGrid.querySelectorAll("[data-collection-card]").forEach((card) => {
                const isVisible = selectedCategory === "All photos"
                    || card.dataset.category === selectedCategory;
                card.hidden = !isVisible;
                if (isVisible) visibleCount += 1;
            });

            if (status) {
                const visiblePhotos = collections
                    .filter((collection) => (
                        selectedCategory === "All photos"
                        || collection.category === selectedCategory
                    ))
                    .reduce((total, collection) => total + collection.count, 0);
                status.textContent = `${visibleCount} ${visibleCount === 1 ? "collection" : "collections"} · ${visiblePhotos} photographs`;
            }

            if (
                activeCollection
                && selectedCategory !== "All photos"
                && activeCollection.category !== selectedCategory
            ) {
                closeGallery();
            }
        }

        function createFilterButton(category) {
            const button = createElement("button", "travel-filter", category);
            button.type = "button";
            button.dataset.category = category;
            button.setAttribute("aria-pressed", String(category === selectedCategory));
            button.addEventListener("click", () => {
                selectedCategory = category;
                updateFilterState();
            });
            filterContainer.appendChild(button);
        }

        function openLightbox(index, returnTarget) {
            if (!lightbox || !activePhotos.length) return;

            activePhotoIndex = (index + activePhotos.length) % activePhotos.length;
            lightboxReturnTarget = returnTarget || document.activeElement;
            const photo = activePhotos[activePhotoIndex];
            const caption = [activeCollection.title, activeCollection.subtitle]
                .filter(Boolean)
                .join(" · ");

            lightboxImage.src = photo.src;
            lightboxImage.alt = photo.alt;
            lightboxCaption.textContent = caption;
            lightboxPosition.textContent = `${activePhotoIndex + 1} / ${activePhotos.length}`;
            previousButton.disabled = activePhotos.length < 2;
            nextButton.disabled = activePhotos.length < 2;

            if (!lightbox.open) lightbox.showModal();
        }

        function updateLightboxPhoto(step) {
            if (!activePhotos.length) return;
            openLightbox(activePhotoIndex + step, lightboxReturnTarget);
        }

        function createPhotoButton(photo, index, collection) {
            const button = createElement("button", "travel-photo-card");
            button.type = "button";
            button.setAttribute(
                "aria-label",
                `Open photo ${index + 1} of ${collection.count} from ${collection.title}, ${collection.category}`
            );

            const image = document.createElement("img");
            image.src = photo.src;
            image.alt = photo.alt;
            if (photo.width) image.width = photo.width;
            if (photo.height) image.height = photo.height;
            image.loading = "lazy";
            image.decoding = "async";

            const indexLabel = createElement(
                "span",
                "travel-photo-index",
                String(index + 1).padStart(2, "0")
            );
            button.append(image, indexLabel);
            button.addEventListener("click", () => openLightbox(index, button));
            return button;
        }

        function closeGallery() {
            activeCollection = null;
            activePhotos = [];
            photoGrid.replaceChildren();
            photoPanel.hidden = true;

            collectionGrid.querySelectorAll("[data-collection-open]").forEach((button) => {
                button.setAttribute("aria-expanded", "false");
            });

            if (window.location.hash) {
                window.history.replaceState(
                    null,
                    "",
                    `${window.location.pathname}${window.location.search}`
                );
            }
        }

        function openCollection(collection, shouldScroll = true) {
            activeCollection = collection;
            activePhotos = collection.images;
            activeCategory.textContent = collection.subtitle
                ? `${collection.category} · ${collection.subtitle}`
                : collection.category;
            activeTitle.textContent = collection.title;
            activeCount.textContent = `${collection.count} photographs`;
            photoGrid.replaceChildren();

            collection.images.forEach((photo, index) => {
                photoGrid.appendChild(createPhotoButton(photo, index, collection));
            });

            collectionGrid.querySelectorAll("[data-collection-open]").forEach((button) => {
                const isActive = button.dataset.collectionOpen === collection.id;
                button.setAttribute("aria-expanded", String(isActive));
            });

            photoPanel.hidden = false;
            window.history.replaceState(null, "", `#${encodeURIComponent(collection.id)}`);

            if (shouldScroll) {
                photoPanel.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        }

        function createCollectionCard(collection, index) {
            const card = createElement("article", "destination-card");
            card.dataset.collectionCard = "";
            card.dataset.category = collection.category;

            const button = createElement("button", "destination-open");
            button.type = "button";
            button.dataset.collectionOpen = collection.id;
            button.setAttribute("aria-expanded", "false");
            button.setAttribute(
                "aria-label",
                `Explore ${collection.category} collection ${collection.title}, ${collection.count} photographs`
            );

            const cover = createElement("span", "destination-cover");
            const image = document.createElement("img");
            const coverPhoto = getCoverPhoto(collection);
            image.src = collection.cover;
            image.alt = coverPhoto.alt;
            image.loading = "lazy";
            image.decoding = "async";
            if (coverPhoto.width) image.width = coverPhoto.width;
            if (coverPhoto.height) image.height = coverPhoto.height;
            cover.appendChild(image);
            cover.appendChild(createElement(
                "span",
                "destination-number",
                String(index + 1).padStart(2, "0")
            ));
            cover.appendChild(createElement(
                "span",
                "destination-photo-count",
                `${collection.count} photos`
            ));

            const details = createElement("span", "destination-details");
            const categoryLabel = collection.subtitle
                ? `${collection.category} · ${collection.subtitle}`
                : collection.category;
            details.appendChild(createElement("span", "destination-country", categoryLabel));
            details.appendChild(createElement("span", "destination-name", collection.title));

            const action = createElement("span", "destination-action");
            action.appendChild(document.createTextNode("Open collection"));
            action.appendChild(createElement("span", "", "↗"));
            details.appendChild(action);

            button.append(cover, details);
            button.addEventListener("click", () => openCollection(collection));
            card.appendChild(button);
            collectionGrid.appendChild(card);
        }

        if (!collections.length) {
            collectionGrid.appendChild(createElement(
                "p",
                "gallery-empty",
                "No photo collections yet. Add originals to images/PhotoSources/<Places|University|Work>/<Collection>/ and rebuild the gallery."
            ));
            if (status) status.textContent = "No collections yet";
            return;
        }

        createFilterButton("All photos");
        categories.forEach(createFilterButton);
        collections.forEach(createCollectionCard);
        updateFilterState();

        closeGalleryButton.addEventListener("click", closeGallery);
        closeLightboxButton.addEventListener("click", () => lightbox.close());
        previousButton.addEventListener("click", () => updateLightboxPhoto(-1));
        nextButton.addEventListener("click", () => updateLightboxPhoto(1));

        lightbox.addEventListener("click", (event) => {
            if (event.target === lightbox) lightbox.close();
        });

        lightbox.addEventListener("close", () => {
            if (lightboxReturnTarget instanceof HTMLElement) {
                lightboxReturnTarget.focus();
            }
        });

        document.addEventListener("keydown", (event) => {
            if (!lightbox.open) return;
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                updateLightboxPhoto(-1);
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                updateLightboxPhoto(1);
            }
        });

        let collectionFromHash = null;
        try {
            const hashId = decodeURIComponent(window.location.hash.slice(1));
            collectionFromHash = collections.find((collection) => collection.id === hashId);
        } catch {
            collectionFromHash = null;
        }
        if (collectionFromHash) {
            openCollection(collectionFromHash, false);
        }
    }

    initializePhotoGallery();
})();
