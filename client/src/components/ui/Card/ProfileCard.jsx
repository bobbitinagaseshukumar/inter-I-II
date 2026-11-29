import React from 'react';
import { Card } from './Card';
import { Avatar } from '../Avatar/Avatar';
import { StatusBadge } from '../Badge/StatusBadge';
import { Mail, Phone, BookOpen } from 'lucide-react';

/**
 * Institutional Student/Faculty Profile Summary Card
 */
export const ProfileCard = ({
  name,
  role = 'Student',
  identifier, // Roll number or Employee ID
  branch,
  year,
  status = 'active',
  email,
  phone,
  avatarSrc,
  stats = [],
  action,
  className = '',
}) => {
  return (
    <Card variant="standard" padding="none" className={`overflow-hidden ${className}`}>
      {/* Top Banner */}
      <div className="h-16 bg-[#183B56] relative px-4 flex items-end">
        <div className="absolute -bottom-6 left-4 ring-4 ring-white rounded-full">
          <Avatar name={name} src={avatarSrc} size="lg" status={status === 'active' ? 'online' : 'offline'} />
        </div>
      </div>

      {/* Body info */}
      <div className="pt-8 pb-4 px-4 space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <h4 className="text-base font-bold text-[#172B3A] tracking-tight">{name}</h4>
            <p className="text-xs text-[#627386] font-medium">{role} {branch ? `• ${branch}` : ''} {year ? `(${year})` : ''}</p>
          </div>
          <StatusBadge status={status} size="sm" />
        </div>

        {identifier && (
          <p className="text-xs font-mono text-[#183B56] bg-[#EEF5FA] px-2 py-0.5 rounded inline-block">
            {identifier}
          </p>
        )}

        <div className="space-y-1 text-xs text-[#627386]">
          {email && (
            <div className="flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-[#8898AA]" />
              <span className="truncate">{email}</span>
            </div>
          )}
          {phone && (
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-[#8898AA]" />
              <span>{phone}</span>
            </div>
          )}
        </div>

        {stats.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-[#EEF2F6] text-center">
            {stats.map((s, idx) => (
              <div key={idx} className="p-2 bg-[#F7F8FA] rounded-md">
                <p className="text-2xs text-[#8898AA] uppercase font-semibold">{s.label}</p>
                <p className="text-sm font-bold text-[#172B3A] mt-0.5">{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {action && <div className="pt-2">{action}</div>}
      </div>
    </Card>
  );
};

export default ProfileCard;
