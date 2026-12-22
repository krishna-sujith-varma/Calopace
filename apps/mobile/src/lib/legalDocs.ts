export type LegalDocId = 'privacy' | 'terms' | 'health' | 'attributions';

export interface LegalDocRecord {
  id: LegalDocId;
  title: string;
  version: string;
  reviewNotice: string;
  sections: ReadonlyArray<{ heading: string; body: string }>;
}

/**
 * Shared legal document version strings — tied directly to consent records.
 * Update these strings whenever legal text changes materially.
 */
export const LEGAL_DOC_VERSIONS: Record<LegalDocId, string> = {
  privacy: '1.0.0-draft',
  terms: '1.0.0-draft',
  health: '1.0.0-draft',
  attributions: '1.0.0-draft',
};

export const LEGAL_DOCS: Record<LegalDocId, LegalDocRecord> = {
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy',
    version: LEGAL_DOC_VERSIONS.privacy,
    reviewNotice: 'DRAFT — NEEDS LEGAL REVIEW',
    sections: [
      {
        heading: 'Data We Collect',
        body: 'Account email, profile preferences (diet, allergens, cuisines, units), nutrition logs, water logs, weight logs, daily check-ins, workouts, cardio logs, custom meals, favorites, daily step totals, and consent timestamps.',
      },
      {
        heading: 'How We Use Your Data',
        body: 'To calculate deterministic calorie, macro, step, and training targets on your device and sync your private logs to your account. AI Coach and Photo Scan run only with explicit ai_processing consent and receive anonymous numbers only.',
      },
      {
        heading: 'Health Connect (Android)',
        body: 'Read-only access to daily step totals using the aggregate API so phones and watches are never double-counted. Never sold or used for advertising. Adheres to Google Play Health Connect Limited Use requirements.',
      },
      {
        heading: 'Export & Account Deletion',
        body: 'Export a JSON copy of all your data from Me → Export My Data. Permanently delete your account and data from Me → Delete Account.',
      },
    ],
  },
  terms: {
    id: 'terms',
    title: 'Terms of Service',
    version: LEGAL_DOC_VERSIONS.terms,
    reviewNotice: 'DRAFT — NEEDS LEGAL REVIEW',
    sections: [
      {
        heading: 'Adults Only (18+)',
        body: 'Calopace is intended strictly for adults aged 18 or older.',
      },
      {
        heading: 'Private Personal Use',
        body: 'Calopace v1 provides private, individual fitness and nutrition tracking. Do not use the app to give medical or clinical nutrition advice to others.',
      },
      {
        heading: 'Account Security',
        body: 'Keep your email and password private (minimum 10 characters).',
      },
      {
        heading: 'Offline & AI Features',
        body: 'Manual logging works offline. AI features require network access, consent, and are subject to free quotas. You can delete your account anytime from Me → Delete Account.',
      },
    ],
  },
  health: {
    id: 'health',
    title: 'Health Disclaimer',
    version: LEGAL_DOC_VERSIONS.health,
    reviewNotice: 'DRAFT — NEEDS LEGAL REVIEW',
    sections: [
      {
        heading: 'Not Medical Advice',
        body: 'Calopace is not a medical device and does not provide medical advice, diagnosis, or treatment. Formulas are flagged NEEDS DIETITIAN REVIEW or NEEDS TRAINER REVIEW.',
      },
      {
        heading: 'Consult a Professional',
        body: 'Speak with a doctor or registered dietitian before starting any diet or exercise plan, especially if pregnant, injured, managing a condition, or with eating disorder history.',
      },
      {
        heading: 'Calorie Estimates',
        body: 'Steps-based calorie estimates and workout calorie estimates are shown separately and are rough estimates only. A logged walk or run is already counted in your steps.',
      },
    ],
  },
  attributions: {
    id: 'attributions',
    title: 'Data Sources & Attributions',
    version: LEGAL_DOC_VERSIONS.attributions,
    reviewNotice: 'DRAFT — NEEDS LEGAL REVIEW',
    sections: [
      {
        heading: 'USDA FoodData Central',
        body: 'CC0 1.0 Public Domain Dedication — reference nutrition values for verified foods.',
      },
      {
        heading: 'free-exercise-db',
        body: 'Public domain reference exercise catalog metadata (verify current repo license before release).',
      },
      {
        heading: 'Open Food Facts',
        body: 'Open Database License (ODbL 1.0 share-alike) — used strictly as a separate barcode lookup layer with attribution.',
      },
      {
        heading: 'Fonts & Icons',
        body: 'Google Fonts Inter & Plus Jakarta Sans (SIL OFL 1.1). Lucide Icons / lucide-react-native (ISC License).',
      },
      {
        heading: 'Health Connect (Android)',
        body: 'Daily aggregate step totals read only with explicit user permission.',
      },
    ],
  },
};
