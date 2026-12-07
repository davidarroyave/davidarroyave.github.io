#!/usr/bin/env python3
"""Build optimized photo collections and index place videos from source folders.

Add original photos and place videos to a collection folder, then run:
    python tools/build_photo_gallery.py

Existing travel albums remain in images/Travel/<Country>/<City>/. Add other photos to
images/PhotoSources/<Places|University|Work>/<Collection>/. Generated WebP files and the
JavaScript manifest are used by the site; place videos are referenced in their source folders.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = ROOT / "images" / "Travel"
PHOTO_SOURCE_ROOT = ROOT / "images" / "PhotoSources"
OUTPUT_ROOT = ROOT / "images" / "photo-gallery"
VIDEO_THUMBNAIL_ROOT = OUTPUT_ROOT / "video-thumbnails"
DATA_FILE = ROOT / "photo-gallery-data.js"
PROFILE_SOURCE = ROOT / "images" / "1716252453388.jpg"
PROFILE_MASK = ROOT / "images" / "profile-mask.png"
PROFILE_OUTPUT = ROOT / "images" / "profile.webp"
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
VIDEO_EXTENSIONS = {".mp4"}
# Local-only folders (e.g. uncompressed originals) must never reach the manifest.
EXCLUDED_SOURCE_DIRS = {"originals"}
FFMPEG_PATH = shutil.which("ffmpeg")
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


def under_excluded_dir(path: Path, base: Path) -> bool:
    """True when a source file lives in a local-only subfolder such as originals/."""
    return any(
        part.casefold() in EXCLUDED_SOURCE_DIRS
        for part in path.relative_to(base).parts[:-1]
    )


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


def build_video_thumbnail(source_path: Path, output_path: Path) -> str | None:
    """Extract one small WebP poster without copying or modifying the source video."""
    if not FFMPEG_PATH:
        return None

    output_path.parent.mkdir(parents=True, exist_ok=True)
    if output_path.exists() and output_path.stat().st_mtime_ns >= source_path.stat().st_mtime_ns:
        return output_path.relative_to(ROOT).as_posix()

    for seek_time in ("1", "0"):
        command = [
            FFMPEG_PATH,
            "-hide_banner",
            "-loglevel",
            "error",
            "-nostdin",
            "-y",
            "-ss",
            seek_time,
            "-i",
            str(source_path),
            "-frames:v",
            "1",
            "-vf",
            "scale=640:360:force_original_aspect_ratio=decrease,"
            "pad=640:360:(ow-iw)/2:(oh-ih)/2:color=0x071b19",
            "-an",
            "-c:v",
            "libwebp",
            "-quality",
            "78",
            "-compression_level",
            "5",
            str(output_path),
        ]
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode == 0 and output_path.is_file() and output_path.stat().st_size:
            return output_path.relative_to(ROOT).as_posix()

    return None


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
    include_videos: bool = False,
) -> dict[str, object] | None:
    """Optimize one source folder and return its static manifest entry."""
    source_images = sorted(
        (
            path
            for path in source_dir.rglob("*")
            if path.is_file()
            and path.suffix.casefold() in IMAGE_EXTENSIONS
            and not under_excluded_dir(path, source_dir)
        ),
        key=lambda path: (
            path.name.casefold() != (first_image_name or "").casefold(),
            path.relative_to(source_dir).as_posix().casefold(),
        ),
    )
    source_videos = sorted(
        (
            path
            for path in source_dir.rglob("*")
            if include_videos
            and path.is_file()
            and path.suffix.casefold() in VIDEO_EXTENSIONS
            and not under_excluded_dir(path, source_dir)
        ),
        key=lambda path: path.relative_to(source_dir).as_posix().casefold(),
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
    videos: list[dict[str, str]] = []
    for source_path in source_videos:
        relative_path = source_path.relative_to(source_dir)
        thumbnail_path = (
            VIDEO_THUMBNAIL_ROOT / collection_id / relative_path.with_suffix(".webp")
        )
        video = {"src": source_path.relative_to(ROOT).as_posix()}
        poster = build_video_thumbnail(source_path, thumbnail_path)
        if poster:
            video["poster"] = poster
        videos.append(video)
    return {
        "id": collection_id,
        "category": category,
        "title": title,
        "subtitle": subtitle,
        "count": len(photos),
        "videoCount": len(videos),
        "showInGallery": show_in_gallery,
        "cover": cover_photo["src"],
        "images": [
            {key: value for key, value in photo.items() if key != "filename"}
            for photo in photos
        ],
        "videos": videos,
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
                    include_videos=True,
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
                    include_videos=category_key == "places",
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
    video_count = sum(int(collection["videoCount"]) for collection in collections)
    thumbnail_count = sum(
        1
        for collection in collections
        for video in collection["videos"]
        if "poster" in video
    )
    print(
        f"Generated {photo_count} photos and {video_count} videos "
        f"across {len(collections)} collections."
    )
    if thumbnail_count < video_count:
        print(
            f"Warning: generated {thumbnail_count} of {video_count} video thumbnails; "
            "install FFmpeg to create missing posters."
        )
    print(f"Gallery manifest: {DATA_FILE.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
