# Releasing

Checklist for publishing `dsh-workspace-status-glow` to npm and listing it in the plugin market.

## 1. Push the GitHub repository

Create a public repository at `https://github.com/vector4wang/dsh-workspace-status-glow` (the manifest's `repository` already points there), then:

```sh
cd dsh-workspace-status-glow
git init
git add .
git commit -m "Release dsh-workspace-status-glow 1.0.0"
git branch -M main
git remote add origin git@github.com:vector4wang/dsh-workspace-status-glow.git
git push -u origin main
```

On GitHub, add the **`dsh-plugin`** topic to the repository. The awesome-dsh-plugin listing checks for it.

## 2. Publish to npm

The name `dsh-workspace-status-glow` was unclaimed on npmjs at packaging time. Log in once, then publish from the package directory:

```sh
npm login --registry=https://registry.npmjs.org
npm test
npm publish --registry=https://registry.npmjs.org
```

The machine's default registry is a mirror (`registry.npmmirror.com`), which is why `--registry` is explicit. After publishing, confirm `https://registry.npmjs.org/dsh-workspace-status-glow` shows `dist-tags.latest` = `1.0.0` and that `dist.tarball` downloads before submitting to a market.

## 3. Submit to the plugin market

The community list lives at [awesome-dsh-plugin/awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin). Open a PR adding one file named after the repository:

```
data/plugins/vector4wang__dsh-workspace-status-glow.yml
```

```yaml
url: https://github.com/vector4wang/dsh-workspace-status-glow
name: vector4wang/dsh-workspace-status-glow
category: ui
description:
  en: Neon activity lights on the DSH sidebar: active workspace directories glow cyan in turn, and session rows glow blue, amber, emerald, or rose by state.
  zh: 给 DSH 侧边栏加霓虹活动指示灯：活跃目录按顺序轮流亮起赛博青，会话行按状态发出蓝、琥珀、翠绿或玫红的光。
```

The repository must be at least one day old and declare `dsh.bundle` (already done here). The list's index, `dsh-plugin-catalog`, is rebuilt after merge. This repository can also be added directly as a Git-based market index source once it has an `index.json` following the format-1 index schema; it is not required for a listing.

## Version bumps

Update `package.json` and `CHANGELOG.md`, add a git tag if useful, and repeat steps 2–3. DSH's `engines.dsh` is pinned to the test version (`^0.3.0-rc.2`).
