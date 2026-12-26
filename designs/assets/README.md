# Embedded font provenance

The three Settings references embed the same exported Latin Nunito font from
`vendor/google-fonts/5.woff2` in the supplied HTML export folders.
The export font SHA-256 is `20fc9b6fc618e7c3c68d3ac750a2a5dfbceb8521675458d2cea580b5693e4798`.
Its [Open Font License](Nunito-OFL.md) is copied unchanged from the existing
`@fontsource-variable/nunito` package. No new font dependency is added.

The exports reuse the same font file for weights 600, 700, 800 and 900. The static
projection declares that variable weight range once, preserving the English copy
without repeating embedded data for each weight.

To derive each static reference, preserve the static contents of `x-dc`, unwrap
`helmet`, remove font links, and place the original styles and SVG inside a standard
HTML document with the embedded font and viewport metadata. Do not execute the
export runtime or normalize literal design values. Reference hashes identify the
resulting bytes; historical approval hashes identify a different source representation.
