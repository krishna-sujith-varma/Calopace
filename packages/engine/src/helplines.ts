import * as fs from 'node:fs';
import * as path from 'node:path';

export interface HelplineResource {
  name: string;
  phone?: string;
  url?: string;
  hours?: string;
}

export interface HelplineConfig {
  country: string;
  ownerVerified: boolean;
  note?: string;
  resources: HelplineResource[];
}

/**
 * Loads owner-supplied helpline resources from config/helplines.<country>.json.
 * Returns an empty resources array if the file does not exist or cannot be read
 * in a browser/RN environment without Node fs access.
 */
export function loadHelplineConfig(
  country: string = 'default',
  configDir?: string,
): HelplineConfig {
  const safeCountry = /^[A-Za-z]{2,10}$/.test(country) ? country : 'default';
  const dir = configDir ?? path.resolve(process.cwd(), 'config');

  try {
    if (typeof fs.existsSync === 'function') {
      const countryPath = path.join(dir, `helplines.${safeCountry}.json`);
      if (fs.existsSync(countryPath)) {
        return JSON.parse(fs.readFileSync(countryPath, 'utf8')) as HelplineConfig;
      }
      const fallbackPath = path.join(dir, 'helplines.default.json');
      if (fs.existsSync(fallbackPath)) {
        return JSON.parse(fs.readFileSync(fallbackPath, 'utf8')) as HelplineConfig;
      }
    }
  } catch {
    // Non-Node environments (React Native / Workers) supply helpline config explicitly.
  }

  return {
    country: safeCountry,
    ownerVerified: false,
    resources: [],
  };
}
