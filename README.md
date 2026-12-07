### Personal Website for Juan David Arroyave Ramirez 👨‍💻

#### **Elaborated on Github Pages**


⚡https://davidarroyave.github.io/

This is the official portfolio website for Juan David Arroyave Ramirez.

**Official URL:** `(https://davidarroyave.github.io/)`

**Verified Profiles:**
- LinkedIn: https://linkedin.com/in/davidarroyave
- GitHub: https://github.com/davidarroyave
- Email: juan.arroyaver@outlook.com

**Note:** This repository is the canonical source. Any copies or forks are not official.

#### Photo & video collections

The gallery (`tools/build_photo_gallery.py`) indexes photos and place videos from `images/Travel/` and `images/PhotoSources/Places/` and writes optimized WebP images, video posters, and `photo-gallery-data.js`. All place videos (Paris, Madrid, Tenerife, Switzerland, Colombia, Toledo) were transcoded to 720p H.264/AAC with faststart (~790 MiB total) so they fit the 100 MiB per-file and ~1 GB GitHub Pages limits. Uncompressed originals for the first four cities live outside the repo in `../original-videos-backup/`; Colombia and Toledo originals stay in per-collection `originals/` subfolders that `.gitignore` excludes and the builder skips. `.gitattributes` limits Git LFS to `video/` so place MP4s commit as regular blobs that GitHub Pages can serve.
