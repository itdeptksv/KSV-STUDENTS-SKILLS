// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import BackButton from '../components/common/BackButton';

function CurrentPath() {
  const location = useLocation();
  return <output data-testid="current-path">{location.pathname}</output>;
}

function TestRoutes({ initialEntries, initialIndex, fallbackTo }) {
  return (
    <MemoryRouter initialEntries={initialEntries} initialIndex={initialIndex}>
      <CurrentPath />
      <BackButton fallbackTo={fallbackTo} />
      <Routes>
        <Route path="/parent" element={<p>Parent page</p>} />
        <Route path="/child" element={<p>Child page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('BackButton', () => {
  beforeEach(() => {
    globalThis.React = React;
    window.history.replaceState({ idx: 0 }, '', '/');
  });

  it('uses the previous app page when browser history is available', async () => {
    window.history.replaceState({ idx: 1 }, '', '/');
    render(
      <TestRoutes
        initialEntries={['/parent', '/child']}
        initialIndex={1}
        fallbackTo="/parent"
      />
    );

    await userEvent.setup().click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByTestId('current-path').textContent).toBe('/parent');
    expect(screen.getByText('Parent page')).toBeTruthy();
  });

  it('uses the logical parent for a direct link without app history', async () => {
    render(
      <TestRoutes
        initialEntries={['/child']}
        initialIndex={0}
        fallbackTo="/parent"
      />
    );

    await userEvent.setup().click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByTestId('current-path').textContent).toBe('/parent');
    expect(screen.getByText('Parent page')).toBeTruthy();
  });
});
