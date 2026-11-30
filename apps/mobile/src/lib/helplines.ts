import defaultHelplines from '../../../../config/helplines.default.json';
import inHelplines from '../../../../config/helplines.IN.json';
import usHelplines from '../../../../config/helplines.US.json';
import ukHelplines from '../../../../config/helplines.UK.json';
import type { HelplineConfig, HelplineResource } from '@calopace/engine';

const CONFIGS: Record<string, HelplineConfig> = {
  default: defaultHelplines as HelplineConfig,
  IN: inHelplines as HelplineConfig,
  US: usHelplines as HelplineConfig,
  UK: ukHelplines as HelplineConfig,
};

/**
 * Loads owner-supplied helpline resources from config/helplines.<country>.json.
 * Zero helpline numbers are hard-coded in app source.
 */
export function getHelplinesForCountry(countryCode: string = 'default'): HelplineResource[] {
  const cfg = CONFIGS[countryCode] ?? CONFIGS.default;
  return cfg?.resources ?? [];
}
