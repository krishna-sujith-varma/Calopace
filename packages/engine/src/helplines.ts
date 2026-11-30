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

interface NodeFsLike {
  existsSync(filePath: string): boolean;
  readFileSync(filePath: string, encoding: 'utf8'): string;
}

interface NodePathLike {
  resolve(...segments: string[]): string;
  join(...segments: string[]): string;
}

function getNodeBuiltins(): { fs: NodeFsLike; path: NodePathLike; cwd: string } | null {
  try {
    const proc = (
      globalThis as {
        process?: { cwd?: () => string; getBuiltinModule?: (id: string) => unknown };
      }
    ).process;
    if (!proc || typeof proc.getBuiltinModule !== 'function') return null;
    const fsMod = proc.getBuiltinModule('node:fs') as NodeFsLike | undefined;
    const pathMod = proc.getBuiltinModule('node:path') as NodePathLike | undefined;
    if (!fsMod || !pathMod) return null;
    return {
      fs: fsMod,
      path: pathMod,
      cwd: typeof proc.cwd === 'function' ? proc.cwd() : '.',
    };
  } catch {
    return null;
  }
}

/**
 * Loads owner-supplied helpline resources from config/helplines.<country>.json.
 * Returns an empty resources array if the file does not exist or cannot be read
 * in a browser/RN/Worker environment without Node fs access.
 */
export function loadHelplineConfig(
  country: string = 'default',
  configDir?: string,
): HelplineConfig {
  const safeCountry = /^[A-Za-z]{2,10}$/.test(country) ? country : 'default';

  try {
    const node = getNodeBuiltins();
    if (node) {
      const dir = configDir ?? node.path.resolve(node.cwd, 'config');
      const countryPath = node.path.join(dir, `helplines.${safeCountry}.json`);
      if (node.fs.existsSync(countryPath)) {
        return JSON.parse(node.fs.readFileSync(countryPath, 'utf8')) as HelplineConfig;
      }
      const fallbackPath = node.path.join(dir, 'helplines.default.json');
      if (node.fs.existsSync(fallbackPath)) {
        return JSON.parse(node.fs.readFileSync(fallbackPath, 'utf8')) as HelplineConfig;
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
