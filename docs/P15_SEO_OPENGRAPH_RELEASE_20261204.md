# P15 — SEO and Open Graph release record

**Target:** GitHub Pages project site  
**Canonical public URL:** https://mantiqatix.github.io/mantiqatiX/  
**Scope:** the currently published public directory landing page only

## Implemented in this change

- Inject a single production canonical URL only into GitHub Pages builds. Local and alternate-host builds do not inherit a false GitHub Pages canonical.
- Replace the relative Open Graph image with the absolute HTTPS image URL used by social crawlers.
- Add Open Graph site name, Arabic/Egypt locale, canonical URL, secure image URL, image MIME type, and descriptive image alt text.
- Complete Twitter/X title, description, image, and alt text in addition to the existing large-image card declaration.
- Add explicit index/follow and large-image preview directives plus a Schema.org `WebSite` JSON-LD object with Arabic language metadata.
- Publish a sitemap containing only the actual public landing page. Do not fabricate business, branch, catalog, or internal-app URLs: these are not separate crawlable, server-rendered pages in the current GitHub Pages entry.
- Keep the root AI Studio project metadata name aligned with the public page title and add a structured SEO block; verify the title, description, canonical URL, locale, and direction match the generated HTML.
- Add a build-artifact verifier and run it in the GitHub Pages workflow after the production build.

## robots.txt hosting constraint

The current site is a **GitHub Pages project site**, published below the host path `/mantiqatiX/`. A file copied from this repository's `public/robots.txt` would be served at `https://mantiqatix.github.io/mantiqatiX/robots.txt`; that is not the host-root robots file that Google uses. Google requires the file at the root of the protocol/host, here `https://mantiqatix.github.io/robots.txt`, and does not apply a subdirectory robots file to the whole host.

For that reason this change deliberately does **not** add a misleading subdirectory `robots.txt` or claim the host-level robots requirement is complete. To publish it correctly, the account-level Pages site (repository `MantiqaTix.github.io`) or a custom-domain root must be configured separately. No such account-level site repository was found among the connected repositories during this check.

## Verification boundary

The build verifier proves the generated HTML and sitemap are internally consistent and that the referenced social image is part of the artifact. GitHub Pages CI must pass the build, verifier, and deployed HTTP smoke tests before this change can be considered released.

This does not prove Search Console ownership, sitemap submission, crawler discovery, or indexing. After release, submit `https://mantiqatix.github.io/mantiqatiX/sitemap.xml` in Google Search Console for the matching URL-prefix property and inspect the deployed canonical with URL Inspection.

## Remaining SEO follow-up

A stable custom domain and server-rendered or pre-rendered public business/branch pages are prerequisites for unique per-page canonical tags, titles, descriptions, and sitemap URLs. Do not add query-string or client-side UI states as sitemap pages.
