# App n games — Android builds

This repository builds separate Android test APKs for the existing hosted LUMIO and Dens AI apps.

## What is built
- **LUMIO** — Android app ID `com.studio.lumio`, opening https://lumio-8l2ore.v2.appdeploy.ai/
- **Dens AI** — Android app ID `com.studio.densai`, opening https://dens-ai-j1ova4.v2.appdeploy.ai/

These are online Capacitor wrappers around the deployed web apps, not offline/native rewrites. Internet access is required; the hosted apps and their backends remain responsible for sign-in and data.

## Get the APKs
1. Open the repository's **Actions** tab.
2. Open the latest **Build Android APKs** run.
3. Wait for both LUMIO and Dens AI jobs to finish successfully.
4. Open each job's Artifacts section and download its APK artifact.
5. On Android, open the APK and follow the install prompt.

## Important
These are debug APKs for testing. A public store release needs a signed release build and securely stored signing credentials. Never commit a keystore or signing password.

The initial builds use Capacitor's default launcher artwork. Final original app icons still need to be integrated before public release.
