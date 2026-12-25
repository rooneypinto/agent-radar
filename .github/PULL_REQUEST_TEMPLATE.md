## Summary

<!-- Describe what this PR changes and why. Link any related issues (e.g., Closes #12). -->

## Type of Change

- [ ] Bug fix
- [ ] New feature / enhancement
- [ ] Documentation / localization
- [ ] CI / build / maintenance

## Checklist

- [ ] `npx tsc --noEmit` passes without errors
- [ ] `npm run build` was executed and updated bundles (`dist/`, `hooks/observe.mjs`) are committed (if `src/` changed)
- [ ] `npm test` passes (including privacy sanitizer and installer tests)
- [ ] Preserves 100% local, zero-network, passive hook, and *Name-Only* privacy guarantees (`SECURITY.md`)
- [ ] Updated `CHANGELOG.md` and/or documentation if user-facing behavior changed
