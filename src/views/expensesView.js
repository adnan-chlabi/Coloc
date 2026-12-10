import {
  escapeHtml,
  formatDateFr,
  formatEuro,
  computeBalancesAndSettlements,
} from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { renderAvatar, findMember } from '../components/shared.js';

const CATEGORY_LABELS = {
  courses: 'Courses',
  factures: 'Factures',
  menage: 'Ménage',
  loisirs: 'Loisirs',
  autre: 'Autre',
};

export function renderExpensesView(state) {
  const { members, expenses } = state;
  const { netByMemberId, settlements } = computeBalancesAndSettlements(members, expenses);
  const totalSpent = expenses
    .filter((e) => !e.isSettlement)
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  return `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#111111] pb-4">
        <h1 class="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#111111] leading-none">
          Remboursement &amp; dépense
        </h1>
        <button
          type="button"
          data-action="open-modal"
          data-modal="newExpense"
          class="min-h-[44px] px-4 py-2 bg-[#111111] hover:bg-[#17594A] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          ${icon('plus', 'w-4 h-4')}
          <span>Ajouter une dépense</span>
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- Remboursement -->
        <section class="lg:col-span-5 court-box overflow-hidden">
          <div class="px-5 py-3 bg-[#111111] text-[#FAF6EC] border-b-2 border-[#111111]">
            <h2 class="font-display text-xl font-extrabold uppercase tracking-wide">
              Remboursement
            </h2>
          </div>

          <div class="p-5 space-y-5">
            ${
              settlements.length === 0
                ? `
                  <div class="py-6 px-4 text-center bg-[#EDE6D6] border-2 border-[#111111]">
                    <p class="font-display text-xl font-bold uppercase text-[#17594A]">Comptes équilibrés</p>
                    <p class="font-mono text-xs text-[#4B473F] mt-1">Aucun virement requis.</p>
                  </div>
                `
                : `
                  <div class="space-y-3">
                    ${settlements
                      .map((s) => {
                        const fromM = findMember(members, s.fromId);
                        const toM = findMember(members, s.toId);
                        return `
                          <div class="p-3 bg-[#EDE6D6] border-2 border-[#111111] flex items-center justify-between gap-3">
                            <div class="flex items-center gap-2.5 min-w-0">
                              ${renderAvatar(fromM, 'sm')}
                              <div class="text-xs sm:text-sm min-w-0">
                                <strong class="font-bold text-[#111111]">${escapeHtml(fromM?.name || '?')}</strong>
                                <span class="text-[#4B473F]"> doit </span>
                                <span class="font-mono tabular-nums font-semibold text-[#D1321D]">${formatEuro(s.amount)}</span>
                                <span class="text-[#4B473F]"> à </span>
                                <strong class="font-bold text-[#111111]">${escapeHtml(toM?.name || '?')}</strong>
                              </div>
                            </div>
                            <button
                              type="button"
                              data-action="settle-debt"
                              data-from="${escapeHtml(s.fromId)}"
                              data-to="${escapeHtml(s.toId)}"
                              data-amount="${s.amount}"
                              class="min-h-[38px] px-3 py-1.5 bg-[#FAF6EC] hover:bg-[#17594A] hover:text-[#FAF6EC] border-2 border-[#111111] font-mono text-xs font-semibold uppercase transition-colors whitespace-nowrap shrink-0"
                            >
                              Rembourser
                            </button>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>
                `
            }

            <div class="pt-4 border-t-2 border-[#111111]">
              <div class="divide-y divide-[#111111]/20">
                ${members
                  .map((m) => {
                    const bal = netByMemberId[m.id] || 0;
                    const tone =
                      bal > 0.01
                        ? 'text-[#17594A]'
                        : bal < -0.01
                        ? 'text-[#D1321D]'
                        : 'text-[#4B473F]';
                    const sign = bal > 0.01 ? '+' : '';
                    return `
                      <div class="py-2 flex items-center justify-between text-sm">
                        <div class="flex items-center gap-2.5">
                          ${renderAvatar(m, 'sm')}
                          <span class="font-semibold text-[#111111]">${escapeHtml(m.name)}</span>
                        </div>
                        <span class="font-mono tabular-nums font-semibold ${tone}">
                          ${sign}${formatEuro(bal)}
                        </span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          </div>
        </section>

        <!-- Journal -->
        <section class="lg:col-span-7 court-box overflow-hidden">
          <div class="px-5 py-2.5 bg-[#111111] text-[#FAF6EC] border-b-2 border-[#111111] flex items-center justify-between gap-2">
            <span class="font-mono text-xs font-semibold uppercase tracking-wider">Total engagé</span>
            <span class="font-mono text-base font-bold tabular-nums">${formatEuro(totalSpent)}</span>
          </div>
          <div class="px-5 py-3 bg-[#E5DEC9] border-b-2 border-[#111111] flex items-center justify-between">
            <h2 class="font-display text-xl font-extrabold uppercase text-[#111111]">
              Journal
            </h2>
            <span class="font-mono text-xs font-semibold tabular-nums text-[#4B473F]">
              ${expenses.length} opération${expenses.length > 1 ? 's' : ''}
            </span>
          </div>

          ${
            expenses.length === 0
              ? `<p class="font-mono text-sm text-[#4B473F] py-10 text-center">Aucune écriture comptable enregistrée.</p>`
              : `
                <div class="divide-y-2 divide-[#111111]">
                  ${expenses
                    .map((exp) => {
                      const payer = findMember(members, exp.paidByMemberId);
                      const catLabel = exp.isSettlement
                        ? 'Remboursement'
                        : CATEGORY_LABELS[exp.category] || 'Autre';
                      return `
                        <div class="p-4 sm:px-5 flex items-center justify-between gap-3">
                          <div class="flex items-center gap-3 min-w-0">
                            ${renderAvatar(payer, 'md')}
                            <div class="min-w-0">
                              <div class="font-semibold text-sm text-[#111111] truncate">
                                ${escapeHtml(exp.title)}
                              </div>
                              <div class="font-mono text-[11px] text-[#4B473F] mt-0.5">
                                Payé par <strong class="text-[#111111]">${escapeHtml(payer?.name || '?')}</strong>
                                · ${escapeHtml(catLabel)}
                                · ${escapeHtml(formatDateFr(exp.date))}
                              </div>
                            </div>
                          </div>
                          <div class="flex items-center gap-2 shrink-0">
                            <span class="font-mono text-sm tabular-nums font-semibold ${
                              exp.isSettlement ? 'text-[#17594A]' : 'text-[#111111]'
                            }">
                              ${formatEuro(exp.amount)}
                            </span>
                            <button
                              type="button"
                              data-action="delete-expense"
                              data-id="${escapeHtml(exp.id)}"
                              title="Supprimer"
                              class="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#4B473F] hover:text-[#D1321D] transition-colors"
                            >
                              ${icon('trash', 'w-4 h-4')}
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
          }
        </section>
      </div>
    </div>
  `;
}
