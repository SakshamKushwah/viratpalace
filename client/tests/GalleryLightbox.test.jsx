import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import GalleryPage from '../src/pages/public/GalleryPage';

vi.mock('../src/context/VenueDataContext', () => ({
  useVenueData: () => ({
    galleryItems: [
      {
        id: 'gal-1',
        title: 'Royal Banquet Hall',
        category: 'Banquet Hall',
        imageSrc: 'https://example.com/1.jpg',
        imageAlt: 'Banquet hall view',
        caption: 'Spacious indoor celebration hall.',
      },
      {
        id: 'gal-2',
        title: 'Mandap Ceremonial Stage',
        category: 'Wedding Stage',
        imageSrc: 'https://example.com/2.jpg',
        imageAlt: 'Wedding stage view',
        caption: 'Illuminated ceremonial stage.',
      },
      {
        id: 'gal-3',
        title: 'Garden Reception Lawn',
        category: 'Garden / Lawn',
        imageSrc: 'https://example.com/3.jpg',
        imageAlt: 'Garden lawn view',
        caption: 'Open-air evening lawn.',
      },
    ],
  }),
}));

describe('Gallery Lightbox navigation & keyboard accessibility', () => {
  it('opens image preview, updates image counter on Next/Previous and Arrow keys, and closes on Escape', () => {
    render(
      <MemoryRouter>
        <GalleryPage />
      </MemoryRouter>
    );

    // Click first gallery card
    fireEvent.click(
      screen.getByRole('button', {
        name: /Open full-screen preview for Royal Banquet Hall/i,
      })
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('1 / 3');

    // Click Next photo -> counter moves to 2 / 3
    const nextButtons = screen.getAllByRole('button', { name: 'Next photo' });
    fireEvent.click(nextButtons[0]);
    expect(screen.getByRole('dialog')).toHaveTextContent('2 / 3');
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Mandap Ceremonial Stage'
    );

    // ArrowRight moves to 3 / 3
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog')).toHaveTextContent('3 / 3');
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Garden Reception Lawn'
    );

    // Click Previous photo -> counter moves back to 2 / 3
    const prevButtons = screen.getAllByRole('button', {
      name: 'Previous photo',
    });
    fireEvent.click(prevButtons[0]);
    expect(screen.getByRole('dialog')).toHaveTextContent('2 / 3');

    // Escape closes the lightbox
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
