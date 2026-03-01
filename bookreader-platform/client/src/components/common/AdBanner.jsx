import { useEffect, useRef } from 'react';

/**
 * Google AdSense Banner Component
 *
 * Usage:
 *   <AdBanner slot="top-banner" format="horizontal" />
 *   <AdBanner slot="sidebar" format="vertical" />
 *   <AdBanner slot="in-feed" format="fluid" />
 *
 * To activate real ads:
 * 1. Add your AdSense script to index.html:
 *    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXX" crossorigin="anonymous"></script>
 * 2. Set VITE_ADSENSE_CLIENT in .env
 * 3. Replace the slot IDs below with real ad unit IDs from your AdSense dashboard
 */

const AD_CONFIG = {
  enabled: !!import.meta.env.VITE_ADSENSE_CLIENT,
  client: import.meta.env.VITE_ADSENSE_CLIENT || '',
};

const FORMAT_STYLES = {
  horizontal: { minHeight: '90px', width: '100%' },
  'large-horizontal': { minHeight: '250px', width: '100%' },
  vertical: { minHeight: '600px', width: '300px' },
  rectangle: { minHeight: '250px', width: '300px' },
  fluid: { minHeight: '100px', width: '100%' },
};

const AdBanner = ({ slot = 'default', format = 'horizontal', className = '' }) => {
  const adRef = useRef(null);
  const pushed = useRef(false);

  useEffect(() => {
    if (AD_CONFIG.enabled && !pushed.current && adRef.current) {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        pushed.current = true;
      } catch {
        // AdSense not loaded
      }
    }
  }, []);

  const style = FORMAT_STYLES[format] || FORMAT_STYLES.horizontal;

  // Placeholder when ads not configured
  if (!AD_CONFIG.enabled) {
    return (
      <div
        className={`bg-gray-50 border border-dashed border-gray-200 rounded-lg flex items-center justify-center text-gray-300 text-xs ${className}`}
        style={style}
      >
        <span>Ad Space — {format}</span>
      </div>
    );
  }

  // Real AdSense ad
  return (
    <div className={className}>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: 'block', ...style }}
        data-ad-client={AD_CONFIG.client}
        data-ad-slot={slot}
        data-ad-format={format === 'fluid' ? 'fluid' : 'auto'}
        data-full-width-responsive="true"
      />
    </div>
  );
};

export default AdBanner;
