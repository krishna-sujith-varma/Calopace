import { createContext, useContext, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

export type BlurTargetRef = RefObject<ComponentRef<typeof View> | null>;

export const BlurTargetContext = createContext<BlurTargetRef | undefined>(undefined);

export function useBlurTarget(): BlurTargetRef | undefined {
  return useContext(BlurTargetContext);
}
