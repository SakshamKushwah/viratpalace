import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import TermsPage from '../src/pages/public/TermsPage';
import PrivacyPolicyPage from '../src/pages/public/PrivacyPolicyPage';
import CancellationPolicyPage from '../src/pages/public/CancellationPolicyPage';

vi.mock('../src/context/VenueDataContext', () => ({
  useVenueData: () => ({
    venue: {
      name: 'Virat Palace',
      legalPolicies: {
        termsAndConditions: {
          updatedAt: '2026-04-12T10:00:00.000Z',
          content: 'Confirmed Owner Terms: 50% advance non-refundable after 30 days.',
        },
        privacyPolicy: { updatedAt: null, content: null },
        cancellationPolicy: {
          updatedAt: '2099-01-01T00:00:00.000Z', // future timestamp guarded!
          content: null,
        },
      },
    },
  }),
}));

describe('Legal policy pages Last Updated metadata, draft clarity & custom content', () => {
  it('renders custom owner-published content & IST Last Updated date on TermsPage', () => {
    render(
      <MemoryRouter initialEntries={['/terms-and-conditions']}>
        <TermsPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('legal-last-updated')).toHaveTextContent(
      'Last Updated: 12 Apr 2026'
    );
    expect(screen.getByTestId('owner-custom-policy-content')).toHaveTextContent(
      'Confirmed Owner Terms: 50% advance non-refundable after 30 days.'
    );
    expect(screen.getByText(/Published Venue Policy/i)).toBeInTheDocument();
  });

  it('uses honest pending-approval header wording and genuine default Last Updated date on PrivacyPolicyPage when no custom content is set', () => {
    render(
      <MemoryRouter initialEntries={['/privacy-policy']}>
        <PrivacyPolicyPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('legal-last-updated')).toHaveTextContent(
      'Last Updated: 01 Mar 2026'
    );
    expect(
      screen.getByText(/Venue Policy Framework \(Pending Owner Approval\)/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Official Venue Policy Document/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Current Frontend Preview Status/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('owner-custom-policy-content')
    ).not.toBeInTheDocument();
  });

  it('ignores future policy timestamps and falls back cleanly on CancellationPolicyPage', () => {
    render(
      <MemoryRouter initialEntries={['/cancellation-refund-policy']}>
        <CancellationPolicyPage />
      </MemoryRouter>
    );

    const lastUpdated = screen.getByTestId('legal-last-updated');
    expect(lastUpdated).toHaveTextContent('Last Updated: 01 Mar 2026');
    expect(lastUpdated).not.toHaveTextContent('2099');
  });
});
