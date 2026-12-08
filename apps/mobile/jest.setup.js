process.env.EXPO_PUBLIC_SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://test.supabase.invalid';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'test-anon-key-not-real';

jest.mock('expo-sqlite', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { DatabaseSync } = require('node:sqlite');

  const openHandles = new Map();
  const createdFiles = new Set();

  function normalizeArgs(params) {
    if (params.length === 1 && Array.isArray(params[0])) {
      return params[0].map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
    }
    return params.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
  }

  function wrapDb(name, filePath) {
    const native = new DatabaseSync(filePath);
    let closed = false;
    let txChain = Promise.resolve();

    return {
      databasePath: filePath,
      async execAsync(sql) {
        if (closed) throw new Error('Database is closed');
        native.exec(sql);
      },
      async runAsync(sql, ...params) {
        if (closed) throw new Error('Database is closed');
        const args = normalizeArgs(params);
        const res = native.prepare(sql).run(...args);
        return { changes: Number(res.changes ?? 0), lastInsertRowId: Number(res.lastInsertRowid ?? 0) };
      },
      async getFirstAsync(sql, ...params) {
        if (closed) throw new Error('Database is closed');
        const args = normalizeArgs(params);
        const row = native.prepare(sql).get(...args);
        return row === undefined ? null : row;
      },
      async getAllAsync(sql, ...params) {
        if (closed) throw new Error('Database is closed');
        const args = normalizeArgs(params);
        return native.prepare(sql).all(...args);
      },
      async withTransactionAsync(task) {
        const next = txChain.then(async () => {
          if (closed) throw new Error('Database is closed');
          native.exec('BEGIN');
          try {
            await task();
            native.exec('COMMIT');
          } catch (err) {
            try {
              native.exec('ROLLBACK');
            } catch {
              // ignore rollback errors
            }
            throw err;
          }
        });
        txChain = next.catch(() => {});
        return next;
      },
      async withExclusiveTransactionAsync(task) {
        return this.withTransactionAsync(async () => task(this));
      },
      async closeAsync() {
        if (!closed) {
          closed = true;
          native.close();
          openHandles.delete(name);
        }
      },
    };
  }

  return {
    async openDatabaseAsync(name = 'calopace.db') {
      if (openHandles.has(name)) {
        return openHandles.get(name);
      }
      const safeName = String(name).replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = path.join(os.tmpdir(), `calopace-jest-${process.pid}-${safeName}`);
      createdFiles.add(filePath);
      const wrapper = wrapDb(name, filePath);
      openHandles.set(name, wrapper);
      return wrapper;
    },
    async __destroyAllTestDatabases() {
      for (const [, handle] of openHandles) {
        await handle.closeAsync();
      }
      openHandles.clear();
      for (const filePath of createdFiles) {
        try {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch {
          // ignore
        }
      }
      createdFiles.clear();
    },
  };
});

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    __mockStore: store,
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, String(value));
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key);
    }),
  };
});

jest.mock('react-native-health-connect', () => ({
  SdkAvailabilityStatus: { SDK_AVAILABLE: 3, SDK_UNAVAILABLE: 1 },
  getSdkStatus: jest.fn(async () => 1),
  initialize: jest.fn(async () => false),
  requestPermission: jest.fn(async () => []),
  readRecords: jest.fn(async () => ({ records: [] })),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-image-picker', () => ({
  MediaTypeOptions: { Images: 'Images' },
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

jest.mock('expo-router', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    useRouter: () => ({
      push: jest.fn(),
      replace: jest.fn(),
      back: jest.fn(),
    }),
    useLocalSearchParams: () => ({}),
    Redirect: ({ href }) => React.createElement(Text, { testID: 'expo-redirect' }, href),
  };
});

jest.mock('expo-blur', () => {
  const React = require('react');
  const { View } = require('react-native');
  const BlurView = ({ children, ...props }) =>
    React.createElement(View, { testID: 'mock-blur-view', ...props }, children);
  const BlurTargetView = React.forwardRef(({ children, ...props }, ref) =>
    React.createElement(View, { ref, testID: 'mock-blur-target-view', ...props }, children),
  );
  return { BlurView, BlurTargetView };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaProvider: ({ children }) => React.createElement(View, null, children),
    SafeAreaView: ({ children, ...props }) => React.createElement(View, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    { __esModule: true },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return (props) => React.createElement(View, { ...props, testID: `icon-${String(prop)}` });
      },
    },
  );
});

jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Stub = ({ children, ...props }) => React.createElement(View, props, children);
  return {
    __esModule: true,
    default: Stub,
    Svg: Stub,
    Defs: Stub,
    RadialGradient: Stub,
    LinearGradient: Stub,
    Stop: Stub,
    Circle: Stub,
    Rect: Stub,
    Path: Stub,
    Line: Stub,
  };
});
