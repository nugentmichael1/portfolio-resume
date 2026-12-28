# Michael Nugent · Engineering portfolio

[View the portfolio](https://d3ikpo8l4deb9r.cloudfront.net/) · [Read or print my résumé](https://d3ikpo8l4deb9r.cloudfront.net/resume.html)

I work in production management. This site describes how I investigate application defects, connect symptoms to code and data, and propose fixes. It also includes two interactive project previews and a résumé designed to print on one US Letter page.

## How the site works

The portfolio is plain HTML, CSS and JavaScript. It runs without a build step, server-side application, database or package installation. The browser handles navigation, the theme switch, expandable sections and the project image viewer.

```text
Browser ── HTTPS ──▶ CloudFront ── signed origin request ──▶ Private S3 bucket
                     cache + redirects                       site/
```

CloudFront serves cached files when available and uses Origin Access Control to read the private S3 origin. The homepage maps to `site/index.html`. The distribution redirects HTTP to HTTPS, applies security headers and serves a custom error page for missing paths. With the custom domain configured, a CloudFront Function redirects `www` to the root domain, preserving the path and query parameters.

| Path | Purpose |
| --- | --- |
| [site/](site/) | Public pages, styles, scripts and project screenshots |
| [hosting.yaml](hosting.yaml) | CloudFormation template for S3, CloudFront and origin access |
| [release.mjs](release.mjs) | Local checks, preview server and manual publisher |
| [verify.mjs](verify.mjs) | File, header and error-page checks for a local or CloudFront deployment |

## Preview and test

Use Node.js 22 or newer. From the repository root, run these commands.

```sh
node release.mjs check
node release.mjs preview
```

Open [localhost on port 8794](http://127.0.0.1:8794/). In a second terminal, run `node verify.mjs`. Restart the preview after edits because it reads files at startup. Check both themes, keyboard navigation, the mobile menu, project dialogs and the print preview for [the résumé](site/resume.html).

When adding or renaming a public asset, update the file list and MIME types in `release.mjs`. The publisher checks this list and uploads only files inside `site/`.

## Manual AWS deployment

Pushing a commit does not deploy the website. The publishing script expects the existing `nugent-portfolio` CloudFormation stack in `us-east-1`, a versioned bucket, AWS CLI v2 on the path and an authenticated named profile. Infrastructure changes and content releases are separate operations.

1. Review the change and run the local checks above. Confirm the intended AWS account and stack outputs.
2. Replace the placeholders below with the local profile and expected 12-digit account ID. The first command writes new object versions, with the homepage uploaded last. Keep credentials outside the repository.

   ```sh
   node release.mjs publish PROFILE ACCOUNT_ID --apply --wait-for-cache
   ```

3. Allow five minutes for shared caches to expire. For a profile permitted to invalidate CloudFront, omitting `--wait-for-cache` requests an invalidation instead.
4. Verify the release using the distribution hostname, without a URL scheme.

   ```sh
   node verify.mjs d3ikpo8l4deb9r.cloudfront.net
   ```

   The default check expects a staging `noindex` header. After a public launch, use `--custom-domain` after the hostname to skip that expectation and check indexing separately. Test HTTPS, redirects and missing pages on the public domain as well.

For a content rollback, republish a known-good revision or restore previous S3 object versions and refresh the cache. The publisher does not delete obsolete keys.

The template accepts an optional ACM certificate in `us-east-1` for both domain names. `AllowIndexing` defaults to `false`. DNS and certificate issuance are managed separately from the stack.

## Project history

The [legacy-firebase branch](https://github.com/nugentmichael1/portfolio-resume/tree/legacy-firebase) preserves the previous React application, Firebase Functions upgraded to Node.js 22, and Cloud Storage rules. The [original master branch](https://github.com/nugentmichael1/portfolio-resume/tree/master) retains the earlier implementation.
