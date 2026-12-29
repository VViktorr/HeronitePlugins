# Heronite metadata API – formatted descriptions

Proposed upstream change for RafaelGoulartB/Heronite, based on commit 55174bfe5eacabb634c50a6c44337b9b9718dece. This is a staged patch, not a merged upstream feature.

Apply from the root of a Heronite checkout:

```bash
git apply --check /path/to/heronite-rich-descriptions.patch
git apply /path/to/heronite-rich-descriptions.patch
cargo fmt --all -- --check
cargo test -p heronite-metadata-ext --lib
```

The proposed `descriptionHtml` is an optional text-only HTML fragment; the original `description` is a backwards-compatible plain fallback. The host validates balanced allowlisted markup, caps the input to 64 KiB, disallows attributes and images, and retains existing metadata merge and field selection behavior.

PR title: feat(metadata): allow full formatted descriptions from metadata extensions

## What does this change?

Metadata extensions currently lose headings, paragraphs, bold and italic formatting and are capped at 2,000 characters, even though the game description renderer supports rich text. This affects encyclopedia add-ons such as GryOnlinePL. A separate manual command is not equivalent to the regular metadata fetch.

Add an optional `descriptionHtml` return key with a bounded text-only markup subset; prefer it when valid, otherwise use the existing `description`. The usual description field selection and manual-edit precedence remain unchanged. No new runtime permission or network capability is introduced, and older hosts can use the plain fallback.

## How was it tested?

New record tests cover Polish Unicode text above 2,000 characters, headings and inline styles, field selection, unsafe or malformed markup, numeric control entities, and resource limits. The existing plain description test remains unchanged. The patch passes git diff --check and reverse-application checks against the pinned source files. Full Rust CI is pending; the local environment does not contain Rust.

No dependencies or third-party assets are added.
