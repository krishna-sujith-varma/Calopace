import React from 'react';
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CapsuleTabBar } from '../components/ui/CapsuleTabBar';
import { ThemeProvider } from '../theme';

describe('CapsuleTabBar accessibility and 360dp font-scale safety', () => {
  it('exposes tablist, tab accessibility labels, and selected state for screen readers', async () => {
    const emit = jest.fn(() => ({ defaultPrevented: false }));
    const navigateToTab = jest.fn();
    const routes = [
      { key: 'today', name: 'today' },
      { key: 'food', name: 'food' },
      { key: 'train', name: 'train' },
      { key: 'progress', name: 'progress' },
      { key: 'me', name: 'me' },
    ];
    const titles: Record<string, string> = {
      today: 'Today',
      food: 'Food',
      train: 'Train',
      progress: 'Progress',
      me: 'Me',
    };
    const descriptors = Object.fromEntries(
      routes.map((r) => [r.key, { options: { title: titles[r.name] } }]),
    );

    await render(
      <ThemeProvider>
        <CapsuleTabBar
          state={{ index: 3, routes } as never}
          descriptors={descriptors as never}
          navigateToTab={navigateToTab}
          emitter={{ emit } as never}
          insets={{ top: 0, bottom: 0, left: 0, right: 0 }}
        />
      </ThemeProvider>,
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);

    expect(screen.getByLabelText('Today tab').props.accessibilityState).toEqual({
      selected: false,
    });
    expect(screen.getByLabelText('Progress tab').props.accessibilityState).toEqual({
      selected: true,
    });

    // Verify 360dp / large-font-scale label scaling guard is applied
    const progressLabel = screen.getByText('Progress');
    expect(progressLabel.props.maxFontSizeMultiplier).toBe(1.35);
    expect(progressLabel.props.adjustsFontSizeToFit).toBe(true);

    await fireEvent.press(screen.getByLabelText('Food tab'));
    expect(navigateToTab).toHaveBeenCalledWith('food');
  });
});
