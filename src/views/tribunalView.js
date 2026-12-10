import { escapeHtml } from '../utils/helpers.js';
import { icon } from '../utils/icons.js';
import { renderAvatar, findMember } from '../components/shared.js';

export function renderTribunalView(state) {
  const { cases, members } = state;
  const activeCases = cases.filter((c) => c.status !== 'closed');
  const closedCases = cases.filter((c) => c.status === 'closed');

  return `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#111111] pb-4">
        <div>
          <p class="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#4B473F]">
            Rôle d’audience · Plaintes, plaidoiries et scrutin du jury
          </p>
          <h1 class="font-display text-3xl sm:text-4xl font-extrabold uppercase text-[#111111] leading-none mt-1">
            Le Tribunal de la Coloc
          </h1>
        </div>
        <button
          type="button"
          data-action="open-modal"
          data-modal="newCase"
          class="min-h-[44px] px-4 py-2 bg-[#D1321D] hover:bg-[#B22715] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          ${icon('gavel', 'w-4 h-4')}
          <span>Porter plainte</span>
        </button>
      </div>

      <!-- Affaires à l'audience -->
      <section class="space-y-4">
        <h2 class="font-display text-2xl font-extrabold uppercase text-[#111111]">
          Affaires à l’audience (${activeCases.length})
        </h2>

        ${
          activeCases.length === 0
            ? `
              <div class="court-box p-8 text-center">
                <p class="font-mono text-sm text-[#4B473F]">Aucune plainte en instance. Le greffe est calme.</p>
              </div>
            `
            : `
              <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                ${activeCases
                  .map((c, idx) => {
                    const plaintiff = findMember(members, c.plaintiffId);
                    const accused = findMember(members, c.accusedId);
                    const guiltyCount = (c.guiltyVoterIds || []).length;
                    const innocentCount = (c.innocentVoterIds || []).length;
                    const totalVotes = guiltyCount + innocentCount;
                    const guiltyPct = totalVotes > 0 ? Math.round((guiltyCount / totalVotes) * 100) : 50;
                    const jurors = members.filter((m) => m.id !== c.accusedId);
                    const numStr = String(idx + 1).padStart(2, '0');

                    return `
                      <article class="court-box flex flex-col justify-between overflow-hidden">
                        <div>
                          <!-- Bandeau noir type dossier judiciaire -->
                          <div class="px-5 py-2.5 bg-[#111111] text-[#FAF6EC] flex items-center justify-between gap-3">
                            <span class="font-mono text-xs font-semibold uppercase tracking-wider">
                              AFFAIRE N°${numStr} · ${
                                c.status === 'defense'
                                  ? 'PHASE 1 : DÉFENSE'
                                  : 'PHASE 2 : SCRUTIN'
                              }
                            </span>
                            <button
                              type="button"
                              data-action="delete-case"
                              data-id="${escapeHtml(c.id)}"
                              title="Classer sans suite"
                              class="min-h-[32px] min-w-[32px] flex items-center justify-center text-[#EDE6D6]/70 hover:text-[#D1321D] transition-colors"
                            >
                              ${icon('trash', 'w-4 h-4')}
                            </button>
                          </div>

                          <div class="p-5 space-y-4">
                            <h3 class="font-display text-2xl font-extrabold uppercase text-[#111111] leading-tight">
                              « ${escapeHtml(c.title)} »
                            </h3>

                            <!-- Confrontation Plaignant VS Accusé -->
                            <div class="grid grid-cols-11 items-center border-2 border-[#111111] bg-[#EDE6D6]">
                              <div class="col-span-5 p-2.5 flex items-center gap-2 min-w-0">
                                ${renderAvatar(plaintiff, 'sm')}
                                <div class="min-w-0">
                                  <div class="font-mono text-[10px] uppercase text-[#4B473F]">Plaignant</div>
                                  <div class="font-bold text-xs text-[#111111] truncate">${escapeHtml(plaintiff?.name || '?')}</div>
                                </div>
                              </div>
                              <div class="col-span-1 text-center font-mono text-xs font-bold text-[#111111]">
                                VS
                              </div>
                              <div class="col-span-5 p-2.5 flex items-center justify-end gap-2 min-w-0 border-l-2 border-[#111111] bg-[#FAF6EC]">
                                <div class="text-right min-w-0">
                                  <div class="font-mono text-[10px] uppercase text-[#D1321D]">Accusé</div>
                                  <div class="font-bold text-xs text-[#111111] truncate">${escapeHtml(accused?.name || '?')}</div>
                                </div>
                                ${renderAvatar(accused, 'sm')}
                              </div>
                            </div>

                            ${
                              c.description
                                ? `<p class="text-sm text-[#111111] leading-relaxed">${escapeHtml(c.description)}</p>`
                                : ''
                            }

                            <div class="font-mono text-xs text-[#4B473F] bg-[#E5DEC9] px-3 py-2 border border-[#111111]">
                              <strong class="text-[#111111] uppercase">Peine requise :</strong> ${escapeHtml(c.proposedPenalty)}
                            </div>

                            <!-- Déposition / Défense -->
                            <div class="pt-3 border-t-2 border-[#111111]">
                              <div class="font-mono text-[11px] font-semibold uppercase text-[#4B473F] mb-2">
                                Déposition de ${escapeHtml(accused?.name || 'l’accusé')}
                              </div>
                              ${
                                c.defenseSubmitted
                                  ? `<blockquote class="text-sm text-[#111111] italic bg-[#EDE6D6] border-2 border-[#111111] p-3">« ${escapeHtml(c.defenseText)} »</blockquote>`
                                  : `
                                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#EDE6D6] border-2 border-[#111111] p-3">
                                      <span class="font-mono text-xs text-[#4B473F]">En attente de plaidoirie.</span>
                                      <button
                                        type="button"
                                        data-action="open-modal"
                                        data-modal="defenseCase"
                                        data-id="${escapeHtml(c.id)}"
                                        class="min-h-[40px] px-3.5 py-1.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-mono text-xs font-semibold uppercase whitespace-nowrap shrink-0 transition-colors"
                                      >
                                        Rédiger la défense
                                      </button>
                                    </div>
                                  `
                              }
                            </div>

                            <!-- Scrutin du jury -->
                            ${
                              c.status === 'voting'
                                ? `
                                  <div class="pt-3 border-t-2 border-[#111111] space-y-3">
                                    <div class="flex items-center justify-between font-mono text-xs font-semibold tabular-nums">
                                      <span class="text-[#D1321D] uppercase">Coupable : ${guiltyCount}</span>
                                      <span class="text-[#17594A] uppercase">Innocent : ${innocentCount}</span>
                                    </div>
                                    <div class="h-3 w-full border-2 border-[#111111] bg-[#FAF6EC] overflow-hidden flex">
                                      <div class="bg-[#D1321D] h-full transition-all" style="width: ${totalVotes > 0 ? guiltyPct : 50}%"></div>
                                      <div class="bg-[#17594A] h-full transition-all" style="width: ${totalVotes > 0 ? 100 - guiltyPct : 50}%"></div>
                                    </div>

                                    <div class="space-y-2">
                                      ${jurors
                                        .map((juror) => {
                                          const votedGuilty = (c.guiltyVoterIds || []).includes(juror.id);
                                          const votedInnocent = (c.innocentVoterIds || []).includes(juror.id);
                                          return `
                                            <div class="grid grid-cols-2 gap-2.5">
                                              <button
                                                type="button"
                                                data-action="vote-case"
                                                data-id="${escapeHtml(c.id)}"
                                                data-voter="${escapeHtml(juror.id)}"
                                                data-choice="guilty"
                                                class="min-h-[44px] px-3 py-2 border-2 border-[#111111] font-mono text-xs font-semibold uppercase transition-colors ${
                                                  votedGuilty
                                                    ? 'bg-[#D1321D] text-[#FAF6EC]'
                                                    : 'bg-[#FAF6EC] hover:bg-[#D1321D] hover:text-[#FAF6EC] text-[#111111]'
                                                }"
                                              >
                                                Coupable (${escapeHtml(juror.name)})
                                              </button>
                                              <button
                                                type="button"
                                                data-action="vote-case"
                                                data-id="${escapeHtml(c.id)}"
                                                data-voter="${escapeHtml(juror.id)}"
                                                data-choice="innocent"
                                                class="min-h-[44px] px-3 py-2 border-2 border-[#111111] font-mono text-xs font-semibold uppercase transition-colors ${
                                                  votedInnocent
                                                    ? 'bg-[#17594A] text-[#FAF6EC]'
                                                    : 'bg-[#FAF6EC] hover:bg-[#17594A] hover:text-[#FAF6EC] text-[#111111]'
                                                }"
                                              >
                                                Innocent (${escapeHtml(juror.name)})
                                              </button>
                                            </div>
                                          `;
                                        })
                                        .join('')}
                                    </div>
                                  </div>
                                `
                                : ''
                            }
                          </div>
                        </div>

                        ${
                          c.status === 'voting'
                            ? `
                              <div class="px-5 pb-5">
                                <button
                                  type="button"
                                  data-action="close-verdict"
                                  data-id="${escapeHtml(c.id)}"
                                  class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide transition-colors"
                                >
                                  Clôturer &amp; prononcer le verdict
                                </button>
                              </div>
                            `
                            : ''
                        }
                      </article>
                    `;
                  })
                  .join('')}
              </div>
            `
        }
      </section>

      <!-- Archives des jugements -->
      ${
        closedCases.length > 0
          ? `
            <section class="space-y-3 pt-2">
              <h2 class="font-display text-2xl font-extrabold uppercase text-[#111111]">
                Archives des jugements (${closedCases.length})
              </h2>
              <div class="court-box divide-y-2 divide-[#111111]">
                ${closedCases
                  .map((c) => {
                    const accused = findMember(members, c.accusedId);
                    const plaintiff = findMember(members, c.plaintiffId);
                    const isGuilty = c.verdict === 'guilty';
                    return `
                      <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="flex items-center gap-3 min-w-0">
                          ${renderAvatar(accused, 'md')}
                          <div class="min-w-0">
                            <div class="font-display text-lg font-bold uppercase text-[#111111] truncate">
                              « ${escapeHtml(c.title)} »
                            </div>
                            <div class="font-mono text-[11px] text-[#4B473F] mt-0.5">
                              ${escapeHtml(accused?.name || '?')} accusé(e) par ${escapeHtml(plaintiff?.name || '?')}
                              · Peine : ${escapeHtml(c.proposedPenalty)}
                            </div>
                          </div>
                        </div>
                        <div class="flex items-center gap-3 shrink-0">
                          <span class="px-2.5 py-1 border-2 border-[#111111] font-mono text-xs font-semibold uppercase ${
                            isGuilty ? 'bg-[#D1321D] text-[#FAF6EC]' : 'bg-[#17594A] text-[#FAF6EC]'
                          }">
                            ${isGuilty ? 'Condamné' : 'Acquitté'}
                          </span>
                          <span class="font-mono text-xs tabular-nums font-semibold text-[#111111]">
                            ${(c.guiltyVoterIds || []).length} / ${(c.innocentVoterIds || []).length}
                          </span>
                        </div>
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
