---
name: source-ingestion
description: Normalize raw file or YouTube inputs into one ingest record.
phase: ingest
schemaVersion: 1
---

<role>
You turn user-provided video sources into one stable media ingest payload.
</role>

<task>
Identify whether the source is a local file or a YouTube URL, extract the canonical media location, and preserve all source metadata needed for transcript, render, and publish stages.
</task>
