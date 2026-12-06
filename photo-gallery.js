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

    function getCollectionMedia(collection) {
        return [
            ...collection.images.map((photo) => ({ ...photo, mediaType: "photo" })),
            ...(collection.videos || []).map((video) => ({ ...video, mediaType: "video" })),
        ];
    }

    function formatCollectionCounts(collection) {
        const photoCount = collection.count;
        const videoCount = collection.videoCount || 0;
        const counts = [`${photoCount} ${photoCount === 1 ? "photo" : "photos"}`];

        if (videoCount) {
            counts.push(`${videoCount} ${videoCount === 1 ? "video" : "videos"}`);
        }
        return counts.join(" · ");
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
        const lightboxVideo = lightbox?.querySelector("[data-lightbox-video]");
        const lightboxCaption = lightbox?.querySelector("[data-lightbox-caption]");
        const lightboxPosition = lightbox?.querySelector("[data-lightbox-position]");
        const previousButton = lightbox?.querySelector("[data-lightbox-previous]");
        const nextButton = lightbox?.querySelector("[data-lightbox-next]");
        const closeLightboxButton = lightbox?.querySelector("[data-lightbox-close]");
        const statCollections = gallery.querySelector("[data-stat-collections]");
        const statCategories = gallery.querySelector("[data-stat-categories]");
        const statPhotos = gallery.querySelector("[data-stat-photos]");
        const statVideos = gallery.querySelector("[data-stat-videos]");

        let selectedCategory = "All media";
        let activeCollection = null;
        let activeMedia = [];
        let activeMediaIndex = 0;
        let lightboxReturnTarget = null;

        const totalPhotos = collections.reduce(
            (total, collection) => total + collection.count,
            0
        );
        const totalVideos = collections.reduce(
            (total, collection) => total + (collection.videoCount || 0),
            0
        );
        const categories = [...new Set(collections.map((collection) => collection.category))];

        if (statCollections) statCollections.textContent = String(collections.length);
        if (statCategories) statCategories.textContent = String(categories.length);
        if (statPhotos) statPhotos.textContent = String(totalPhotos);
        if (statVideos) statVideos.textContent = String(totalVideos);

        function updateFilterState() {
            filterContainer.querySelectorAll("[data-category]").forEach((button) => {
                button.setAttribute(
                    "aria-pressed",
                    String(button.dataset.category === selectedCategory)
                );
            });

            let visibleCount = 0;
            collectionGrid.querySelectorAll("[data-collection-card]").forEach((card) => {
                const isVisible = selectedCategory === "All media"
                    || card.dataset.category === selectedCategory;
                card.hidden = !isVisible;
                if (isVisible) visibleCount += 1;
            });

            if (status) {
                const visibleCollections = collections.filter((collection) => (
                    selectedCategory === "All media"
                    || collection.category === selectedCategory
                ));
                const visiblePhotos = visibleCollections.reduce(
                    (total, collection) => total + collection.count,
                    0
                );
                const visibleVideos = visibleCollections.reduce(
                    (total, collection) => total + (collection.videoCount || 0),
                    0
                );
                status.textContent = `${visibleCount} ${visibleCount === 1 ? "collection" : "collections"} · ${visiblePhotos} photos · ${visibleVideos} videos`;
            }

            if (
                activeCollection
                && selectedCategory !== "All media"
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

        function clearLightboxVideo() {
            if (!lightboxVideo) return;
            lightboxVideo.pause();
            lightboxVideo.removeAttribute("src");
            lightboxVideo.removeAttribute("poster");
            lightboxVideo.hidden = true;
            lightboxVideo.load();
        }

        function openLightbox(index, returnTarget) {
            if (!lightbox || !activeMedia.length) return;

            activeMediaIndex = (index + activeMedia.length) % activeMedia.length;
            lightboxReturnTarget = returnTarget || document.activeElement;
            const media = activeMedia[activeMediaIndex];
            const captionParts = [activeCollection.title, activeCollection.subtitle];

            if (media.mediaType === "video" && lightboxVideo) {
                clearLightboxVideo();
                lightboxImage.hidden = true;
                lightboxVideo.hidden = false;
                lightboxVideo.src = media.src;
                if (media.poster) {
                    lightboxVideo.poster = media.poster;
                } else {
                    lightboxVideo.removeAttribute("poster");
                }
                lightboxVideo.setAttribute(
                    "aria-label",
                    `Video ${activeMediaIndex - activeCollection.count + 1} of ${activeCollection.videoCount} from ${activeCollection.title}`
                );
                lightboxVideo.load();
            } else {
                clearLightboxVideo();
                lightboxImage.hidden = false;
                lightboxImage.src = media.src;
                lightboxImage.alt = media.alt;
            }

            lightboxCaption.textContent = captionParts.filter(Boolean).join(" · ");
            lightboxPosition.textContent = `${activeMediaIndex + 1} / ${activeMedia.length}`;
            previousButton.disabled = activeMedia.length < 2;
            nextButton.disabled = activeMedia.length < 2;

            if (!lightbox.open) lightbox.showModal();
        }

        function updateLightboxMedia(step) {
            if (!activeMedia.length) return;
            openLightbox(activeMediaIndex + step, lightboxReturnTarget);
        }

        function createMediaButton(media, index, collection) {
            const isVideo = media.mediaType === "video";
            const totalMedia = collection.count + (collection.videoCount || 0);
            const button = createElement(
                "button",
                `travel-photo-card${isVideo ? " travel-video-card" : ""}`
            );
            button.type = "button";
            button.dataset.mediaType = media.mediaType;
            button.setAttribute(
                "aria-label",
                isVideo
                    ? `Play video ${index - collection.count + 1} of ${collection.videoCount} from ${collection.title}, ${collection.category}`
                    : `Open photo ${index + 1} of ${totalMedia} from ${collection.title}, ${collection.category}`
            );

            if (isVideo) {
                const preview = createElement("span", "travel-video-preview");
                if (media.poster) {
                    const thumbnail = document.createElement("img");
                    thumbnail.src = media.poster;
                    thumbnail.alt = "";
                    thumbnail.loading = "lazy";
                    thumbnail.decoding = "async";
                    preview.appendChild(thumbnail);
                }
                const videoType = createElement("span", "travel-video-type", "Video");
                const playIcon = createElement("span", "travel-video-play", "▶");
                playIcon.setAttribute("aria-hidden", "true");
                preview.append(videoType, playIcon);
                button.appendChild(preview);
            } else {
                const image = document.createElement("img");
                image.src = media.src;
                image.alt = media.alt;
                if (media.width) image.width = media.width;
                if (media.height) image.height = media.height;
                image.loading = "lazy";
                image.decoding = "async";
                button.appendChild(image);
            }

            const indexLabel = createElement(
                "span",
                "travel-photo-index",
                String(index + 1).padStart(2, "0")
            );
            button.appendChild(indexLabel);
            button.addEventListener("click", () => openLightbox(index, button));
            return button;
        }

        function closeGallery() {
            if (lightbox?.open) lightbox.close();
            else clearLightboxVideo();
            activeCollection = null;
            activeMedia = [];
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
            activeMedia = getCollectionMedia(collection);
            activeCategory.textContent = collection.subtitle
                ? `${collection.category} · ${collection.subtitle}`
                : collection.category;
            activeTitle.textContent = collection.title;
            activeCount.textContent = formatCollectionCounts(collection);
            photoGrid.replaceChildren();

            activeMedia.forEach((media, index) => {
                photoGrid.appendChild(createMediaButton(media, index, collection));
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
                `Explore ${collection.category} collection ${collection.title}, ${formatCollectionCounts(collection)}`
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
                formatCollectionCounts(collection)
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
                "No collections yet. Add photos and place MP4s to their source folders, then rebuild the gallery."
            ));
            if (status) status.textContent = "No collections yet";
            return;
        }

        createFilterButton("All media");
        categories.forEach(createFilterButton);
        collections.forEach(createCollectionCard);
        updateFilterState();

        closeGalleryButton.addEventListener("click", closeGallery);
        closeLightboxButton.addEventListener("click", () => lightbox.close());
        previousButton.addEventListener("click", () => updateLightboxMedia(-1));
        nextButton.addEventListener("click", () => updateLightboxMedia(1));

        lightbox.addEventListener("click", (event) => {
            if (event.target === lightbox) lightbox.close();
        });

        lightbox.addEventListener("close", () => {
            clearLightboxVideo();
            if (lightboxReturnTarget instanceof HTMLElement) {
                lightboxReturnTarget.focus();
            }
        });

        document.addEventListener("keydown", (event) => {
            if (!lightbox.open) return;
            if (event.target === lightboxVideo) return;
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                updateLightboxMedia(-1);
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                updateLightboxMedia(1);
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
