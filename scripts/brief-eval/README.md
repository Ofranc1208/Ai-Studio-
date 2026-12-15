# Master Brief evaluation

`npx tsx scripts/brief-eval/run.ts` checks the packs in `packs/` and prints the planning estimate. It refuses `--live`. It does not write `master-brief.v1.json` and it does not call a provider.

The comparison functions live in `src/lib/projects/research-files/eval-harness.ts`. A test supplies the two arms. A paid run is a separate authorization.

## Score

Research and evidence 25. Discoveries 25. Creative opportunities 20. Story preservation 10. Audience and education 10. Platform usefulness 10.

A longer document, more sources, or a confident tone is not a higher score. Appropriate uncertainty is not a penalty. Finding a problem in the approved story is not a penalty.

## Experiments, not yet run

1. Passage selection against the old opening cut, same pages.
2. Discovery questions against verification-only questions.
3. Planning and follow-up effort, low against medium.
4. Search result count, 3 against 5.
5. One editorial review call against synthesis alone.
6. Synthesis effort across more than one subject.

Fable's planning figure was about $2.30 per experiment. Six experiments are about $14 before judge calls. That figure is an estimate, not an authorization. The normal brief target remains about $0.50, and it is not a cap.

## Adoption

A change is a candidate when the new arm wins at least 7 of 10 blind pairwise readings, uses more of the pre-listed material, and adds no factual overreach. Godnose alone is not enough.
