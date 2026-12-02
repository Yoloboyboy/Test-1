# Continuing Digital Twin Veenendaal

Read CHECKPOINT.md, README.md, docs/AUDIT.md and docs/ARCHITECTURE.md before edits.
Preserve the custom JS canvas frontend. Python handles validated local data.

- Default real mode must not fabricate coordinates, dimensions, utility depths,
  groundwater, temperatures or planting approvals. Unknown is null, not zero.
- Keep demonstration computations isolated to ?demo=1.
- Private KLIC/municipal originals must remain outside the repository and web root.
  Never include private data in source ZIPs, fixtures, Git commits or reports.
- Update CHECKPOINT.md after each meaningful stage and create source-only recovery
  ZIPs with scripts/checkpoint.py. Record tests actually run and known blockers.
- Tests: python -m pytest -q; node tests/test_realdata.cjs. For UI changes also run
  python -m tests.browser_smoke after installing Playwright's browser.
- No claimed actual-DWG validation without the real delivery and local converter.
- Existing study area bbox is duplicated in config.js and backend/pipeline.py;
  change both together and add a consistency check when modifying area definitions.
- Extend import categories through pipeline schemas, geometry rules, frontend adapter
  and tests together. Preserve source attributes, CRS, original bytes and provenance.
- GitHub repository: Yoloboyboy/Test-1 (private). Read branch state before writes;
  preserve unrelated future changes. Do not force-push.

Exception authorized 2026-12-02: data/trees contains the shared tree inventory with f9 owner names removed. Include this data in source ZIPs/Git. New user uploads remain private.
