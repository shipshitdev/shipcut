# ShipCut Pipeline Skills

These bundled `SKILL.md` files define the default prompt contracts for ShipCut's media pipeline.

| Phase | Skill | Role |
|---|---|---|
| 1. Source ingest | [`source-ingestion/SKILL.md`](./source-ingestion/SKILL.md) | Normalize YouTube or file inputs into one media source |
| 2. Transcript cleanup | [`transcript-normalization/SKILL.md`](./transcript-normalization/SKILL.md) | Reconcile captions or local ASR into timestamped speech segments |
| 3. Story read | [`story-analysis/SKILL.md`](./story-analysis/SKILL.md) | Detect beats, topic blocks, and momentum shifts |
| 4. Long-form plan | [`longform-edit-plan/SKILL.md`](./longform-edit-plan/SKILL.md) | Condense the source into a coherent 5-minute cut |
| 5. Shorts plan | [`shorts-selection/SKILL.md`](./shorts-selection/SKILL.md) | Select five 30s to 60s moments with strong standalone hooks |
| 6. Publish QC | [`publish-verification/SKILL.md`](./publish-verification/SKILL.md) | Check captions, durations, metadata, and export readiness |

These prompts are repo-visible defaults, not user overrides.
