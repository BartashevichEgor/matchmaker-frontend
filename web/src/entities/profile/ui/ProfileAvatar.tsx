import { useState } from 'react';
import { getProfileInitials } from '../lib/get-profile-initials';

type ProfileAvatarProps = {
  name: string;
  className?: string;
  src?: string;
};

export function ProfileAvatar({ name, className = '', src }: ProfileAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string>();
  return <div className={`profile-avatar ${className}`.trim()} role="img" aria-label={name}>
    {src && failedSrc !== src ? <img src={src} alt="" onError={() => setFailedSrc(src)} /> : getProfileInitials(name)}
  </div>;
}
