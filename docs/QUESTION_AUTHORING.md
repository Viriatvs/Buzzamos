# Writing questions for Buzz’a-mos

Phase 4 uses text-only multiple choice in Point Builder, Fastest Finger and Time Bank. The same item can appear in any of these modes. One English and European Portuguese pair shares a single ID and counts as one question. Switching languages does not create a fresh question.

The bank contains 1,362 bilingual questions across 17 categories. Counts overlap. Use `alsoIn` for additional category IDs, keeping the same question ID across all its categories. Include a category when knowledge of that subject helps answer the question. A maths problem about dividing a pizza needs no knowledge of food. A question about why dough rises belongs in Food and Science. Run `npm run validate` for the current counts by category and difficulty.

## Open Trivia DB import

The 386 records tagged `opentdb` adapt user-supplied [Open Trivia DB](https://opentdb.com/) exports. The [API data](https://opentdb.com/api_config.php) and these adapted records are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes include English editing, European Portuguese translation, new explanations and distractors, four-choice conversions and topic-based replacements.

Each file from `1.json` through `8.json` contained 50 entries. The number in `opentdb-NNNN` is the one-based position across those files in order. For example, `opentdb-0051` comes from the first entry in file 2. Gaps preserve the source positions.

| Omitted positions | Reason |
|---|---|
| 71, 85, 131, 193, 299, 323, 325, 357 | Repeat positions 5, 32, 25, 53, 154, 17, 217, 301 respectively |
| 41, 95, 99, 130, 305, 385 | Already covered by `disney-0004`, `trivia-gen-0008`, `trivia-ani-0008`, `trivia-spo-0011`, `trivia-gen-0006`, `games-0025` respectively |

Of the original 64 true/false items, 63 became four-choice questions and one was a repeat. Some items test a different fact on the same subject. For example, 52 asks about Marilyn Monroe's film work, 335 and 374 replace lyric questions with artist trivia, and 397 replaces a changing global ranking with a menu item. The review fields distinguish 20 externally referenced records, 10 reasoned answers and 356 reviewed without independent source verification.

## Add a batch

1. Edit [the canonical JSON array](../data/questions/questions.json) in UTF-8. For a first draft, keep a separate JSON array outside the live bank.
2. Follow [the JSON Schema](../data/questions/question.schema.json). Choose an unused stable ID ending in a hyphen and at least four digits, such as `maths-0016`. Preserve existing IDs and their meanings. Use a new ID when changing the actual question.
3. Choose `general`, `geography`, `science`, `animals`, `technology`, `maths`, `language`, `culture`, `food`, `games`, `history`, `music`, `nerd`, `logic`, `physics`, `movies` or `series`. Use `easy`, `medium` or `hard`. Games includes sports and board games. For Nerd, include one topic tag from `lord-of-the-rings`, `harry-potter`, `anime`, `videogames` or `books`. For Animals, use `wildlife` or `dog-breeds`. For Movies and TV series, use the matching topic tag from the schema. These drive the optional topic picker and the automatic mix.
4. Write one clear correct answer and three plausible, distinct alternatives. Keep answer IDs `a` through `d` aligned between translations. The server shuffles their positions for each appearance. Avoid references to a colour, a position, “all of the above” or “the previous option”.
5. Give a brief reason for the answer in both languages. Write for someone reading across the room. Keep prompts to 100 characters, options to 26, and explanations to 105, with no leading or trailing whitespace or line breaks. Preview long lines in the TV browser, especially accented text.
6. Review both versions, complete the review fields, append the new items and run the checks below. Keep unfinished drafts outside the playable file.

## Example

This sample is separate from the starter pack.

```json
{
  "id": "maths-0016",
  "type": "multiple_choice",
  "category": "maths",
  "difficulty": "easy",
  "translations": {
    "en": {
      "prompt": "There are 18 tokens for three players. How many does each get in an equal split?",
      "options": [
        {"id": "a", "text": "3"},
        {"id": "b", "text": "6"},
        {"id": "c", "text": "9"},
        {"id": "d", "text": "12"}
      ],
      "explanation": "Three equal piles of six tokens make 18."
    },
    "pt-PT": {
      "prompt": "Divides 18 fichas por três jogadores em partes iguais. Quantas recebe cada um?",
      "options": [
        {"id": "a", "text": "3"},
        {"id": "b", "text": "6"},
        {"id": "c", "text": "9"},
        {"id": "d", "text": "12"}
      ],
      "explanation": "Três grupos de seis fichas dão 18."
    }
  },
  "correctOptionId": "b",
  "image": null,
  "tags": ["division"],
  "review": {"status": "checked", "method": "reasoned", "sources": []}
}
```

## Review and sources

A checked record has had its prompt, alternatives and answer considered together in both languages. The starter pack received an AI review. Independent human editorial review is still recommended before public release.

| Method | Original 120 only | Meaning |
|---|---:|---|
| `reasoned` | 33 | The answer follows from arithmetic, logic or the supplied letters. Recompute it and show the reasoning in the explanation. |
| `general-knowledge` | 70 | An everyday fact or vocabulary item assessed from general knowledge without external verification. |
| `reference` | 17 | A supporting page was consulted. The source URLs are in the record and are never fetched during gameplay. |

For a specific factual claim, prefer an authoritative source and store its actual URL. Examples used in this pack include [NASA’s facts about Earth](https://science.nasa.gov/earth/facts/), [UNESCO’s description of fado](https://ich.unesco.org/en/RL/fado-urban-popular-song-of-portugal-00563?RL=00563) and [IFAB’s football rules](https://www.theifab.com/laws/latest/the-players/). Avoid ambiguous superlatives, facts likely to change, unlicensed material and invented references. Check the distractors as carefully as the correct answer.

## Validate and load

Run from the project root after installing dependencies.

```sh
npm run validate
```

To test a separate array before appending, use `npm run validate -- path/to/draft.json`. Run the full check again after merging. It validates the schema, exercises the game loader, checks IDs and detects repeated prompts and options after text normalization. It cannot catch equivalent paraphrases, mistranslations or factual errors. Inspect the summary counts for shortages.

Start the server with `npm start` after building the frontend, or run `npm run play` to build and start together. The server reads the canonical file at startup and upserts records by ID. A separate import command is unnecessary. Restart between games after editing. A running server does not watch the JSON file. Never delete or repurpose IDs required by a saved room. Use a new room for a completely fresh pool.

## Example request for an AI draft

> Draft five new family-friendly bilingual questions for the food category using our current schema. Supply an array in a separate draft file. Avoid duplicating existing IDs or concepts. Include three easy and two medium items, four distinct options, matching IDs and natural European Portuguese. Check each answer, include only references you actually consulted and flag any unresolved issues outside the playable bank. Validate the draft and the merged inventory. Leave all older items unchanged.

Image-backed questions, true/false, opinion ballots and paired prompts are outside this phase. They require changes to the schema, loader, display and controller before they can be used.
