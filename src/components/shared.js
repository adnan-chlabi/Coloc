import { escapeHtml } from '../utils/helpers.js';

export function renderAvatar(member, size = 'md') {
  const dims =
    size === 'lg'
      ? 'w-14 h-14 text-xl'
      : size === 'sm'
      ? 'w-7 h-7 text-xs'
      : 'w-10 h-10 text-sm';
  const name = member?.name || '?';
  const color = member?.color || '#111111';
  const initials = name
    .trim()
    .split(/\s+/)
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return `
    <span
      class="${dims} font-display font-extrabold text-[#FAF6EC] inline-flex items-center justify-center shrink-0 select-none border-2 border-[#111111]"
      style="background-color: ${escapeHtml(color)}"
    >${escapeHtml(initials || '?')}</span>
  `;
}

export function findMember(members, id) {
  return members.find((m) => m.id === id) || null;
}
