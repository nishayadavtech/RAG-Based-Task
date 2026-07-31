# Notes Search Assistant

Simple RAG style notes app.

User can save notes, then ask:

```text
Show notes related to AWS
```

The app retrieves matching notes and creates a short summary from those notes.

## Features

- Create notes
- Read/list notes
- Update notes
- Delete notes
- Semantic search using simple word vectors
- AI-style summary from retrieved notes
- Works in browser with `localStorage`
- No API key, no install, no server needed

## Files

```text
D:\RAG3
+-- index.html   # Page structure
+-- styles.css   # UI design
+-- app.js       # CRUD, search, summary logic
+-- README.md    # Project notes
```

## How to run

Open `index.html` in your browser.

## How simple RAG works here

RAG means:

1. Retrieve: find notes related to the user query.
2. Augment: use the matched notes as context.
3. Generate: create a short summary from that context.

In this project:

- `buildVector()` converts query and note text into word-count vectors.
- `synonymMap` adds related words, for example `aws` also understands `amazon`, `cloud`, `ec2`, and `s3`.
- `cosineSimilarity()` gives every note a match score.
- `makeSummary()` uses the top matching notes to make the final summary.

This is not using a paid AI model. It is a simple explainable RAG demo that is easy to understand and runs properly offline.
