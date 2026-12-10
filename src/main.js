import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { store } from './store/colocStore.js';
import { escapeHtml, compressImageFile } from './utils/helpers.js';
import { icon } from './utils/icons.js';
import { renderAccueilView } from './views/accueilView.js';
import { renderChoresView } from './views/choresView.js';
import { renderExpensesView } from './views/expensesView.js';
import { renderTribunalView } from './views/tribunalView.js';
import { renderPenaltiesView } from './views/penaltiesView.js';
import { renderCasierView } from './views/casierView.js';
import { renderModal } from './components/modals.js';

registerSW({ immediate: true });

const TABS = [
  { id: 'accueil', label: 'Accueil', mobileLabel: 'Accueil', iconName: 'home' },
  { id: 'chores', label: 'Corvées', mobileLabel: 'Corvées', iconName: 'checkSquare' },
  { id: 'expenses', label: 'Dépenses', mobileLabel: 'Frais', iconName: 'wallet' },
  { id: 'tribunal', label: 'Tribunal', mobileLabel: 'Tribunal', iconName: 'gavel' },
  { id: 'penalties', label: 'Peines', mobileLabel: 'Peines', iconName: 'clock' },
  { id: 'casier', label: 'Casier', mobileLabel: 'Casier', iconName: 'folder' },
];

let pendingProofDataUrl = '';

function renderCloudOnboarding(state) {
  return `
    <div class="max-w-xl mx-auto court-box p-6 sm:p-8 space-y-6">
      <div class="border-b-2 border-[#111111] pb-4">
        <p class="font-mono text-xs font-semibold uppercase text-[#D1321D]">Compte Google connecté</p>
        <h1 class="text-3xl font-extrabold uppercase text-[#111111] mt-1">
          Bienvenue, ${escapeHtml(state.user?.displayName || 'Colocataire')}
        </h1>
        <p class="text-sm text-[#4B473F] mt-1">
          Créez votre colocation partagée ou rejoignez celle de vos amis avec un code d’invitation.
        </p>
      </div>

      <form id="form-create-cloud-coloc" class="space-y-3">
        <h2 class="text-xl font-bold uppercase text-[#111111]">Créer une colocation</h2>
        <input
          name="name"
          type="text"
          required
          maxlength="80"
          placeholder="Nom de la coloc (ex : L'APPART DES GROS BG)"
          class="w-full min-h-[44px] px-3.5 py-2 bg-[#EDE6D6] border-2 border-[#111111] text-sm text-[#111111] placeholder:text-[#6B6559] focus:outline-none focus:bg-white"
        />
        <input
          name="members"
          type="text"
          placeholder="Prénoms séparés par des virgules (ex : Antoine, Yannick, Adnan)"
          class="w-full min-h-[44px] px-3.5 py-2 bg-[#EDE6D6] border-2 border-[#111111] text-sm text-[#111111] placeholder:text-[#6B6559] focus:outline-none focus:bg-white"
        />
        <label class="flex items-center gap-2 text-xs text-[#4B473F] cursor-pointer">
          <input type="checkbox" name="importLocal" value="1" checked class="accent-[#111111]" />
          <span>Importer les données locales (L'APPART DES GROS BG)</span>
        </label>
        <button
          type="submit"
          class="w-full min-h-[44px] px-4 py-2.5 bg-[#111111] hover:bg-[#2B2B2B] text-[#FAF6EC] font-display text-lg font-bold uppercase tracking-wide transition-colors"
        >
          Créer la coloc cloud
        </button>
      </form>

      <form id="form-join-cloud-coloc" class="space-y-3 pt-4 border-t-2 border-[#111111]">
        <h2 class="text-xl font-bold uppercase text-[#111111]">Rejoindre avec un code</h2>
        <div class="flex gap-2">
          <input
            name="code"
            type="text"
            required
            placeholder="COLOC-XXXXXX"
            class="flex-1 min-h-[44px] px-3.5 py-2 bg-[#EDE6D6] border-2 border-[#111111] text-sm font-mono uppercase text-[#111111] placeholder:text-[#6B6559] focus:outline-none focus:bg-white"
          />
          <button
            type="submit"
            class="min-h-[44px] px-5 py-2.5 bg-[#D1321D] hover:bg-[#B22715] text-[#FAF6EC] font-display text-base font-bold uppercase whitespace-nowrap transition-colors"
          >
            Rejoindre
          </button>
        </div>
      </form>

      <div class="pt-3 border-t border-[#111111]/20 flex justify-end">
        <button
          type="button"
          data-action="sign-out"
          class="font-mono text-xs font-semibold text-[#4B473F] hover:text-[#111111] underline"
        >
          Revenir au mode local sans compte
        </button>
      </div>
    </div>
  `;
}

function renderActiveView(state) {
  if (state.mode === 'cloud' && !state.activeCloudColocId) {
    if (state.loadingCloud) {
      return `
        <div class="max-w-md mx-auto court-box p-8 text-center font-mono text-sm text-[#4B473F]">
          Chargement du greffe...
        </div>
      `;
    }
    return renderCloudOnboarding(state);
  }

  switch (state.activeTab) {
    case 'chores':
      return renderChoresView(state);
    case 'expenses':
      return renderExpensesView(state);
    case 'tribunal':
      return renderTribunalView(state);
    case 'penalties':
      return renderPenaltiesView(state);
    case 'casier':
      return renderCasierView(state);
    case 'accueil':
    default:
      return renderAccueilView(state);
  }
}

function renderInstallButton(state) {
  if (state.pwa.isInstalled) return '';
  if (state.pwa.deferredPrompt) {
    return `
      <button
        type="button"
        data-action="install-pwa"
        class="min-h-[38px] px-3 py-1.5 bg-[#D1321D] hover:bg-[#B22715] text-[#FAF6EC] font-mono text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-2 border-[#111111]"
      >
        ${icon('smartphone', 'w-3.5 h-3.5')}
        <span>Installer</span>
      </button>
    `;
  }
  if (state.pwa.isIOS) {
    return `
      <button
        type="button"
        data-action="open-modal"
        data-modal="iosInstall"
        class="min-h-[38px] px-3 py-1.5 bg-[#FAF6EC] border-2 border-[#111111] hover:bg-[#E5DEC9] text-[#111111] font-mono text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        ${icon('smartphone', 'w-3.5 h-3.5')}
        <span>Installer</span>
      </button>
    `;
  }
  return '';
}

function renderApp(state) {
  const root = document.getElementById('app');
  if (!root) return;

  const installBtn = renderInstallButton(state);

  root.innerHTML = `
    <div class="min-h-screen flex flex-col bg-[#EDE6D6] text-[#111111]">
      <!-- Masthead Top Bar -->
      <header class="sticky top-0 z-30 h-[54px] md:h-16 bg-[#FAF6EC] border-b-2 border-[#111111]">
        <div class="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#accueil"
            data-action="nav"
            data-tab="accueil"
            class="font-display text-2xl font-extrabold uppercase tracking-wide text-[#111111] whitespace-nowrap shrink-0"
          >
            La Coloc Court
          </a>

          <nav class="hidden md:flex items-center gap-6 font-mono text-xs font-semibold uppercase tracking-wide text-[#4B473F]">
            ${TABS.map((t) => {
              const active = state.activeTab === t.id;
              return `
                <button
                  type="button"
                  data-action="nav"
                  data-tab="${t.id}"
                  class="whitespace-nowrap shrink-0 transition-colors py-1.5 border-b-2 ${
                    active
                      ? 'text-[#D1321D] border-[#D1321D]'
                      : 'border-transparent hover:text-[#111111]'
                  }"
                >
                  ${t.label}
                </button>
              `;
            }).join('')}
          </nav>

          <div class="flex items-center gap-2 shrink-0">
            ${installBtn}
            <button
              type="button"
              data-action="open-modal"
              data-modal="colocSettings"
              class="min-h-[38px] px-3.5 py-1.5 bg-[#111111] hover:bg-[#2B2B2B] text-[#FAF6EC] font-mono text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              ${icon('cloud', 'w-3.5 h-3.5')}
              <span>${state.user ? 'Sync Cloud' : 'Connexion'}</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Contenu principal -->
      <main class="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:py-8">
        ${renderActiveView(state)}
      </main>

      <!-- Barre de navigation mobile en zone pouce -->
      <nav
        aria-label="Navigation principale"
        class="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF6EC] border-t-2 border-[#111111] pb-safe"
      >
        <div class="grid grid-cols-6 items-center h-[58px] divide-x divide-[#111111]/15">
          ${TABS.map((t) => {
            const active = state.activeTab === t.id;
            return `
              <button
                type="button"
                data-action="nav"
                data-tab="${t.id}"
                class="min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'bg-[#111111] text-[#FAF6EC]' : 'text-[#4B473F]'
                }"
              >
                ${icon(t.iconName, 'w-4 h-4')}
                <span class="font-mono text-[9px] font-semibold uppercase tracking-tight leading-none">${t.mobileLabel}</span>
              </button>
            `;
          }).join('')}
        </div>
      </nav>

      <!-- Indicateur hors-ligne -->
      ${
        !state.isOnline
          ? `
            <div class="fixed bottom-[70px] md:bottom-4 left-4 z-50 flex items-center gap-2 bg-[#111111] border-2 border-[#D1321D] px-3.5 py-2 font-mono text-xs font-semibold text-[#FAF6EC] shadow-[3px_3px_0px_#D1321D]">
              ${icon('wifiOff', 'w-3.5 h-3.5 text-[#D1321D]')}
              <span>Hors ligne · Registre local</span>
            </div>
          `
          : ''
      }

      <!-- Toast -->
      ${
        state.toast
          ? `
            <div class="fixed bottom-[70px] md:bottom-5 right-4 z-50 max-w-sm border-2 border-[#111111] px-4 py-3 font-mono text-xs font-semibold shadow-[4px_4px_0px_#111111] ${
              state.toast.type === 'error'
                ? 'bg-[#D1321D] text-[#FAF6EC]'
                : state.toast.type === 'success'
                ? 'bg-[#17594A] text-[#FAF6EC]'
                : 'bg-[#111111] text-[#FAF6EC]'
            }">
              ${escapeHtml(state.toast.message)}
            </div>
          `
          : ''
      }

      ${renderModal(state)}
    </div>
  `;
}

// Gestionnaire global des clics
document.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;

  if (action === 'nav') {
    event.preventDefault();
    store.setTab(target.dataset.tab);
    return;
  }

  if (action === 'set-actor') {
    store.setActiveActor(target.dataset.id);
    return;
  }

  if (action === 'open-modal') {
    pendingProofDataUrl = '';
    store.openModal(target.dataset.modal, { ...target.dataset });
    return;
  }

  if (action === 'close-modal') {
    pendingProofDataUrl = '';
    store.closeModal();
    return;
  }

  if (action === 'close-modal-backdrop') {
    if (event.target === target) {
      pendingProofDataUrl = '';
      store.closeModal();
    }
    return;
  }

  if (action === 'install-pwa') {
    await store.installPWA();
    return;
  }

  if (action === 'sign-in') {
    await store.signIn();
    return;
  }

  if (action === 'sign-out') {
    await store.signOutUser();
    store.closeModal();
    return;
  }

  if (action === 'select-coloc') {
    await store.selectCloudColoc(target.dataset.id);
    store.closeModal();
    return;
  }

  if (action === 'copy-code') {
    const code = target.dataset.code || '';
    if (navigator.clipboard && code) {
      await navigator.clipboard.writeText(code);
      store.showToast(`Code ${code} copié.`, 'success');
    }
    return;
  }

  if (action === 'delete-chore') {
    await store.deleteChore(target.dataset.id);
    return;
  }

  if (action === 'delete-expense') {
    await store.deleteExpense(target.dataset.id);
    return;
  }

  if (action === 'settle-debt') {
    const fromId = target.dataset.from;
    const toId = target.dataset.to;
    const amount = Number(target.dataset.amount);
    const fromName = store.state.members.find((m) => m.id === fromId)?.name || '?';
    const toName = store.state.members.find((m) => m.id === toId)?.name || '?';
    await store.addExpense({
      title: `Remboursement ${fromName} → ${toName}`,
      amount,
      paidByMemberId: fromId,
      splitAmongIds: [toId],
      category: 'autre',
      isSettlement: true,
    });
    return;
  }

  if (action === 'vote-case') {
    await store.castVote(
      target.dataset.id,
      target.dataset.voter || store.state.activeActorId,
      target.dataset.choice
    );
    return;
  }

  if (action === 'close-verdict') {
    await store.closeCaseVerdict(target.dataset.id);
    return;
  }

  if (action === 'delete-case') {
    await store.deleteCase(target.dataset.id);
    return;
  }

  if (action === 'advance-penalty') {
    await store.advancePenaltyDay(target.dataset.id);
    return;
  }

  if (action === 'delete-penalty') {
    await store.deletePenalty(target.dataset.id);
    return;
  }

  if (action === 'delete-member') {
    await store.deleteMember(target.dataset.id);
    return;
  }

  if (action === 'load-demo') {
    await store.loadDemoData();
    return;
  }

  if (action === 'clear-all') {
    store.clearAllLocal();
  }
});

// Compression de la photo preuve dès sélection
document.addEventListener('change', async (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.id !== 'proof-file-input') return;
  const file = input.files?.[0];
  if (!file) return;

  try {
    pendingProofDataUrl = await compressImageFile(file);
    const wrap = document.getElementById('proof-preview-wrap');
    const img = document.getElementById('proof-preview-img');
    if (wrap && img) {
      img.setAttribute('src', pendingProofDataUrl);
      wrap.classList.remove('hidden');
    }
  } catch (err) {
    console.error(err);
    store.showToast('Impossible de traiter cette photo.', 'error');
  }
});

// Soumission des formulaires
document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  const fd = new FormData(form);

  if (form.id === 'form-proof-chore') {
    const choreId = form.dataset.choreId;
    if (!pendingProofDataUrl) {
      store.showToast('Ajoutez une photo preuve avant de valider.', 'error');
      return;
    }
    await store.completeChoreWithPhoto(choreId, pendingProofDataUrl);
    pendingProofDataUrl = '';
    return;
  }

  if (form.id === 'form-new-chore') {
    const rotationOrder = fd.getAll('rotation').map(String);
    if (rotationOrder.length === 0) {
      store.showToast('Sélectionnez au moins un colocataire.', 'error');
      return;
    }
    await store.addChore({
      title: fd.get('title'),
      frequency: fd.get('frequency'),
      dueDate: fd.get('dueDate'),
      rotationOrder,
    });
    return;
  }

  if (form.id === 'form-new-expense') {
    const splitAmongIds = fd.getAll('split').map(String);
    if (splitAmongIds.length === 0) {
      store.showToast('Sélectionnez au moins une personne concernée.', 'error');
      return;
    }
    await store.addExpense({
      title: fd.get('title'),
      amount: fd.get('amount'),
      category: fd.get('category'),
      paidByMemberId: fd.get('paidByMemberId'),
      splitAmongIds,
    });
    return;
  }

  if (form.id === 'form-new-case') {
    const plaintiffId = String(fd.get('plaintiffId'));
    const accusedId = String(fd.get('accusedId'));
    if (plaintiffId === accusedId) {
      store.showToast('Le plaignant et l’accusé doivent être différents.', 'error');
      return;
    }
    await store.fileComplaint({
      title: fd.get('title'),
      description: fd.get('description'),
      plaintiffId,
      accusedId,
      proposedPenalty: fd.get('proposedPenalty'),
    });
    return;
  }

  if (form.id === 'form-defense-case') {
    await store.submitDefense(form.dataset.caseId, fd.get('defenseText'));
    return;
  }

  if (form.id === 'form-new-penalty') {
    await store.addPenalty({
      title: fd.get('title'),
      memberId: fd.get('memberId'),
      daysTotal: fd.get('daysTotal'),
    });
    return;
  }

  if (form.id === 'form-new-member') {
    await store.addMember({
      name: fd.get('name'),
      color: fd.get('color'),
    });
    return;
  }

  if (form.id === 'form-create-cloud-coloc') {
    const rawMembers = String(fd.get('members') || '');
    const memberNames = rawMembers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await store.createCloudColoc({
      name: fd.get('name'),
      memberNames,
      importCurrentLocal: fd.get('importLocal') === '1',
    });
    return;
  }

  if (form.id === 'form-join-cloud-coloc') {
    await store.joinCloudColoc(fd.get('code'));
  }
});

store.subscribe(renderApp);
renderApp(store.state);
store.init();
