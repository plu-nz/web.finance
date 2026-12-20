# Workflows

- [integration.yml](integration.yml) runs the shared PLUNZ pnpm CI workflow for pull requests and pushes to `main`.
- [deploy.yml](deploy.yml) calls the shared static-assets deployment workflow for pushes to `main` and manual dispatch.

The production deploy reads the public Google browser configuration from GitHub repository variables and `CLOUDFLARE_API_TOKEN` from the organization secret.
