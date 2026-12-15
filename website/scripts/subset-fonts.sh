#!/bin/sh
# Cuts the Newsreader fonts in public/fonts down to the characters the site uses:
# Latin, Latin-1, Latin Extended-A, punctuation, arrows and a few symbols. The
# full fonts stay in content/font-sources/; rerun this after adding text in
# another script. Needs fontTools: pip install fonttools brotli
#
#   sh scripts/subset-fonts.sh
set -e
cd "$(dirname "$0")/.."
for weight in regular semibold bold; do
  pyftsubset "content/font-sources/newsreader-24-$weight.woff2" \
    --unicodes='U+0020-007E,U+00A0-017F,U+0192,U+02C6-02C7,U+02D8-02DD,U+2000-206F,U+20AC,U+20B9,U+2122,U+2190-21FF,U+2212,U+2215,U+2219' \
    --layout-features='*' --flavor=woff2 \
    --output-file="public/fonts/newsreader-24-$weight.woff2"
done
