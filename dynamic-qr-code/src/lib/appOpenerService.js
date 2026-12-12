/**
 * Smart App Opener Engine (OpeninApp Alternative)
 * Bypasses restrictive in-app browsers (Instagram, TikTok, WhatsApp, Facebook, LinkedIn, Gmail WebViews)
 * and forcibly launches native mobile apps (YouTube, Instagram, Spotify, Telegram, X/Twitter, LinkedIn, Snapchat).
 */

export const SUPPORTED_APP_PLATFORMS = [
  {
    id: 'youtube',
    name: 'YouTube',
    tagline: 'Videos, Shorts & Channels',
    color: '#FF0000',
    bg: '#FEF2F2',
    border: '#FECACA',
    badge: '10x Subscribers',
    domains: ['youtube.com', 'youtu.be', 'm.youtube.com'],
    samplePlaceholder: 'https://youtube.com/watch?v=... or https://youtu.be/...',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    tagline: 'Profiles, Reels & Posts',
    color: '#E1306C',
    bg: '#FDF2F8',
    border: '#FBCFE8',
    badge: 'Direct Follow',
    domains: ['instagram.com', 'instagr.am'],
    samplePlaceholder: 'https://instagram.com/reel/... or https://instagram.com/username',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    tagline: 'Songs, Albums & Playlists',
    color: '#1DB954',
    bg: '#F0FDF4',
    border: '#BBF7D0',
    badge: 'Instant Play',
    domains: ['open.spotify.com', 'spotify.com'],
    samplePlaceholder: 'https://open.spotify.com/track/... or playlist/...',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    tagline: 'Channels, Groups & Bots',
    color: '#229ED9',
    bg: '#F0F9FF',
    border: '#BAE6FD',
    badge: '1-Tap Join',
    domains: ['t.me', 'telegram.me'],
    samplePlaceholder: 'https://t.me/channel_name or https://t.me/+invite',
  },
  {
    id: 'twitter',
    name: 'X (Twitter)',
    tagline: 'Profiles, Tweets & Spaces',
    color: '#0F172A',
    bg: '#F8FAFC',
    border: '#CBD5E1',
    badge: 'Direct Retweet',
    domains: ['twitter.com', 'x.com'],
    samplePlaceholder: 'https://x.com/username or tweet link',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    tagline: 'Profiles & Company Pages',
    color: '#0A66C2',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    badge: 'Direct Connect',
    domains: ['linkedin.com'],
    samplePlaceholder: 'https://linkedin.com/in/username',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    tagline: 'Direct Chat & Community',
    color: '#25D366',
    bg: '#F0FDF4',
    border: '#BBF7D0',
    badge: 'Instant Chat',
    domains: ['wa.me', 'api.whatsapp.com', 'chat.whatsapp.com'],
    samplePlaceholder: 'https://wa.me/1234567890',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    tagline: 'Profiles & Stories',
    color: '#EAB308',
    bg: '#FEFCE8',
    border: '#FEF08A',
    badge: 'Instant Add',
    domains: ['snapchat.com'],
    samplePlaceholder: 'https://snapchat.com/add/username',
  },
  {
    id: 'generic',
    name: 'Any App / Custom',
    tagline: 'Smart Deep Link & Intent',
    color: '#6366F1',
    bg: '#EEF2FF',
    border: '#C7D2FE',
    badge: 'Smart Opener',
    domains: [],
    samplePlaceholder: 'https://example.com/deep-link',
  },
];

/**
 * Automatically detects the platform from a pasted URL
 */
export function detectAppPlatform(rawUrl = '') {
  if (!rawUrl) return 'youtube';
  const url = rawUrl.toLowerCase().trim();

  for (const plat of SUPPORTED_APP_PLATFORMS) {
    if (plat.domains.some((d) => url.includes(d))) {
      return plat.id;
    }
  }
  return 'generic';
}

/**
 * Detect client operating system and in-app browser environment
 */
export function getClientEnvironment() {
  if (typeof window === 'undefined') {
    return { isAndroid: false, isIOS: false, isMobile: false, isInAppBrowser: false, inAppName: '' };
  }

  const ua = navigator.userAgent || navigator.vendor || window.opera || '';
  const isAndroid = /android/i.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isMobile = isAndroid || isIOS || /mobile/i.test(ua);

  // In-app browsers that trap external links
  let isInAppBrowser = false;
  let inAppName = '';

  if (/Instagram/i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'Instagram';
  } else if (/FBAN|FBAV/i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'Facebook';
  } else if (/WhatsApp/i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'WhatsApp';
  } else if (/TikTok/i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'TikTok';
  } else if (/Twitter|TwitterAndroid/i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'X / Twitter';
  } else if (/LinkedInApp/i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'LinkedIn';
  } else if (/Snapchat/i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'Snapchat';
  } else if (/Line\//i.test(ua)) {
    isInAppBrowser = true;
    inAppName = 'Line';
  }

  return { isAndroid, isIOS, isMobile, isInAppBrowser, inAppName };
}

/**
 * Build device-specific deep links, Android intents, and iOS URL schemes
 */
export function buildAppOpenerDetails(rawUrl = '', explicitPlatform = null) {
  let cleanUrl = (rawUrl || '').trim();
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl) && !cleanUrl.startsWith('intent://') && !cleanUrl.startsWith('tg://')) {
    cleanUrl = `https://${cleanUrl}`;
  }

  const platformId = explicitPlatform || detectAppPlatform(cleanUrl);
  const platform = SUPPORTED_APP_PLATFORMS.find((p) => p.id === platformId) || SUPPORTED_APP_PLATFORMS[0];

  const strippedHttp = cleanUrl.replace(/^https?:\/\//i, '');
  let androidIntent = '';
  let iosScheme = '';
  let displayTitle = `${platform.name} Link`;

  switch (platformId) {
    case 'youtube': {
      // Handles youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, youtube.com/@channel
      let videoId = '';
      const vMatch = cleanUrl.match(/[?&]v=([a-zA-Z0-9_-]+)/);
      const shortMatch = cleanUrl.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
      const shortsMatch = cleanUrl.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]+)/);

      if (vMatch) videoId = vMatch[1];
      else if (shortMatch) videoId = shortMatch[1];
      else if (shortsMatch) videoId = shortsMatch[1];

      if (videoId) {
        displayTitle = `YouTube Video (${videoId})`;
        // Direct package intent for Android YouTube App
        androidIntent = `intent://www.youtube.com/watch?v=${videoId}#Intent;package=com.google.android.youtube;scheme=https;end`;
        // iOS vnd.youtube URL scheme
        iosScheme = `vnd.youtube://${videoId}`;
      } else {
        // Channel or custom URL
        displayTitle = 'YouTube Channel / Page';
        androidIntent = `intent://${strippedHttp}#Intent;package=com.google.android.youtube;scheme=https;end`;
        iosScheme = `youtube://${strippedHttp}`;
      }
      break;
    }

    case 'instagram': {
      // Handles instagram.com/reel/ID, instagram.com/p/ID, instagram.com/username
      const usernameMatch = cleanUrl.match(/instagram\.com\/([a-zA-Z0-9_.]+)\/?(?:\?.*)?$/);
      const reelMatch = cleanUrl.match(/instagram\.com\/(?:reel|p)\/([a-zA-Z0-9_-]+)/);

      if (reelMatch) {
        displayTitle = `Instagram Reel / Post`;
        androidIntent = `intent://${strippedHttp}#Intent;package=com.instagram.android;scheme=https;end`;
        iosScheme = `instagram://media?id=${reelMatch[1]}`;
      } else if (usernameMatch && !['explore', 'reels', 'stories'].includes(usernameMatch[1])) {
        const username = usernameMatch[1];
        displayTitle = `Instagram: @${username}`;
        androidIntent = `intent://instagram.com/_u/${username}#Intent;package=com.instagram.android;scheme=https;end`;
        iosScheme = `instagram://user?username=${username}`;
      } else {
        displayTitle = 'Instagram';
        androidIntent = `intent://${strippedHttp}#Intent;package=com.instagram.android;scheme=https;end`;
        iosScheme = `instagram://app`;
      }
      break;
    }

    case 'spotify': {
      // Handles open.spotify.com/track/ID, playlist/ID, album/ID, artist/ID
      const spMatch = cleanUrl.match(/open\.spotify\.com\/(track|playlist|album|artist)\/([a-zA-Z0-9]+)/);
      if (spMatch) {
        const type = spMatch[1];
        const id = spMatch[2];
        displayTitle = `Spotify ${type.charAt(0).toUpperCase() + type.slice(1)}`;
        androidIntent = `intent://open.spotify.com/${type}/${id}#Intent;package=com.spotify.music;scheme=https;end`;
        iosScheme = `spotify:${type}:${id}`;
      } else {
        displayTitle = 'Spotify';
        androidIntent = `intent://${strippedHttp}#Intent;package=com.spotify.music;scheme=https;end`;
        iosScheme = `spotify://`;
      }
      break;
    }

    case 'telegram': {
      // Handles t.me/channel or t.me/+invite
      const tgMatch = cleanUrl.match(/t\.me\/(\+?[a-zA-Z0-9_-]+)/);
      if (tgMatch) {
        const target = tgMatch[1];
        displayTitle = `Telegram: ${target}`;
        if (target.startsWith('+')) {
          androidIntent = `tg://join?invite=${target.replace('+', '')}`;
          iosScheme = `tg://join?invite=${target.replace('+', '')}`;
        } else {
          androidIntent = `tg://resolve?domain=${target}`;
          iosScheme = `tg://resolve?domain=${target}`;
        }
      } else {
        displayTitle = 'Telegram Link';
        androidIntent = `tg://`;
        iosScheme = `tg://`;
      }
      break;
    }

    case 'twitter': {
      // Handles x.com/user/status/ID or twitter.com/user
      const tweetMatch = cleanUrl.match(/(?:twitter|x)\.com\/[a-zA-Z0-9_]+\/status\/([0-9]+)/);
      const userMatch = cleanUrl.match(/(?:twitter|x)\.com\/([a-zA-Z0-9_]+)\/?$/);

      if (tweetMatch) {
        displayTitle = 'X (Twitter) Post';
        androidIntent = `intent://${strippedHttp}#Intent;package=com.twitter.android;scheme=https;end`;
        iosScheme = `twitter://status?id=${tweetMatch[1]}`;
      } else if (userMatch) {
        displayTitle = `X: @${userMatch[1]}`;
        androidIntent = `intent://twitter.com/${userMatch[1]}#Intent;package=com.twitter.android;scheme=https;end`;
        iosScheme = `twitter://user?screen_name=${userMatch[1]}`;
      } else {
        displayTitle = 'X (Twitter)';
        androidIntent = `intent://${strippedHttp}#Intent;package=com.twitter.android;scheme=https;end`;
        iosScheme = `twitter://`;
      }
      break;
    }

    case 'linkedin': {
      const inMatch = cleanUrl.match(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/);
      if (inMatch) {
        displayTitle = `LinkedIn Profile: ${inMatch[1]}`;
        androidIntent = `intent://linkedin.com/in/${inMatch[1]}#Intent;package=com.linkedin.android;scheme=https;end`;
        iosScheme = `linkedin://profile/${inMatch[1]}`;
      } else {
        displayTitle = 'LinkedIn Page';
        androidIntent = `intent://${strippedHttp}#Intent;package=com.linkedin.android;scheme=https;end`;
        iosScheme = `linkedin://`;
      }
      break;
    }

    case 'whatsapp': {
      const waMatch = cleanUrl.match(/wa\.me\/([0-9+]+)/);
      const phone = waMatch ? waMatch[1].replace(/[^0-9]/g, '') : '';
      displayTitle = phone ? `WhatsApp (+${phone})` : 'WhatsApp Chat';
      androidIntent = `intent://send?phone=${phone}#Intent;package=com.whatsapp;scheme=whatsapp;end`;
      iosScheme = `whatsapp://send?phone=${phone}`;
      break;
    }

    case 'snapchat': {
      const snapMatch = cleanUrl.match(/snapchat\.com\/add\/([a-zA-Z0-9_.-]+)/);
      const snapUser = snapMatch ? snapMatch[1] : '';
      displayTitle = snapUser ? `Snapchat: ${snapUser}` : 'Snapchat';
      androidIntent = `intent://add/${snapUser}#Intent;package=com.snapchat.android;scheme=snapchat;end`;
      iosScheme = `snapchat://add/${snapUser}`;
      break;
    }

    default: {
      displayTitle = 'Smart App Link';
      androidIntent = `intent://${strippedHttp}#Intent;scheme=https;end`;
      iosScheme = cleanUrl;
      break;
    }
  }

  return {
    platform,
    platformId,
    displayTitle,
    targetUrl: cleanUrl,
    androidIntent,
    iosScheme,
    webFallback: cleanUrl,
  };
}

/**
 * Execute native app launch on client with fallbacks
 */
export function executeAppOpen({ androidIntent, iosScheme, webFallback }) {
  if (typeof window === 'undefined') return;
  if (!webFallback || webFallback.includes('BEGIN:VCARD') || webFallback.includes('VCARD')) return;

  const { isAndroid, isIOS } = getClientEnvironment();

  if (isAndroid && androidIntent) {
    // Android Intent forcibly triggers native application package
    try {
      window.location.replace(androidIntent);
    } catch {
      try { window.location.href = androidIntent; } catch {}
    }
    // Fallback if app is not installed
    setTimeout(() => {
      try {
        window.location.replace(webFallback);
      } catch {
        try { window.location.href = webFallback; } catch {}
      }
    }, 1200);
  } else if (isIOS && iosScheme) {
    // iOS scheme trigger with fallback to web browser if app is not installed
    const now = Date.now();
    try {
      window.location.replace(iosScheme);
    } catch {
      try { window.location.href = iosScheme; } catch {}
    }
    setTimeout(() => {
      if (Date.now() - now < 2200) {
        try {
          window.location.replace(webFallback);
        } catch {
          try { window.location.href = webFallback; } catch {}
        }
      }
    }, 1200);
  } else {
    // Desktop or other devices -> direct instant hop to web destination with zero delay
    try {
      window.location.replace(webFallback);
    } catch {
      try { window.location.href = webFallback; } catch {}
    }
  }
}
