import { useEffect } from 'react';
import { VENUE_IDENTITY } from '../config/venueInfo';

export default function useDocumentMeta({ title, description }) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title
      ? `${title} — ${VENUE_IDENTITY.name}`
      : `${VENUE_IDENTITY.name} — ${VENUE_IDENTITY.shortTagline}`;

    let metaTag = document.querySelector('meta[name="description"]');
    const previousDescription = metaTag ? metaTag.getAttribute('content') : '';

    if (description && metaTag) {
      metaTag.setAttribute('content', description);
    }

    return () => {
      document.title = previousTitle;
      if (description && metaTag && previousDescription) {
        metaTag.setAttribute('content', previousDescription);
      }
    };
  }, [title, description]);
}
