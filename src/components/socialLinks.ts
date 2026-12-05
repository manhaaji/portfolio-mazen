import type { IconType } from 'react-icons';
import { FaInstagram, FaFacebookF, FaTiktok, FaYoutube, FaTelegramPlane, FaWhatsapp } from 'react-icons/fa';
import { SOCIAL } from '../data/site';

/** Every social profile set in the CMS, in one order, for the navbar, hero, about and footer. */
export const SOCIAL_LINKS = (
  [
    { href: SOCIAL.instagram, Icon: FaInstagram, label: 'Instagram' },
    { href: SOCIAL.facebook, Icon: FaFacebookF, label: 'Facebook' },
    { href: SOCIAL.tiktok, Icon: FaTiktok, label: 'TikTok' },
    { href: SOCIAL.youtube, Icon: FaYoutube, label: 'YouTube' },
    { href: SOCIAL.telegram, Icon: FaTelegramPlane, label: 'Telegram' },
    { href: SOCIAL.whatsapp, Icon: FaWhatsapp, label: 'WhatsApp' },
  ] as { href?: string; Icon: IconType; label: string }[]
).filter((s): s is { href: string; Icon: IconType; label: string } => !!s.href);
