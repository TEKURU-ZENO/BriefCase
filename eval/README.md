# Evaluation data

Add one JSON object per file to `data/dev/` or `data/holdout/`:

```json
{
  "id": "website-001",
  "text": "The client request goes here.",
  "gold": {
    "confirmedSlots": ["Audience"],
    "missingSlots": ["Budget", "Timeline"],
    "vagueTerms": ["modern"]
  }
}
```

Reply-loop examples live in `data/replies/`. Each file has a `text` request, a client `reply`, and `goldResolved` values keyed by slot. The evaluation reports `resolvedRate` for verified proposed changes whose slot and value match the gold entry.

Run a split with `npm run eval -- --flags=none --split=dev` or use `--flags=all` and `--split=holdout`. The runner uses the same analysis pipeline as the API. If no provider key is configured, the shared rules-only fallback is evaluated and marked `limited` in the result.
