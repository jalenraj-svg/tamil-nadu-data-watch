# Proposed pictures, not ready to draw

`scene-proposals.json` lists 66 more kinds of subject that have no picture: scene id, subject, what it serves, why current art does not cover it, drawing description, English and Tamil alt text, path, size, batch of ten, and matching words.

**Do not generate or upload these yet.** The *Images* check refuses any scene id that is not a row in `SCENES.md`, and that table must be the same as `SCENES` in `src/shared.js`. A code change has to come first:

1. Add each id to `SCENES` in `src/shared.js` with a match rule (start from `match`, then test it), and a row in `SCENES.md`.
2. Several subjects are still blocked after that: `sceneOf` returns nothing for titles with words such as *amendment*, *rules*, *appointment* or *land acquisition*. Those need their own rule.
3. Then draw one batch of at most ten per run, in order of `batch`, following `style_rules`.

The pictures already asked for in `image-requests.json` are not affected: they can be drawn now (at most five a day).

`matching_subjects` is a rough word match over subjects collected in the repository, not a count of live records. One subject can match more than one entry.
