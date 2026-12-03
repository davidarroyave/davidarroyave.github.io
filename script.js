/*
 MIT License
 Copyright (c) 2025 Juan David Arroyave Ramirez
 See LICENSE file in the project root for full license text.
*/

function openfullimg(src) {
    const viewer = document.createElement("div");
    viewer.setAttribute("role", "dialog");
    viewer.setAttribute("aria-modal", "true");
    viewer.setAttribute("aria-label", "Image viewer");
    Object.assign(viewer.style, {
        position: "fixed",
        inset: "0",
        zIndex: "10000",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        background: "rgba(3, 20, 18, 0.9)"
    });

    const image = document.createElement("img");
    image.src = src;
    image.alt = "Expanded portfolio image";
    Object.assign(image.style, {
        maxWidth: "min(100%, 1200px)",
        maxHeight: "90vh",
        border: "1px solid rgba(255,255,255,.5)",
        borderRadius: "12px",
        objectFit: "contain"
    });

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "Close";
    closeButton.setAttribute("aria-label", "Close image viewer");
    Object.assign(closeButton.style, {
        position: "absolute",
        top: "18px",
        right: "18px",
        padding: "10px 14px",
        border: "1px solid rgba(255,255,255,.45)",
        borderRadius: "999px",
        background: "#063d39",
        color: "white",
        cursor: "pointer"
    });

    const close = () => viewer.remove();
    closeButton.addEventListener("click", close);
    viewer.addEventListener("click", (event) => {
        if (event.target === viewer) close();
    });
    viewer.addEventListener("keydown", (event) => {
        if (event.key === "Escape") close();
    });
    viewer.append(image, closeButton);
    document.body.appendChild(viewer);
    closeButton.focus();
}

class ImageCarousel {
    constructor(element) {
        this.element = element;
        this.track = element.querySelector("[data-carousel-track]");
        this.slides = this.track ? Array.from(this.track.children) : [];
        this.previousButton = element.querySelector("[data-carousel-previous]");
        this.nextButton = element.querySelector("[data-carousel-next]");
        this.status = element.querySelector("[data-carousel-status]");
        this.dots = element.querySelector("[data-carousel-dots]");
        this.viewport = element.querySelector(".showcase-viewport");
        this.currentIndex = 0;

        if (!this.track || !this.slides.length) return;
        this.buildDots();
        this.bindEvents();
        this.show(0);
    }

    buildDots() {
        if (!this.dots) return;
        this.dots.replaceChildren();
        this.slides.forEach((_, index) => {
            const dot = document.createElement("button");
            dot.type = "button";
            dot.className = "carousel-dot";
            dot.setAttribute("aria-label", `Show slide ${index + 1} of ${this.slides.length}`);
            dot.addEventListener("click", () => this.show(index));
            this.dots.appendChild(dot);
        });
    }

    bindEvents() {
        this.previousButton?.addEventListener("click", () => this.show(this.currentIndex - 1));
        this.nextButton?.addEventListener("click", () => this.show(this.currentIndex + 1));

        this.track.addEventListener("keydown", (event) => {
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                this.show(this.currentIndex - 1);
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                this.show(this.currentIndex + 1);
            }
        });

        let startX = null;
        this.viewport?.addEventListener("pointerdown", (event) => {
            if (event.target.closest("button, a")) return;
            startX = event.clientX;
        });
        this.viewport?.addEventListener("pointerup", (event) => {
            if (startX === null) return;
            const distance = event.clientX - startX;
            if (Math.abs(distance) > 48) this.show(this.currentIndex + (distance < 0 ? 1 : -1));
            startX = null;
        });
        this.viewport?.addEventListener("pointercancel", () => {
            startX = null;
        });
    }

    show(index) {
        this.currentIndex = (index + this.slides.length) % this.slides.length;
        this.track.style.transform = `translate3d(-${this.currentIndex * 100}%, 0, 0)`;

        this.slides.forEach((slide, slideIndex) => {
            const isActive = slideIndex === this.currentIndex;
            slide.setAttribute("aria-hidden", String(!isActive));
            slide.inert = !isActive;
        });

        if (this.status) {
            this.status.textContent = `${this.currentIndex + 1} / ${this.slides.length}`;
        }
        this.dots?.querySelectorAll(".carousel-dot").forEach((dot, index) => {
            dot.setAttribute("aria-current", String(index === this.currentIndex));
        });
    }
}

function populateShowcases() {
    const collections = Array.isArray(window.PHOTO_COLLECTIONS)
        ? window.PHOTO_COLLECTIONS
        : [];

    document.querySelectorAll("[data-showcase-collection]").forEach((section) => {
        const collection = collections.find(
            (item) => item.id === section.dataset.showcaseCollection
        );
        const track = section.querySelector("[data-carousel-track]");
        if (!collection || !track) return;

        collection.images.forEach((photo, index) => {
            const slide = document.createElement("figure");
            slide.className = "showcase-slide";
            slide.setAttribute("role", "group");
            slide.setAttribute("aria-roledescription", "slide");
            slide.setAttribute("aria-label", `Slide ${index + 1} of ${collection.count}`);

            const image = document.createElement("img");
            image.src = photo.src;
            image.alt = photo.alt;
            image.loading = "lazy";
            image.decoding = "async";
            if (photo.width) image.width = photo.width;
            if (photo.height) image.height = photo.height;

            const caption = document.createElement("figcaption");
            const category = document.createElement("span");
            category.className = "showcase-caption-kicker";
            category.textContent = collection.subtitle || collection.category;

            const title = document.createElement("span");
            title.className = "showcase-caption-title";
            title.textContent = collection.title;

            const position = document.createElement("span");
            position.className = "showcase-caption-position";
            position.textContent = `${String(index + 1).padStart(2, "0")} / ${String(collection.count).padStart(2, "0")}`;

            caption.append(category, title, position);
            slide.append(image, caption);
            track.appendChild(slide);
        });
    });
}

function initializeEnsembleExplainer() {
    const explainer = document.querySelector("[data-ensemble-explainer]");
    if (!explainer) return;

    const methods = {
        bagging: {
            description: "Train base models in parallel on bootstrap samples, then combine their votes or averages.",
            steps: ["Training data", "Bootstrap samples", "Parallel models", "Vote / average", "Prediction"]
        },
        boosting: {
            description: "Train learners sequentially, giving later models more focus on the remaining errors.",
            steps: ["Training data", "Reweighted errors", "Sequential models", "Weighted sum", "Prediction"]
        },
        stacking: {
            description: "Combine out-of-fold predictions from several base models with a final meta-model.",
            steps: ["Training data", "Base models", "Out-of-fold scores", "Meta-model", "Prediction"]
        }
    };
    const buttons = explainer.querySelectorAll("[data-ensemble-method]");
    const flow = explainer.querySelector("[data-ensemble-flow]");
    const description = explainer.querySelector("[data-ensemble-description]");
    const steps = flow?.querySelectorAll("[data-ensemble-step]");

    function selectMethod(methodName) {
        const method = methods[methodName];
        if (!method || !flow || !steps || !description) return;

        flow.dataset.method = methodName;
        flow.setAttribute("aria-label", `${methodName} ensemble flow: ${method.steps.join(" to ")}`);
        steps.forEach((step, index) => {
            step.textContent = method.steps[index];
        });
        description.textContent = method.description;
        buttons.forEach((button) => {
            button.setAttribute("aria-pressed", String(button.dataset.ensembleMethod === methodName));
        });
    }

    buttons.forEach((button) => {
        button.addEventListener("click", () => selectMethod(button.dataset.ensembleMethod));
    });
    selectMethod("bagging");
}

document.addEventListener("DOMContentLoaded", () => {
    populateShowcases();
    document.querySelectorAll("[data-carousel]").forEach((carousel) => {
        new ImageCarousel(carousel);
    });
    initializeEnsembleExplainer();

    document.querySelectorAll(".project-video").forEach((video) => {
        const card = video.closest(".video-item");
        if (!card) return;
        video.addEventListener("play", () => card.classList.add("is-playing"));
        video.addEventListener("pause", () => card.classList.remove("is-playing"));
        video.addEventListener("ended", () => card.classList.remove("is-playing"));
    });

    document.querySelectorAll(".accordion").forEach((button) => {
        button.addEventListener("click", () => {
            button.classList.toggle("active");
            const panel = button.nextElementSibling;
            if (!panel) return;
            panel.style.maxHeight = panel.style.maxHeight ? "" : `${panel.scrollHeight}px`;
        });
    });

    const phoneInput = document.getElementById("phone");
    phoneInput?.addEventListener("input", () => {
        phoneInput.value = phoneInput.value.replace(/[^0-9]/g, "");
    });
});
