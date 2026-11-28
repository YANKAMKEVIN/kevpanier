import type { Member } from '../../domain/types';
import { MEMBER_COLORS } from '../../domain/initial';

export function MemberDot({ member, size = 22 }: { member: Member | undefined; size?: number }) {
  if (!member) return null;
  return (
    <span class="member-dot" style={{ background: MEMBER_COLORS[member.color % MEMBER_COLORS.length], width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.5)}px` }} title={`Ajouté par ${member.name}`} aria-label={`Ajouté par ${member.name}`}>
      {member.name.charAt(0).toUpperCase()}
    </span>
  );
}
