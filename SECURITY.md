# Security policy

## Supported versions

Only the latest published version of `chile-utils` gets fixes.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting instead: the repository's **Security** tab → **Report a vulnerability**. You will get an answer within a week.

Useful details: the affected version, the function or command, an input that shows the problem, and what you expected.

## How releases are protected

- The package has no runtime dependencies. Dev dependencies are installed with `npm ci --ignore-scripts`, so none of them runs code at install time, and CI checks their registry signatures (`npm audit signatures`) and known vulnerabilities (`npm audit`).
- Every GitHub Action is pinned to a full commit SHA, workflows get read-only permissions by default, and Dependabot proposes updates weekly.
- Only the **Release** workflow publishes. It runs by hand, only from `main`, inside the `npm` environment, after every check, and adds npm provenance, so each version on npm links to the commit and workflow run that built it.
- After the first version, npm publishes through trusted publishing (OIDC), with no long-lived npm token stored anywhere.

You can check a version's provenance with `npm audit signatures` in a project that installs it, or on the package's npm page.
