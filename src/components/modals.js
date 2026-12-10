import { escapeHtml, todayISO, MEMBER_COLORS } from '../utils/helpers.js';
import { icon } from '../utils/icons.js';

function wrapModal(title, bodyHtml, maxWidth = 'max-w-lg') {
  return `
    <div
      id="modal-backdrop"
      data-action="close-modal-backdrop"
      class="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div class="w-full ${maxWidth} bg-[#FAF6EC] text-[#111111] border-2 border-[#111111] shadow-[6px_6px_0px_#111111] max-h-[90vh] flex flex-col overflow-hidden">
        <div class="px-5 py-3.5 bg-[#111111] text-[#FAF6EC] border-b-2 border-[#111111] flex items-center justify-between gap-3 shrink-0">
          <h2 class="font-display text-xl font-extrabold uppercase tracking-wide truncate">${escapeHtml(title)}</h2>
          <button
            type="button"
            data-action="close-modal"
            aria-label="Fermer"
            class="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#FAF6EC] hover:text-[#D1321D] transition-colors"
          >
            ${icon('x', 'w-5 h-5')}
          </button>
        </div>
        <div class="p-5 sm:p-6 overflow-y-auto">${bodyHtml}</div>
      </div>
    </div>
  `;
}

const INPUT_CLASS =
  'w-full min-h-[44px] px-3.5 py-2 bg-[#EDE6D6] border-2 border-[#111111] text-sm text-[#111111] placeholder:text-[#6B6559] focus:outline-none focus:bg-white';

export function renderModal(state) {
  const modal = state.modal;
  if (!modal) return '';

  const { name, data } = modal;
  const members = state.members || [];

  if (name === 'proofChore') {
    const chore = state.chores.find((c) => c.id === data?.id);
    if (!chore) return '';
    const assignee = members.find((m) => m.id === chore.assignedMemberId);
    return wrapModal(
      'Valider avec preuve photo',
      `
        <form id="form-proof-chore" data-chore-id="${escapeHtml(chore.id)}" class="space-y-4">
          <div class="p-3.5 bg-[#EDE6D6] border-2 border-[#111111] text-sm">
            <div class="font-display text-lg font-bold uppercase text-[#111111]">${escapeHtml(chore.title)}</div>
            <div class="font-mono text-xs text-[#4B473F] mt-0.5">Assignée à ${escapeHtml(assignee?.name || '?')}</div>
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-2">
              Prendre ou importer une photo de preuve
            </label>
            <input
              id="proof-file-input"
              type="file"
              accept="image/*"
              capture="environment"
              required
              class="block w-full font-mono text-xs text-[#4B473F] file:mr-3 file:py-2.5 file:px-4 file:border-2 file:border-[#111111] file:font-mono file:text-xs file:font-semibold file:uppercase file:bg-[#111111] file:text-[#FAF6EC] hover:file:bg-[#D1321D]"
            />
            <div id="proof-preview-wrap" class="hidden mt-3 border-2 border-[#111111] overflow-hidden">
              <img id="proof-preview-img" src="" alt="Aperçu de la preuve" class="w-full max-h-56 object-cover" />
            </div>
          </div>

          <button
            type="submit"
            class="w-full min-h-[44px] px-4 py-2.5 bg-[#17594A] hover:bg-[#114237] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors"
          >
            Valider la corvée &amp; passer au suivant
          </button>
        </form>
      `
    );
  }

  if (name === 'photoViewer') {
    return wrapModal(
      data?.title || 'Preuve photo',
      `
        <div class="border-2 border-[#111111] overflow-hidden bg-[#111111]">
          <img src="${escapeHtml(data?.photo || '')}" alt="Preuve photo" class="w-full max-h-[65vh] object-contain" />
        </div>
      `,
      'max-w-xl'
    );
  }

  if (name === 'newChore') {
    return wrapModal(
      'Nouvelle corvée tournante',
      `
        <form id="form-new-chore" class="space-y-4">
          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Nom de la corvée</label>
            <input
              name="title"
              type="text"
              required
              maxlength="100"
              placeholder="Ex : Passer la serpillière dans la cuisine"
              class="${INPUT_CLASS}"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Fréquence</label>
              <select name="frequency" class="${INPUT_CLASS}">
                <option value="daily">Quotidien</option>
                <option value="weekly" selected>Hebdomadaire</option>
                <option value="biweekly">Toutes les 2 sem.</option>
              </select>
            </div>
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Première échéance</label>
              <input name="dueDate" type="date" value="${todayISO()}" class="${INPUT_CLASS}" />
            </div>
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-2">Colocataires dans la rotation</label>
            <div class="grid grid-cols-2 gap-2">
              ${members
                .map(
                  (m) => `
                    <label class="flex items-center gap-2 p-2.5 bg-[#EDE6D6] border-2 border-[#111111] text-sm cursor-pointer">
                      <input type="checkbox" name="rotation" value="${escapeHtml(m.id)}" checked class="accent-[#111111]" />
                      <span class="font-medium">${escapeHtml(m.name)}</span>
                    </label>
                  `
                )
                .join('')}
            </div>
          </div>

          <button
            type="submit"
            class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors"
          >
            Créer la corvée
          </button>
        </form>
      `
    );
  }

  if (name === 'newExpense') {
    const defaultPayer = state.activeActorId || members[0]?.id || '';
    return wrapModal(
      'Ajouter une dépense',
      `
        <form id="form-new-expense" class="space-y-4">
          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Intitulé</label>
            <input
              name="title"
              type="text"
              required
              maxlength="100"
              placeholder="Ex : Courses fromage & pâtes"
              class="${INPUT_CLASS}"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Montant (€)</label>
              <input
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                max="100000"
                required
                placeholder="24.50"
                class="${INPUT_CLASS} font-mono tabular-nums"
              />
            </div>
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Catégorie</label>
              <select name="category" class="${INPUT_CLASS}">
                <option value="courses">Courses</option>
                <option value="factures">Factures</option>
                <option value="menage">Ménage</option>
                <option value="loisirs">Loisirs</option>
                <option value="autre">Autre</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Payé par</label>
            <select name="paidByMemberId" class="${INPUT_CLASS}">
              ${members
                .map(
                  (m) =>
                    `<option value="${escapeHtml(m.id)}" ${m.id === defaultPayer ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-2">Partagé entre</label>
            <div class="grid grid-cols-2 gap-2">
              ${members
                .map(
                  (m) => `
                    <label class="flex items-center gap-2 p-2.5 bg-[#EDE6D6] border-2 border-[#111111] text-sm cursor-pointer">
                      <input type="checkbox" name="split" value="${escapeHtml(m.id)}" checked class="accent-[#111111]" />
                      <span class="font-medium">${escapeHtml(m.name)}</span>
                    </label>
                  `
                )
                .join('')}
            </div>
          </div>

          <button
            type="submit"
            class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#17594A] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors"
          >
            Enregistrer la dépense
          </button>
        </form>
      `
    );
  }

  if (name === 'newCase') {
    const plaintiffId = state.activeActorId || members[0]?.id || '';
    const preAccused =
      data?.accusedId ||
      members.find((m) => m.id !== plaintiffId)?.id ||
      members[0]?.id ||
      '';
    return wrapModal(
      'Porter plainte au Tribunal',
      `
        <form id="form-new-case" class="space-y-4">
          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Chef d’accusation</label>
            <input
              name="title"
              type="text"
              required
              maxlength="120"
              placeholder="Ex : Il a fini mon fromage"
              class="${INPUT_CLASS}"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Plaignant</label>
              <select name="plaintiffId" class="${INPUT_CLASS}">
                ${members
                  .map(
                    (m) =>
                      `<option value="${escapeHtml(m.id)}" ${m.id === plaintiffId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Accusé</label>
              <select name="accusedId" class="${INPUT_CLASS}">
                ${members
                  .map(
                    (m) =>
                      `<option value="${escapeHtml(m.id)}" ${m.id === preAccused ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Les faits (détails)</label>
            <textarea
              name="description"
              rows="3"
              maxlength="600"
              placeholder="Décrivez les faits, les preuves, l'heure du crime..."
              class="w-full px-3.5 py-2 bg-[#EDE6D6] border-2 border-[#111111] text-sm text-[#111111] placeholder:text-[#6B6559] focus:outline-none focus:bg-white"
            ></textarea>
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Peine réclamée</label>
            <input
              name="proposedPenalty"
              type="text"
              required
              maxlength="160"
              placeholder="Ex : Faire la vaisselle 3 jours"
              class="${INPUT_CLASS}"
            />
          </div>

          <button
            type="submit"
            class="w-full min-h-[44px] px-4 py-2.5 bg-[#D1321D] hover:bg-[#B22715] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors"
          >
            Déposer la plainte
          </button>
        </form>
      `
    );
  }

  if (name === 'defenseCase') {
    const courtCase = state.cases.find((c) => c.id === data?.id);
    if (!courtCase) return '';
    const accused = members.find((m) => m.id === courtCase.accusedId);
    return wrapModal(
      `Défense de ${accused?.name || 'l’accusé'}`,
      `
        <form id="form-defense-case" data-case-id="${escapeHtml(courtCase.id)}" class="space-y-4">
          <div class="p-3.5 bg-[#EDE6D6] border-2 border-[#111111] text-sm">
            <div class="font-display text-lg font-bold uppercase text-[#111111]">« ${escapeHtml(courtCase.title)} »</div>
            <div class="text-xs text-[#4B473F] mt-1">${escapeHtml(courtCase.description || '')}</div>
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Votre plaidoirie</label>
            <textarea
              name="defenseText"
              rows="4"
              required
              maxlength="600"
              placeholder="Expliquez votre version des faits avant le vote des colocataires..."
              class="w-full px-3.5 py-2 bg-[#EDE6D6] border-2 border-[#111111] text-sm text-[#111111] placeholder:text-[#6B6559] focus:outline-none focus:bg-white"
            ></textarea>
          </div>

          <button
            type="submit"
            class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors"
          >
            Soumettre la défense &amp; ouvrir les votes
          </button>
        </form>
      `
    );
  }

  if (name === 'newPenalty') {
    return wrapModal(
      'Ajouter une punition / une peine',
      `
        <form id="form-new-penalty" class="space-y-4">
          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Punition à accomplir</label>
            <input
              name="title"
              type="text"
              required
              maxlength="160"
              placeholder="Ex : Faire la vaisselle"
              class="${INPUT_CLASS}"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Colocataire</label>
              <select name="memberId" class="${INPUT_CLASS}">
                ${members
                  .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Durée (jours)</label>
              <input
                name="daysTotal"
                type="number"
                min="1"
                max="30"
                value="3"
                required
                class="${INPUT_CLASS} font-mono tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors"
          >
            Enregistrer la punition
          </button>
        </form>
      `
    );
  }

  if (name === 'newMember') {
    return wrapModal(
      'Ajouter un colocataire',
      `
        <form id="form-new-member" class="space-y-4">
          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-1">Prénom ou surnom</label>
            <input
              name="name"
              type="text"
              required
              maxlength="50"
              placeholder="Ex : Antoine"
              class="${INPUT_CLASS}"
            />
          </div>

          <div>
            <label class="block font-mono text-xs font-semibold uppercase text-[#111111] mb-2">Couleur du dossier</label>
            <div class="flex items-center gap-2.5">
              ${MEMBER_COLORS.map(
                (col, idx) => `
                  <label class="cursor-pointer">
                    <input type="radio" name="color" value="${col}" ${idx === 0 ? 'checked' : ''} class="sr-only peer" />
                    <span
                      class="w-8 h-8 block border-2 border-[#111111] peer-checked:ring-2 peer-checked:ring-[#D1321D] peer-checked:scale-110 transition-transform"
                      style="background-color: ${col}"
                    ></span>
                  </label>
                `
              ).join('')}
            </div>
          </div>

          <button
            type="submit"
            class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide border-2 border-[#111111] transition-colors"
          >
            Ajouter à la coloc
          </button>
        </form>
      `
    );
  }

  if (name === 'colocSettings') {
    const user = state.user;
    return wrapModal(
      'Colocation & Synchronisation',
      `
        <div class="space-y-6">
          <!-- Compte Google / Cloud -->
          <div class="p-4 bg-[#EDE6D6] border-2 border-[#111111] space-y-3">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="font-mono text-[11px] font-semibold uppercase text-[#4B473F]">Synchronisation cloud</div>
                <div class="font-display text-xl font-bold uppercase text-[#111111]">
                  ${user ? escapeHtml(user.displayName || user.email || 'Compte connecté') : 'Mode local uniquement'}
                </div>
              </div>
              ${
                user
                  ? `
                    <button
                      type="button"
                      data-action="sign-out"
                      class="min-h-[40px] px-3 py-1.5 bg-[#FAF6EC] border-2 border-[#111111] font-mono text-xs font-semibold uppercase text-[#111111] hover:bg-[#D1321D] hover:text-[#FAF6EC] transition-colors"
                    >
                      Déconnexion
                    </button>
                  `
                  : `
                    <button
                      type="button"
                      data-action="sign-in"
                      class="min-h-[40px] px-3.5 py-1.5 bg-[#111111] hover:bg-[#D1321D] text-[#FAF6EC] font-mono text-xs font-semibold uppercase transition-colors"
                    >
                      Connexion Google
                    </button>
                  `
              }
            </div>
            ${
              state.mode === 'cloud' && state.coloc?.inviteCode
                ? `
                  <div class="pt-3 border-t-2 border-[#111111] flex items-center justify-between gap-2 text-xs">
                    <span class="font-mono">Code d’invitation : <strong class="text-[#D1321D]">${escapeHtml(state.coloc.inviteCode)}</strong></span>
                    <button
                      type="button"
                      data-action="copy-code"
                      data-code="${escapeHtml(state.coloc.inviteCode)}"
                      class="px-2.5 py-1 bg-[#FAF6EC] border-2 border-[#111111] font-mono text-xs font-semibold uppercase text-[#111111] hover:bg-[#111111] hover:text-[#FAF6EC] transition-colors"
                    >
                      Copier
                    </button>
                  </div>
                `
                : ''
            }
          </div>

          ${
            user
              ? `
                ${
                  state.cloudColocs.length > 0
                    ? `
                      <div class="space-y-2">
                        <div class="font-mono text-xs font-semibold uppercase text-[#4B473F]">Vos colocations cloud</div>
                        <div class="space-y-1.5">
                          ${state.cloudColocs
                            .map(
                              (c) => `
                                <button
                                  type="button"
                                  data-action="select-coloc"
                                  data-id="${escapeHtml(c.id)}"
                                  class="w-full min-h-[42px] px-3.5 py-2 border-2 border-[#111111] text-left text-sm flex items-center justify-between ${
                                    c.id === state.activeCloudColocId
                                      ? 'bg-[#111111] text-[#FAF6EC] font-bold'
                                      : 'bg-[#EDE6D6] hover:bg-[#E5DEC9] text-[#111111]'
                                  }"
                                >
                                  <span>${escapeHtml(c.name)}</span>
                                  <span class="text-xs font-mono opacity-80">${escapeHtml(c.inviteCode)}</span>
                                </button>
                              `
                            )
                            .join('')}
                        </div>
                      </div>
                    `
                    : ''
                }

                <form id="form-create-cloud-coloc" class="space-y-3 pt-4 border-t-2 border-[#111111]">
                  <div class="font-mono text-xs font-semibold uppercase text-[#111111]">Créer une nouvelle coloc partagée</div>
                  <input
                    name="name"
                    type="text"
                    required
                    maxlength="80"
                    placeholder="Nom de la coloc (ex : L'APPART DES GROS BG)"
                    class="${INPUT_CLASS}"
                  />
                  <input
                    name="members"
                    type="text"
                    placeholder="Prénoms séparés par des virgules (ex : Antoine, Yannick, Adnan)"
                    class="${INPUT_CLASS}"
                  />
                  <label class="flex items-center gap-2 text-xs text-[#4B473F] cursor-pointer">
                    <input type="checkbox" name="importLocal" value="1" class="accent-[#111111]" />
                    <span>Importer mes données locales actuelles dans cette coloc</span>
                  </label>
                  <button
                    type="submit"
                    class="w-full min-h-[42px] px-4 py-2 bg-[#111111] hover:bg-[#17594A] text-[#FAF6EC] font-display text-base font-bold uppercase tracking-wide transition-colors"
                  >
                    Créer la coloc cloud
                  </button>
                </form>

                <form id="form-join-cloud-coloc" class="space-y-2.5 pt-4 border-t-2 border-[#111111]">
                  <div class="font-mono text-xs font-semibold uppercase text-[#111111]">Rejoindre avec un code d’invitation</div>
                  <div class="flex gap-2">
                    <input
                      name="code"
                      type="text"
                      required
                      placeholder="COLOC-XXXXXX"
                      class="flex-1 min-h-[42px] px-3 py-2 bg-[#EDE6D6] border-2 border-[#111111] text-sm font-mono uppercase text-[#111111] focus:outline-none focus:bg-white"
                    />
                    <button
                      type="submit"
                      class="min-h-[42px] px-4 py-2 bg-[#D1321D] hover:bg-[#B22715] text-[#FAF6EC] font-display text-base font-bold uppercase whitespace-nowrap"
                    >
                      Rejoindre
                    </button>
                  </div>
                </form>
              `
              : `
                <p class="font-mono text-xs text-[#4B473F] leading-relaxed">
                  Connectez-vous avec Google pour synchroniser la colocation en temps réel entre tous les téléphones, ou continuez librement en mode local sur cet appareil.
                </p>
              `
          }
        </div>
      `
    );
  }

  if (name === 'iosInstall') {
    return wrapModal(
      'Installer sur iPhone / iPad',
      `
        <div class="space-y-4 text-sm text-[#111111]">
          <p class="text-[#4B473F]">
            Pour installer <strong>La Coloc Court</strong> comme une application mobile sur iOS :
          </p>
          <ol class="space-y-2 list-decimal list-inside">
            <li>Touchez le bouton <strong>Partager</strong> dans la barre Safari.</li>
            <li>Faites défiler et choisissez <strong>Sur l'écran d'accueil</strong>.</li>
            <li>Confirmez en touchant <strong>Ajouter</strong>.</li>
          </ol>
          <button
            type="button"
            data-action="close-modal"
            class="w-full min-h-[44px] bg-[#111111] text-[#FAF6EC] font-display text-lg font-bold uppercase border-2 border-[#111111]"
          >
            Compris
          </button>
        </div>
      `,
      'max-w-sm'
    );
  }

  return '';
}
