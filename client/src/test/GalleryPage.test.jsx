// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import GalleryPage from '../pages/public/GalleryPage';

const mockAlbums = [
  {
    _id: 'alb_sports',
    title: 'sportsday',
    description: 'Physical health, personal hygiene, wholesome nutrition, basic first aid, and mental well-being.',
    skillArea: 'area_sports',
    isPublic: true,
    coverImageUrl: 'https://example.com/sports.jpg',
  },
  {
    _id: 'alb_atl',
    title: 'qqqq',
    description: 'qqqqqqq',
    skillArea: 'area_atl',
    isPublic: true,
    coverImage: '',
  },
];

const mockSkillAreas = [
  { _id: 'area_emo', name: 'Social and Emotional' },
  { _id: 'area_sports', name: 'Sports' },
  { _id: 'area_acad', name: 'Academic' },
  { _id: 'area_atl', name: 'Atal Tinkering Lab (ATL)' },
  { _id: 'area_lang', name: 'Language Skills' },
  { _id: 'area_extra', name: 'Extracurricular' },
  { _id: 'area_creative', name: 'Creative' },
  { _id: 'area_digital', name: 'Digital' },
  { _id: 'area_think', name: 'Thinking' },
];

const mockItemsByAlbum = {
  alb_sports: [
    { _id: 'i1', title: 'Relay Race', caption: 'Track heat', type: 'photo', fileUrl: 'https://example.com/i1.jpg' },
    { _id: 'i2', title: 'March Past', caption: 'Opening parade', type: 'photo', fileUrl: 'https://example.com/i2.jpg' },
  ],
  alb_atl: [
    { _id: 'i3', title: 'Bot Demo', caption: 'Line follower', type: 'photo', fileUrl: 'https://example.com/i3.jpg' },
    { _id: 'i4', title: 'Sensor Kit', caption: 'Ultrasonic test', type: 'photo', fileUrl: 'https://example.com/i4.jpg' },
  ],
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { _id: 'u1', name: 'SELVA VAISHNAVI', role: 'admin', staffId: '84443947' },
    loading: false,
    logout: vi.fn(),
  }),
}));

vi.mock('../services', () => ({
  gallery: {
    listAlbums: vi.fn(() => Promise.resolve({ data: { data: mockAlbums } })),
    listItems: vi.fn((id) => Promise.resolve({ data: { data: mockItemsByAlbum[id] || [] } })),
  },
  skills: {
    listAreas: vi.fn(() => Promise.resolve({ data: { data: mockSkillAreas } })),
  },
}));

describe('GalleryPage Auditorium Redesign', () => {
  beforeEach(() => {
    vi.stubGlobal('React', React);
    window.scrollTo = vi.fn();
  });

  function renderGallery(initialEntry = '/gallery') {
    return render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/profile" element={<div data-testid="profile-route">Profile Page</div>} />
        </Routes>
      </MemoryRouter>
    );
  }

  it('preserves the existing navbar and renders the auditorium stage title, search, categories, and cards', async () => {
    renderGallery();

    // Navbar intact with Gallery active tab and staff identity
    const nav = document.querySelector('nav');
    expect(nav).not.toBeNull();
    expect(within(nav).getByText('SELVA VAISHNAVI')).toBeTruthy();
    const galleryTabs = within(nav).getAllByRole('tab', { name: 'Gallery' });
    expect(galleryTabs.length).toBeGreaterThan(0);
    expect(galleryTabs.every((t) => t.getAttribute('aria-selected') === 'true')).toBe(true);

    // Stage heading removed per redesign; Back button & dynamic cards present
    expect(screen.queryByRole('heading', { name: 'Class 5 – Students' })).toBeNull();
    expect(screen.getByRole('button', { name: /Back to Class Selection/i })).toBeTruthy();
    expect(await screen.findByText('sportsday')).toBeTruthy();

    // Search bar placeholder
    expect(screen.getByPlaceholderText('Search students...')).toBeTruthy();

    // Categories ordered properly
    const categoryTablist = screen.getByRole('tablist', { name: 'Gallery categories' });
    const categoryLabels = within(categoryTablist).getAllByRole('tab').map((el) => el.textContent);
    expect(categoryLabels).toEqual([
      'All',
      'Atal Tinkering Lab (ATL)',
      'Academic',
      'Language Skills',
      'Sports',
      'Extracurricular',
      'Creative',
      'Digital',
      'Thinking',
      'Social and Emotional',
    ]);

    // Dynamic gallery cards (+ 2 side stage banners)
    expect(screen.getByText('sportsday')).toBeTruthy();
    expect(screen.getByText('qqqq')).toBeTruthy();
    expect(screen.getAllByText('2 Items')).toHaveLength(2);
    expect(screen.getAllByText('KANCHI SANKARA')).toHaveLength(4);
    expect(screen.getAllByText('WEST TIRUCHENDUR')).toHaveLength(4);
  });

  it('supports dynamic search, category filtering, album opening, and Back to Class Selection navigation', async () => {
    const user = userEvent.setup();
    renderGallery();

    await screen.findByText('sportsday');

    // Category filter
    const categoryTablist = screen.getByRole('tablist', { name: 'Gallery categories' });
    await user.click(within(categoryTablist).getByRole('tab', { name: 'Sports' }));
    expect(screen.getByText('sportsday')).toBeTruthy();
    expect(screen.queryByText('qqqq')).toBeNull();

    await user.click(within(categoryTablist).getByRole('tab', { name: 'All' }));
    expect(screen.getByText('qqqq')).toBeTruthy();

    // Search filter
    const searchInput = screen.getByPlaceholderText('Search students...');
    await user.type(searchInput, 'qqqq');
    expect(screen.getByText('qqqq')).toBeTruthy();
    expect(screen.queryByText('sportsday')).toBeNull();

    // Open album and navigate back to albums
    await user.click(screen.getByRole('button', { name: /Open gallery qqqq/i }));
    expect(await screen.findByText('Bot Demo')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Back to Albums/i })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Back to Albums/i }));
    expect(await screen.findByText('sportsday')).toBeTruthy();

    // Back to Class Selection navigates to /profile
    await user.click(screen.getByRole('button', { name: /Back to Class Selection/i }));
    expect(await screen.findByTestId('profile-route')).toBeTruthy();
  });
});
