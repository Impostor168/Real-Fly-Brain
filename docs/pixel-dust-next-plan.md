# Pixel Dust Next — development plan

This branch is a safe development area. The existing `main` branch and its `index.html` are left unchanged.

## Goal
Build an expandable learning project that connects words, meanings, examples, and images. The long-term target is broad dictionary coverage, added gradually—not a claim that the first version knows every word.

## Current foundation
- `data/vocabulary.json` provides a small, structured starter set.
- Each concept has a stable ID, word, part of speech, definitions, example sentences, related concepts, and optional visual search terms.
- Abstract concepts can have no literal image terms; they need examples and language context.

## Build sequence
1. Validate and load the vocabulary data.
2. Add an image catalog with source, creator, license, attribution, and local asset path for every image. Do not scrape or redistribute images without checking their rights.
3. Build a teaching interface that can show a word, definition, sentence, and licensed image examples.
4. Add a learning model with explicit training examples, saved model state, and held-out tests. Report measured test accuracy; never generate accuracy randomly.
5. Compare image and text representations using an appropriate pretrained model or a clearly labelled simpler baseline.
6. Only then experiment with mapping selected model activity onto the connectome graph. A connectome graph alone is not an English-understanding system.

## Evaluation rules
- Keep training, validation, and test examples separate.
- Test on examples not shown during training.
- Track per-word results and confusion cases, not just one overall percentage.
- Label simulated neuron activity separately from biological measurements.

## Data and scale
A full dictionary is too large to hand-code into one file. Import vocabulary in batches from sources whose licenses permit the intended use. Store image metadata separately from the vocabulary so one concept can have many images without bloating the core data file.

## Safety and integrity
- Never overwrite `main` during early development.
- Do not claim Pixel understands a concept merely because it can display its word or picture.
- Record data provenance and license information for every imported resource.
