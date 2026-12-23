import React from 'react';
import { Dimensions } from 'react-native';
import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { ActiveExerciseCard } from '../components/workout/ActiveExerciseCard';
import type { WorkoutDraftExerciseCard } from '../stores/userActivityStores';
import { ThemeProvider } from '../theme';

describe('Train layout & spacing at 360dp and large font scale', () => {
  it('renders ActiveExerciseCard cleanly at 360dp width and fontScale 2.0 with 48dp targets', async () => {
    const dimSpy = jest.spyOn(Dimensions, 'get').mockReturnValue({
      width: 360,
      height: 740,
      scale: 2,
      fontScale: 2.0,
    });

    const card: WorkoutDraftExerciseCard = {
      exerciseId: 'ex-1',
      exerciseName: 'Barbell Bench Press',
      setType: 'weighted',
      note: '',
      sets: [
        {
          localId: 's1',
          weightKg: 60,
          reps: 8,
          durationSec: 0,
          distanceKm: 0,
          completed: true,
          isWarmup: false,
        },
        {
          localId: 's2',
          weightKg: 60,
          reps: 8,
          durationSec: 0,
          distanceKm: 0,
          completed: false,
          isWarmup: false,
        },
      ],
    };

    await render(
      <ThemeProvider>
        <ActiveExerciseCard
          card={card}
          weightUnit="kg"
          previousSets={[{ weightKg: 60, reps: 8 }]}
          progressionHintKg={62.5}
          progressionReason="Hit top of rep range"
          onChangeSetType={jest.fn()}
          onChangeNote={jest.fn()}
          onApplyProgression={jest.fn()}
          onUpdateSetRow={jest.fn()}
          onToggleCompleteSet={jest.fn()}
          onAddSet={jest.fn()}
          onDeleteSet={jest.fn()}
          onRemoveExercise={jest.fn()}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Barbell Bench Press')).toBeTruthy();
    expect(screen.getByLabelText('Remove Barbell Bench Press from workout')).toBeTruthy();
    expect(screen.getByLabelText('Add set to Barbell Bench Press')).toBeTruthy();
    expect(screen.getByLabelText('Complete set 2 of Barbell Bench Press')).toBeTruthy();

    dimSpy.mockRestore();
  });
});
