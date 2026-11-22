# Parked CI workflows (moved back)

`ci.yml` and `release.yml` were parked here while the pushing token lacked the `workflow` scope.
On 2026-11-22 they were moved back to `.github/workflows/`.

Before the next push the token needs the `workflow` scope (`gh auth refresh -s workflow`); otherwise
GitHub refuses the push because it changes files in `.github/workflows/`.
