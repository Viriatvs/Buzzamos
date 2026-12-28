# Picture round artwork

The 120 illustrations in `art/` are [Twemoji](https://github.com/jdecked/twemoji) graphics by Twitter and Twemoji contributors, distributed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The SVG artwork comes from [@iconify-json/twemoji 1.2.5](https://www.npmjs.com/package/@iconify-json/twemoji/v/1.2.5).

Buzz’a-mos resizes, crops and pixelates the illustrations and converts them to indexed PNG frames for the TV. The original icon names are recorded in `cards.json`. Keep these credits with redistributed artwork and derived frames.

To rebuild `frames.json` offline after installing project dependencies, run `node --import tsx scripts/render-pictures.ts` from the project root.

## Movie stills

The 52 user-supplied film stills in `movie-frames.json` are separate from the Twemoji collection. The Twemoji licence does not cover them. The original filenames, display titles and alternative choices are in `movies.json`. To regenerate the frames, run `node --import tsx scripts/render-movies.ts "<folder containing the original JPEGs>"`.

## Animal photos

The 22 user-supplied photographs in `animal-frames.json` are also separate from Twemoji. In `animals.json` the first choice in each language is the correct answer. Rebuild with `node --import tsx scripts/render-movies.ts "<folder containing the animal photos>" --animals`.
