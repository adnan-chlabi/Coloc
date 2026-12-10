import { escapeHtml } from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { renderAvatar, findMember } from '../components/shared.js';

export function renderPenaltiesView(state) {
  const { penalties, members } = state;
  const active = penalties.filter((p) => p.status === 'active');
  const completed = penalties.filter((p) => p.status === 'completed');

  return `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#111111] pb-4">
        <div>
          <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4B473F]">
            Registre des punitions et travaux d’intérêt collectif
          </p>
          <h1 class="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#111111] leading-none mt-1">
            Peines &amp; Punitions
          </h1>
        </div>
        <button
          type="button"
          data-action="open-modal"
          data-modal="newPenalty"
          class="min-h-[44px] px-4 py-2 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          ${icon('plus', 'w-4 h-4')}
          <span>Ajouter une punition</span>
        </button>
      </div>

      <!-- Punitions en cours : cartes à pointer jour par jour -->
      <section class="space-y-4">
        <h2 class="font-display text-2xl font-extrabold uppercase text-[#111111]">
          Punitions en cours (${active.length})
        </h2>
        ${
          active.length === 0
            ? `
              <div class="court-box p-8 text-center">
                <p class="font-mono text-sm text-[#4B473F]">Aucune punition à purger actuellement.</p>
              </div>
            `
            : `
              <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                ${active
                  .map((pen) => {
                    const member = findMember(members, pen.memberId);
                    const daysDone = Math.max(0, Number(pen.daysDone) || 0);
                    const daysTotal = Math.max(1, Number(pen.daysTotal) || 1);
                    const punchBoxes = Array.from({ length: Math.min(daysTotal, 14) }, (_, idx) => {
                      const checked = idx < daysDone;
                      return `
                        <span class="w-8 h-8 border-2 border-[#111111] inline-flex items-center justify-center font-mono text-xs font-semibold ${
                          checked
                            ? 'bg-[#17594A] text-[#FAF6EC]'
                            : 'bg-[#EDE6D6] text-[#4B473F]'
                        }">
                          ${checked ? '✓' : idx + 1}
                        </span>
                      `;
                    }).join('');

                    return `
                      <article class="court-box flex flex-col justify-between overflow-hidden">
                        <div class="p-5 space-y-4">
                          <div class="flex items-start justify-between gap-3">
                            <div class="flex items-center gap-3 min-w-0">
                              ${renderAvatar(member, 'md')}
                              <div class="min-w-0">
                                <div class="font-mono text-[11px] font-semibold uppercase text-[#D1321D]">
                                  Condamné(e) : ${escapeHtml(member?.name || '?')}
                                </div>
                                <h3 class="font-display text-2xl font-extrabold uppercase text-[#111111] leading-tight mt-0.5">
                                  ${escapeHtml(pen.title)}
                                </h3>
                              </div>
                            </div>
                            <button
                              type="button"
                              data-action="delete-penalty"
                              data-id="${escapeHtml(pen.id)}"
                              title="Supprimer"
                              class="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#4B473F] hover:text-[#D1321D]"
                            >
                              ${icon('trash', 'w-4 h-4')}
                            </button>
                          </div>

                          <div class="space-y-2 pt-3 border-t-2 border-[#111111]/20">
                            <div class="flex items-center justify-between font-mono text-xs tabular-nums">
                              <span class="uppercase text-[#4B473F]">Pointage des jours</span>
                              <span class="font-semibold text-[#111111]">${daysDone} / ${daysTotal} jours</span>
                            </div>
                            <div class="flex flex-wrap gap-1.5">
                              ${punchBoxes}
                              ${
                                daysTotal > 14
                                  ? `<span class="font-mono text-xs text-[#4B473F] self-center pl-1">+${daysTotal - 14}j</span>`
                                  : ''
                              }
                            </div>
                          </div>

                          ${
                            pen.proofNote
                              ? `<p class="font-mono text-xs text-[#4B473F]">Note : ${escapeHtml(pen.proofNote)}</p>`
                              : ''
                          }
                        </div>

                        <div class="px-5 pb-5">
                          <button
                            type="button"
                            data-action="advance-penalty"
                            data-id="${escapeHtml(pen.id)}"
                            class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#17594A] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide transition-colors inline-flex items-center justify-center gap-2"
                          >
                            ${icon('check', 'w-4 h-4')}
                            <span>Pointer +1 jour accompli</span>
                          </button>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>
            `
        }
      </section>

      <!-- Peines purgées -->
      ${
        completed.length > 0
          ? `
            <section class="space-y-3">
              <h2 class="font-display text-2xl font-extrabold uppercase text-[#111111]">
                Peines purgées (${completed.length})
              </h2>
              <div class="court-box divide-y-2 divide-[#111111]">
                ${completed
                  .map((pen) => {
                    const member = findMember(members, pen.memberId);
                    return `
                      <div class="p-4 flex items-center justify-between gap-3">
                        <div class="flex items-center gap-3 min-w-0">
                          ${renderAvatar(member, 'sm')}
                          <div class="min-w-0">
                            <div class="font-semibold text-sm text-[#111111] truncate">
                              ${escapeHtml(pen.title)}
                            </div>
                            <div class="font-mono text-[11px] text-[#4B473F]">
                              Purgé par ${escapeHtml(member?.name || '?')} · ${pen.daysTotal} jours
                            </div>
                          </div>
                        </div>
                        <span class="px-2.5 py-1 bg-[#17594A] text-[#FAF6EC] border-2 border-[#111111] font-mono text-xs font-semibold uppercase shrink-0">
                          Accompli
                        </span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </section>
          `
          : ''
      }
    </div>
  `;
}
