import React, { useEffect, useState } from 'react';

const DEFAULT_AVATAR = '/avatars/neon-orbit.svg';

export default function Avatar({ src, alt = '', className = '' }) {
  const [imageSrc, setImageSrc] = useState(src || DEFAULT_AVATAR);

  useEffect(() => {
    setImageSrc(src || DEFAULT_AVATAR);
  }, [src]);

  return (
    <img
      src={imageSrc}
      alt={alt}
      className={className}
      onError={() => {
        if (imageSrc !== DEFAULT_AVATAR) setImageSrc(DEFAULT_AVATAR);
      }}
    />
  );
}
