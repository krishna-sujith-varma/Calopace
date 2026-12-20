# iOS Steps Setup (Apple Health / HealthKit)

Status: **Prepared in code, not enabled yet.**
The TypeScript adapter already lives at `apps/mobile/src/lib/healthSteps.ios.ts` and compiles cleanly without any new native module. It is not executed on Android.

## What is needed to turn Apple Health on

1. **Apple Developer account**
   - Paid Apple Developer Program membership (USD \$99/year).
   - App ID `com.calopace.app` registered in Apple Developer Portal.
   - Enable the **HealthKit** capability on that App ID.

2. **Native module (choose one when you are ready for iOS)**
   - Recommended: `@kingstinct/react-native-healthkit` (or `react-native-health`) installed in `apps/mobile`.
   - Note: Do NOT install it until you are ready to create a new iOS build.

3. **App config (`apps/mobile/app.json`)**
   - Already present:
     - `ios.infoPlist.NSHealthShareUsageDescription`: `"Calopace reads your daily steps to help you track your activity goals."`
     - `ios.infoPlist.NSHealthUpdateUsageDescription`: `"Calopace logs your daily steps and active workouts."`
   - Add the HealthKit config plugin (for the chosen module) and entitlement `com.apple.developer.healthkit: true`.
   - Note: If Calopace remains read-only for steps on iOS, you can remove `NSHealthUpdateUsageDescription` before App Store review so Apple only reviews read access.

4. **Bridge wiring**
   - In `apps/mobile/src/lib/healthSteps.ios.ts`, pass a real `AppleHealthKitBridge` implementation to `createIosHealthKitAdapter(bridge)`.
   - Use **cumulative sum statistics collection queries** (`HKStatisticsCollectionQuery` with `.cumulativeSum`) grouped by local calendar day — never sum raw step samples, so an iPhone and Apple Watch do not double-count.
   - Remember: Apple intentionally hides whether the user denied read permission (denied reads simply return 0 / empty results). Keep the `"Why is this 0?"` help and manual entry visible.

5. **Privacy text (App Store & Privacy Policy)**
   - Add a HealthKit section to your privacy policy stating:
     - Calopace reads daily step counts from Apple Health solely to display your activity progress and goal streak inside the app.
     - HealthKit data is never used for advertising, marketing, or sold to third parties.
     - Users can revoke access anytime in iOS **Settings → Health → Data Access & Devices → Calopace**.
   - Complete Apple App Store Connect **App Privacy** nutrition label: mark **Health & Fitness** as collected, linked to user, used for **App Functionality** only, **not** used for tracking.

6. **How many builds are required?**
   - **1 iOS development build** (to test Apple Health on a physical iPhone — HealthKit does not provide real step data on the iOS Simulator).
   - **1 iOS production/TestFlight build** (when submitting to TestFlight / App Store).
   - Total: **2 iOS builds** (minimum). No extra Android build is needed for iOS HealthKit.
