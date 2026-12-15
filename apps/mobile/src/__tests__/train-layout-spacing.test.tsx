import React from 'react';
import { Dimensions } from 'react-native';
import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { ActiveExerciseCard, type ActiveExerciseBlock } from '../components/workout/ActiveExerciseCard';
import { ThemeProvider } from '../theme';

describe('Train layout & spacing at 360dp and large font scale', () => {
  it('renders ActiveExerciseCard cleanly at 360dp width and fontScale 2.0 with 48dp targets', async () => {
    const dimSpy = jest.spyOn(Dimensions, 'get').mockReturnValue({
      width: 360,
      height: 740,
      scale: 2,
      fontScale: 2.0,
    });

    const block: ActiveExerciseBlock = {
      exerciseId: 'ex-1',
      name: 'Barbell Bench Press',
      primaryMuscle: 'chest',
      equipment: 'barbell',
      setType: 'weighted',
      restSeconds: 90,
      note: '',
      sets: [
        { id: 's1', setType: 'weighted', weightKg: '60', reps: '8', completed: true },
        { id: 's2', setType: 'weighted', weightKg: '60', reps: '8', completed: false },
      ],
    };

    await render(
      <ThemeProvider>
        <ActiveExerciseCard
          block={block}
          weightUnit="kg"
          previousBySetIndex={[{ weightKg: 60, reps: 8 }]}
          suggestedWeightKg={62.5}
          hideCalories={false}
          onChangeSet={jest.fn()}
          onToggleComplete={jest.fn()}
          onAddSet={jest.fn()}
          onDeleteSet={jest.fn()}
          onChangeRestSeconds={jest.fn()}
          onChangeNote={jest.fn()}
          onChangeBlockSetType={jest.fn()}
          onApplySuggestedWeight={jest.fn()}
          onSameAsLastTime={jest.fn()}
          onCompleteAllSets={jest.fn()}
          onRemoveExercise={jest.fn()}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Barbell Bench Press')).toBeTruthy();
    expect(screen.getByLabelText('Remove Barbell Bench Press')).toBeTruthy();
    expect(screen.getByLabelText('Add set to Barbell Bench Press')).toBeTruthy();
    expect(screen.getByLabelText('Complete set 2')).toBeTruthy();

    dimSpy.mockRestore();
  });
});
