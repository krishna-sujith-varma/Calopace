import React from 'react';
import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { DebouncedSearchInput } from '../components/ui/DebouncedSearchInput';

describe('DebouncedSearchInput', () => {
  it('keeps fast-typed letters without dropping any and debounces parent search', async () => {
    const onChangeDebounced = jest.fn();
    await render(
      <DebouncedSearchInput
        value=""
        onChangeDebounced={onChangeDebounced}
        delayMs={250}
        accessibilityLabel="Search input"
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Search input'), 'b');
    await fireEvent.changeText(screen.getByLabelText('Search input'), 'be');
    await fireEvent.changeText(screen.getByLabelText('Search input'), 'ben');
    await fireEvent.changeText(screen.getByLabelText('Search input'), 'benc');
    await fireEvent.changeText(screen.getByLabelText('Search input'), 'bench');

    // Input immediately reflects full typed text without waiting for parent search
    expect(screen.getByLabelText('Search input').props.value).toBe('bench');
    expect(onChangeDebounced).not.toHaveBeenCalled();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
    });

    expect(onChangeDebounced).toHaveBeenCalledTimes(1);
    expect(onChangeDebounced).toHaveBeenCalledWith('bench');
  });

  it('clears immediately when clear button is pressed or parent resets value', async () => {
    const onChangeDebounced = jest.fn();
    const { rerender } = await render(
      <DebouncedSearchInput
        value=""
        onChangeDebounced={onChangeDebounced}
        delayMs={50}
        accessibilityLabel="Search input"
        clearAccessibilityLabel="Clear search"
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Search input'), 'oats');
    expect(screen.getByLabelText('Search input').props.value).toBe('oats');

    await fireEvent.press(screen.getByLabelText('Clear search'));
    expect(screen.getByLabelText('Search input').props.value).toBe('');
    expect(onChangeDebounced).toHaveBeenCalledWith('');

    // Parent reset from outside also updates displayed text
    await fireEvent.changeText(screen.getByLabelText('Search input'), 'milk');
    await rerender(
      <DebouncedSearchInput
        value="rice"
        onChangeDebounced={onChangeDebounced}
        delayMs={50}
        accessibilityLabel="Search input"
        clearAccessibilityLabel="Clear search"
      />,
    );
    expect(screen.getByLabelText('Search input').props.value).toBe('rice');
  });
});
