# PROTOTYPE — placeholder detection hit rate

**Throwaway.** Answers [ticket #24](https://github.com/acobbina717/ghost-writer/issues/24).
Do not import from application code. Delete once the decision is folded in.

## The question

When an uploaded letter is parsed, which fragments become smart tags automatically, and
how often is that right?

The tag set is closed (`src/lib/hydrateTemplate.ts`): nine global tags plus eight
`item_*` tags valid only inside the dispute block. So detection is really two stages, and
they fail differently:

1. **Detect** — find the fragments that are placeholders at all, without mis-firing on
   checkboxes, conditionals, or redaction masks. A false positive here silently corrupts
   a letter.
2. **Map** — decide which closed tag each detected fragment means. #17 established this is
   a *synonym* problem, not a string-matching one (three spellings of the client's name
   across the corpus), so the interesting question is how well a dictionary **generalises
   to a letter it has never seen**.

Measuring stage 2 on the same letters the dictionary was built from would score ~100% and
mean nothing. So mapping is scored **leave-one-letter-out**: build the dictionary from
four letters, score the fifth, rotate. That is the real scenario — the admin uploads a
letter nobody has mapped before.

## Run it

    npx tsx src/lib/prototype-placeholder-detection/measure.ts

Reads the corpus from `fixtures/letters/*.docx` (gitignored, private — ask the admin).
Prints a scorecard; writes nothing.

## What is deliberately not here

No tests, no error handling, no Convex wiring. The detector is a pure module so the
validated version can be lifted out; the runner is scaffolding.
