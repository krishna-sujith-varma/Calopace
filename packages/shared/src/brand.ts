/**
 * Calopace Brand Single Source of Truth
 *
 * All brand strings, taglines, legal URLs, and identity metadata live here.
 * If the app is renamed in the future, changing the name here cascades everywhere.
 */

export const BRAND = {
  // Working Title
  name: 'Calopace',
  tagline: 'Precision Nutrition & Adaptive Fitness',
  description: 'Your intelligent, all-in-one personal fitness and nutrition companion.',
  companyName: 'Calopace Health, Inc.',
  supportEmail: 'support@calopace.com',
  privacyEmail: 'privacy@calopace.com',
  websiteUrl: 'https://calopace.com',
  termsUrl: 'https://calopace.com/terms',
  privacyPolicyUrl: 'https://calopace.com/privacy',

  // Store metadata
  appStoreId: 'com.calopace.app',
  playStorePackageName: 'com.calopace.app',

  // Disclaimers
  medicalDisclaimer:
    'Calopace is designed for health, wellness, and fitness guidance only. It does not provide medical advice, diagnosis, or clinical treatment. Always consult a qualified healthcare professional before beginning any new exercise or nutrition program.',
} as const;

export type BrandConfig = typeof BRAND;
