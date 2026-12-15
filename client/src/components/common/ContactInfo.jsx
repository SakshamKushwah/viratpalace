import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { CONFIG_PENDING } from '../../config/venueInfo';
import { useVenueData } from '../../context/VenueDataContext';

export default function ContactInfo({
  address,
  phone,
  email,
  visitingHours,
  showVisitingHours = false,
  theme = 'dark',
}) {
  const { venue } = useVenueData();
  const resolvedAddress = address ?? venue.location.fullAddress;
  const resolvedPhone = phone ?? venue.contact.phone;
  const resolvedEmail = email ?? venue.contact.email;
  const resolvedHours = visitingHours ?? venue.contact.visitingHours;
  const textColor = theme === 'dark' ? 'text-ivory' : 'text-light-on-surface';
  const mutedColor =
    theme === 'dark' ? 'text-ivory/80' : 'text-light-on-surface-variant';
  const iconColor = theme === 'dark' ? 'text-light-secondary' : 'text-gold-text';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <MapPin className={`w-[18px] h-[18px] shrink-0 mt-1 ${iconColor}`} aria-hidden="true" />
        <span className={`font-body text-body-md ${textColor}`}>{resolvedAddress}</span>
      </div>

      <div className="flex items-center gap-2.5">
        <Phone className={`w-[18px] h-[18px] shrink-0 ${iconColor}`} aria-hidden="true" />
        {resolvedPhone ? (
          <a
            href={`tel:${resolvedPhone.replace(/\s+/g, '')}`}
            className={`font-body text-body-md tabular-nums hover:underline ${textColor}`}
          >
            {resolvedPhone}
          </a>
        ) : (
          <span className={`font-body text-body-md italic ${mutedColor}`}>
            {CONFIG_PENDING}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <Mail className={`w-[18px] h-[18px] shrink-0 ${iconColor}`} aria-hidden="true" />
        {resolvedEmail ? (
          <a
            href={`mailto:${resolvedEmail}`}
            className={`font-body text-body-md hover:underline break-all ${textColor}`}
          >
            {resolvedEmail}
          </a>
        ) : (
          <span className={`font-body text-body-md italic ${mutedColor}`}>
            {CONFIG_PENDING}
          </span>
        )}
      </div>

      {showVisitingHours ? (
        <div className="flex items-center gap-2.5">
          <Clock className={`w-[18px] h-[18px] shrink-0 ${iconColor}`} aria-hidden="true" />
          <span className={`font-body text-body-md ${resolvedHours ? textColor : `italic ${mutedColor}`}`}>
            {resolvedHours || CONFIG_PENDING}
          </span>
        </div>
      ) : null}
    </div>
  );
}
