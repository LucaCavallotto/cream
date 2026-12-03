function isIPad({ platform = '', userAgent = '' }) {
  return /^iPad( Simulator)?$/.test(platform) || /iPad/i.test(userAgent);
}

export function isSmartphone(navigator) {
  const { platform = '', userAgent = '', userAgentData } = navigator;
  // Android tablets can expose a mobile client hint without the phone's Mobile token.
  const androidTablet = /Android/i.test(userAgent) && !/Mobile/i.test(userAgent);
  return /^(iPhone|iPod)( Simulator)?$/.test(platform) ||
    /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile/i.test(userAgent) ||
    (userAgentData?.mobile === true && !androidTablet && !isIPad(navigator));
}

// Device capabilities, not viewport width: a narrow desktop remains editable.
export function isReadOnlyDevice(navigator, document = {}) {
  return isSmartphone(navigator) || isIPad(navigator) ||
    (navigator.userAgent?.includes('Mac') && 'ontouchend' in document);
}

export function isMobileDevice(navigator, document) {
  return isReadOnlyDevice(navigator, document) || /Android|Tablet/i.test(navigator.userAgent ?? '');
}
