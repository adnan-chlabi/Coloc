import {
  escapeHtml,
  formatDateFr,
  frequencyLabel,
  isDueTodayOrOverdue,
} from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { renderAvatar, findMember } from '../components/shared.js';

export function renderChoresView(state) {
  const { chores, members } = state;

  return `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#111111] pb-4">
        <h1 class="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#111111] leading-none">
          Corvée
        </h1>
        <button
          type="button"
          data-action="open-modal"
          data-modal="newChore"
          class="min-h-[44px] px-4 py-2 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          ${icon('plus', 'w-4 h-4')}
          <span>Nouvelle corvée</span>
        </button>
      </div>

      ${
        chores.length === 0
          ? `
            <div class="court-box p-10 text-center">
              <p class="font-mono text-sm text-[#4B473F] mb-4">Aucune corvée inscrite au planning.</p>
              <button
                type="button"
                data-action="open-modal"
                data-modal="newChore"
                class="min-h-[44px] px-5 py-2.5 bg-[#111111] text-[#FAF6EC] font-display text-base font-bold uppercase"
              >
                Créer la première corvée
              </button>
            </div>
          `
          : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              ${chores
                .map((chore, index) => {
                  const assignee = findMember(members, chore.assignedMemberId);
                  const lastMember = chore.lastCompletedBy
                    ? findMember(members, chore.lastCompletedBy)
                    : null;
                  const overdue = isDueTodayOrOverdue(chore.dueDate);
                  const numStr = String(index + 1).padStart(2, '0');
                  const rotationNames = (chore.rotationOrder || [])
                    .map((id, idx) => {
                      const m = findMember(members, id);
                      if (!m) return '';
                      const isCurrent =
                        id === chore.assignedMemberId &&
                        idx === chore.currentIndex % chore.rotationOrder.length;
                      return isCurrent
                        ? `<strong class="text-[#D1321D] font-bold underline">${escapeHtml(m.name)}</strong>`
                        : `<span>${escapeHtml(m.name)}</span>`;
                    })
                    .filter(Boolean)
                    .join(' → ');

                  return `
                    <article class="court-box flex flex-col justify-between overflow-hidden">
                      <div>
                        <!-- Bandeau numéroté -->
                        <div class="px-4 py-2 bg-[#E5DEC9] border-b-2 border-[#111111] flex items-center justify-between gap-2">
                          <span class="font-mono text-xs font-semibold uppercase text-[#111111]">
                            TÂCHE ${numStr} · ${escapeHtml(frequencyLabel(chore.frequency))}
                          </span>
                          <div class="flex items-center gap-2">
                            <span class="font-mono text-[11px] font-semibold ${
                              overdue ? 'text-[#D1321D]' : 'text-[#4B473F]'
                            }">
                              ${escapeHtml(formatDateFr(chore.dueDate))}
                            </span>
                            <button
                              type="button"
                              data-action="delete-chore"
                              data-id="${escapeHtml(chore.id)}"
                              title="Supprimer la corvée"
                              class="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#4B473F] hover:text-[#D1321D] transition-colors shrink-0"
                            >
                              ${icon('trash', 'w-4 h-4')}
                            </button>
                          </div>
                        </div>

                        <div class="p-5 space-y-4">
                          <h2 class="font-display text-2xl font-extrabold uppercase text-[#111111] leading-tight">
                            ${escapeHtml(chore.title)}
                          </h2>

                          <div class="flex items-center gap-3 p-3 bg-[#EDE6D6] border-2 border-[#111111]">
                            ${renderAvatar(assignee, 'md')}
                            <div class="min-w-0">
                              <div class="font-mono text-[10px] uppercase text-[#4B473F]">De garde actuellement</div>
                              <div class="font-display text-xl font-bold uppercase text-[#111111] leading-tight truncate">
                                ${escapeHtml(assignee?.name || 'À assigner')}
                              </div>
                            </div>
                          </div>

                          <div class="font-mono text-xs text-[#4B473F] leading-relaxed">
                            <span class="font-semibold text-[#111111] uppercase">Rotation :</span> ${rotationNames || 'Non définie'}
                          </div>

                          ${
                            chore.proofPhoto
                              ? `
                                <div class="pt-3 border-t-2 border-[#111111]/20 flex items-center gap-3">
                                  <button
                                    type="button"
                                    data-action="open-modal"
                                    data-modal="photoViewer"
                                    data-photo="${escapeHtml(chore.proofPhoto)}"
                                    data-title="${escapeHtml(chore.title)}"
                                    class="w-16 h-16 overflow-hidden border-2 border-[#111111] shrink-0 hover:opacity-90 transition-opacity"
                                  >
                                    <img
                                      src="${escapeHtml(chore.proofPhoto)}"
                                      alt="Preuve photo pour ${escapeHtml(chore.title)}"
                                      class="w-full h-full object-cover"
                                    />
                                  </button>
                                  <div class="font-mono text-xs text-[#4B473F] min-w-0">
                                    <div class="font-semibold uppercase text-[#17594A]">Preuve archivée</div>
                                    <div class="truncate mt-0.5">
                                      Par ${escapeHtml(lastMember?.name || 'un coloc')} · ${escapeHtml(formatDateFr(chore.lastCompletedAt))}
                                    </div>
                                  </div>
                                </div>
                              `
                              : ''
                          }
                        </div>
                      </div>

                      <div class="px-5 pb-5">
                        <button
                          type="button"
                          data-action="open-modal"
                          data-modal="proofChore"
                          data-id="${escapeHtml(chore.id)}"
                          class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#17594A] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide transition-colors inline-flex items-center justify-center gap-2"
                        >
                          ${icon('camera', 'w-4 h-4')}
                          <span>Prendre une photo &amp; valider</span>
                        </button>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
      }
    </div>
  `;
}
