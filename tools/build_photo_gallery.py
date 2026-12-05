#!/usr/bin/env python3
"""Build optimized, static photo collections from the travel and photo source folders.

Add original photos to a collection folder, then run:
    python tools/build_photo_gallery.py

Existing travel albums remain in images/Travel/<Country>/<City>/. Add other photos to
images/PhotoSources/<Places|University|Work>/<Collection>/. The generated WebP files
and JavaScript manifest are the files used by the site; source uploads stay local.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = ROOT / "images" / "Travel"
PHOTO_SOURCE_ROOT = ROOT / "images" / "PhotoSources"
OUTPUT_ROOT = ROOT / "images" / "photo-gallery"
DATA_FILE = ROOT / "photo-gallery-data.js"
PROFILE_SOURCE = ROOT / "images" / "1716252453388.jpg"
PROFILE_MASK = ROOT / "images" / "profile-mask.png"
PROFILE_OUTPUT = ROOT / "images" / "profile.webp"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_EDGE = 1920
PROFILE_MAX_EDGE = 900

# Optional cover and first-image overrides curate collection cards and carousel order.
COVER_IMAGES = {
    ("france", "paris"): "IMG20261030203704.jpg",
    ("spain", "toledo"): "IMG20261024142646.jpg",
    ("places", "colombia"): "IMG20261127210059.jpg",
    ("places", "islands"): "photo3.jpg",
    ("university", "university"): "UPB4.jpg",
    ("university", "certificates"): "PowerBICourse_001.jpg",
    ("work", "dashboards"): "mlflowpic2.jpg",
    ("work", "conferences"): "Pycon_IMG_20260726.jpg",
    ("places", "switzerland"): "IMG20261101132814.jpg",
    ("spain", "madrid"): "IMG20261022153836.jpg",
    ("spain", "tenerife"): "IMG20261029112148.jpg",
}

FIRST_IMAGES = {
    ("university", "certificates"): "PowerBICourse_001.jpg",
    ("work", "dashboards"): "mlflowpic2.jpg",
}

COLLECTION_ORDER = {
    "places-colombia": 0,
    "places-islands": 1,
    "places-switzerland": 2,
    "france-paris": 3,
    "spain-madrid": 4,
    "spain-tenerife": 5,
    "spain-toledo": 6,
    "university-university": 7,
    "work-work": 8,
    "university-certificates": 9,
    "work-conferences": 10,
    "work-dashboards": 11,
}

SOURCE_CATEGORY_LABELS = {
    "places": "Places",
    "university": "University",
    "work": "Work",
}

COLLECTION_SUBTITLES = {
    ("university", "university"): "Study & milestones",
    ("university", "certificates"): "Learning & credentials",
    ("work", "work"): "Professional life & projects",
    ("work", "dashboards"): "Analytics & model monitoring",
    ("work", "conferences"): "Talks & technical events",
}

COLLECTION_GALLERY_VISIBILITY = {
    ("university", "certificates"): False,
    ("work", "dashboards"): False,
}


def display_name(folder_name: str) -> str:
    """Turn folder names like 'new-york' into readable labels."""
    return re.sub(r"[-_]+", " ", folder_name).strip().title()


def make_slug(*parts: str) -> str:
    """Create a stable id for a destination from its folder names."""
    return re.sub(r"[^a-z0-9]+", "-", "-".join(parts).casefold()).strip("-")


def optimize_image(
    source_path: Path,
    output_path: Path,
    max_edge: int = MAX_EDGE,
    quality: int = 84,
) -> tuple[int, int]:
    """Write one correctly oriented, responsive-sized WebP image."""
    output_path.parent.mkdir(parents=True, exist_ok=True)

    if output_path.exists() and output_path.stat().st_mtime_ns >= source_path.stat().st_mtime_ns:
        with Image.open(output_path) as image:
            if max(image.size) <= max_edge:
                return image.size

    with Image.open(source_path) as source:
        image = ImageOps.exif_transpose(source)
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
        image.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
        image.save(output_path, "WEBP", quality=quality, method=6)
        return image.size


def build_profile_image() -> None:
    """Compose the portrait onto a neutral gradient without modifying its source."""
    if not PROFILE_SOURCE.exists() or not PROFILE_MASK.exists():
        return

    with Image.open(PROFILE_SOURCE) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")
        image.thumbnail((PROFILE_MAX_EDGE, PROFILE_MAX_EDGE), Image.Resampling.LANCZOS)

    with Image.open(PROFILE_MASK) as source_mask:
        mask = source_mask.convert("L").resize(image.size, Image.Resampling.LANCZOS)
    mask = mask.filter(ImageFilter.GaussianBlur(1.2))

    width, height = image.size
    top = (238, 241, 235)
    bottom = (224, 228, 218)
    gradient = Image.new("RGB", (1, height))
    gradient.putdata(
        [
            tuple(
                round(top[channel] + (bottom[channel] - top[channel]) * row / max(1, height - 1))
                for channel in range(3)
            )
            for row in range(height)
        ]
    )
    background = gradient.resize((width, height), Image.Resampling.BILINEAR)
    profile = Image.composite(image, background, mask)
    PROFILE_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    profile.save(PROFILE_OUTPUT, "WEBP", quality=88, method=6)


def collect_images(
    source_dir: Path,
    output_dir: Path,
    category: str,
    title: str,
    subtitle: str,
    collection_id: str,
    cover_name: str | None = None,
    show_in_gallery: bool = True,
    first_image_name: str | None = None,
) -> dict[str, object] | None:
    """Optimize one source folder and return its static manifest entry."""
    source_images = sorted(
        (
            path
            for path in source_dir.rglob("*")
            if path.is_file() and path.suffix.casefold() in IMAGE_EXTENSIONS
        ),
        key=lambda path: (
            path.name.casefold() != (first_image_name or "").casefold(),
            path.relative_to(source_dir).as_posix().casefold(),
        ),
    )
    if not source_images:
        return None

    photos: list[dict[str, object]] = []
    for index, source_path in enumerate(source_images, start=1):
        relative_path = source_path.relative_to(source_dir).with_suffix(".webp")
        output_path = output_dir / relative_path
        quality = 90 if category == "University" and title == "Certificates" else 84
        width, height = optimize_image(source_path, output_path, quality=quality)
        photo_description = f"{title}, {subtitle}" if subtitle else f"{category} — {title}"
        photos.append(
            {
                "src": output_path.relative_to(ROOT).as_posix(),
                "alt": f"{photo_description} — photo {index}",
                "width": width,
                "height": height,
                "filename": source_path.name,
            }
        )

    cover_photo = next(
        (photo for photo in photos if photo["filename"].casefold() == (cover_name or "").casefold()),
        photos[0],
    )
    return {
        "id": collection_id,
        "category": category,
        "title": title,
        "subtitle": subtitle,
        "count": len(photos),
        "showInGallery": show_in_gallery,
        "cover": cover_photo["src"],
        "images": [
            {key: value for key, value in photo.items() if key != "filename"}
            for photo in photos
        ],
    }


def build_collections() -> list[dict[str, object]]:
    collections: list[dict[str, object]] = []

    if SOURCE_ROOT.is_dir():
        for country_dir in sorted(SOURCE_ROOT.iterdir(), key=lambda path: path.name.casefold()):
            if not country_dir.is_dir():
                continue

            country = display_name(country_dir.name)
            for city_dir in sorted(country_dir.iterdir(), key=lambda path: path.name.casefold()):
                if not city_dir.is_dir():
                    continue

                city = display_name(city_dir.name)
                collection = collect_images(
                    city_dir,
                    OUTPUT_ROOT / country_dir.name / city_dir.name,
                    "Places",
                    city,
                    country,
                    make_slug(country_dir.name, city_dir.name),
                    COVER_IMAGES.get((country_dir.name.casefold(), city_dir.name.casefold())),
                )
                if collection:
                    collections.append(collection)

    if PHOTO_SOURCE_ROOT.is_dir():
        for category_dir in sorted(PHOTO_SOURCE_ROOT.iterdir(), key=lambda path: path.name.casefold()):
            category = SOURCE_CATEGORY_LABELS.get(category_dir.name.casefold())
            if not category or not category_dir.is_dir():
                continue

            for album_dir in sorted(category_dir.iterdir(), key=lambda path: path.name.casefold()):
                if not album_dir.is_dir():
                    continue

                category_key = category_dir.name.casefold()
                album_key = album_dir.name.casefold()
                title = display_name(album_dir.name)
                subtitle = COLLECTION_SUBTITLES.get((category_key, album_key), "")
                collection = collect_images(
                    album_dir,
                    OUTPUT_ROOT / category_key / album_key,
                    category,
                    title,
                    subtitle,
                    make_slug(category_key, album_key),
                    COVER_IMAGES.get((category_key, album_key)),
                    show_in_gallery=COLLECTION_GALLERY_VISIBILITY.get(
                        (category_key, album_key),
                        True,
                    ),
                    first_image_name=FIRST_IMAGES.get((category_key, album_key)),
                )
                if collection:
                    collections.append(collection)

    return sorted(
        collections,
        key=lambda collection: (
            COLLECTION_ORDER.get(str(collection["id"]), len(COLLECTION_ORDER)),
            str(collection["title"]).casefold(),
        ),
    )


def main() -> None:
    build_profile_image()
    collections = build_collections()
    serialized = json.dumps(collections, ensure_ascii=False, indent=2)
    DATA_FILE.write_text(
        f"window.PHOTO_COLLECTIONS = {serialized};\n",
        encoding="utf-8",
    )

    photo_count = sum(int(collection["count"]) for collection in collections)
    print(
        f"Generated {photo_count} photos across {len(collections)} collections."
    )
    print(f"Gallery manifest: {DATA_FILE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
