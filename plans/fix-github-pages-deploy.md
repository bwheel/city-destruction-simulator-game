# Plan: fix the GitHub Pages deploy

2026-12-19

The deploy fails because GitHub Pages is not turned on for the repo. The workflow and the build are fine. Turning on Pages with the source set to "GitHub Actions" and re-running the failed job should fix it. The fix also limits deploys to `main` and stops new pushes from cancelling a deploy that has already started.

## What failed

Run [50494855307](https://github.com/bwheel/city-destruction-simulator-game/actions/runs/50494855307), triggered by the push of merge commit `e7dae8f` (PR #1) to `main`:

| Job | Result | Notes |
| --- | --- | --- |
| `build` | passed (13 s) | typecheck, tests and build green; `github-pages` artifact uploaded |
| `deploy` | failed (6 s) | `actions/deploy-pages@v5` got HTTP 404 creating the deployment |

The error:

```
Error: Failed to create deployment (status: 404) with build version e7dae8f…
Ensure GitHub Pages has been enabled: https://github.com/bwheel/city-destruction-simulator-game/settings/pages
```

## Diagnosis

GitHub Pages has never been turned on for this repo, so the Pages API has no site to deploy to.

- `gh api repos/bwheel/city-destruction-simulator-game/pages` returns **404 Not Found**.
- The repo reports `has_pages: false`.
- The repo is public and user-owned, so Pages is available on the free plan. Being private is not the cause.
- The `github-pages` environment already exists; the workflow's first run created it. It has no protection rules, so it does not block the deploy.
- The workflow itself is correct: `pages: write` and `id-token: write` permissions, the artifact is uploaded on push, and `deploy` runs only on `main`.
- `vite.config.ts` uses `base: './'`, so the built game works from the project-page path `/city-destruction-simulator-game/`.

This is the first push to `main` with the workflow in it. The earlier PR run passed because pull requests skip the deploy job.

## Fix

Steps 1–3 get the site live today. Step 4 changes the workflow so a later push can't cancel a deploy that has already started, and it goes through a PR like any other code change.

1. **Turn on Pages with GitHub Actions as the source.** Either:
    - In the web UI: **Settings → Pages → Build and deployment → Source: GitHub Actions**, or
    - From the CLI: `gh api -X POST repos/bwheel/city-destruction-simulator-game/pages -f build_type=workflow`
2. **Allow `github-pages` deploys from `main` only.** The environment has no branch rule today, so any branch could deploy if the workflow's `if:` were ever changed. Either:
    - In the web UI: **Settings → Environments → github-pages → Deployment branches and tags → Selected branches and tags**, add `main`, or
    - From the CLI:
      ```sh
      R=bwheel/city-destruction-simulator-game
      gh api -X PUT repos/$R/environments/github-pages \
        -F 'deployment_branch_policy[protected_branches]=false' \
        -F 'deployment_branch_policy[custom_branch_policies]=true'
      gh api -X POST repos/$R/environments/github-pages/deployment-branch-policies \
        -f name=main -f type=branch
      ```
3. **Re-run only the failed job.** The artifact from `build` is still there:
   `gh run rerun 50494855307 --failed --repo bwheel/city-destruction-simulator-game`
   If it still returns 404, start a fresh run: `gh workflow run deploy.yml --ref main`.
4. **Stop new pushes from cancelling a running deploy.** Today the whole workflow shares `group: pages-${{ github.ref }}` with `cancel-in-progress: true`. A push to `main` while a deploy is running cancels it partway through. GitHub's starter Pages workflow never cancels a deploy. In `.github/workflows/deploy.yml`, remove the top-level `concurrency:` block and give each job its own:
    ```yaml
    jobs:
      build:
        concurrency:
          group: build-${{ github.ref }}
          cancel-in-progress: true    # stale builds and PR checks can be dropped
        # …steps unchanged…

      deploy:
        concurrency:
          group: pages
          cancel-in-progress: false   # a started deploy always finishes; the next one queues
        # …unchanged…
    ```
   Make the change on a branch, open a PR (its run builds but skips deploy), and merge. The merge's push to `main` runs a full deploy, which re-checks steps 1–3.

## Verify

- [ ] `gh api repos/bwheel/city-destruction-simulator-game/pages --jq '{build_type, html_url}'` shows `build_type: workflow`.
- [ ] The `deploy` job passes, and its environment URL is set.
- [ ] https://bwheel.github.io/city-destruction-simulator-game/ loads the menu with no console errors. Check that the Rapier WASM and the assets load from the subpath.
- [ ] Play through to the first level's rescue once on the deployed page.
- [ ] `gh api repos/bwheel/city-destruction-simulator-game/environments/github-pages/deployment-branch-policies --jq '.branch_policies[].name'` prints only `main`.
- [ ] After step 4 merges, the deploy for the merge commit passes, and the workflow file has no top-level `concurrency:`.
