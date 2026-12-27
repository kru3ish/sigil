# Releasing Sigil

Versions follow semver. `package.json` `version`, `.claude-plugin/plugin.json` `version` and `.claude-plugin/marketplace.json` `plugins[0].version` move together; the plugin only updates for users when the manifest version changes.

## Every release

1. Bump the three versions, add a `CHANGELOG.md` section, run `npm test` (typecheck, bundle, suite), commit. `dist/` is committed: CI fails if it drifts from a fresh `npm run build`.
2. Tag: `git tag -a vX.Y.Z -m "Sigil vX.Y.Z"`.
3. Push main, wait for `ci` to be green, then push the tag: `git push origin vX.Y.Z`.
4. The `publish` workflow runs `npm test` again and `npm publish --provenance --access public` through **npm trusted publishing** (OIDC). No token is stored anywhere. If the version already exists on the registry the workflow prints so and does nothing.
5. `gh release create vX.Y.Z --title "Sigil vX.Y.Z" --notes-file CHANGELOG.md` (or the GitHub UI).

## One-time: configure trusted publishing on npmjs.com

Trusted publishing can only be configured for a package that already exists, and it belongs to one package name. So the first version under **any** name is published by hand, and a rename starts this section again: until it is done, the tag workflow fails with `404 Not Found - PUT https://registry.npmjs.org/<name>`. That is what happened to 0.14.0 and 0.14.1, the first two versions named `sigil`.

Publish the first version from a clean clone of its tag:

```bash
git clone --branch vX.Y.Z --depth 1 https://github.com/kru3ish/sigil sigil-publish && cd sigil-publish
npm ci && npm test
npm login
npm publish --access public --provenance=false
npm view sigil version
```

`--provenance=false` is required: `package.json` sets `publishConfig.provenance`, and provenance can only be generated in CI. `sigil` belonged to someone else until it was unpublished on 2024-10-09 (0.0.1 and 0.0.2; those two versions can never be reused). If npm refuses the name, fall back to `@kru3ish/sigil`, which means changing `package.json`, the install commands in the README, the site and the CLI help, and the registry lookup in `src/commands/doctor.ts`.

After a rename, once the new name is live, point the old package at it:

```bash
npm deprecate @kru3ish/tally "Renamed to sigil: npm i -g sigil"
```

Then configure the trusted publisher:

1. Sign in at https://www.npmjs.com and open https://www.npmjs.com/package/sigil/access (Package → Settings).
2. Under **Trusted Publisher**, choose **GitHub Actions** and enter:
   - Organization or user: `kru3ish`
   - Repository: `sigil`
   - Workflow filename: `publish.yml`
   - Environment name: leave blank
   - Allowed actions: tick **`npm publish`**. Entries created after 2026-09-03 allow only `npm stage publish` by default, and the workflow then fails with `403 OIDC permission denied for this action`.
3. Save, and release the next version through the workflow **within 2 days**. An entry that has not published by then expires; delete it and create it again. Optionally set **Publishing access** to "Require two-factor authentication and disallow tokens" so only the workflow (and 2FA-protected manual publishes) can publish.
4. Confirm the workflow file still has `permissions: id-token: write` and a step that upgrades npm to 11.5.1 or newer (trusted publishing needs it; Node 22's bundled npm is older).
5. Test on the next tag: the run's publish step should log `npm notice Publishing to https://registry.npmjs.org/ with tag latest and public access` and, on npmjs.com, the version shows a **Provenance** badge linking to the workflow run.

The two failures seen so far:

- `403 OIDC permission denied for this action` (0.12.0 and 0.13.0, under `@kru3ish/tally`): npm found the package and refused the workflow. Check Allowed actions first, then whether the entry expired, then the four fields, which are case-sensitive and which npm does not verify when you save them.
- `404 Not Found - PUT` (0.14.0 and 0.14.1): the package name does not exist on npm yet. Publish the first version by hand, as above.

npm's reference: https://docs.npmjs.com/trusted-publishers

If a publish must happen from a laptop again (for example the workflow is broken), `npm publish --access public --provenance=false` with `npm login` still works unless "disallow tokens" was enabled; provenance is only available from the workflow.

## Website

`site/index.html` is the landing page, deployed to https://kru3ish.github.io/sigil by `.github/workflows/pages.yml` on every push that touches `site/`. GitHub Pages must be enabled once with GitHub Actions as the source: Settings → Pages → Build and deployment → Source: GitHub Actions, or

```bash
curl -X POST -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/vnd.github+json"   https://api.github.com/repos/kru3ish/sigil/pages -d '{"build_type":"workflow"}'
```

The accuracy figures on the page are filled by `npx tsx scripts/fill-calibration.ts` together with the README and the launch drafts.

## Rollback

- Mark a bad version: `npm deprecate sigil@X.Y.Z "reason"` (unpublish is possible only within 72 hours and only as a last resort).
- Ship a fix as a new patch version rather than re-publishing the same one; the registry never accepts a version twice.
- GitHub: `gh release delete vX.Y.Z` and `git push --delete origin vX.Y.Z` remove the release and tag; the repo can be made private again with `gh repo edit kru3ish/sigil --visibility private --accept-visibility-change-consequences`.
