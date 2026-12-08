import { GraduationCap } from 'lucide-react';
import { resolveStorageUrl } from '../../services/storageUpload';

const studentPhotoUrl = (student) => {
  if (!student || !student.photo) return null;
  if (/^(data:|blob:|https?:)/i.test(student.photo)) return student.photo;
  if (student.photo.startsWith('/api/')) return resolveStorageUrl(student.photo);
  return resolveStorageUrl(student.photo.startsWith('/') ? student.photo : `/${student.photo}`);
};

const sizeClasses = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 text-base',
  lg: 'w-12 h-12 text-lg',
  xl: 'w-20 h-20 text-2xl',
  '2xl': 'w-24 h-24 text-3xl',
};

const sizeNumbers = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 48,
  xl: 80,
  '2xl': 96,
};

export default function StudentAvatar({ student, size = 'md', showName = false, className = '' }) {
  const photo = studentPhotoUrl(student);
  const initials = student?.name
    ? student.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '?';

  const sizeClass = sizeClasses[size] || sizeClasses.md;
  const avatarSize = sizeNumbers[size] || sizeNumbers.md;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {photo ? (
        <img
          src={photo}
          alt={student?.name || 'Student'}
          className={`${sizeClass} rounded-full object-cover border border-slate-200 flex-shrink-0`}
          width={avatarSize}
          height={avatarSize}
        />
      ) : (
        <div
          className={`${sizeClass} rounded-full bg-primary/10 text-primary flex items-center justify-center font-medium border border-primary/20 flex-shrink-0`}
          style={{ width: avatarSize, height: avatarSize }}
        >
          {student?.photo ? (
            <GraduationCap size={Math.max(avatarSize * 0.5, 12)} />
          ) : (
            initials
          )}
        </div>
      )}
      {showName && student?.name && (
        <span className="font-medium text-slate-800 truncate max-w-[150px]">{student.name}</span>
      )}
    </div>
  );
}