# Private storage and verification

Direct APK hosting is optional and disabled by default. Publisher pages continue to work without any bucket credentials.

## Infrastructure

Use a private S3-compatible bucket with public access disabled. Require encrypted transport and server-side encryption. Keep the web and worker credentials separate. The web role needs write access only to the quarantine prefix and read access to approved objects for signing. The worker needs read access to quarantined uploads and write access to approved objects. Set lifecycle rules to expire old quarantined and unreferenced uploads under the operator’s retention policy.

Use the same database and bucket for both services. Supply their own `DATABASE_URL`, `S3_BUCKET`, `S3_REGION`, optional `S3_ENDPOINT`, AWS role or credentials, `DEMO_MODE=false` and `ENABLE_HOSTING=true`. Do not give the worker the site session secret or admin password. Use a restricted database account with read access to the relevant app, release and variant rows and permission to update scan fields on variants. Limit outbound networking to PostgreSQL and object storage. Run on a separate Linux worker host or isolated workload.

The upload route accepts a standalone APK of at most 200 MiB. It buffers the file in memory, checks the authenticated administrator, the declared size and ZIP header, then writes it to private quarantine. The uploader must first record permission to redistribute and a SHA-256 certificate fingerprint obtained from a trusted publisher channel. An administrator is responsible for reviewing that evidence. Follow the [OWASP file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) when provisioning proxy limits, storage and service roles.

## Worker

The Linux image installs Android SDK tools, Java and ClamAV. Provision an up-to-date ClamAV database on the host, for example through a scheduled `freshclam` service, and mount its directory read-only. Set the following environment file outside the project. It must contain only worker settings.

```sh
docker build -f worker/Dockerfile -t apk-fauji-worker:1 .
docker run --name apk-fauji-checker --restart unless-stopped --read-only --cap-drop ALL --security-opt no-new-privileges --pids-limit 96 --memory 3g --cpus 2 --tmpfs /tmp:rw,noexec,nosuid,size=1g --env-file /etc/apk-fauji/worker.env -v /var/lib/clamav:/var/lib/clamav:ro -d apk-fauji-worker:1
```

A separately secured worker host with these tools already installed may run `npm run worker` or `npm run worker -- --once` for a single queued item. The worker never installs or executes an uploaded APK. Its steps are archive inspection, identity and minimum SDK checks with Android packaging tools, [apksigner verification](https://developer.android.com/tools/apksigner), signer comparison, malware scanning, and SHA-256 addressed promotion. Missing tools, failed checks, uncertain results, unsupported split packages, unknown signatures and stale scan databases block promotion. The current ABI check permits native-free universal packages or a single matching ABI. Multi-ABI native APKs require publisher links until separately reviewed. A passed check still requires an administrator to publish the file.

## Staging acceptance

Before enabling uploads publicly, test a permitted, independently verified package with the publisher's real signing fingerprint. Confirm the actual S3 service supports checksums and presigned GETs. Check the pass, mismatch, scanner failure, timeout, withdrawal and 60-second expiry paths. Test permissions so the web role cannot overwrite approved objects. Record storage lifecycle and incident response procedures. No storage or scanner integration is certified by the local fixture tests.
