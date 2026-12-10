import {
  escapeHtml,
  formatEuro,
  computeBalancesAndSettlements,
  computeSuspectOfTheWeek,
  computeMemberBadges,
} from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { renderAvatar } from '../components/shared.js';

export function renderCasierView(state) {
  const { members, chores, expenses, cases, penalties, coloc } = state;
  const { netByMemberId } = computeBalancesAndSettlements(members, expenses);
  const suspectInfo = computeSuspectOfTheWeek(members, chores, cases, penalties);

  return `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#111111] pb-4">
        <div>
          <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4B473F]">
            Fiches anthropométriques, distinctions et antécédents
          </p>
          <h1 class="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#111111] leading-none mt-1">
            Casier judiciaire
          </h1>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-action="open-modal"
            data-modal="newMember"
            class="min-h-[44px] px-4 py-2 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            ${icon('plus', 'w-4 h-4')}
            <span>Ajouter un coloc</span>
          </button>
          <button
            type="button"
            data-action="open-modal"
            data-modal="colocSettings"
            class="min-h-[44px] px-4 py-2 bg-[#FAF6EC] hover:bg-[#E5DEC9] text-[#111111] font-mono text-xs font-semibold uppercase border-2 border-[#111111] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            ${icon('users', 'w-4 h-4')}
            <span>Coloc &amp; Sync</span>
          </button>
        </div>
      </div>

      <!-- Fiches individuelles -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        ${members
          .map((member, idx) => {
            const isSuspect = suspectInfo?.member?.id === member.id && suspectInfo.score > 0;
            const net = netByMemberId[member.id] || 0;
            const dynamicBadges = Array.from(
              new Set([...(member.badges || []), ...computeMemberBadges(member, net)])
            ).slice(0, 6);
            const memberConvictions = cases.filter(
              (c) => c.accusedId === member.id && c.status === 'closed' && c.verdict === 'guilty'
            );
            const numStr = String(idx + 1).padStart(2, '0');

            return `
              <article class="court-box overflow-hidden flex flex-col justify-between">
                <div>
                  <!-- Bandeau Fiche -->
                  <div class="px-4 py-2 ${
                    isSuspect ? 'bg-[#D1321D] text-[#FAF6EC]' : 'bg-[#111111] text-[#FAF6EC]'
                  } border-b-2 border-[#111111] flex items-center justify-between gap-2">
                    <span class="font-mono text-xs font-semibold uppercase tracking-wider">
                      FICHE N°${numStr}${isSuspect ? ' · SUSPECT #1' : ''}
                    </span>
                    <button
                      type="button"
                      data-action="delete-member"
                      data-id="${escapeHtml(member.id)}"
                      title="Retirer de la coloc"
                      class="min-h-[30px] min-w-[30px] flex items-center justify-center text-[#FAF6EC]/80 hover:text-white"
                    >
                      ${icon('trash', 'w-4 h-4')}
                    </button>
                  </div>

                  <div class="p-5 space-y-4">
                    <div class="flex items-center gap-3.5 min-w-0">
                      ${renderAvatar(member, 'lg')}
                      <div class="min-w-0">
                        <h2 class="font-display text-3xl font-extrabold uppercase text-[#111111] leading-none truncate">
                          ${escapeHtml(member.name)}
                        </h2>
                        <p class="font-mono text-[11px] text-[#4B473F] mt-1.5">
                          <span class="uppercase font-semibold text-[#111111]">Qualités :</span>
                          ${escapeHtml(dynamicBadges.join(' · ') || 'Aucune')}
                        </p>
                      </div>
                    </div>

                    <!-- Tableau chiffré mono -->
                    <div class="grid grid-cols-4 border-2 border-[#111111] divide-x-2 divide-[#111111] bg-[#EDE6D6] text-center">
                      <div class="py-2.5 px-1">
                        <div class="font-mono text-base font-semibold tabular-nums text-[#D1321D]">
                          ${member.convictionsCount || 0}
                        </div>
                        <div class="font-mono text-[10px] uppercase text-[#4B473F]">Condamné</div>
                      </div>
                      <div class="py-2.5 px-1">
                        <div class="font-mono text-base font-semibold tabular-nums text-[#17594A]">
                          ${member.acquittalsCount || 0}
                        </div>
                        <div class="font-mono text-[10px] uppercase text-[#4B473F]">Acquitté</div>
                      </div>
                      <div class="py-2.5 px-1">
                        <div class="font-mono text-base font-semibold tabular-nums text-[#111111]">
                          ${member.choresDone || 0}
                        </div>
                        <div class="font-mono text-[10px] uppercase text-[#4B473F]">Corvées</div>
                      </div>
                      <div class="py-2.5 px-1">
                        <div class="font-mono text-sm font-semibold tabular-nums ${
                          net >= 0 ? 'text-[#17594A]' : 'text-[#D1321D]'
                        }">
                          ${net > 0 ? '+' : ''}${formatEuro(net)}
                        </div>
                        <div class="font-mono text-[10px] uppercase text-[#4B473F]">Solde</div>
                      </div>
                    </div>

                    <!-- Extrait du casier -->
                    <div>
                      <h3 class="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4B473F] mb-2">
                        Mentions inscrites au casier
                      </h3>
                      ${
                        memberConvictions.length === 0
                          ? `<p class="font-mono text-xs text-[#4B473F]">Casier vierge — aucune condamnation prononcée.</p>`
                          : `
                            <ul class="divide-y divide-[#111111]/20 text-xs">
                              ${memberConvictions
                                .map(
                                  (c) => `
                                    <li class="py-1.5 flex items-start justify-between gap-2">
                                      <span class="font-semibold text-[#111111]">« ${escapeHtml(c.title)} »</span>
                                      <span class="font-mono text-[#4B473F] shrink-0">${escapeHtml(c.proposedPenalty)}</span>
                                    </li>
                                  `
                                )
                                .join('')}
                            </ul>
                          `
                      }
                    </div>
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>

      <!-- Greffe & Archives JSON -->
      <section class="court-box p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 class="font-display text-xl font-extrabold uppercase text-[#111111]">
            ${escapeHtml(coloc?.name || 'Ma Colocation')}
          </h2>
          <p class="font-mono text-xs text-[#4B473F] mt-0.5">
            ${
              state.mode === 'cloud'
                ? `Synchronisation cloud active · Code d’invitation : ${escapeHtml(coloc?.inviteCode || '')}`
                : 'Registre local hors ligne · Connectez-vous pour synchroniser entre colocataires'
            }
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-action="load-demo"
            class="min-h-[40px] px-3.5 py-2 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] border-2 border-[#111111] font-mono text-xs font-semibold uppercase transition-colors inline-flex items-center gap-1.5"
          >
            ${icon('plus', 'w-3.5 h-3.5')}
            <span>Remplir avec des exemples</span>
          </button>
          ${
            state.mode === 'local'
              ? `
                <button
                  type="button"
                  data-action="clear-all"
                  class="min-h-[40px] px-3.5 py-2 bg-[#FAF6EC] hover:bg-[#D1321D] hover:text-[#FAF6EC] border-2 border-[#111111] font-mono text-xs font-semibold uppercase transition-colors"
                >
                  Tout vider
                </button>
              `
              : ''
          }
        </div>
      </section>
    </div>
  `;
}
