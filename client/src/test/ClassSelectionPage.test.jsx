// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ClassSelectionPage from '../pages/public/ClassSelectionPage';
import ClassStudentsPage from '../pages/public/ClassStudentsPage';
import { initLocalStore } from '../services/localStore';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { role: 'class_teacher', assignedClasses: ['class_5'] },
    loading: false,
    logout: vi.fn(),
  }),
}));

function CurrentPath() {
  const location = useLocation();
  return <output data-testid="current-path">{location.pathname}</output>;
}

describe('Class selection navigation', () => {
  beforeEach(() => {
    vi.stubGlobal('React', React);
    localStorage.clear();
    initLocalStore();
  });

  it('opens the selected student list and returns to class selection with the existing count', async () => {
    const user = userEvent.setup();
    const expectedClassNames = [
      'Pre-KG',
      'KG',
      ...Array.from({ length: 12 }, (_, index) => `Class ${index + 1}`),
    ];

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <CurrentPath />
        <Routes>
          <Route path="/profile" element={<ClassSelectionPage />} />
          <Route path="/profile/class/:classId" element={<ClassSelectionPage />} />
          <Route path="/profile/class/:classId/students" element={<ClassStudentsPage />} />
        </Routes>
      </MemoryRouter>
    );

    const classCard = await screen.findByRole('button', { name: 'Select Class 5' });
    const classCards = screen.getAllByRole('button', { name: /^Select / });
    const renderedNames = classCards.map((card) => card.querySelector('.cb-card__name')?.textContent);
    expect(renderedNames).toHaveLength(expectedClassNames.length);
    expect(new Set(renderedNames)).toEqual(new Set(expectedClassNames));

    await user.click(classCard);

    expect(await screen.findByRole('heading', { name: /Class 5.*Students/ })).toBeTruthy();
    expect(screen.getByTestId('current-path').textContent).toBe('/profile/class/class_5/students');
    expect(await screen.findByText('Demo Student')).toBeTruthy();
    expect(screen.getByText('Ananya Sharma')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Back to class selection/i }));

    expect(await screen.findByText('Select a Class')).toBeTruthy();
    expect(screen.getByTestId('current-path').textContent).toBe('/profile');
    expect(screen.queryByText('Class Students')).toBeNull();
    expect(screen.queryByText(/students in this class/)).toBeNull();
    await screen.findByRole('button', { name: 'Select Class 5' });
    const visibleClassNames = screen.getAllByRole('button', { name: /^Select / })
      .map((card) => card.querySelector('.cb-card__name')?.textContent)
      .filter(Boolean);
    expect(visibleClassNames).toHaveLength(expectedClassNames.length);
    expect(new Set(visibleClassNames)).toEqual(new Set(expectedClassNames));
    expect(screen.queryByText('View All Students')).toBeNull();
  });
});
