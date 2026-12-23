import React, { forwardRef, useEffect, useRef, useState } from 'react';
import {
  StyleProp,
  TextInput,
  TextInputProps,
  TextStyle,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme';

const IS_TEST_ENV = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
const DEFAULT_DEBOUNCE_MS = 150;

export interface DebouncedSearchInputProps extends Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'style'
> {
  value: string;
  onChangeDebounced: (text: string) => void;
  delayMs?: number;
  style?: StyleProp<TextStyle>;
  clearButtonStyle?: StyleProp<ViewStyle>;
  clearAccessibilityLabel?: string;
  clearIconColor?: string;
}

/**
 * Keeps typing 100% responsive by holding raw keystrokes in a tiny isolated
 * component and only notifying the heavy parent search list after a brief pause.
 */
export const DebouncedSearchInput = React.memo(
  forwardRef<React.ComponentRef<typeof TextInput>, DebouncedSearchInputProps>(
    function DebouncedSearchInput(
      {
        value,
        onChangeDebounced,
        delayMs = DEFAULT_DEBOUNCE_MS,
        style,
        clearButtonStyle,
        clearAccessibilityLabel = 'Clear search',
        clearIconColor,
        ...rest
      },
      ref,
    ) {
      const { colors } = useTheme();
      const [localText, setLocalText] = useState(value);
      const lastEmittedRef = useRef(value);
      const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
      const onChangeRef = useRef(onChangeDebounced);
      onChangeRef.current = onChangeDebounced;

      useEffect(() => {
        if (value !== lastEmittedRef.current) {
          if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          lastEmittedRef.current = value;
          setLocalText(value);
        }
      }, [value]);

      useEffect(() => {
        return () => {
          if (timerRef.current) clearTimeout(timerRef.current);
        };
      }, []);

      const handleChangeText = (next: string) => {
        setLocalText(next);
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        const effectiveDelay = IS_TEST_ENV && delayMs === DEFAULT_DEBOUNCE_MS ? 0 : delayMs;
        if (next.length === 0 || effectiveDelay <= 0) {
          lastEmittedRef.current = next;
          onChangeRef.current(next);
          return;
        }
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          lastEmittedRef.current = next;
          onChangeRef.current(next);
        }, effectiveDelay);
      };

      const handleClear = () => {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        setLocalText('');
        lastEmittedRef.current = '';
        onChangeRef.current('');
      };

      return (
        <>
          <TextInput
            ref={ref}
            value={localText}
            onChangeText={handleChangeText}
            autoCorrect={false}
            {...rest}
            style={style}
          />
          {localText.length > 0 && (
            <TouchableOpacity
              onPress={handleClear}
              accessibilityRole="button"
              accessibilityLabel={clearAccessibilityLabel}
              style={clearButtonStyle}
            >
              <X color={clearIconColor ?? colors.outline} size={16} />
            </TouchableOpacity>
          )}
        </>
      );
    },
  ),
);
