import {
  escapeHtml,
  formatDateFr,
  formatEuro,
  isDueTodayOrOverdue,
  computeBalancesAndSettlements,
} from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { renderAvatar, findMember } from '../components/shared.js';

export function renderAccueilView(state) {
  const { members, chores, expenses, cases, penalties, coloc } = state;
  const { settlements } = computeBalancesAndSettlements(members, expenses);

  const dueChores = chores.filter((c) => isDueTodayOrOverdue(c.dueDate));
  const todayChores = dueChores.length > 0 ? dueChores : chores.slice(0, 3);
  const openCases = cases.filter((c) => c.status !== 'closed');
  const activePenalties = penalties.filter((p) => p.status === 'active');

  return `
    <div class="space-y-6">
      <!-- Bandeau de UNE -->
      <section class="border-b-2 border-[#111111] pb-4">
        <h1 class="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#111111] leading-none">
          ${escapeHtml(coloc?.name || "L'APPART DES GROS BG")}
        </h1>
      </section>

      <!-- ORDRE DU JOUR : Liste réglée type registre -->
      <section class="court-box overflow-hidden">
        <div class="px-5 py-3.5 bg-[#E5DEC9] border-b-2 border-[#111111] flex items-center justify-between gap-4">
          <div>
            <h2 class="font-display text-2xl font-extrabold uppercase text-[#111111] leading-none">
              Ordre du jour
            </h2>
            <p class="font-mono text-[11px] text-[#4B473F] mt-1">
              ${dueChores.length} corvée${dueChores.length > 1 ? 's' : ''} exigible${dueChores.length > 1 ? 's' : ''} · Preuve photo obligatoire
            </p>
          </div>
          <button
            type="button"
            data-action="nav"
            data-tab="chores"
            class="min-h-[38px] px-3 py-1.5 bg-[#FAF6EC] hover:bg-[#111111] hover:text-[#FAF6EC] border-2 border-[#111111] font-mono text-xs font-semibold uppercase transition-colors whitespace-nowrap shrink-0"
          >
            Tout voir
          </button>
        </div>

        ${
          todayChores.length === 0
            ? `
              <div class="py-10 px-5 text-center space-y-4">
                <p class="font-mono text-sm text-[#4B473F]">Aucune corvée inscrite pour le moment.</p>
                ${
                  expenses.length === 0 && cases.length === 0 && penalties.length === 0
                    ? `
                      <button
                        type="button"
                        data-action="load-demo"
                        class="min-h-[44px] px-5 py-2.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors inline-flex items-center justify-center gap-2"
                      >
                        ${icon('plus', 'w-4 h-4')}
                        <span>Remplir la coloc avec des exemples</span>
                      </button>
                    `
                    : ''
                }
              </div>
            `
            : `
              <div class="divide-y-2 divide-[#111111]">
                ${todayChores
                  .map((chore, idx) => {
                    const assignee = findMember(members, chore.assignedMemberId);
                    const overdue = isDueTodayOrOverdue(chore.dueDate);
                    return `
                      <div class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="flex items-center gap-3 min-w-0">
                          <span class="font-mono text-xs font-semibold text-[#4B473F] w-6 shrink-0 tabular-nums">
                            0${idx + 1}
                          </span>
                          ${renderAvatar(assignee, 'md')}
                          <div class="min-w-0">
                            <div class="font-display text-xl font-bold uppercase text-[#111111] leading-tight truncate">
                              ${escapeHtml(chore.title)}
                            </div>
                            <div class="font-mono text-[11px] text-[#4B473F] mt-0.5">
                              Tour de <strong class="text-[#111111] font-semibold">${escapeHtml(assignee?.name || 'Inconnu')}</strong>
                              · ${
                                overdue
                                  ? '<span class="text-[#D1321D] font-semibold">Exigible aujourd’hui</span>'
                                  : `Prévu le ${escapeHtml(formatDateFr(chore.dueDate))}`
                              }
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          data-action="open-modal"
                          data-modal="proofChore"
                          data-id="${escapeHtml(chore.id)}"
                          class="min-h-[44px] px-4 py-2 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-mono text-xs font-semibold uppercase transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                        >
                          ${icon('camera', 'w-4 h-4')}
                          <span>Prouver</span>
                        </button>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
        }
      </section>

      <!-- Bandeau téléscripteur horizontal 3 colonnes -->
      <section class="bg-[#FAF6EC] border-2 border-[#111111] shadow-[4px_4px_0px_#111111] grid grid-cols-1 md:grid-cols-3 divide-y-2 md:divide-y-0 md:divide-x-2 divide-[#111111]">
        <button
          type="button"
          data-action="nav"
          data-tab="tribunal"
          class="text-left p-5 hover:bg-[#E5DEC9] transition-colors flex flex-col justify-between gap-2"
        >
          <div class="flex items-center justify-between text-[#4B473F]">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider">Audience du tribunal</span>
            ${icon('gavel', 'w-4 h-4 text-[#D1321D]')}
          </div>
          <div class="flex items-baseline gap-3">
            <span class="font-display text-4xl font-extrabold tabular-nums text-[#111111]">
              ${openCases.length}
            </span>
            <span class="text-xs text-[#4B473F] truncate">
              ${openCases.length > 0 ? escapeHtml(openCases[0].title) : 'Aucune affaire pendante'}
            </span>
          </div>
        </button>

        <button
          type="button"
          data-action="nav"
          data-tab="penalties"
          class="text-left p-5 hover:bg-[#E5DEC9] transition-colors flex flex-col justify-between gap-2"
        >
          <div class="flex items-center justify-between text-[#4B473F]">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider">Punitions en cours</span>
            ${icon('clock', 'w-4 h-4 text-[#B45309]')}
          </div>
          <div class="flex items-baseline gap-3">
            <span class="font-display text-4xl font-extrabold tabular-nums text-[#111111]">
              ${activePenalties.length}
            </span>
            <span class="text-xs text-[#4B473F] truncate">
              ${activePenalties.length > 0 ? escapeHtml(activePenalties[0].title) : 'Aucune punition en cours'}
            </span>
          </div>
        </button>

        <button
          type="button"
          data-action="nav"
          data-tab="expenses"
          class="text-left p-5 hover:bg-[#E5DEC9] transition-colors flex flex-col justify-between gap-2"
        >
          <div class="flex items-center justify-between text-[#4B473F]">
            <span class="font-mono text-[11px] font-semibold uppercase tracking-wider">Remboursements dus</span>
            ${icon('wallet', 'w-4 h-4 text-[#17594A]')}
          </div>
          <div class="flex items-baseline gap-3">
            <span class="font-display text-4xl font-extrabold tabular-nums text-[#111111]">
              ${settlements.length}
            </span>
            <span class="text-xs text-[#4B473F] truncate">
              ${
                settlements.length > 0
                  ? `${escapeHtml(findMember(members, settlements[0].fromId)?.name || '')} doit ${formatEuro(settlements[0].amount)}`
                  : 'Comptes soldés à zéro'
              }
            </span>
          </div>
        </button>
      </section>
    </div>
  `;
}
