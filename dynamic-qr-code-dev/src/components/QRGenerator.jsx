import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Link as LinkIcon,
  RefreshCw,
  Lock,
  ArrowRight,
  Palette,
  Layers,
  Zap,
  Globe,
  Wifi,
  Contact,
  MessageCircle,
  Mail,
  FileText,
  Share2,
  Smartphone,
  ExternalLink,
  Sparkles,
  Copy,
  Check,
  Upload,
  Image as ImageIcon,
  Trash2,
  Sliders,
  ShieldCheck,
  ChevronDown,
  Download,
  AlertTriangle,
} from 'lucide-react';
import { generateRandomSlug, sanitizeUrl, getDedicatedPrefix, getDedicatedRedirectUrl, checkSlugAvailability } from '../lib/qrService';
import {
  SUPPORTED_APP_PLATFORMS,
  detectAppPlatform,
  buildAppOpenerDetails,
} from '../lib/appOpenerService';
import { renderCustomQRCode } from '../lib/renderCustomQR';

const encodeSvgUri = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;

const COLOR_PRESETS = [
  { name: 'Classic Black', hex: '#000000' },
  { name: 'Pure White', hex: '#ffffff' },
];

const BG_PRESETS = [
  { name: 'Pure White', hex: '#ffffff' },
  { name: 'Transparent', hex: '#00000000' },
  { name: 'Classic Black', hex: '#000000' },
];

const SHAPE_PRESETS = [
  {
    id: 'square',
    label: 'Square',
    icon: (
      <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
        <rect x="1" y="1" width="5" height="5" />
        <rect x="8" y="1" width="5" height="5" />
        <rect x="1" y="8" width="5" height="5" />
        <rect x="8" y="8" width="5" height="5" />
      </svg>
    ),
  },
  {
    id: 'dots',
    label: 'Dots',
    icon: (
      <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
        <circle cx="3.5" cy="3.5" r="2.5" />
        <circle cx="10.5" cy="3.5" r="2.5" />
        <circle cx="3.5" cy="10.5" r="2.5" />
        <circle cx="10.5" cy="10.5" r="2.5" />
      </svg>
    ),
  },
  {
    id: 'rounded',
    label: 'Rounded',
    icon: (
      <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
        <rect x="1" y="1" width="5" height="5" rx="1.8" />
        <rect x="8" y="1" width="5" height="5" rx="1.8" />
        <rect x="1" y="8" width="5" height="5" rx="1.8" />
        <rect x="8" y="8" width="5" height="5" rx="1.8" />
      </svg>
    ),
  },
  {
    id: 'classy',
    label: 'Classy',
    icon: (
      <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
        <path d="M1 1 Q6 1 6 6 Q1 6 1 1 Z" />
        <path d="M8 1 Q13 1 13 6 Q8 6 8 1 Z" />
        <path d="M1 8 Q6 8 6 13 Q1 13 1 8 Z" />
        <path d="M8 8 Q13 8 13 13 Q8 13 8 8 Z" />
      </svg>
    ),
  },
  {
    id: 'diamond',
    label: 'Diamond',
    icon: (
      <svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor">
        <polygon points="3.5,0.5 6.5,3.5 3.5,6.5 0.5,3.5" />
        <polygon points="10.5,0.5 13.5,3.5 10.5,6.5 7.5,3.5" />
        <polygon points="3.5,7.5 6.5,10.5 3.5,13.5 0.5,10.5" />
        <polygon points="10.5,7.5 13.5,10.5 10.5,13.5 7.5,10.5" />
      </svg>
    ),
  },
];

const EYE_PRESETS = [
  {
    id: 'square',
    label: 'Square Corners',
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
        <rect x="2" y="2" width="16" height="16" stroke="currentColor" strokeWidth="2.5" />
        <rect x="7" y="7" width="6" height="6" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'rounded',
    label: 'Rounded Corners',
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
        <rect x="2" y="2" width="16" height="16" rx="4.5" stroke="currentColor" strokeWidth="2.5" />
        <rect x="7" y="7" width="6" height="6" rx="2" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'circle',
    label: 'Circle Corners',
    icon: (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="10" cy="10" r="3.5" fill="currentColor" />
      </svg>
    ),
  },
];

const FRAME_PRESETS = [
  {
    id: 'none',
    label: 'No Frame',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="3" width="18" height="18" rx="3" strokeDasharray="3 3" />
        <line x1="4" y1="20" x2="20" y2="4" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'bottom-banner',
    label: 'Bottom Banner',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <rect x="3" y="2" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <rect x="5" y="18" width="14" height="4" rx="1.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'top-banner',
    label: 'Top Banner',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <rect x="5" y="2" width="14" height="4" rx="1.5" fill="currentColor" />
        <rect x="3" y="8" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'border-badge',
    label: 'Border Badge',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <rect x="2" y="2" width="20" height="20" rx="3" stroke="currentColor" strokeWidth="1.8" />
        <rect x="5" y="5" width="14" height="14" rx="1.5" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    id: 'polaroid',
    label: 'Polaroid Card',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <rect x="3" y="2" width="18" height="20" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <rect x="5" y="4" width="14" height="11" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1" />
        <line x1="7" y1="18" x2="17" y2="18" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
];

const SCAN_QUALITY_PRESETS = [
  { id: 'L', number: '7%' },
  { id: 'M', number: '15%' },
  { id: 'Q', number: '25%' },
  { id: 'H', number: '30%' },
];

const PRESET_CENTER_LOGOS = [
  {
    id: 'none',
    name: 'None',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <line x1="5.5" y1="18.5" x2="18.5" y2="5.5" />
      </svg>
    ),
    dataUrl: null,
  },
  {
    id: 'instagram',
    name: 'Instagram',
    icon: (
      <svg width="20" height="20" viewBox="0 0 100 100">
        <defs>
          <radialGradient id="igIcon" cx="30%" cy="107%" r="150%">
            <stop offset="0%" stopColor="#fdf497" />
            <stop offset="5%" stopColor="#fdf497" />
            <stop offset="45%" stopColor="#fd5949" />
            <stop offset="60%" stopColor="#d6249f" />
            <stop offset="90%" stopColor="#285AEB" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" rx="24" fill="url(#igIcon)" />
        <rect x="22" y="22" width="56" height="56" rx="15" fill="none" stroke="#ffffff" strokeWidth="6.5" />
        <circle cx="50" cy="50" r="14" fill="none" stroke="#ffffff" strokeWidth="6.5" />
        <circle cx="67" cy="33" r="3.5" fill="#ffffff" />
      </svg>
    ),
    dataUrl: encodeSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <defs>
          <radialGradient id="ig" cx="30%" cy="107%" r="150%">
            <stop offset="0%" stop-color="#fdf497"/>
            <stop offset="5%" stop-color="#fdf497"/>
            <stop offset="45%" stop-color="#fd5949"/>
            <stop offset="60%" stop-color="#d6249f"/>
            <stop offset="90%" stop-color="#285AEB"/>
          </radialGradient>
        </defs>
        <rect width="100" height="100" rx="24" fill="url(#ig)"/>
        <rect x="22" y="22" width="56" height="56" rx="15" fill="none" stroke="#ffffff" stroke-width="6.5"/>
        <circle cx="50" cy="50" r="14" fill="none" stroke="#ffffff" stroke-width="6.5"/>
        <circle cx="67" cy="33" r="3.5" fill="#ffffff"/>
      </svg>
    `),
  },
  {
    id: 'youtube',
    name: 'YouTube',
    icon: (
      <svg width="20" height="20" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#FF0000" />
        <polygon points="40,32 70,50 40,68" fill="#FFFFFF" />
      </svg>
    ),
    dataUrl: encodeSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#FF0000"/>
        <polygon points="40,32 70,50 40,68" fill="#FFFFFF"/>
      </svg>
    `),
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: (
      <svg width="20" height="20" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#25D366" />
        <path fill="#FFFFFF" d="M50 18C32.3 18 18 32.3 18 50c0 5.6 1.5 11.2 4.3 16.1L18 82l16.3-4.3C39 80.4 44.4 82 50 82c17.7 0 32-14.3 32-32S67.7 18 50 18zm18.6 45.4c-.8 2.2-3.8 4.1-6.3 4.6-1.7.4-4 .7-11.4-2.4-9.5-3.9-15.6-13.6-16.1-14.3-.5-.7-3.9-5.2-3.9-9.9 0-4.7 2.5-7 3.3-8 .9-.9 2-1.2 2.7-1.2.7 0 1.4 0 2 .1.7 0 1.5-.3 2.4 1.8.9 2.2 3.1 7.6 3.4 8.2.3.6.5 1.3.1 2.1-.4.8-.6 1.3-1.2 2-.6.7-1.3 1.5-1.8 2-.6.6-1.2 1.3-.5 2.5 1.7 2.9 3.7 5.2 6.5 7.6 3.6 3.2 6.6 4.2 7.8 4.7 1.2.5 1.9.4 2.6-.4.7-.8 3-3.5 3.8-4.7.8-1.2 1.6-1 2.7-.6 1.1.4 7 3.3 8.2 3.9 1.2.6 2 .9 2.3 1.4.3.6.3 3.3-.5 5.5z" />
      </svg>
    ),
    dataUrl: encodeSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#25D366"/>
        <path fill="#FFFFFF" d="M50 18C32.3 18 18 32.3 18 50c0 5.6 1.5 11.2 4.3 16.1L18 82l16.3-4.3C39 80.4 44.4 82 50 82c17.7 0 32-14.3 32-32S67.7 18 50 18zm18.6 45.4c-.8 2.2-3.8 4.1-6.3 4.6-1.7.4-4 .7-11.4-2.4-9.5-3.9-15.6-13.6-16.1-14.3-.5-.7-3.9-5.2-3.9-9.9 0-4.7 2.5-7 3.3-8 .9-.9 2-1.2 2.7-1.2.7 0 1.4 0 2 .1.7 0 1.5-.3 2.4 1.8.9 2.2 3.1 7.6 3.4 8.2.3.6.5 1.3.1 2.1-.4.8-.6 1.3-1.2 2-.6.7-1.3 1.5-1.8 2-.6.6-1.2 1.3-.5 2.5 1.7 2.9 3.7 5.2 6.5 7.6 3.6 3.2 6.6 4.2 7.8 4.7 1.2.5 1.9.4 2.6-.4.7-.8 3-3.5 3.8-4.7.8-1.2 1.6-1 2.7-.6 1.1.4 7 3.3 8.2 3.9 1.2.6 2 .9 2.3 1.4.3.6.3 3.3-.5 5.5z"/>
      </svg>
    `),
  },
  {
    id: 'twitter',
    name: 'X',
    icon: (
      <svg width="20" height="20" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#000000" />
        <path fill="#FFFFFF" d="M72 24H60.2L48 40.5 35.8 24H24l19.5 26.5L24 76h11.8l13-17.6L62.4 76H74L53.7 48.4 72 24zm-14.2 45.2l-3-4.1-18.7-25.5h6.5l15.4 21 3 4.1 19.8 27h-6.5l-16.5-22.5z" />
      </svg>
    ),
    dataUrl: encodeSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#000000"/>
        <path fill="#FFFFFF" d="M72 24H60.2L48 40.5 35.8 24H24l19.5 26.5L24 76h11.8l13-17.6L62.4 76H74L53.7 48.4 72 24zm-14.2 45.2l-3-4.1-18.7-25.5h6.5l15.4 21 3 4.1 19.8 27h-6.5l-16.5-22.5z"/>
      </svg>
    `),
  },
  {
    id: 'spotify',
    name: 'Spotify',
    icon: (
      <svg width="20" height="20" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#1DB954" />
        <path fill="#FFFFFF" d="M73 42.4c-15.6-9.3-41.3-10.1-56.3-5.6-2.4.7-4.9-.7-5.6-3.1-.7-2.4.7-4.9 3.1-5.6 17.3-5.2 45.7-4.3 63.6 6.4 2.2 1.3 2.9 4.1 1.6 6.3-1.3 2.2-4.1 2.9-6.4 1.6zm.5 13.5c-1.1 1.8-3.4 2.4-5.2 1.3-13-8-32.9-10.3-48.3-5.6-2 .6-4.2-.5-4.8-2.5-.6-2 .5-4.2 2.5-4.8 17.6-5.4 39.5-2.8 54.5 6.4 1.8 1.1 2.4 3.4 1.3 5.2zm-1.8 13.8c-.9 1.5-2.8 1.9-4.3 1-11.4-7-25.7-8.5-42.6-4.7-1.7.4-3.4-.6-3.8-2.3-.4-1.7.6-3.4 2.3-3.8 18.5-4.2 34.3-2.4 47.4 5.5 1.5.9 1.9 2.8 1 4.3z" />
      </svg>
    ),
    dataUrl: encodeSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="22" fill="#1DB954"/>
        <path fill="#FFFFFF" d="M73 42.4c-15.6-9.3-41.3-10.1-56.3-5.6-2.4.7-4.9-.7-5.6-3.1-.7-2.4.7-4.9 3.1-5.6 17.3-5.2 45.7-4.3 63.6 6.4 2.2 1.3 2.9 4.1 1.6 6.3-1.3 2.2-4.1 2.9-6.4 1.6zm.5 13.5c-1.1 1.8-3.4 2.4-5.2 1.3-13-8-32.9-10.3-48.3-5.6-2 .6-4.2-.5-4.8-2.5-.6-2 .5-4.2 2.5-4.8 17.6-5.4 39.5-2.8 54.5 6.4 1.8 1.1 2.4 3.4 1.3 5.2zm-1.8 13.8c-.9 1.5-2.8 1.9-4.3 1-11.4-7-25.7-8.5-42.6-4.7-1.7.4-3.4-.6-3.8-2.3-.4-1.7.6-3.4 2.3-3.8 18.5-4.2 34.3-2.4 47.4 5.5 1.5.9 1.9 2.8 1 4.3z"/>
      </svg>
    `),
  },
];

const APP_OPENER_ICONS = {
  youtube: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  ),
  instagram: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
    </svg>
  ),
  spotify: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.495 17.311c-.216.353-.675.466-1.028.25-2.819-1.723-6.368-2.112-10.548-1.159-.404.092-.806-.164-.898-.568-.093-.404.164-.806.568-.898 4.577-1.045 8.514-.604 11.656 1.347.353.216.466.675.25 1.028zm1.467-3.26c-.272.443-.853.585-1.296.313-3.227-1.983-8.146-2.557-11.963-1.398-.499.152-1.027-.134-1.179-.633-.151-.499.134-1.028.633-1.179 4.364-1.325 9.789-.691 13.492 1.589.443.272.585.853.313 1.296zm.126-3.41c-3.869-2.298-10.25-2.51-13.93-1.393-.593.18-1.222-.164-1.402-.757-.18-.593.164-1.222.757-1.402 4.237-1.286 11.285-1.042 15.748 1.608.533.316.708 1.006.392 1.539-.316.533-1.006.708-1.539.392z"/>
    </svg>
  ),
  telegram: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.458c.538-.196 1.006.128.832.939z"/>
    </svg>
  ),
  twitter: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
    </svg>
  ),
  linkedin: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/>
    </svg>
  ),
  whatsapp: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m4.52 11.64c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.03-1.25-.75-.67-1.26-1.5-1.41-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.12-.22-.19-.47-.31z"/>
    </svg>
  ),
  snapchat: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.001 2.5c-3.8 0-6.079 2.871-6.079 5.736 0 1.322.497 2.951 1.298 3.751.137.138.193.359.11.551-.193.442-.69 1.022-1.243 1.244-.359.138-.414.414-.193.663.359.414 1.243.69 2.127.497.221-.055.442.055.58.221.387.497.967.967 1.823 1.189.221.055.387.221.414.442.083.553.359.995 1.162.995.802 0 1.078-.442 1.161-.995.028-.221.194-.387.415-.442.856-.222 1.436-.692 1.823-1.189.138-.166.359-.276.58-.221.884.193 1.768-.083 2.127-.497.221-.249.166-.525-.193-.663-.553-.222-1.05-.802-1.243-1.244-.083-.192-.027-.413.11-.551.801-.8 1.298-2.429 1.298-3.751 0-2.865-2.279-5.736-6.078-5.736z"/>
    </svg>
  ),
  generic: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z"/>
    </svg>
  ),
};

const FRAME_COLOR_PRESETS = [
  { name: 'Green', hex: '#22C55E' },
  { name: 'Black', hex: '#000000' },
  { name: 'Dark Slate', hex: '#0f172a' },
  { name: 'Navy', hex: '#1e3a8a' },
  { name: 'Burgundy', hex: '#881337' },
];

const CONTENT_TYPES = [
  { id: 'url', label: 'URL', icon: LinkIcon },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'social', label: 'Social', icon: Share2 },
  { id: 'vcard', label: 'Contact', icon: Contact },
];

const STATIC_ALLOWED_TYPES = ['url', 'whatsapp', 'email', 'social', 'vcard'];
const STATIC_CONTENT_TYPES = CONTENT_TYPES.filter((t) => STATIC_ALLOWED_TYPES.includes(t.id));

export default function QRGenerator({
  onGenerate,
  user,
  onRequireAuth,
  baseUrl,
  isGenerating,
  activeQrType,
  onSelectQrType,
  selectedContentType,
  onSelectContentType,
  onLivePreviewUpdate,
  isDynamicLocked = false,
  isInModal = false,
}) {
  const [internalQrType, setInternalQrType] = useState('static');
  const qrType = activeQrType !== undefined ? activeQrType : internalQrType;
  const setQrType = (newType) => {
    setInternalQrType(newType);
    if (onSelectQrType) {
      onSelectQrType(newType);
    }
  };

  const [contentType, setContentType] = useState('url');

  const displayedContentTypes = qrType === 'static' ? STATIC_CONTENT_TYPES : CONTENT_TYPES;

  // Sync external selectedContentType if provided
  useEffect(() => {
    if (selectedContentType && selectedContentType !== contentType) {
      if (qrType === 'static' && !STATIC_ALLOWED_TYPES.includes(selectedContentType)) {
        setContentType('url');
      } else {
        setContentType(selectedContentType);
      }
    }
  }, [selectedContentType, qrType, contentType]);

  // Ensure selected content type is permitted in current list
  useEffect(() => {
    if (!CONTENT_TYPES.some((t) => t.id === contentType)) {
      handleContentTypeChange('url');
    }
  }, [qrType, contentType]);

  const handleContentTypeChange = (typeId) => {
    setContentType(typeId);
    if (onSelectContentType && selectedContentType !== typeId) {
      onSelectContentType(typeId);
    }
  };

  // General Fields
  const [title, setTitle] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [slug, setSlug] = useState('');
  const [slugCheckStatus, setSlugCheckStatus] = useState('idle'); // 'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  const [slugCheckMsg, setSlugCheckMsg] = useState('');
  const [slugSuggestions, setSlugSuggestions] = useState([]);
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [shapeStyle, setShapeStyle] = useState('square');
  const [eyeBorderStyle, setEyeBorderStyle] = useState('square');
  const [eyeCenterStyle, setEyeCenterStyle] = useState('square');
  const [frameStyle, setFrameStyle] = useState('none');
  const [frameText, setFrameText] = useState('SCAN ME');
  const [frameColor, setFrameColor] = useState('#22C55E');
  const [eccLevel, setEccLevel] = useState('M');
  const [allowAnalytics, setAllowAnalytics] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [logoType, setLogoType] = useState('none');
  const [customLogoUrl, setCustomLogoUrl] = useState(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Mobile live QR preview state
  const [mobilePreviewVisible, setMobilePreviewVisible] = useState(true);
  const [dynamicGenerated, setDynamicGenerated] = useState(false);
  const [mobileExportSize, setMobileExportSize] = useState(1024);
  const [mobileCopied, setMobileCopied] = useState(false);
  const mobileCanvasRef = useRef(null);

  // In Dynamic QR mode, only show preview after user clicks Create Dynamic QR
  useEffect(() => {
    if (qrType === 'dynamic') {
      setDynamicGenerated(false);
    }
  }, [qrType, targetUrl, slug]);

  const slugCacheRef = useRef({});

  // Real-time Instagram-style slug availability check with proper 450ms debouncing and race-condition cancellation
  useEffect(() => {
    const clean = slug.toLowerCase().trim().replace(/[^a-z0-9-_]/g, '');
    if (!clean) {
      setSlugCheckStatus('idle');
      setSlugCheckMsg('');
      setSlugSuggestions([]);
      return;
    }

    if (clean.length < 2) {
      setSlugCheckStatus('idle');
      setSlugCheckMsg('');
      setSlugSuggestions([]);
      return;
    }

    // Instant cache hit to avoid redundant network hits
    if (slugCacheRef.current[clean]) {
      const cached = slugCacheRef.current[clean];
      setSlugCheckStatus(cached.status);
      setSlugCheckMsg(cached.message || '');
      setSlugSuggestions(cached.suggestions || []);
      return;
    }

    let isCurrent = true;

    // Debounce: wait 450ms after user stops typing before showing spinner and querying server
    const timer = setTimeout(async () => {
      if (!isCurrent) return;
      setSlugCheckStatus('checking');
      setSlugCheckMsg('Checking availability...');

      try {
        const res = await checkSlugAvailability(clean);
        if (!isCurrent) return;
        slugCacheRef.current[clean] = res;
        setSlugCheckStatus(res.status);
        setSlugCheckMsg(res.message || '');
        setSlugSuggestions(res.suggestions || []);
      } catch (e) {
        if (!isCurrent) return;
        setSlugCheckStatus('idle');
      }
    }, 450);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [slug]);

  const handleMobileCopyLink = () => {
    const { payload } = getLivePayload();
    if (payload) {
      navigator.clipboard.writeText(payload);
      setMobileCopied(true);
      setTimeout(() => setMobileCopied(false), 2000);
    }
  };

  const handleMobileDownloadSVG = async () => {
    try {
      const { payload, defaultTitle } = getLivePayload();
      if (!payload) return;
      const svgString = await QRCode.toString(payload, {
        type: 'svg',
        margin: 2,
        color: {
          dark: fgColor || '#000000',
          light: bgColor === '#00000000' ? '#00000000' : bgColor || '#ffffff',
        },
        errorCorrectionLevel: eccLevel || 'H',
      });
      const blob = new Blob([svgString], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const fileLabel = (title.trim() || defaultTitle || 'qr').toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      a.download = `qrwalla-${fileLabel}-vector.svg`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Mobile SVG export error:', err);
    }
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Logo file must be smaller than 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      setCustomLogoUrl(loadEvt.target.result);
      setLogoType('custom');
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
  };

  const [openAccordion, setOpenAccordion] = useState(null);
  const toggleAccordion = (name) => setOpenAccordion((prev) => (prev === name ? null : name));

  const handleRemoveLogo = () => {
    setCustomLogoUrl(null);
    setLogoType('none');
  };

  // Wi-Fi Specific Fields
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiEncryption, setWifiEncryption] = useState('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);

  // vCard Specific Fields
  const [vcardFirst, setVcardFirst] = useState('');
  const [vcardLast, setVcardLast] = useState('');
  const [vcardTitle, setVcardTitle] = useState('');
  const [vcardPhone, setVcardPhone] = useState('');
  const [vcardEmail, setVcardEmail] = useState('');
  const [vcardOrg, setVcardOrg] = useState('');
  const [vcardUrl, setVcardUrl] = useState('');

  // WhatsApp Specific Fields
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('');

  // Email Specific Fields
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  // Plain Text Specific Field
  const [plainText, setPlainText] = useState('');

  // Social Specific Fields
  const [socialPlatform, setSocialPlatform] = useState('instagram');
  const [socialHandle, setSocialHandle] = useState('');

  // App Opener Specific Fields (OpeninApp Alternative)
  const [appOpenerPlatform, setAppOpenerPlatform] = useState('youtube');
  const [appOpenerUrl, setAppOpenerUrl] = useState('');
  const [appOpenerDirectMode, setAppOpenerDirectMode] = useState(true);
  const [appOpenerSubMode, setAppOpenerSubMode] = useState('static'); // 'static' | 'dynamic'
  const [copiedOpenerLink, setCopiedOpenerLink] = useState(false);

  const handleAppOpenerUrlChange = (val) => {
    setAppOpenerUrl(val);
    if (val && val.length > 5) {
      const detected = detectAppPlatform(val);
      if (detected && detected !== 'generic') {
        setAppOpenerPlatform(detected);
      }
    }
  };

  // Live computed short URL for App Opener
  const liveOpenerLink = qrType === 'appopener'
    ? (appOpenerSubMode === 'dynamic'
      ? `${baseUrl}/r/yt/${slug}`
      : `${baseUrl}/open?url=${encodeURIComponent(appOpenerUrl || 'https://youtube.com')}&app=${appOpenerPlatform}&direct=1`)
    : '';

  const handleRegenerateSlug = () => {
    setSlug(generateRandomSlug());
  };

  const compilePayload = () => {
    if (qrType === 'appopener' || contentType === 'appopener') {
      const rawTarget = appOpenerUrl || targetUrl;
      const clean = sanitizeUrl(rawTarget);
      if (!clean || clean === 'https://') {
        return { error: 'Please enter a valid link (YouTube, Instagram, Spotify, etc.) to open in app.' };
      }
      const details = buildAppOpenerDetails(clean, appOpenerPlatform);
      const isDynamic = qrType === 'dynamic' || (qrType === 'appopener' && appOpenerSubMode === 'dynamic');

      // For static QR/link, encode smart open bridge so links open natively
      const bridgeUrl = `${baseUrl}/open?url=${encodeURIComponent(details.targetUrl)}&app=${details.platformId}&direct=${appOpenerDirectMode ? '1' : '0'}`;

      return {
        payload: isDynamic ? details.targetUrl : bridgeUrl,
        isWebUrl: true,
        defaultTitle: `${details.platform?.name || 'App'} Opener`,
        appDetails: details,
        isDynamicMode: isDynamic,
      };
    }

    switch (contentType) {
      case 'url': {
        const clean = sanitizeUrl(targetUrl);
        return {
          payload: clean,
          isWebUrl: clean.startsWith('http://') || clean.startsWith('https://'),
          defaultTitle: 'Website QR Code',
        };
      }
      case 'wifi': {
        if (!wifiSsid.trim()) {
          return { error: 'Please enter a Wi-Fi network name (SSID).' };
        }
        const enc = wifiEncryption === 'nopass' ? 'nopass' : wifiEncryption;
        const pass = wifiEncryption === 'nopass' ? '' : wifiPassword;
        const payload = `WIFI:T:${enc};S:${wifiSsid};P:${pass};H:${wifiHidden ? 'true' : 'false'};;`;
        return {
          payload,
          isWebUrl: false,
          defaultTitle: `Wi-Fi: ${wifiSsid}`,
        };
      }
      case 'vcard': {
        if (!vcardFirst.trim() && !vcardLast.trim()) {
          return { error: 'Please enter a contact name for the vCard.' };
        }
        const fullName = `${vcardFirst.trim()} ${vcardLast.trim()}`.trim();
        const lines = [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `N:${vcardLast.trim()};${vcardFirst.trim()};;;`,
          `FN:${fullName}`,
        ];
        if (vcardTitle.trim()) lines.push(`TITLE:${vcardTitle.trim()}`);
        if (vcardOrg.trim()) lines.push(`ORG:${vcardOrg.trim()}`);
        if (vcardPhone.trim()) lines.push(`TEL;TYPE=CELL:${vcardPhone.trim()}`);
        if (vcardEmail.trim()) lines.push(`EMAIL;TYPE=INTERNET:${vcardEmail.trim()}`);
        if (vcardUrl.trim()) lines.push(`URL:${sanitizeUrl(vcardUrl.trim())}`);
        lines.push('END:VCARD');
        return {
          payload: lines.join('\n'),
          isWebUrl: false,
          defaultTitle: `Contact: ${fullName}`,
        };
      }
      case 'whatsapp': {
        const cleanPhone = waPhone.replace(/[^0-9]/g, '');
        if (!cleanPhone) {
          return { error: 'Please enter a valid WhatsApp phone number with country code.' };
        }
        let waUrl = `https://wa.me/${cleanPhone}`;
        if (waMessage.trim()) {
          waUrl += `?text=${encodeURIComponent(waMessage.trim())}`;
        }
        return {
          payload: waUrl,
          isWebUrl: true,
          defaultTitle: `WhatsApp: +${cleanPhone}`,
        };
      }
      case 'email': {
        if (!emailTo.trim() || !emailTo.includes('@')) {
          return { error: 'Please enter a valid recipient email address.' };
        }
        const params = [];
        if (emailSubject.trim()) params.push(`subject=${encodeURIComponent(emailSubject.trim())}`);
        if (emailBody.trim()) params.push(`body=${encodeURIComponent(emailBody.trim())}`);
        const mailto = `mailto:${emailTo.trim()}${params.length ? `?${params.join('&')}` : ''}`;
        return {
          payload: mailto,
          isWebUrl: false,
          defaultTitle: `Email: ${emailTo.trim()}`,
        };
      }
      case 'text': {
        if (!plainText.trim()) {
          return { error: 'Please enter the text content.' };
        }
        return {
          payload: plainText.trim(),
          isWebUrl: false,
          defaultTitle: 'Text Note QR',
        };
      }
      case 'social': {
        const handle = socialHandle.trim().replace(/^@/, '');
        if (!handle) {
          return { error: 'Please enter your username or profile link.' };
        }
        let socUrl = '';
        if (handle.startsWith('http://') || handle.startsWith('https://')) {
          socUrl = handle;
        } else {
          switch (socialPlatform) {
            case 'instagram':
              socUrl = `https://instagram.com/${handle}`;
              break;
            case 'x':
              socUrl = `https://x.com/${handle}`;
              break;
            case 'youtube':
              socUrl = `https://youtube.com/@${handle}`;
              break;
            case 'linkedin':
              socUrl = `https://linkedin.com/in/${handle}`;
              break;
            case 'tiktok':
              socUrl = `https://tiktok.com/@${handle}`;
              break;
            default:
              socUrl = `https://${handle}`;
          }
        }
        return {
          payload: socUrl,
          isWebUrl: true,
          defaultTitle: `${socialPlatform.toUpperCase()}: @${handle}`,
        };
      }
      case 'appopener': {
        const rawTarget = appOpenerUrl || targetUrl;
        const clean = sanitizeUrl(rawTarget);
        if (!clean || clean === 'https://') {
          return { error: 'Please enter a valid link (YouTube, Instagram, Spotify, etc.) to open in app.' };
        }
        const details = buildAppOpenerDetails(clean, appOpenerPlatform);
        const isDynamic = qrType === 'dynamic' || (qrType === 'appopener' && appOpenerSubMode === 'dynamic');

        // For static QR code, encode smart open bridge so any camera scanner triggers native app launch!
        const bridgeUrl = `${baseUrl}/open?url=${encodeURIComponent(details.targetUrl)}&app=${details.platformId}&direct=${appOpenerDirectMode ? '1' : '0'}`;

        return {
          payload: isDynamic ? details.targetUrl : bridgeUrl,
          isWebUrl: true,
          defaultTitle: `${details.platform.name} App Opener`,
          appDetails: details,
          isDynamicMode: isDynamic,
        };
      }
      default:
        return {
          payload: targetUrl,
          isWebUrl: true,
          defaultTitle: 'QR Code',
        };
    }
  };

  // Live payload computation for real-time immediate canvas preview
  const getLivePayload = () => {
    const isAppOpener = qrType === 'appopener' || contentType === 'appopener';
    const isDynamic = qrType === 'dynamic' || (isAppOpener && appOpenerSubMode === 'dynamic');
    const effectiveSlug = slug?.trim() || 'preview';

    let rawTarget = '';
    let defaultTitle = 'QR Code';

    if (isAppOpener) {
      const clean = sanitizeUrl(appOpenerUrl || targetUrl);
      if (!clean || clean === 'https://') {
        rawTarget = 'https://youtube.com';
        defaultTitle = 'Smart App Opener';
      } else {
        const details = buildAppOpenerDetails(clean, appOpenerPlatform);
        const bridgeUrl = `${baseUrl}/open?url=${encodeURIComponent(details.targetUrl)}&app=${details.platformId}&direct=${appOpenerDirectMode ? '1' : '0'}`;
        rawTarget = isDynamic ? details.targetUrl : bridgeUrl;
        defaultTitle = `${details.platform?.name || 'App'} Opener`;
      }
    } else {
      switch (contentType) {
        case 'url': {
          const clean = sanitizeUrl(targetUrl);
          rawTarget = (!clean || clean === 'https://') ? 'https://qrwalla.in' : clean;
          defaultTitle = 'Website QR Code';
          break;
        }
        case 'whatsapp': {
          const cleanPhone = waPhone.replace(/[^0-9]/g, '');
          if (!cleanPhone) {
            rawTarget = 'https://wa.me';
            defaultTitle = 'WhatsApp QR Code';
          } else {
            let waUrl = `https://wa.me/${cleanPhone}`;
            if (waMessage.trim()) {
              waUrl += `?text=${encodeURIComponent(waMessage.trim())}`;
            }
            rawTarget = waUrl;
            defaultTitle = `WhatsApp: +${cleanPhone}`;
          }
          break;
        }
        case 'email': {
          if (!emailTo.trim()) {
            rawTarget = 'mailto:contact@qrwalla.in';
            defaultTitle = 'Email QR Code';
          } else {
            const params = [];
            if (emailSubject.trim()) params.push(`subject=${encodeURIComponent(emailSubject.trim())}`);
            if (emailBody.trim()) params.push(`body=${encodeURIComponent(emailBody.trim())}`);
            rawTarget = `mailto:${emailTo.trim()}${params.length ? `?${params.join('&')}` : ''}`;
            defaultTitle = `Email: ${emailTo.trim()}`;
          }
          break;
        }
        case 'text': {
          rawTarget = plainText.trim() || 'QRWALLA Free QR Code';
          defaultTitle = 'Text Note QR';
          break;
        }
        case 'social': {
          const handle = socialHandle.trim().replace(/^@/, '');
          if (!handle) {
            rawTarget = 'https://instagram.com/qrwalla';
            defaultTitle = 'Social Profile QR';
          } else {
            let socUrl = '';
            if (handle.startsWith('http://') || handle.startsWith('https://')) {
              socUrl = handle;
            } else {
              switch (socialPlatform) {
                case 'instagram': socUrl = `https://instagram.com/${handle}`; break;
                case 'x': socUrl = `https://x.com/${handle}`; break;
                case 'youtube': socUrl = `https://youtube.com/@${handle}`; break;
                case 'linkedin': socUrl = `https://linkedin.com/in/${handle}`; break;
                case 'tiktok': socUrl = `https://tiktok.com/@${handle}`; break;
                default: socUrl = `https://${handle}`;
              }
            }
            rawTarget = socUrl;
            defaultTitle = `${socialPlatform.toUpperCase()}: @${handle}`;
          }
          break;
        }
        case 'wifi': {
          const enc = wifiEncryption === 'nopass' ? 'nopass' : wifiEncryption;
          const pass = wifiEncryption === 'nopass' ? '' : wifiPassword;
          rawTarget = `WIFI:T:${enc};S:${wifiSsid || 'Network'};P:${pass};H:${wifiHidden ? 'true' : 'false'};;`;
          defaultTitle = wifiSsid ? `Wi-Fi: ${wifiSsid}` : 'Wi-Fi Network';
          break;
        }
        case 'vcard': {
          const fullName = `${vcardFirst.trim()} ${vcardLast.trim()}`.trim() || 'Contact';
          const lines = [
            'BEGIN:VCARD',
            'VERSION:3.0',
            `N:${vcardLast.trim()};${vcardFirst.trim()};;;`,
            `FN:${fullName}`,
          ];
          if (vcardTitle.trim()) lines.push(`TITLE:${vcardTitle.trim()}`);
          if (vcardOrg.trim()) lines.push(`ORG:${vcardOrg.trim()}`);
          if (vcardPhone.trim()) lines.push(`TEL;TYPE=CELL:${vcardPhone.trim()}`);
          if (vcardEmail.trim()) lines.push(`EMAIL;TYPE=INTERNET:${vcardEmail.trim()}`);
          if (vcardUrl.trim()) lines.push(`URL:${sanitizeUrl(vcardUrl.trim())}`);
          lines.push('END:VCARD');
          rawTarget = lines.join('\n');
          defaultTitle = `Contact: ${fullName}`;
          break;
        }
        default: {
          rawTarget = targetUrl || 'https://qrwalla.in';
          defaultTitle = 'QR Code';
          break;
        }
      }
    }

    const dynamicDedicatedUrl = isAppOpener
      ? `${baseUrl}/r/yt/${effectiveSlug}`
      : getDedicatedRedirectUrl(contentType, effectiveSlug, baseUrl);

    return {
      payload: isDynamic ? dynamicDedicatedUrl : rawTarget,
      rawTarget,
      dynamicDedicatedUrl,
      defaultTitle,
      isDynamic,
    };
  };

  const livePreviewUpdateRef = useRef(onLivePreviewUpdate);
  useEffect(() => {
    livePreviewUpdateRef.current = onLivePreviewUpdate;
  });

  // Broadcast live state immediately on any user input or styling change
  useEffect(() => {
    if (!livePreviewUpdateRef.current) return;
    const { payload, rawTarget, defaultTitle, isDynamic } = getLivePayload();
    livePreviewUpdateRef.current({
      title: title.trim() || defaultTitle,
      target_url: isDynamic ? rawTarget : payload,
      slug: isDynamic ? (slug?.trim() || 'preview') : null,
      content_type: qrType === 'appopener' ? 'appopener' : contentType,
      qr_type: qrType,
      fg_color: fgColor,
      bg_color: bgColor,
      shape_style: shapeStyle,
      eye_border_style: eyeBorderStyle,
      eye_center_style: eyeCenterStyle,
      frame_style: frameStyle,
      frame_text: frameText,
      frame_color: frameColor,
      logo_type: logoType,
      custom_logo_url: customLogoUrl,
      ecc_level: eccLevel,
    });
  }, [
    targetUrl,
    contentType,
    qrType,
    slug,
    title,
    waPhone,
    waMessage,
    emailTo,
    emailSubject,
    emailBody,
    plainText,
    socialPlatform,
    socialHandle,
    appOpenerUrl,
    appOpenerPlatform,
    appOpenerDirectMode,
    appOpenerSubMode,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    wifiHidden,
    vcardFirst,
    vcardLast,
    vcardTitle,
    vcardPhone,
    vcardEmail,
    vcardOrg,
    vcardUrl,
    shapeStyle,
    eyeBorderStyle,
    eyeCenterStyle,
    frameStyle,
    frameText,
    frameColor,
    fgColor,
    bgColor,
    logoType,
    customLogoUrl,
    eccLevel,
    isInModal,
  ]);

  // Live render onto canvas preview
  useEffect(() => {
    if (!mobileCanvasRef.current) return;
    if (!isInModal && !mobilePreviewVisible) return;
    const { payload } = getLivePayload();
    if (!payload) return;

    renderCustomQRCode(mobileCanvasRef.current, payload, {
      width: 240,
      fgColor: fgColor || '#000000',
      bgColor: bgColor === '#00000000' ? '#ffffff' : bgColor || '#ffffff',
      eccLevel: eccLevel || 'H',
      shapeStyle: shapeStyle || 'square',
      eyeBorderStyle: eyeBorderStyle || 'square',
      eyeBorderColor: fgColor || '#000000',
      eyeCenterStyle: eyeCenterStyle || 'square',
      eyeCenterColor: fgColor || '#000000',
      frameStyle: frameStyle || 'none',
      frameText: frameText || 'SCAN ME',
      frameColor: frameColor || '#22C55E',
      logoType: logoType || (customLogoUrl ? 'custom' : 'none'),
      customLogoUrl: customLogoUrl || null,
    });
  }, [
    mobilePreviewVisible,
    contentType,
    qrType,
    slug,
    targetUrl,
    waPhone,
    waMessage,
    emailTo,
    emailSubject,
    emailBody,
    plainText,
    socialHandle,
    socialPlatform,
    appOpenerUrl,
    appOpenerPlatform,
    appOpenerSubMode,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    wifiHidden,
    vcardFirst,
    vcardLast,
    vcardTitle,
    vcardPhone,
    vcardEmail,
    vcardOrg,
    vcardUrl,
    shapeStyle,
    eyeBorderStyle,
    eyeCenterStyle,
    frameStyle,
    frameText,
    frameColor,
    fgColor,
    bgColor,
    logoType,
    customLogoUrl,
    eccLevel,
    isInModal,
  ]);

  // Direct high-res PNG download for instant static QR creation
  const handleDirectDownloadPNG = async (size = 1024) => {
    const { payload, defaultTitle } = getLivePayload();
    const effectiveTitle = title.trim() || defaultTitle;
    try {
      const highResCanvas = document.createElement('canvas');
      await renderCustomQRCode(highResCanvas, payload, {
        width: size,
        fgColor: fgColor || '#000000',
        bgColor: bgColor === '#00000000' ? '#00000000' : bgColor || '#ffffff',
        eccLevel: eccLevel || 'H',
        shapeStyle: shapeStyle || 'square',
        eyeBorderStyle: eyeBorderStyle || 'square',
        eyeBorderColor: fgColor || '#000000',
        eyeCenterStyle: eyeCenterStyle || 'square',
        eyeCenterColor: fgColor || '#000000',
        frameStyle: frameStyle || 'none',
        frameText: frameText || 'SCAN ME',
        frameColor: frameColor || '#16A34A',
        logoType: logoType || 'none',
        customLogoUrl: customLogoUrl || null,
      });

      const url = highResCanvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      const fileLabel = effectiveTitle.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      a.download = `qrwalla-${fileLabel}-${size}px.png`;
      a.click();
    } catch (err) {
      console.error('PNG download error:', err);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const isAppOpener = qrType === 'appopener' || contentType === 'appopener';
    const effectiveQrType = isAppOpener
      ? (appOpenerSubMode === 'dynamic' || qrType === 'dynamic' ? 'dynamic' : 'static')
      : qrType;

    const compiled = compilePayload();
    if (compiled.error) {
      setErrorMsg(compiled.error);
      return;
    }

    // Reveal mobile preview right under input area
    setMobilePreviewVisible(true);
    setTimeout(() => {
      const el = document.getElementById('mobile-generated-preview');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 60);

    // Static Mode: completely free, instant, zero DB storage, direct download!
    if (effectiveQrType === 'static' && !isAppOpener) {
      onGenerate({
        title: title.trim() || compiled.defaultTitle,
        targetUrl: compiled.payload,
        slug: null,
        qrType: 'static',
        contentType,
        metaData: {
          whatsapp: { phone: waPhone, message: waMessage },
          email: { to: emailTo, subject: emailSubject, body: emailBody },
          text: { text: plainText },
          social: { platform: socialPlatform, handle: socialHandle },
        },
        fgColor,
        bgColor,
        eccLevel,
        shapeStyle,
        eyeBorderStyle,
        eyeCenterStyle,
        frameStyle,
        frameText,
        frameColor,
        logoType,
        customLogoUrl,
      });
      handleDirectDownloadPNG(mobileExportSize || 1024);
      return;
    }

    // Dynamic Mode: check authentication if guest
    if (effectiveQrType === 'dynamic' && !user) {
      if (onRequireAuth) onRequireAuth();
      return;
    }

    const cleanSlug = slug?.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    if (effectiveQrType === 'dynamic' && cleanSlug && slugCheckStatus === 'taken') {
      setErrorMsg(`"${cleanSlug}" is already taken. Please select an available slug or click a suggestion.`);
      return;
    }

    if (effectiveQrType === 'dynamic') {
      setDynamicGenerated(true);
    }

    const effectiveSlug = effectiveQrType === 'dynamic'
      ? (cleanSlug || generateRandomSlug(6))
      : null;

    if (isAppOpener && liveOpenerLink) {
      navigator.clipboard.writeText(liveOpenerLink);
      setCopiedOpenerLink(true);
      setTimeout(() => setCopiedOpenerLink(false), 2500);
    }

    onGenerate({
      title: title.trim() || compiled.defaultTitle,
      targetUrl: compiled.payload,
      slug: effectiveSlug,
      qrType: effectiveQrType,
      contentType: isAppOpener ? 'appopener' : contentType,
      metaData: {
        wifi: { ssid: wifiSsid, password: wifiPassword, encryption: wifiEncryption, hidden: wifiHidden },
        vcard: { first: vcardFirst, last: vcardLast, title: vcardTitle, phone: vcardPhone, email: vcardEmail, org: vcardOrg, url: vcardUrl },
        whatsapp: { phone: waPhone, message: waMessage },
        email: { to: emailTo, subject: emailSubject, body: emailBody },
        text: { text: plainText },
        social: { platform: socialPlatform, handle: socialHandle },
        appOpener: {
          platform: appOpenerPlatform,
          directMode: appOpenerDirectMode,
          url: appOpenerUrl || targetUrl,
        },
        isAppOpener: isAppOpener,
        appPlatform: isAppOpener ? appOpenerPlatform : null,
      },
      fgColor,
      bgColor,
      eccLevel,
      allowAnalytics,
      shapeStyle,
      eyeBorderStyle,
      eyeCenterStyle,
      frameStyle,
      frameText,
      frameColor,
      logoType,
      customLogoUrl,
    });
  };

  const renderPreviewBox = (isModalPane = false) => {
    if (qrType === 'appopener') {
      const currentPlatform = SUPPORTED_APP_PLATFORMS.find((p) => p.id === appOpenerPlatform) || { name: 'App Opener', color: '#EF4444' };
      const effectiveOpenerLink = liveOpenerLink || `${baseUrl}/open?url=${encodeURIComponent(appOpenerUrl || 'https://youtube.com')}&app=${appOpenerPlatform}&direct=1`;

      return (
        <div
          id={isModalPane ? 'modal-floating-qr-preview' : 'mobile-generated-preview'}
          className={`mobile-qr-preview-card ${isModalPane ? 'modal-qr-preview-card modal-floating-qr-card' : ''}`}
          style={{
            padding: isModalPane ? '18px 14px' : '14px 12px',
            marginBottom: isModalPane ? '0' : '14px',
            borderRadius: '12px',
            backgroundColor: '#16161A',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          {/* Header Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              marginBottom: '12px',
              paddingBottom: '8px',
              borderBottom: '1px solid #27272A',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '10.5px',
                fontWeight: 700,
                color: '#EF4444',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                padding: '2px 8px',
                borderRadius: '999px',
                border: '1px solid rgba(239, 68, 68, 0.25)',
              }}
            >
              <ExternalLink size={11} strokeWidth={2.8} />
              <span>Smart App Opener Link</span>
            </div>
            <span style={{ fontSize: '9.5px', color: '#A1A1AA', textTransform: 'uppercase', fontWeight: 600 }}>
              {currentPlatform.name}
            </span>
          </div>

          {/* Visual Link Icon Card */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px 14px',
              borderRadius: '10px',
              backgroundColor: '#0D0D10',
              border: '1px solid #27272A',
              marginBottom: '12px',
              width: '100%',
              boxSizing: 'border-box',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '8px',
              }}
            >
              <ExternalLink size={22} color="#EF4444" />
            </div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#FAFAFA' }}>
              Direct {currentPlatform.name} Link
            </div>
            <div style={{ fontSize: '10.5px', color: '#71717A', marginTop: '3px', lineHeight: 1.4 }}>
              Bypasses internal browser • 1-tap open in app
            </div>
          </div>

          {/* Generated Link Display Box */}
          <div
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '8px',
              backgroundColor: '#111114',
              border: '1px solid #27272A',
              marginBottom: '12px',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ fontSize: '9.5px', color: '#71717A', textTransform: 'uppercase', fontWeight: 600, marginBottom: '4px' }}>
              Copy & Share Link
            </div>
            <div
              style={{
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                color: '#38BDF8',
                wordBreak: 'break-all',
                lineHeight: 1.4,
              }}
            >
              {effectiveOpenerLink}
            </div>
          </div>

          {/* Big Copy Link Button */}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(effectiveOpenerLink);
              setCopiedOpenerLink(true);
              setTimeout(() => setCopiedOpenerLink(false), 2200);
            }}
            className="btn-primary"
            style={{
              width: '100%',
              minHeight: '40px',
              padding: '9px 14px',
              fontSize: '12.5px',
              fontWeight: 700,
              borderRadius: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              marginBottom: '8px',
              backgroundColor: copiedOpenerLink ? '#22C55E' : '#dc2626',
              boxShadow: '0 4px 14px rgba(220, 38, 38, 0.35)',
              cursor: 'pointer',
            }}
          >
            {copiedOpenerLink ? <Check size={14} strokeWidth={2.6} /> : <Copy size={14} />}
            <span>{copiedOpenerLink ? 'Link Copied!' : 'Copy Opener Link'}</span>
          </button>

          {/* Test Link Button */}
          <a
            href={effectiveOpenerLink}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
            style={{
              width: '100%',
              minHeight: '32px',
              padding: '6px 12px',
              fontSize: '11px',
              borderRadius: '7px',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              boxSizing: 'border-box',
            }}
          >
            <ExternalLink size={12} />
            <span>Test Link in Browser ↗</span>
          </a>
        </div>
      );
    }

    return (
    <div
      id={isModalPane ? 'modal-floating-qr-preview' : 'mobile-generated-preview'}
      className={`mobile-qr-preview-card ${isModalPane ? 'modal-qr-preview-card modal-floating-qr-card' : ''}`}
      style={{
        padding: isModalPane ? '14px 12px' : '12px 10px',
        marginBottom: isModalPane ? '0' : '14px',
        borderRadius: '12px',
        backgroundColor: '#16161A',
        border: '1px solid rgba(34, 197, 94, 0.35)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Header Badge */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          marginBottom: '10px',
          paddingBottom: '8px',
          borderBottom: '1px solid #27272A',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '10px',
            fontWeight: 700,
            color: 'var(--accent-primary, #22C55E)',
            backgroundColor: 'rgba(34, 197, 94, 0.12)',
            padding: '2px 8px',
            borderRadius: '999px',
            border: '1px solid rgba(34, 197, 94, 0.25)',
          }}
        >
          <Check size={11} strokeWidth={2.8} />
          <span>Live QR Preview</span>
        </div>
        <span style={{ fontSize: '9.5px', color: '#71717A', textTransform: 'uppercase', fontWeight: 600 }}>
          {qrType}
        </span>
      </div>

      {/* QR Code Canvas */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '10px',
          borderRadius: '10px',
          backgroundColor: '#0A0A0C',
          border: '1px solid #27272A',
          marginBottom: '10px',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            padding: '8px',
            borderRadius: '8px',
            backgroundColor: bgColor === '#00000000' ? '#ffffff' : bgColor,
            border: '1px solid #222226',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            maxWidth: '100%',
          }}
        >
          <canvas
            ref={mobileCanvasRef}
            style={{ display: 'block', maxWidth: isModalPane ? '175px' : '160px', width: '100%', height: 'auto' }}
          />
        </div>
      </div>

      {/* Live Link & Copy Option */}
      {getLivePayload().payload && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            padding: '5px 8px',
            borderRadius: '6px',
            backgroundColor: '#121215',
            border: '1px solid #27272A',
            marginBottom: '10px',
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, flex: 1 }}>
            <LinkIcon size={12} color="var(--accent-primary, #22C55E)" style={{ flexShrink: 0 }} />
            <span
              style={{
                fontSize: '10px',
                fontFamily: 'var(--font-mono)',
                color: '#FAFAFA',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {getLivePayload().payload}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={handleMobileCopyLink}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                padding: '3px 7px',
                borderRadius: '4px',
                border: '1px solid #27272A',
                backgroundColor: mobileCopied ? 'rgba(34, 197, 94, 0.15)' : '#1C1C21',
                color: mobileCopied ? '#22C55E' : '#E4E4E7',
                fontSize: '9.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="Copy destination link"
            >
              {mobileCopied ? <Check size={11} strokeWidth={2.5} /> : <Copy size={11} />}
              <span>{mobileCopied ? 'Copied' : 'Copy'}</span>
            </button>
            {getLivePayload().payload.startsWith('http') && (
              <a
                href={getLivePayload().payload}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '22px',
                  height: '22px',
                  borderRadius: '4px',
                  border: '1px solid #27272A',
                  backgroundColor: '#1C1C21',
                  color: '#A1A1AA',
                  textDecoration: 'none',
                }}
                title="Test destination link"
              >
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Download Buttons: PNG and Vector SVG */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', width: '100%' }}>
        <button
          type="button"
          onClick={() => handleDirectDownloadPNG(1024)}
          className="btn-primary"
          style={{ width: '100%', minHeight: '32px', padding: '5px 8px', fontSize: '11px', borderRadius: '7px' }}
        >
          <Download size={12} />
          <span>PNG</span>
        </button>

        <button
          type="button"
          onClick={handleMobileDownloadSVG}
          className="btn-secondary"
          style={{ width: '100%', minHeight: '32px', padding: '5px 8px', fontSize: '11px', borderRadius: '7px' }}
        >
          <Download size={12} />
          <span>Vector SVG</span>
        </button>
      </div>
    </div>
    );
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {/* Type Switcher Bar at the TOP (Above the form card) */}
      <div style={{ marginBottom: '14px', flexShrink: 0 }}>
        <div className="tabs-container" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '5px' }}>
          <button
            type="button"
            className={`tab-btn ${qrType === 'static' ? 'active' : ''}`}
            onClick={() => {
              setQrType('static');
              if (contentType === 'appopener' || !STATIC_ALLOWED_TYPES.includes(contentType)) {
                handleContentTypeChange('url');
              }
              setErrorMsg('');
            }}
          >
            <Layers size={13} />
            <span>Static QR</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${qrType === 'dynamic' ? 'active' : ''}`}
            onClick={() => {
              if (!user && onRequireAuth) {
                onRequireAuth();
              }
              setQrType('dynamic');
              if (contentType === 'appopener') {
                handleContentTypeChange('url');
              }
              setErrorMsg('');
            }}
          >
            <Zap size={13} />
            <span>Dynamic QR</span>
          </button>

          <button
            type="button"
            className={`tab-btn ${qrType === 'appopener' ? 'active' : ''}`}
            onClick={() => {
              setQrType('appopener');
              handleContentTypeChange('appopener');
              setErrorMsg('');
            }}
          >
            <ExternalLink size={13} />
            <span>App Opener</span>
          </button>
        </div>
      </div>

      <div className={isInModal ? "modal-split-layout" : "generator-workspace"}>
        <div className={isInModal ? "modal-form-scroll-pane custom-modal-scroll" : ""}>
          <div className="surface-card" style={isInModal ? { padding: '14px 16px', background: '#121215', border: '1px solid #27272A', borderRadius: '14px', marginBottom: 0 } : {}}>
            {!isInModal && (qrType === 'dynamic' ? dynamicGenerated : mobilePreviewVisible) && renderPreviewBox(false)}

            {/* Content Type Selector Bar (Hidden in App Opener mode) */}
        {qrType !== 'appopener' && (
          <div style={{ marginBottom: '10px' }}>
            <label className="input-label" style={{ marginBottom: '4px', fontSize: '9.5px' }}>
              Content Type
            </label>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              overflowX: 'auto',
              scrollbarWidth: 'none',
              padding: '2px 0',
            }}>
              {displayedContentTypes.map((t) => {
                const Icon = t.icon;
                const isSelected = contentType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleContentTypeChange(t.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      padding: isSelected ? '6px 12px' : '6px 8px',
                      borderRadius: '8px',
                      border: isSelected ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid transparent',
                      backgroundColor: isSelected ? '#262626' : 'transparent',
                      color: isSelected ? '#ffffff' : '#86efac',
                      cursor: 'pointer',
                      flexShrink: 0,
                      minWidth: '46px',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Icon
                      size={17}
                      strokeWidth={isSelected ? 2.3 : 1.9}
                      color={isSelected ? '#ffffff' : '#86efac'}
                    />
                    <span style={{
                      fontSize: '9.5px',
                      fontWeight: isSelected ? 700 : 500,
                      color: isSelected ? '#ffffff' : '#86efac',
                      letterSpacing: '-0.01em',
                      whiteSpace: 'nowrap',
                    }}>
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Standard QR Code Controls (Hidden in App Opener Mode) */}
          {qrType !== 'appopener' && (
            <>
              {/* QR Title - Only displayed for Dynamic QR (not in static) */}
              {qrType === 'dynamic' && (
                <div style={{ marginBottom: '8px' }}>
                  <label className="input-label" style={{ fontSize: '9.5px', marginBottom: '3px' }}>Title / Label</label>
                  <input
                    type="text"
                    className="text-input"
                    placeholder="e.g. Summer Promo, Guest Wi-Fi, My Contact"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
              )}

              {/* DYNAMIC FORM FIELDS BASED ON CONTENT TYPE */}

              {/* 1. Website URL */}
              {contentType === 'url' && (
                <div style={{ marginBottom: '10px' }}>
                  <label className="input-label" style={{ fontSize: '10px', marginBottom: '4px' }}>
                    Destination URL <span style={{ color: 'var(--blue-primary)' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="text-input has-icon-left"
                      placeholder="https://example.com"
                      value={targetUrl}
                      onChange={(e) => {
                        setTargetUrl(e.target.value);
                        setErrorMsg('');
                      }}
                      style={{ paddingLeft: '38px' }}
                    />
                    <div style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                      pointerEvents: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <LinkIcon size={15} />
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Wi-Fi Network */}
              {contentType === 'wifi' && (
                <div style={{
                  marginBottom: '16px',
                  padding: '14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ marginBottom: '10px' }}>
                    <label className="input-label">Network Name (SSID) *</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="e.g. Office_Guest_5G"
                      value={wifiSsid}
                      onChange={(e) => setWifiSsid(e.target.value)}
                    />
                  </div>

                  <div style={{ marginBottom: '10px' }}>
                    <label className="input-label">Network Password</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="Wi-Fi Password"
                      value={wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      disabled={wifiEncryption === 'nopass'}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', alignItems: 'center' }}>
                    <div>
                      <label className="input-label">Security Protocol</label>
                      <select
                        className="text-input"
                        value={wifiEncryption}
                        onChange={(e) => setWifiEncryption(e.target.value)}
                        style={{ fontSize: '12px', padding: '8px 10px' }}
                      >
                        <option value="WPA">WPA / WPA2 / WPA3</option>
                        <option value="WEP">WEP</option>
                        <option value="nopass">Open (No Password)</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '16px' }}>
                      <input
                        type="checkbox"
                        id="wifi-hidden"
                        checked={wifiHidden}
                        onChange={(e) => setWifiHidden(e.target.checked)}
                        style={{ accentColor: 'var(--blue-primary)', cursor: 'pointer' }}
                      />
                      <label htmlFor="wifi-hidden" style={{ fontSize: '12px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                        Hidden Network
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. vCard Contact */}
              {contentType === 'vcard' && (
                <div style={{
                  marginBottom: '16px',
                  padding: '14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                    <div>
                      <label className="input-label">First Name *</label>
                      <input
                        type="text"
                        className="text-input"
                        placeholder="Jane"
                        value={vcardFirst}
                        onChange={(e) => setVcardFirst(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="input-label">Last Name</label>
                      <input
                        type="text"
                        className="text-input"
                        placeholder="Doe"
                        value={vcardLast}
                        onChange={(e) => setVcardLast(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                    <div>
                      <label className="input-label">Phone Number</label>
                      <input
                        type="tel"
                        className="text-input"
                        placeholder="+1 (555) 000-0000"
                        value={vcardPhone}
                        onChange={(e) => setVcardPhone(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="input-label">Email</label>
                      <input
                        type="email"
                        className="text-input"
                        placeholder="jane@company.com"
                        value={vcardEmail}
                        onChange={(e) => setVcardEmail(e.target.value)}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                    <div>
                      <label className="input-label">Job Title / Role</label>
                      <input
                        type="text"
                        className="text-input"
                        placeholder="CEO & Founder"
                        value={vcardTitle}
                        onChange={(e) => setVcardTitle(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="input-label">Organization / Company</label>
                      <input
                        type="text"
                        className="text-input"
                        placeholder="Acme Corp"
                        value={vcardOrg}
                        onChange={(e) => setVcardOrg(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="input-label">Website / Portfolio</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="https://acme.com"
                      value={vcardUrl}
                      onChange={(e) => setVcardUrl(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* 4. WhatsApp */}
              {contentType === 'whatsapp' && (
                <div style={{
                  marginBottom: '16px',
                  padding: '14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ marginBottom: '10px' }}>
                    <label className="input-label">Phone Number (with Country Code) *</label>
                    <input
                      type="tel"
                      className="text-input"
                      placeholder="+14155552671"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="input-label">Pre-filled Message (Optional)</label>
                    <textarea
                      className="text-input"
                      rows={2}
                      placeholder="Hi! I scanned your QR code and would like to learn more."
                      value={waMessage}
                      onChange={(e) => setWaMessage(e.target.value)}
                      style={{ resize: 'vertical' }}
                    />
                  </div>
                </div>
              )}

              {/* 5. Email */}
              {contentType === 'email' && (
                <div style={{
                  marginBottom: '16px',
                  padding: '14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ marginBottom: '10px' }}>
                    <label className="input-label">Recipient Email *</label>
                    <input
                      type="email"
                      className="text-input"
                      placeholder="contact@brand.com"
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                    />
                  </div>

                  <div style={{ marginBottom: '10px' }}>
                    <label className="input-label">Subject</label>
                    <input
                      type="text"
                      className="text-input"
                      placeholder="Inquiry from QR Code"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="input-label">Message Body</label>
                    <textarea
                      className="text-input"
                      rows={2}
                      placeholder="Hello, I'd like to get in touch regarding..."
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      style={{ resize: 'vertical' }}
                    />
                  </div>
                </div>
              )}

              {/* 6. Plain Text */}
              {contentType === 'text' && (
                <div style={{ marginBottom: '16px' }}>
                  <label className="input-label">Plain Text Content *</label>
                  <textarea
                    className="text-input"
                    rows={3}
                    placeholder="Enter any text, discount code, serial key, or instructions..."
                    value={plainText}
                    onChange={(e) => setPlainText(e.target.value)}
                    style={{ resize: 'vertical' }}
                  />
                </div>
              )}

              {/* 7. Social */}
              {contentType === 'social' && (
                <div style={{
                  marginBottom: '16px',
                  padding: '14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                    <div>
                      <label className="input-label">Platform</label>
                      <select
                        className="text-input"
                        value={socialPlatform}
                        onChange={(e) => setSocialPlatform(e.target.value)}
                        style={{ fontSize: '12px', padding: '8px 10px' }}
                      >
                        <option value="instagram">Instagram</option>
                        <option value="x">X / Twitter</option>
                        <option value="youtube">YouTube</option>
                        <option value="linkedin">LinkedIn</option>
                        <option value="tiktok">TikTok</option>
                      </select>
                    </div>
                    <div>
                      <label className="input-label">Username / Handle *</label>
                      <input
                        type="text"
                        className="text-input"
                        placeholder="@yourname"
                        value={socialHandle}
                        onChange={(e) => setSocialHandle(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* 8. App Opener (Bypass in-app browser & copy link directly) */}
          {qrType === 'appopener' && (
            <div style={{
              marginBottom: '16px',
              padding: '16px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
            }}>
              {/* Header with clean name: App Opener */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
                paddingBottom: '8px',
                borderBottom: '1px solid var(--border-color)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ExternalLink size={15} color="var(--accent-primary)" />
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    App Opener
                  </span>
                </div>
                <span style={{
                  fontSize: '10px',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  backgroundColor: 'var(--bg-subtle)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  border: '1px solid var(--border-color)',
                }}>
                  Direct Link Bypass
                </span>
              </div>

              {/* Platform Selector Grid */}
              <label className="input-label" style={{ fontSize: '10px', marginBottom: '6px' }}>
                Select Target App
              </label>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(72px, 1fr))',
                gap: '6px',
                marginBottom: '12px',
              }}>
                {SUPPORTED_APP_PLATFORMS.map((plat) => {
                  const isPlatActive = appOpenerPlatform === plat.id;
                  const PlatIcon = APP_OPENER_ICONS[plat.id] || APP_OPENER_ICONS.generic;
                  return (
                    <button
                      key={plat.id}
                      type="button"
                      onClick={() => setAppOpenerPlatform(plat.id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        padding: '8px 4px',
                        minHeight: '70px',
                        borderRadius: '9px',
                        border: isPlatActive ? `1.5px solid ${plat.color}` : '1px solid #27272A',
                        backgroundColor: isPlatActive ? `${plat.color}15` : '#131316',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        boxShadow: isPlatActive ? `0 2px 10px ${plat.color}25` : 'none',
                        boxSizing: 'border-box',
                      }}
                    >
                      <div
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '7px',
                          backgroundColor: isPlatActive ? plat.color : 'rgba(255, 255, 255, 0.05)',
                          color: isPlatActive ? (plat.id === 'snapchat' ? '#000000' : '#ffffff') : plat.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {PlatIcon}
                      </div>
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: isPlatActive ? 700 : 500,
                          color: isPlatActive ? '#FAFAFA' : '#A1A1AA',
                          textAlign: 'center',
                          lineHeight: 1.15,
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={plat.name}
                      >
                        {plat.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Mode Selector: Instant Free vs Tracked */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '3px',
                padding: '2px',
                backgroundColor: 'var(--bg-subtle)',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                marginBottom: '10px',
              }}>
                <button
                  type="button"
                  onClick={() => setAppOpenerSubMode('static')}
                  style={{
                    padding: '5px 3px',
                    fontSize: '9px',
                    fontWeight: appOpenerSubMode === 'static' ? 700 : 500,
                    borderRadius: '5px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: appOpenerSubMode === 'static' ? 'var(--accent-primary)' : 'transparent',
                    color: appOpenerSubMode === 'static' ? '#000000' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '3px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Zap size={11} />
                  <span>Instant Bypass (Free)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onRequireAuth();
                    } else {
                      setAppOpenerSubMode('dynamic');
                    }
                  }}
                  style={{
                    padding: '5px 3px',
                    fontSize: '9px',
                    fontWeight: appOpenerSubMode === 'dynamic' ? 700 : 500,
                    borderRadius: '5px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: appOpenerSubMode === 'dynamic' ? 'var(--accent-primary)' : 'transparent',
                    color: appOpenerSubMode === 'dynamic' ? '#000000' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '3px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Share2 size={11} />
                  <span>
                    {`Tracked Analytics ${user ? '' : '(Sign In)'}`}
                  </span>
                </button>
              </div>

              {/* Target App URL Input */}
              <div style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                  <label className="input-label" style={{ fontSize: '9.5px', margin: 0 }}>
                    {SUPPORTED_APP_PLATFORMS.find((p) => p.id === appOpenerPlatform)?.name || 'App'} Destination Link *
                  </label>
                  {appOpenerUrl && (
                    <button
                      type="button"
                      onClick={() => setAppOpenerUrl('')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        fontSize: '9px',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type="url"
                    className="text-input"
                    placeholder={
                      SUPPORTED_APP_PLATFORMS.find((p) => p.id === appOpenerPlatform)?.samplePlaceholder ||
                      'Paste your YouTube or Instagram link here...'
                    }
                    value={appOpenerUrl}
                    onChange={(e) => handleAppOpenerUrlChange(e.target.value)}
                    style={{
                      width: '100%',
                      fontSize: '11px',
                      paddingRight: appOpenerUrl ? '28px' : '10px',
                    }}
                  />
                  {appOpenerUrl && (
                    <div style={{ position: 'absolute', right: '8px', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center' }}>
                      <Check size={13} strokeWidth={2.5} />
                    </div>
                  )}
                </div>
              </div>

              {/* Tracked Slug & Analytics inside App Opener if dynamic */}
              {appOpenerSubMode === 'dynamic' && (
                <div style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  marginBottom: '10px',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="input-label" style={{ margin: 0, fontSize: '10px' }}>Custom Short Link Slug</label>
                    <button
                      type="button"
                      onClick={handleRegenerateSlug}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-primary)',
                        fontSize: '10px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: 0,
                        fontWeight: 600,
                      }}
                    >
                      <RefreshCw size={10} />
                      <span>Random</span>
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', alignItems: 'stretch', marginBottom: '6px' }}>
                    <div style={{
                      padding: '6px 10px',
                      borderRadius: '6px',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-muted)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '11px',
                      display: 'flex',
                      alignItems: 'center',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}>
                      <span className="slug-base-url">{baseUrl}</span>/r/yt/
                    </div>

                    <div style={{ position: 'relative', flex: 1, minWidth: '0' }}>
                      <input
                        type="text"
                        className="text-input"
                        placeholder="custom-name (optional)"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ''))}
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: slugCheckStatus === 'available' ? 'var(--accent-primary)' : slugCheckStatus === 'taken' ? 'var(--error)' : 'var(--text-primary)',
                          fontWeight: 600,
                          fontSize: '11px',
                          width: '100%',
                          minHeight: '36px',
                          paddingRight: '30px',
                        }}
                      />
                      <div style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        display: 'flex',
                        alignItems: 'center',
                        pointerEvents: 'none',
                      }}>
                        {slugCheckStatus === 'checking' && (
                          <RefreshCw size={12} className="spin" color="var(--text-muted)" />
                        )}
                        {slugCheckStatus === 'available' && (
                          <Check size={13} color="var(--accent-primary)" strokeWidth={2.5} />
                        )}
                        {slugCheckStatus === 'taken' && (
                          <AlertTriangle size={13} color="var(--error)" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Instagram-style live feedback & suggestions */}
                  {slugCheckStatus === 'available' && (
                    <div style={{ fontSize: '10.5px', color: 'var(--accent-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
                      <Check size={11} strokeWidth={2.5} />
                      <span>{slugCheckMsg || `"${slug}" is available!`}</span>
                    </div>
                  )}

                  {slugCheckStatus === 'taken' && (
                    <div style={{ marginBottom: '8px' }}>
                      <div style={{ fontSize: '10.5px', color: 'var(--error)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500, marginBottom: '4px' }}>
                        <AlertTriangle size={11} />
                        <span>{slugCheckMsg || `"${slug}" is already taken.`}</span>
                      </div>
                      {slugSuggestions.length > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>Try available:</span>
                          {slugSuggestions.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => setSlug(sug)}
                              style={{
                                padding: '2px 7px',
                                borderRadius: '10px',
                                backgroundColor: 'rgba(34, 197, 94, 0.1)',
                                border: '1px solid rgba(34, 197, 94, 0.35)',
                                color: 'var(--accent-primary)',
                                fontSize: '10px',
                                fontFamily: 'var(--font-mono)',
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              +{sug}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {!slug && (
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      ⚡ Leave blank for auto 6-character random link.
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                      Track visitor clicks and analytics
                    </span>
                    <input
                      type="checkbox"
                      checked={allowAnalytics}
                      onChange={(e) => setAllowAnalytics(e.target.checked)}
                      style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer', width: '15px', height: '15px' }}
                    />
                  </div>
                </div>
              )}

              {/* SMART BYPASS LINK RESULT CARD */}
              {!appOpenerUrl ? (
                <div style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px dashed var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: 'var(--text-muted)',
                  fontSize: '11px',
                  marginBottom: '10px',
                }}>
                  <Sparkles size={14} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
                  <span style={{ lineHeight: 1.4 }}>Paste link above to generate 1-tap app opener link.</span>
                </div>
              ) : (
                <div style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid rgba(34, 197, 94, 0.35)',
                  boxShadow: '0 2px 12px rgba(0, 0, 0, 0.25)',
                  marginBottom: '10px',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '10.5px', fontWeight: 600, color: 'var(--accent-primary)' }}>
                      <Check size={12} strokeWidth={2.6} />
                      <span>Smart Bypass Link Generated</span>
                    </div>
                    <span style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>
                      Opens native app directly
                    </span>
                  </div>

                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    padding: '5px 8px 5px 10px',
                  }}>
                    <div style={{
                      flex: 1,
                      fontSize: '11px',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                      title={liveOpenerLink}
                    >
                      {liveOpenerLink}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(liveOpenerLink);
                        setCopiedOpenerLink(true);
                        setTimeout(() => setCopiedOpenerLink(false), 2200);
                      }}
                      className="btn-primary"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        fontSize: '10px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        minHeight: '26px',
                      }}
                    >
                      {copiedOpenerLink ? <Check size={11} strokeWidth={2.5} /> : <Copy size={11} />}
                      <span>{copiedOpenerLink ? 'Copied!' : 'Copy'}</span>
                    </button>

                    <a
                      href={liveOpenerLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Test link in browser"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '26px',
                        height: '26px',
                        borderRadius: '5px',
                        backgroundColor: 'var(--bg-subtle)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-secondary)',
                        textDecoration: 'none',
                      }}
                    >
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dynamic Slug & Analytics Option (For Regular Dynamic QR Codes) */}
          {qrType === 'dynamic' && (
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="input-label" style={{ margin: 0 }}>Short Link Slug</label>
                <button
                  type="button"
                  onClick={handleRegenerateSlug}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--blue-primary)',
                    fontSize: '11px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <RefreshCw size={11} />
                  <span>Random</span>
                </button>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'stretch' }}>
                <div style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-muted)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  display: 'flex',
                  alignItems: 'center',
                  whiteSpace: 'nowrap',
                  maxWidth: '100%',
                }}>
                  <span className="slug-base-url">{baseUrl}</span>/r/{getDedicatedPrefix(contentType)}/
                </div>

                <div style={{ position: 'relative', flex: 1, minWidth: '130px' }}>
                  <input
                    type="text"
                    className="text-input"
                    placeholder="custom-link (optional)"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ''))}
                    style={{
                      fontFamily: 'var(--font-mono)',
                      color: slugCheckStatus === 'available' ? 'var(--accent-primary)' : slugCheckStatus === 'taken' ? 'var(--error)' : 'var(--text-primary)',
                      fontWeight: 600,
                      width: '100%',
                      paddingRight: '32px',
                    }}
                  />
                  <div style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    display: 'flex',
                    alignItems: 'center',
                    pointerEvents: 'none',
                  }}>
                    {slugCheckStatus === 'checking' && (
                      <RefreshCw size={13} className="spin" color="var(--text-muted)" />
                    )}
                    {slugCheckStatus === 'available' && (
                      <Check size={14} color="var(--accent-primary)" strokeWidth={2.5} />
                    )}
                    {slugCheckStatus === 'taken' && (
                      <AlertTriangle size={14} color="var(--error)" />
                    )}
                  </div>
                </div>
              </div>

              {/* Instagram-style live availability feedback & suggestion pills */}
              {slugCheckStatus === 'checking' && (
                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span>Checking availability...</span>
                </div>
              )}

              {slugCheckStatus === 'available' && (
                <div style={{ fontSize: '11px', color: 'var(--accent-primary)', marginTop: '5px', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 500 }}>
                  <Check size={12} strokeWidth={2.5} />
                  <span>{slugCheckMsg || `"${slug}" is available!`}</span>
                </div>
              )}

              {slugCheckStatus === 'taken' && (
                <div style={{ marginTop: '6px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--error)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500, marginBottom: '5px' }}>
                    <AlertTriangle size={12} />
                    <span>{slugCheckMsg || `"${slug}" is already taken.`}</span>
                  </div>
                  {slugSuggestions.length > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>Available suggestions:</span>
                      {slugSuggestions.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => setSlug(sug)}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '12px',
                            backgroundColor: 'rgba(34, 197, 94, 0.1)',
                            border: '1px solid rgba(34, 197, 94, 0.35)',
                            color: 'var(--accent-primary)',
                            fontSize: '10.5px',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '2px',
                          }}
                        >
                          +{sug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!slug && (
                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '5px' }}>
                  ⚡ Leave blank to auto-generate a random 6-character short link, or type your custom name above.
                </div>
              )}

              {/* Allow Analytics Toggle */}
              <div style={{
                marginTop: '12px',
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--blue-subtle)',
                border: '1px solid var(--blue-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--blue-primary)' }}>
                  Track Visitor Analytics
                </span>
                <input
                  type="checkbox"
                  checked={allowAnalytics}
                  onChange={(e) => setAllowAnalytics(e.target.checked)}
                  style={{
                    width: '16px',
                    height: '16px',
                    accentColor: 'var(--blue-primary)',
                    cursor: 'pointer',
                  }}
                />
              </div>
            </div>
          )}



          {/* Collapsible Design Accordions (QR Styling) */}
          {qrType !== 'appopener' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 2px',
                marginTop: '6px',
                marginBottom: '2px',
              }}>
                <label className="input-label" style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: 'var(--text-secondary)',
                  margin: 0,
                }}>
                  QR Styling
                </label>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  Optional design & branding
                </span>
              </div>

              {/* 1. Colors Accordion */}
              <div style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}>
                <button
                  type="button"
                  onClick={() => toggleAccordion('colors')}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Palette size={13} color="var(--accent-primary)" />
                    <span>Colors</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: fgColor, border: '1px solid var(--border-color)' }} />
                      <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                        {fgColor.toLowerCase() === '#000000' && (bgColor === '#00000000' || bgColor.toLowerCase() === '#ffffff')
                          ? 'Classic Black'
                          : 'Custom Color'}
                      </span>
                    </div>
                    <ChevronDown size={13} style={{
                      transform: openAccordion === 'colors' ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      color: 'var(--text-muted)',
                    }} />
                  </div>
                </button>

                {openAccordion === 'colors' && (
                  <div style={{
                    padding: '10px 10px 12px 10px',
                    borderTop: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                  }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      {/* Pattern Color */}
                      <div>
                        <label className="input-label" style={{ fontSize: '9.5px', marginBottom: '5px' }}>
                          QR Code Color
                        </label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => setFgColor('#000000')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: fgColor.toLowerCase() === '#000000' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: fgColor.toLowerCase() === '#000000' ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                              color: fgColor.toLowerCase() === '#000000' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              fontSize: '10px',
                              fontWeight: fgColor.toLowerCase() === '#000000' ? 600 : 400,
                            }}
                          >
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#000000', border: '1px solid #444' }} />
                            <span>Black</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setFgColor('#ffffff')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: fgColor.toLowerCase() === '#ffffff' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: fgColor.toLowerCase() === '#ffffff' ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                              color: fgColor.toLowerCase() === '#ffffff' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              fontSize: '10px',
                              fontWeight: fgColor.toLowerCase() === '#ffffff' ? 600 : 400,
                            }}
                          >
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ffffff', border: '1px solid #ccc' }} />
                            <span>White</span>
                          </button>

                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: fgColor.toLowerCase() !== '#000000' && fgColor.toLowerCase() !== '#ffffff' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: fgColor.toLowerCase() !== '#000000' && fgColor.toLowerCase() !== '#ffffff' ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                              color: fgColor.toLowerCase() !== '#000000' && fgColor.toLowerCase() !== '#ffffff' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              fontSize: '10px',
                              fontWeight: fgColor.toLowerCase() !== '#000000' && fgColor.toLowerCase() !== '#ffffff' ? 600 : 400,
                              position: 'relative',
                            }}
                          >
                            <span style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundColor: fgColor,
                              backgroundImage: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)',
                              border: '1px solid var(--border-color)',
                            }} />
                            <span>Custom Color</span>
                            <input
                              type="color"
                              value={fgColor}
                              onChange={(e) => setFgColor(e.target.value)}
                              style={{
                                position: 'absolute',
                                opacity: 0,
                                inset: 0,
                                cursor: 'pointer',
                                width: '100%',
                                height: '100%',
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      {/* Background Color */}
                      <div>
                        <label className="input-label" style={{ fontSize: '9.5px', marginBottom: '5px' }}>
                          Background Color
                        </label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => setBgColor('#ffffff')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: bgColor.toLowerCase() === '#ffffff' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: bgColor.toLowerCase() === '#ffffff' ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                              color: bgColor.toLowerCase() === '#ffffff' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              fontSize: '10px',
                              fontWeight: bgColor.toLowerCase() === '#ffffff' ? 600 : 400,
                            }}
                          >
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ffffff', border: '1px solid #ccc' }} />
                            <span>White</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setBgColor('#00000000')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: bgColor === '#00000000' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: bgColor === '#00000000' ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                              color: bgColor === '#00000000' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              fontSize: '10px',
                              fontWeight: bgColor === '#00000000' ? 600 : 400,
                            }}
                          >
                            <span style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundImage: 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                              backgroundSize: '4px 4px',
                              border: '1px solid #999',
                            }} />
                            <span>Transparent</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setBgColor('#000000')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: bgColor.toLowerCase() === '#000000' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: bgColor.toLowerCase() === '#000000' ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                              color: bgColor.toLowerCase() === '#000000' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              fontSize: '10px',
                              fontWeight: bgColor.toLowerCase() === '#000000' ? 600 : 400,
                            }}
                          >
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#000000', border: '1px solid #444' }} />
                            <span>Black</span>
                          </button>

                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '5px 8px',
                              borderRadius: '5px',
                              border: bgColor !== '#00000000' && bgColor.toLowerCase() !== '#ffffff' && bgColor.toLowerCase() !== '#000000' ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: bgColor !== '#00000000' && bgColor.toLowerCase() !== '#ffffff' && bgColor.toLowerCase() !== '#000000' ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                              color: bgColor !== '#00000000' && bgColor.toLowerCase() !== '#ffffff' && bgColor.toLowerCase() !== '#000000' ? 'var(--text-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              fontSize: '10px',
                              fontWeight: bgColor !== '#00000000' && bgColor.toLowerCase() !== '#ffffff' && bgColor.toLowerCase() !== '#000000' ? 600 : 400,
                              position: 'relative',
                            }}
                          >
                            <span style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              backgroundColor: bgColor === '#00000000' ? '#ffffff' : bgColor,
                              backgroundImage: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)',
                              border: '1px solid var(--border-color)',
                            }} />
                            <span>Custom BG</span>
                            <input
                              type="color"
                              value={bgColor === '#00000000' ? '#ffffff' : bgColor}
                              onChange={(e) => setBgColor(e.target.value)}
                              style={{
                                position: 'absolute',
                                opacity: 0,
                                inset: 0,
                                cursor: 'pointer',
                                width: '100%',
                                height: '100%',
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Shapes & Corners Accordion */}
              <div style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}>
                <button
                  type="button"
                  onClick={() => toggleAccordion('shapes')}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Layers size={13} color="var(--accent-primary)" />
                    <span>Pattern & Corners</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                      {shapeStyle === 'square' && eyeBorderStyle === 'square'
                        ? 'Classic Square'
                        : `${SHAPE_PRESETS.find(s => s.id === shapeStyle)?.label || 'Square'} · ${eyeBorderStyle === 'circle' ? 'Circle' : eyeBorderStyle === 'rounded' ? 'Rounded' : 'Square'} Corners`}
                    </span>
                    <ChevronDown size={13} style={{
                      transform: openAccordion === 'shapes' ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      color: 'var(--text-muted)',
                    }} />
                  </div>
                </button>

                {openAccordion === 'shapes' && (
                  <div style={{
                    padding: '10px 10px 12px 10px',
                    borderTop: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                  }}>
                    {/* Module Shape */}
                    <div style={{ marginBottom: '12px' }}>
                      <label className="input-label" style={{ fontSize: '10px', marginBottom: '6px' }}>
                        Body Dots Pattern
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
                        {SHAPE_PRESETS.map((sh) => {
                          const active = shapeStyle === sh.id;
                          return (
                            <button
                              key={sh.id}
                              type="button"
                              onClick={() => setShapeStyle(sh.id)}
                              title={sh.label}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '9px 4px',
                                borderRadius: '6px',
                                border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                                backgroundColor: active ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
                                color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              {sh.icon}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Corner Style */}
                    <div>
                      <label className="input-label" style={{ fontSize: '10px', marginBottom: '6px' }}>
                        Corner Style
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                        {EYE_PRESETS.map((eye) => {
                          const active = eyeBorderStyle === eye.id;
                          return (
                            <button
                              key={eye.id}
                              type="button"
                              onClick={() => {
                                setEyeBorderStyle(eye.id);
                                setEyeCenterStyle(eye.id);
                              }}
                              title={eye.label}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '9px 4px',
                                borderRadius: '6px',
                                border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                                backgroundColor: active ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
                                color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              {eye.icon}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Frame & Text Accordion */}
              <div style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}>
                <button
                  type="button"
                  onClick={() => toggleAccordion('frame')}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={13} color="var(--accent-primary)" />
                    <span>Frame & Text</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '10px', color: frameStyle !== 'none' ? 'var(--accent-primary)' : 'var(--text-muted)' }}>
                      {frameStyle === 'none' ? 'No Frame' : FRAME_PRESETS.find(f => f.id === frameStyle)?.label || 'Frame Added'}
                    </span>
                    <ChevronDown size={13} style={{
                      transform: openAccordion === 'frame' ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      color: 'var(--text-muted)',
                    }} />
                  </div>
                </button>

                {openAccordion === 'frame' && (
                  <div style={{
                    padding: '10px 10px 12px 10px',
                    borderTop: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                  }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', marginBottom: frameStyle !== 'none' ? '12px' : 0 }}>
                      {FRAME_PRESETS.map((fr) => {
                        const active = frameStyle === fr.id;
                        return (
                          <button
                            key={fr.id}
                            type="button"
                            onClick={() => setFrameStyle(fr.id)}
                            title={fr.label}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '8px 4px',
                              borderRadius: '6px',
                              border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: active ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
                              color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {fr.icon}
                          </button>
                        );
                      })}
                    </div>

                    {frameStyle !== 'none' && (
                      <div style={{
                        padding: '10px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--bg-subtle)',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px', alignItems: 'center' }}>
                          <div>
                            <label className="input-label" style={{ fontSize: '9px', marginBottom: '3px' }}>
                              Text on Frame
                            </label>
                            <input
                              type="text"
                              value={frameText}
                              onChange={(e) => setFrameText(e.target.value.toUpperCase())}
                              placeholder="SCAN ME"
                              maxLength={20}
                              style={{
                                width: '100%',
                                padding: '6px 8px',
                                borderRadius: '4px',
                                border: '1px solid var(--border-color)',
                                fontSize: '11px',
                                fontWeight: 700,
                                backgroundColor: 'var(--bg-main)',
                                fontFamily: 'var(--font-mono)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </div>

                          <div>
                            <label className="input-label" style={{ fontSize: '9px', marginBottom: '3px' }}>
                              Frame Color
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              {FRAME_COLOR_PRESETS.map((fc) => {
                                const active = frameColor.toLowerCase() === fc.hex.toLowerCase();
                                return (
                                  <button
                                    key={fc.hex}
                                    type="button"
                                    onClick={() => setFrameColor(fc.hex)}
                                    title={fc.name}
                                    style={{
                                      width: '18px',
                                      height: '18px',
                                      borderRadius: '50%',
                                      backgroundColor: fc.hex,
                                      border: active ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                                      outline: active ? '2px solid var(--bg-card)' : 'none',
                                      cursor: 'pointer',
                                      padding: 0,
                                    }}
                                  />
                                );
                              })}
                              <label
                                title="Custom frame color"
                                style={{
                                  width: '18px',
                                  height: '18px',
                                  borderRadius: '50%',
                                  background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)',
                                  border: '1px solid var(--border-color)',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  position: 'relative',
                                  overflow: 'hidden',
                                }}
                              >
                                <input
                                  type="color"
                                  value={frameColor}
                                  onChange={(e) => setFrameColor(e.target.value)}
                                  style={{
                                    position: 'absolute',
                                    opacity: 0,
                                    inset: 0,
                                    cursor: 'pointer',
                                    width: '100%',
                                    height: '100%',
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 4. Center Logo Accordion */}
              <div style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}>
                <button
                  type="button"
                  onClick={() => toggleAccordion('logo')}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ImageIcon size={13} color="var(--accent-primary)" />
                    <span>Center Logo</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '10px', color: customLogoUrl ? 'var(--accent-primary)' : 'var(--text-muted)' }}>
                      {customLogoUrl
                        ? (PRESET_CENTER_LOGOS.find(p => p.dataUrl === customLogoUrl)?.name || 'Custom Logo')
                        : 'None (Optional)'}
                    </span>
                    <ChevronDown size={13} style={{
                      transform: openAccordion === 'logo' ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      color: 'var(--text-muted)',
                    }} />
                  </div>
                </button>

                {openAccordion === 'logo' && (
                  <div style={{
                    padding: '10px 10px 12px 10px',
                    borderTop: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                  }}>
                    {/* Preset Logos Row */}
                    <div style={{ marginBottom: '12px' }}>
                      <label className="input-label" style={{ fontSize: '10px', marginBottom: '6px' }}>
                        Brand Logos
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px' }}>
                        {PRESET_CENTER_LOGOS.map((preset) => {
                          const isSelected = preset.id === 'none'
                            ? (!customLogoUrl || logoType === 'none')
                            : (customLogoUrl === preset.dataUrl);
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                if (preset.id === 'none') {
                                  handleRemoveLogo();
                                } else {
                                  setLogoType('custom');
                                  setCustomLogoUrl(preset.dataUrl);
                                  if (eccLevel === 'L') {
                                    setEccLevel('M');
                                  }
                                }
                              }}
                              title={preset.name}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '3px',
                                padding: '8px 2px',
                                borderRadius: '8px',
                                border: isSelected ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                                backgroundColor: isSelected ? 'rgba(34, 197, 94, 0.12)' : 'var(--bg-subtle)',
                                color: isSelected ? 'var(--accent-primary)' : 'var(--text-secondary)',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {preset.icon}
                              </div>
                              <span style={{ fontSize: '9px', fontWeight: isSelected ? 700 : 500 }}>
                                {preset.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom Logo Upload / Remove */}
                    {customLogoUrl && !PRESET_CENTER_LOGOS.some(p => p.dataUrl === customLogoUrl) ? (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--bg-subtle)',
                        border: '1px solid var(--border-color)',
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <img
                            src={customLogoUrl}
                            alt="Logo"
                            style={{ width: '24px', height: '24px', objectFit: 'contain', borderRadius: '4px', background: '#ffffff', padding: '2px' }}
                          />
                          <span style={{ fontSize: '12px', color: 'var(--text-primary)', fontWeight: 500 }}>
                            Custom Logo Attached
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--error)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11px',
                            padding: '3px 6px',
                          }}
                        >
                          <Trash2 size={13} />
                          <span>Remove</span>
                        </button>
                      </div>
                    ) : (
                      <div>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            padding: '8px 12px',
                            borderRadius: '6px',
                            border: '1px dashed var(--border-secondary)',
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text-secondary)',
                            fontSize: '11px',
                            cursor: 'pointer',
                            transition: 'border-color 0.15s ease',
                          }}
                        >
                          <Upload size={13} />
                          <span>Upload custom logo (PNG, JPG, SVG)</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handleLogoUpload}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 5. Scan Quality Accordion */}
              <div style={{
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
              }}>
                <button
                  type="button"
                  onClick={() => toggleAccordion('advanced')}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={13} color="var(--accent-primary)" />
                    <span>Scan Quality</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                      {eccLevel === 'M' ? '15%' : eccLevel === 'H' ? '30%' : eccLevel === 'Q' ? '25%' : '7%'}
                    </span>
                    <ChevronDown size={13} style={{
                      transform: openAccordion === 'advanced' ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                      color: 'var(--text-muted)',
                    }} />
                  </div>
                </button>

                {openAccordion === 'advanced' && (
                  <div style={{
                    padding: '10px 10px 12px 10px',
                    borderTop: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                  }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                      {SCAN_QUALITY_PRESETS.map((lvl) => {
                        const active = eccLevel === lvl.id;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            onClick={() => setEccLevel(lvl.id)}
                            style={{
                              padding: '7px 4px',
                              borderRadius: '6px',
                              border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                              backgroundColor: active ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
                              color: active ? 'var(--accent-primary)' : 'var(--text-primary)',
                              textAlign: 'center',
                              cursor: 'pointer',
                              fontSize: '11.5px',
                              fontWeight: active ? 700 : 500,
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {lvl.number}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

          {errorMsg && (
            <div style={{
              padding: '8px 12px',
              borderRadius: '6px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.28)',
              color: 'var(--error)',
              fontSize: '12px',
              marginBottom: '10px',
            }}>
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            style={{
              width: '100%',
              minHeight: '38px',
              padding: '8px 12px',
              fontSize: '12px',
              backgroundColor: qrType === 'appopener' ? '#dc2626' : undefined,
            }}
            disabled={isGenerating}
          >
            {qrType === 'appopener' ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <ExternalLink size={14} />
                <span>
                  {isGenerating
                    ? 'Creating App Opener Link...'
                    : 'Create Smart App Opener Link'}
                </span>
              </span>
            ) : qrType === 'dynamic' ? (
              <>
                <Zap size={14} />
                <span>
                  {isGenerating
                    ? 'Saving to Dashboard...'
                    : user
                      ? 'Create Dynamic QR Code'
                      : 'Create Dynamic QR (Sign In)'}
                </span>
              </>
            ) : (
              <>
                <Download size={15} />
                <span>Download Free QR Code (PNG)</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>

    {isInModal && (
      <div className="modal-floating-qr-pane">
        {renderPreviewBox(true)}
      </div>
    )}
  </div>
</div>
  );
}
