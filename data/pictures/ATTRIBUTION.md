# Picture round artwork

The 120 illustrations in `art/` are [Twemoji](https://github.com/jdecked/twemoji) graphics by Twitter and Twemoji contributors, distributed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The SVG artwork comes from [@iconify-json/twemoji 1.2.5](https://www.npmjs.com/package/@iconify-json/twemoji/v/1.2.5).

Buzz’a-mos resizes, crops and pixelates the illustrations and converts them to indexed PNG frames for the TV. The original icon names are recorded in `cards.json`. Keep these credits with redistributed artwork and derived frames.

To rebuild `frames.json` offline after installing project dependencies, run `node --import tsx scripts/render-pictures.ts` from the project root.

## Science diagrams

The 32 original diagrams in `science-frames.json` cover molecules, plants, anatomy, astronomy and spaceflight. The bilingual answers are in `science.json`. Run `node --import tsx scripts/render-science.ts` from the project root to redraw the diagrams and generate all 15 frames per picture offline.

The models use element symbols and schematic bonds. See the [American Chemical Society's introduction to covalent bonding](https://www.acs.org/middleschoolchemistry/lessonplans/chapter4/lesson4.html) and Oregon State University's guides to [vegetative](https://extension.oregonstate.edu/catalog/em-9904-vegetative-plant-parts) and [reproductive](https://extension.oregonstate.edu/catalog/em-9900-reproductive-plant-parts) plant parts.

The 12 anatomy diagrams in [the drawing script](../../scripts/anatomy.ts) use arrows and colour to mark each structure. The torso and leg are shown from the front. References include the NIH guides to [lungs](https://www.nhlbi.nih.gov/health/lungs/respiratory-system) and [digestion](https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works), Cleveland Clinic's guides to the [kneecap](https://my.clevelandclinic.org/health/body/25038-patella) and [lower leg bones](https://my.clevelandclinic.org/health/body/23122-fibula-calf-bone), and Johns Hopkins Medicine's [nerve cell diagram](https://www.hopkinsmedicine.org/health/conditions-and-diseases/anatomy-of-the-brain).

The [space illustrations](../../scripts/space.ts) include four planets, a spiral galaxy, a comet, a black hole, a pulsar and four views of a rocket cutaway. Colours and sizes are schematic. References include NASA’s guides to [planets](https://science.nasa.gov/solar-system/planets/), [galaxies](https://science.nasa.gov/universe/galaxies/types/), [comets](https://science.nasa.gov/solar-system/comets/facts/), [black holes](https://science.nasa.gov/universe/black-holes/anatomy/), [pulsars](https://science.nasa.gov/universe/stars/types/) and [rocket parts](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/rocket-parts/).

## Movie stills

The 89 user-supplied film stills in `movie-frames.json` are separate from the Twemoji collection. The Twemoji licence does not cover them. The relative filenames, display titles and alternative choices are in `movies.json`. To regenerate the frames, run `node --import tsx scripts/render-movies.ts "<parent folder>"` with the first 52 originals in `filmes/` and the next 37 in `movies/`. Separate paths preserve different scenes with matching filenames.

## Animal photos

The 22 user-supplied photographs in `animal-frames.json` are also separate from Twemoji. In `animals.json` the first choice in each language is the correct answer. Rebuild with `node --import tsx scripts/render-movies.ts "<folder containing the animal photos>" --animals`.

## Anime images

The 37 user-supplied images in `anime-frames.json` are separate from Twemoji. The Anime, TV series and Nerd categories share these questions. Original filenames, display titles and alternatives are in `anime.json`. Rebuild with `node --import tsx scripts/render-movies.ts "<folder containing the anime images>" --anime`.
