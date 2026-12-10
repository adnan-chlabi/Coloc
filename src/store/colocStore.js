import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  arrayUnion,
} from 'firebase/firestore';
import {
  db,
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  logOut,
  handleFirestoreError,
  OperationType,
} from '../firebase.js';
import { createDemoColocState, createEmptyColocState } from '../data/demoColoc.js';
import {
  generateId,
  generateInviteCode,
  todayISO,
  addDaysISO,
  frequencyToDays,
  MEMBER_COLORS,
  computeMemberBadges,
  computeBalancesAndSettlements,
} from '../utils/helpers.js';

const LOCAL_STORAGE_KEY = 'coloc_court_local_v3';
const ACTIVE_ACTOR_KEY = 'coloc_court_actor_v3';

function loadLocalData() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.coloc && Array.isArray(parsed.members)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Impossible de lire le stockage local:', e);
  }
  const empty = createEmptyColocState();
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(empty));
  return empty;
}

function saveLocalData(data) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Impossible de sauvegarder localement:', e);
  }
}

export class ColocStore {
  constructor() {
    this.listeners = new Set();
    this.unsubSubcollections = [];

    const initialLocal = loadLocalData();

    this.state = {
      activeTab: 'accueil',
      authReady: false,
      user: null,
      mode: 'local', // 'local' | 'cloud'
      cloudColocs: [],
      activeCloudColocId: '',
      coloc: initialLocal.coloc,
      members: initialLocal.members || [],
      chores: initialLocal.chores || [],
      expenses: initialLocal.expenses || [],
      cases: initialLocal.cases || [],
      penalties: initialLocal.penalties || [],
      activeActorId: localStorage.getItem(ACTIVE_ACTOR_KEY) || initialLocal.members?.[0]?.id || '',
      loadingCloud: false,
      toast: null,
      modal: null,
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      pwa: {
        deferredPrompt: null,
        isInstalled:
          typeof window !== 'undefined' &&
          (window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true),
        isIOS:
          typeof window !== 'undefined' &&
          /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase()),
      },
    };

    this._toastTimer = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => fn(this.state));
  }

  setState(patch) {
    Object.assign(this.state, patch);
    this.emit();
  }

  showToast(message, type = 'info') {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this.setState({ toast: { message, type } });
    this._toastTimer = setTimeout(() => {
      this.setState({ toast: null });
    }, 3500);
  }

  init() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.setState({ isOnline: true }));
      window.addEventListener('offline', () => this.setState({ isOnline: false }));

      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.state.pwa.deferredPrompt = e;
        this.emit();
      });

      window.addEventListener('appinstalled', () => {
        this.state.pwa.isInstalled = true;
        this.state.pwa.deferredPrompt = null;
        this.emit();
        this.showToast('La Coloc Court installée sur votre appareil.', 'success');
      });
    }

    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        this.clearCloudSubscriptions();
        const local = loadLocalData();
        this.setState({
          authReady: true,
          user: null,
          mode: 'local',
          cloudColocs: [],
          activeCloudColocId: '',
          coloc: local.coloc,
          members: local.members || [],
          chores: local.chores || [],
          expenses: local.expenses || [],
          cases: local.cases || [],
          penalties: local.penalties || [],
          activeActorId: this._resolveActorId(local.members || [], this.state.activeActorId),
          loadingCloud: false,
        });
        return;
      }

      this.setState({ authReady: true, user, loadingCloud: true });
      await this.loadCloudColocsForUser(user);
    });
  }

  _resolveActorId(members, currentActorId) {
    if (members.some((m) => m.id === currentActorId)) return currentActorId;
    return members[0]?.id || '';
  }

  setTab(tab) {
    this.setState({ activeTab: tab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setActiveActor(memberId) {
    localStorage.setItem(ACTIVE_ACTOR_KEY, memberId);
    this.setState({ activeActorId: memberId });
  }

  openModal(name, data = null) {
    this.setState({ modal: { name, data } });
  }

  closeModal() {
    this.setState({ modal: null });
  }

  async installPWA() {
    const promptEvent = this.state.pwa.deferredPrompt;
    if (!promptEvent) {
      if (this.state.pwa.isIOS) {
        this.openModal('iosInstall');
      }
      return false;
    }
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      this.state.pwa.isInstalled = true;
      this.state.pwa.deferredPrompt = null;
      this.emit();
      return true;
    }
    return false;
  }

  async signIn() {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      this.showToast('Connexion Google annulée ou bloquée.', 'error');
    }
  }

  async signOutUser() {
    try {
      await logOut();
      this.showToast('Déconnecté — passage en mode local.', 'info');
    } catch (err) {
      console.error(err);
      this.showToast('Erreur lors de la déconnexion.', 'error');
    }
  }

  clearCloudSubscriptions() {
    this.unsubSubcollections.forEach((unsub) => {
      try {
        unsub();
      } catch (e) {
        // ignore
      }
    });
    this.unsubSubcollections = [];
  }

  async loadCloudColocsForUser(user) {
    const uid = user?.uid;
    if (!uid) return;

    try {
      const colocsQ = query(
        collection(db, 'colocs'),
        where('memberUids', 'array-contains', uid),
        limit(20)
      );
      const snap = await getDocs(colocsQ);
      const cloudColocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

      let preferredColocId = '';
      try {
        const prefSnap = await getDoc(doc(db, 'users', uid));
        if (prefSnap.exists()) {
          preferredColocId = prefSnap.data().activeColocId || '';
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      if (cloudColocs.length === 0) {
        this.clearCloudSubscriptions();
        this.setState({
          mode: 'cloud',
          cloudColocs: [],
          activeCloudColocId: '',
          loadingCloud: false,
          coloc: { id: '', name: 'Aucune coloc cloud', inviteCode: '' },
          members: [],
          chores: [],
          expenses: [],
          cases: [],
          penalties: [],
        });
        return;
      }

      const target =
        cloudColocs.find((c) => c.id === preferredColocId) || cloudColocs[0];

      this.setState({ cloudColocs, loadingCloud: false });
      await this.selectCloudColoc(target.id, target);
    } catch (err) {
      this.setState({ loadingCloud: false });
      try {
        handleFirestoreError(err, OperationType.LIST, 'colocs');
      } catch (wrapped) {
        this.showToast('Impossible de charger vos colocs cloud.', 'error');
      }
    }
  }

  async selectCloudColoc(colocId, colocObj = null) {
    const uid = this.state.user?.uid;
    if (!uid || !colocId) return;

    this.clearCloudSubscriptions();

    const colocData =
      colocObj || this.state.cloudColocs.find((c) => c.id === colocId);
    if (!colocData) return;

    try {
      const prefRef = doc(db, 'users', uid);
      const existingPref = await getDoc(prefRef);
      if (existingPref.exists()) {
        await updateDoc(prefRef, {
          activeColocId: colocId,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(prefRef, {
          uid,
          activeColocId: colocId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Preference sync warning:', err);
    }

    this.setState({
      mode: 'cloud',
      activeCloudColocId: colocId,
      coloc: {
        id: colocId,
        name: colocData.name,
        inviteCode: colocData.inviteCode,
        ownerId: colocData.ownerId,
      },
    });

    const subNames = ['members', 'chores', 'expenses', 'cases', 'penalties'];
    subNames.forEach((sub) => {
      const path = `colocs/${colocId}/${sub}`;
      const q = query(collection(db, path), limit(100));
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
          const patch = { [sub]: items };
          if (sub === 'members') {
            patch.activeActorId = this._resolveActorId(items, this.state.activeActorId);
          }
          this.setState(patch);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
      this.unsubSubcollections.push(unsub);
    });
  }

  async createCloudColoc({ name, memberNames = [], importCurrentLocal = false }) {
    const uid = this.state.user?.uid;
    if (!uid) {
      this.showToast('Connectez-vous avec Google pour créer une coloc partagée.', 'error');
      return;
    }

    const cleanName = String(name || '').trim().slice(0, 80);
    if (!cleanName) return;

    const colocId = generateId('coloc');
    const inviteCode = generateInviteCode();

    try {
      const batch = writeBatch(db);
      const colocRef = doc(db, 'colocs', colocId);
      const inviteRef = doc(db, 'invites', inviteCode);

      batch.set(colocRef, {
        name: cleanName,
        inviteCode,
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(inviteRef, {
        inviteCode,
        colocId,
        colocName: cleanName,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });

      if (importCurrentLocal) {
        const local = loadLocalData();
        (local.members || []).slice(0, 20).forEach((m) => {
          batch.set(doc(db, `colocs/${colocId}/members`, m.id), {
            name: String(m.name).slice(0, 50),
            color: String(m.color || '#C23B22').slice(0, 20),
            linkedUid: '',
            choresDone: Number(m.choresDone) || 0,
            convictionsCount: Number(m.convictionsCount) || 0,
            acquittalsCount: Number(m.acquittalsCount) || 0,
            penaltiesDone: Number(m.penaltiesDone) || 0,
            badges: Array.isArray(m.badges) ? m.badges.slice(0, 12) : [],
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        (local.chores || []).slice(0, 30).forEach((ch) => {
          batch.set(doc(db, `colocs/${colocId}/chores`, ch.id), {
            title: String(ch.title).slice(0, 100),
            frequency: ['daily', 'weekly', 'biweekly'].includes(ch.frequency) ? ch.frequency : 'weekly',
            rotationOrder: ch.rotationOrder?.length ? ch.rotationOrder.slice(0, 20) : [local.members[0]?.id || 'mem_1'],
            currentIndex: Math.max(0, Number(ch.currentIndex) || 0),
            assignedMemberId: ch.assignedMemberId || local.members[0]?.id || 'mem_1',
            dueDate: ch.dueDate || todayISO(),
            status: ch.status === 'done' ? 'done' : 'pending',
            proofPhoto: String(ch.proofPhoto || '').slice(0, 145000),
            lastCompletedBy: String(ch.lastCompletedBy || ''),
            lastCompletedAt: String(ch.lastCompletedAt || ''),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        (local.expenses || []).slice(0, 40).forEach((ex) => {
          batch.set(doc(db, `colocs/${colocId}/expenses`, ex.id), {
            title: String(ex.title).slice(0, 100),
            amount: Math.max(0.01, Number(ex.amount) || 1),
            paidByMemberId: ex.paidByMemberId,
            splitAmongIds: ex.splitAmongIds.slice(0, 20),
            category: ['courses', 'factures', 'menage', 'loisirs', 'autre'].includes(ex.category) ? ex.category : 'autre',
            date: ex.date || todayISO(),
            isSettlement: Boolean(ex.isSettlement),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        (local.cases || []).slice(0, 30).forEach((c) => {
          batch.set(doc(db, `colocs/${colocId}/cases`, c.id), {
            title: String(c.title).slice(0, 120),
            description: String(c.description || '').slice(0, 600),
            plaintiffId: c.plaintiffId,
            accusedId: c.accusedId,
            proposedPenalty: String(c.proposedPenalty || 'Punition de la coloc').slice(0, 160),
            defenseText: String(c.defenseText || '').slice(0, 600),
            defenseSubmitted: Boolean(c.defenseSubmitted),
            status: ['defense', 'voting', 'closed'].includes(c.status) ? c.status : 'defense',
            guiltyVoterIds: Array.isArray(c.guiltyVoterIds) ? c.guiltyVoterIds.slice(0, 20) : [],
            innocentVoterIds: Array.isArray(c.innocentVoterIds) ? c.innocentVoterIds.slice(0, 20) : [],
            verdict: ['pending', 'guilty', 'innocent'].includes(c.verdict) ? c.verdict : 'pending',
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        (local.penalties || []).slice(0, 30).forEach((p) => {
          batch.set(doc(db, `colocs/${colocId}/penalties`, p.id), {
            title: String(p.title).slice(0, 160),
            memberId: p.memberId,
            caseId: String(p.caseId || ''),
            daysTotal: Math.max(1, Math.min(30, Math.round(Number(p.daysTotal) || 1))),
            daysDone: Math.max(0, Math.round(Number(p.daysDone) || 0)),
            status: p.status === 'completed' ? 'completed' : 'active',
            proofNote: String(p.proofNote || '').slice(0, 200),
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      } else {
        const cleanNames = memberNames
          .map((n) => n.trim())
          .filter(Boolean)
          .slice(0, 20);
        const namesToUse = cleanNames.length > 0 ? cleanNames : [this.state.user.displayName?.split(' ')[0] || 'Moi'];

        namesToUse.forEach((mName, idx) => {
          const mId = generateId('mem');
          batch.set(doc(db, `colocs/${colocId}/members`, mId), {
            name: mName.slice(0, 50),
            color: MEMBER_COLORS[idx % MEMBER_COLORS.length],
            linkedUid: idx === 0 ? uid : '',
            choresDone: 0,
            convictionsCount: 0,
            acquittalsCount: 0,
            penaltiesDone: 0,
            badges: ['Nouveau Suspect'],
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }

      await batch.commit();
      this.closeModal();
      await this.loadCloudColocsForUser(this.state.user);
      this.showToast(`Coloc "${cleanName}" créée (code : ${inviteCode}).`, 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `colocs/${colocId}`);
    }
  }

  async joinCloudColoc(rawCode) {
    const uid = this.state.user?.uid;
    if (!uid) return;
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return;

    try {
      const inviteSnap = await getDoc(doc(db, 'invites', code));
      if (!inviteSnap.exists()) {
        this.showToast('Code d’invitation introuvable.', 'error');
        return;
      }
      const { colocId, colocName } = inviteSnap.data();
      await updateDoc(doc(db, 'colocs', colocId), {
        memberUids: arrayUnion(uid),
        updatedAt: serverTimestamp(),
      });
      this.closeModal();
      await this.loadCloudColocsForUser(this.state.user);
      this.showToast(`Vous avez rejoint "${colocName}".`, 'success');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `invites/${code}`);
      } catch (e) {
        this.showToast('Impossible de rejoindre cette coloc.', 'error');
      }
    }
  }

  // --- Helper pour muter l'état local ou cloud ---

  _mutateLocal(updater) {
    const next = updater({
      coloc: this.state.coloc,
      members: [...this.state.members],
      chores: [...this.state.chores],
      expenses: [...this.state.expenses],
      cases: [...this.state.cases],
      penalties: [...this.state.penalties],
    });
    saveLocalData(next);
    this.setState({
      coloc: next.coloc,
      members: next.members,
      chores: next.chores,
      expenses: next.expenses,
      cases: next.cases,
      penalties: next.penalties,
      activeActorId: this._resolveActorId(next.members, this.state.activeActorId),
    });
  }

  _isCloudActive() {
    return this.state.mode === 'cloud' && Boolean(this.state.activeCloudColocId) && Boolean(this.state.user);
  }

  // --- Membres ---

  async addMember({ name, color }) {
    const cleanName = String(name || '').trim().slice(0, 50);
    if (!cleanName) return;
    const pickedColor = color || MEMBER_COLORS[this.state.members.length % MEMBER_COLORS.length];
    const id = generateId('mem');

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/members`;
      try {
        await setDoc(doc(db, path, id), {
          name: cleanName,
          color: pickedColor,
          linkedUid: '',
          choresDone: 0,
          convictionsCount: 0,
          acquittalsCount: 0,
          penaltiesDone: 0,
          badges: ['Nouveau Suspect'],
          createdBy: this.state.user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${path}/${id}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.members.push({
          id,
          name: cleanName,
          color: pickedColor,
          linkedUid: '',
          choresDone: 0,
          convictionsCount: 0,
          acquittalsCount: 0,
          penaltiesDone: 0,
          badges: ['Nouveau Suspect'],
        });
        return d;
      });
    }
    this.closeModal();
    this.showToast(`${cleanName} ajouté(e) à la coloc.`, 'success');
  }

  async deleteMember(memberId) {
    if (this.state.members.length <= 1) {
      this.showToast('Il faut au moins un colocataire.', 'error');
      return;
    }

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/members`;
      try {
        await deleteDoc(doc(db, path, memberId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${memberId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.members = d.members.filter((m) => m.id !== memberId);
        return d;
      });
    }
    this.showToast('Colocataire retiré.', 'info');
  }

  // --- Corvées ---

  async addChore({ title, frequency, rotationOrder, dueDate }) {
    const cleanTitle = String(title || '').trim().slice(0, 100);
    if (!cleanTitle || !rotationOrder || rotationOrder.length === 0) return;

    const id = generateId('chore');
    const assignedMemberId = rotationOrder[0];
    const cleanDue = dueDate || todayISO();

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/chores`;
      try {
        await setDoc(doc(db, path, id), {
          title: cleanTitle,
          frequency,
          rotationOrder: rotationOrder.slice(0, 20),
          currentIndex: 0,
          assignedMemberId,
          dueDate: cleanDue,
          status: 'pending',
          proofPhoto: '',
          lastCompletedBy: '',
          lastCompletedAt: '',
          createdBy: this.state.user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${path}/${id}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.chores.push({
          id,
          title: cleanTitle,
          frequency,
          rotationOrder: rotationOrder.slice(0, 20),
          currentIndex: 0,
          assignedMemberId,
          dueDate: cleanDue,
          status: 'pending',
          proofPhoto: '',
          lastCompletedBy: '',
          lastCompletedAt: '',
        });
        return d;
      });
    }
    this.closeModal();
    this.showToast('Corvée ajoutée au planning tournant.', 'success');
  }

  async completeChoreWithPhoto(choreId, proofPhotoDataUrl) {
    const chore = this.state.chores.find((c) => c.id === choreId);
    if (!chore) return;

    const completedById = chore.assignedMemberId;
    const rotation = (chore.rotationOrder || []).filter((id) =>
      this.state.members.some((m) => m.id === id)
    );
    const effectiveRotation = rotation.length > 0 ? rotation : this.state.members.map((m) => m.id);
    const nextIndex = (Number(chore.currentIndex || 0) + 1) % effectiveRotation.length;
    const nextMemberId = effectiveRotation[nextIndex];
    const nextDue = addDaysISO(todayISO(), frequencyToDays(chore.frequency));
    const safePhoto = String(proofPhotoDataUrl || '').slice(0, 148000);
    const nowStr = todayISO();

    const completedMember = this.state.members.find((m) => m.id === completedById);
    const { netByMemberId } = computeBalancesAndSettlements(this.state.members, this.state.expenses);

    if (this._isCloudActive()) {
      const colocId = this.state.activeCloudColocId;
      try {
        await updateDoc(doc(db, `colocs/${colocId}/chores`, choreId), {
          currentIndex: nextIndex,
          assignedMemberId: nextMemberId,
          dueDate: nextDue,
          status: 'pending',
          proofPhoto: safePhoto,
          lastCompletedBy: completedById,
          lastCompletedAt: nowStr,
          updatedAt: serverTimestamp(),
        });

        if (completedMember) {
          const nextChoresDone = (completedMember.choresDone || 0) + 1;
          const nextBadges = computeMemberBadges(
            { ...completedMember, choresDone: nextChoresDone },
            netByMemberId[completedMember.id] || 0
          );
          await updateDoc(doc(db, `colocs/${colocId}/members`, completedMember.id), {
            choresDone: nextChoresDone,
            badges: nextBadges,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `colocs/${colocId}/chores/${choreId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.chores = d.chores.map((c) =>
          c.id === choreId
            ? {
                ...c,
                currentIndex: nextIndex,
                assignedMemberId: nextMemberId,
                dueDate: nextDue,
                status: 'pending',
                proofPhoto: safePhoto,
                lastCompletedBy: completedById,
                lastCompletedAt: nowStr,
              }
            : c
        );
        d.members = d.members.map((m) => {
          if (m.id !== completedById) return m;
          const nextChoresDone = (m.choresDone || 0) + 1;
          return {
            ...m,
            choresDone: nextChoresDone,
            badges: computeMemberBadges({ ...m, choresDone: nextChoresDone }, netByMemberId[m.id] || 0),
          };
        });
        return d;
      });
    }

    const nextPerson = this.state.members.find((m) => m.id === nextMemberId);
    this.closeModal();
    this.showToast(
      `Preuve enregistrée ! Prochain tour : ${nextPerson ? nextPerson.name : 'suivant'}.`,
      'success'
    );
  }

  async deleteChore(choreId) {
    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/chores`;
      try {
        await deleteDoc(doc(db, path, choreId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${choreId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.chores = d.chores.filter((c) => c.id !== choreId);
        return d;
      });
    }
    this.showToast('Corvée supprimée.', 'info');
  }

  // --- Dépenses ---

  async addExpense({ title, amount, paidByMemberId, splitAmongIds, category = 'courses', isSettlement = false }) {
    const cleanTitle = String(title || '').trim().slice(0, 100);
    const numAmount = Math.round(Number(amount) * 100) / 100;
    if (!cleanTitle || !numAmount || numAmount <= 0 || !paidByMemberId || !splitAmongIds?.length) {
      return;
    }

    const id = generateId('exp');
    const date = todayISO();

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/expenses`;
      try {
        await setDoc(doc(db, path, id), {
          title: cleanTitle,
          amount: numAmount,
          paidByMemberId,
          splitAmongIds: splitAmongIds.slice(0, 20),
          category,
          date,
          isSettlement: Boolean(isSettlement),
          createdBy: this.state.user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${path}/${id}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.expenses.unshift({
          id,
          title: cleanTitle,
          amount: numAmount,
          paidByMemberId,
          splitAmongIds: splitAmongIds.slice(0, 20),
          category,
          date,
          isSettlement: Boolean(isSettlement),
        });
        return d;
      });
    }

    this.closeModal();
    this.showToast(isSettlement ? 'Remboursement enregistré.' : 'Dépense ajoutée.', 'success');
  }

  async deleteExpense(expenseId) {
    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/expenses`;
      try {
        await deleteDoc(doc(db, path, expenseId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${expenseId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.expenses = d.expenses.filter((e) => e.id !== expenseId);
        return d;
      });
    }
    this.showToast('Dépense supprimée.', 'info');
  }

  // --- Tribunal ---

  async fileComplaint({ title, description, plaintiffId, accusedId, proposedPenalty }) {
    const cleanTitle = String(title || '').trim().slice(0, 120);
    const cleanPenalty = String(proposedPenalty || '').trim().slice(0, 160);
    if (!cleanTitle || !plaintiffId || !accusedId || plaintiffId === accusedId || !cleanPenalty) {
      return;
    }

    const id = generateId('case');
    const cleanDesc = String(description || '').trim().slice(0, 600);

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/cases`;
      try {
        await setDoc(doc(db, path, id), {
          title: cleanTitle,
          description: cleanDesc,
          plaintiffId,
          accusedId,
          proposedPenalty: cleanPenalty,
          defenseText: '',
          defenseSubmitted: false,
          status: 'defense',
          guiltyVoterIds: [],
          innocentVoterIds: [],
          verdict: 'pending',
          createdBy: this.state.user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${path}/${id}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.cases.unshift({
          id,
          title: cleanTitle,
          description: cleanDesc,
          plaintiffId,
          accusedId,
          proposedPenalty: cleanPenalty,
          defenseText: '',
          defenseSubmitted: false,
          status: 'defense',
          guiltyVoterIds: [],
          innocentVoterIds: [],
          verdict: 'pending',
        });
        return d;
      });
    }

    this.closeModal();
    this.showToast('Plainte déposée ! L’accusé doit présenter sa défense.', 'success');
  }

  async submitDefense(caseId, defenseText) {
    const cleanDefense = String(defenseText || '').trim().slice(0, 600);
    if (!cleanDefense) return;

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/cases`;
      try {
        await updateDoc(doc(db, path, caseId), {
          defenseText: cleanDefense,
          defenseSubmitted: true,
          status: 'voting',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `${path}/${caseId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.cases = d.cases.map((c) =>
          c.id === caseId
            ? { ...c, defenseText: cleanDefense, defenseSubmitted: true, status: 'voting' }
            : c
        );
        return d;
      });
    }

    this.closeModal();
    this.showToast('Défense enregistrée. Les colocataires peuvent voter.', 'success');
  }

  async castVote(caseId, voterMemberId, choice) {
    const courtCase = this.state.cases.find((c) => c.id === caseId);
    if (!courtCase || courtCase.status !== 'voting') return;
    if (voterMemberId === courtCase.accusedId) {
      this.showToast('L’accusé ne peut pas voter à son propre procès.', 'error');
      return;
    }

    const nextGuilty = (courtCase.guiltyVoterIds || []).filter((id) => id !== voterMemberId);
    const nextInnocent = (courtCase.innocentVoterIds || []).filter((id) => id !== voterMemberId);
    if (choice === 'guilty') nextGuilty.push(voterMemberId);
    else nextInnocent.push(voterMemberId);

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/cases`;
      try {
        await updateDoc(doc(db, path, caseId), {
          guiltyVoterIds: nextGuilty,
          innocentVoterIds: nextInnocent,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `${path}/${caseId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.cases = d.cases.map((c) =>
          c.id === caseId
            ? { ...c, guiltyVoterIds: nextGuilty, innocentVoterIds: nextInnocent }
            : c
        );
        return d;
      });
    }
  }

  async closeCaseVerdict(caseId) {
    const courtCase = this.state.cases.find((c) => c.id === caseId);
    if (!courtCase || courtCase.status === 'closed') return;

    const guiltyVotes = (courtCase.guiltyVoterIds || []).length;
    const innocentVotes = (courtCase.innocentVoterIds || []).length;
    const verdict = guiltyVotes >= innocentVotes && guiltyVotes > 0 ? 'guilty' : 'innocent';

    const accusedMember = this.state.members.find((m) => m.id === courtCase.accusedId);
    const { netByMemberId } = computeBalancesAndSettlements(this.state.members, this.state.expenses);

    const matchDays = courtCase.proposedPenalty.match(/(\d+)/);
    const parsedDays = matchDays ? Math.max(1, Math.min(30, parseInt(matchDays[1], 10))) : 3;
    const newPenaltyId = generateId('pen');

    if (this._isCloudActive()) {
      const colocId = this.state.activeCloudColocId;
      try {
        await updateDoc(doc(db, `colocs/${colocId}/cases`, caseId), {
          status: 'closed',
          verdict,
          updatedAt: serverTimestamp(),
        });

        if (accusedMember) {
          const nextConvictions =
            (accusedMember.convictionsCount || 0) + (verdict === 'guilty' ? 1 : 0);
          const nextAcquittals =
            (accusedMember.acquittalsCount || 0) + (verdict === 'innocent' ? 1 : 0);
          const nextBadges = computeMemberBadges(
            {
              ...accusedMember,
              convictionsCount: nextConvictions,
              acquittalsCount: nextAcquittals,
            },
            netByMemberId[accusedMember.id] || 0
          );

          await updateDoc(doc(db, `colocs/${colocId}/members`, accusedMember.id), {
            convictionsCount: nextConvictions,
            acquittalsCount: nextAcquittals,
            badges: nextBadges,
            updatedAt: serverTimestamp(),
          });
        }

        if (verdict === 'guilty') {
          await setDoc(doc(db, `colocs/${colocId}/penalties`, newPenaltyId), {
            title: courtCase.proposedPenalty.slice(0, 160),
            memberId: courtCase.accusedId,
            caseId,
            daysTotal: parsedDays,
            daysDone: 0,
            status: 'active',
            proofNote: '',
            createdBy: this.state.user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `colocs/${colocId}/cases/${caseId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.cases = d.cases.map((c) =>
          c.id === caseId ? { ...c, status: 'closed', verdict } : c
        );
        d.members = d.members.map((m) => {
          if (m.id !== courtCase.accusedId) return m;
          const nextConvictions = (m.convictionsCount || 0) + (verdict === 'guilty' ? 1 : 0);
          const nextAcquittals = (m.acquittalsCount || 0) + (verdict === 'innocent' ? 1 : 0);
          return {
            ...m,
            convictionsCount: nextConvictions,
            acquittalsCount: nextAcquittals,
            badges: computeMemberBadges(
              { ...m, convictionsCount: nextConvictions, acquittalsCount: nextAcquittals },
              netByMemberId[m.id] || 0
            ),
          };
        });
        if (verdict === 'guilty') {
          d.penalties.unshift({
            id: newPenaltyId,
            title: courtCase.proposedPenalty.slice(0, 160),
            memberId: courtCase.accusedId,
            caseId,
            daysTotal: parsedDays,
            daysDone: 0,
            status: 'active',
            proofNote: '',
          });
        }
        return d;
      });
    }

    this.showToast(
      verdict === 'guilty'
        ? `Verdict : COUPABLE ! Peine ajoutée au registre.`
        : `Verdict : INNOCENT ! Accusé acquitté.`,
      verdict === 'guilty' ? 'error' : 'success'
    );
  }

  async deleteCase(caseId) {
    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/cases`;
      try {
        await deleteDoc(doc(db, path, caseId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${caseId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.cases = d.cases.filter((c) => c.id !== caseId);
        return d;
      });
    }
  }

  // --- Peines / Punitions ---

  async addPenalty({ title, memberId, daysTotal, caseId = '' }) {
    const cleanTitle = String(title || '').trim().slice(0, 160);
    const total = Math.max(1, Math.min(30, parseInt(daysTotal, 10) || 3));
    if (!cleanTitle || !memberId) return;

    const id = generateId('pen');

    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/penalties`;
      try {
        await setDoc(doc(db, path, id), {
          title: cleanTitle,
          memberId,
          caseId,
          daysTotal: total,
          daysDone: 0,
          status: 'active',
          proofNote: '',
          createdBy: this.state.user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `${path}/${id}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.penalties.unshift({
          id,
          title: cleanTitle,
          memberId,
          caseId,
          daysTotal: total,
          daysDone: 0,
          status: 'active',
          proofNote: '',
        });
        return d;
      });
    }

    this.closeModal();
    this.showToast('Punition ajoutée aux peines.', 'success');
  }

  async advancePenaltyDay(penaltyId, proofNote = '') {
    const penalty = this.state.penalties.find((p) => p.id === penaltyId);
    if (!penalty || penalty.status === 'completed') return;

    const nextDays = Math.min(penalty.daysTotal, (penalty.daysDone || 0) + 1);
    const nextStatus = nextDays >= penalty.daysTotal ? 'completed' : 'active';
    const cleanNote = String(proofNote || penalty.proofNote || '').trim().slice(0, 200);
    const member = this.state.members.find((m) => m.id === penalty.memberId);
    const { netByMemberId } = computeBalancesAndSettlements(this.state.members, this.state.expenses);

    if (this._isCloudActive()) {
      const colocId = this.state.activeCloudColocId;
      try {
        await updateDoc(doc(db, `colocs/${colocId}/penalties`, penaltyId), {
          daysDone: nextDays,
          status: nextStatus,
          proofNote: cleanNote,
          updatedAt: serverTimestamp(),
        });

        if (nextStatus === 'completed' && member) {
          const nextPenDone = (member.penaltiesDone || 0) + 1;
          const nextBadges = computeMemberBadges(
            { ...member, penaltiesDone: nextPenDone },
            netByMemberId[member.id] || 0
          );
          await updateDoc(doc(db, `colocs/${colocId}/members`, member.id), {
            penaltiesDone: nextPenDone,
            badges: nextBadges,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `colocs/${colocId}/penalties/${penaltyId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.penalties = d.penalties.map((p) =>
          p.id === penaltyId
            ? { ...p, daysDone: nextDays, status: nextStatus, proofNote: cleanNote }
            : p
        );
        if (nextStatus === 'completed') {
          d.members = d.members.map((m) => {
            if (m.id !== penalty.memberId) return m;
            const nextPenDone = (m.penaltiesDone || 0) + 1;
            return {
              ...m,
              penaltiesDone: nextPenDone,
              badges: computeMemberBadges({ ...m, penaltiesDone: nextPenDone }, netByMemberId[m.id] || 0),
            };
          });
        }
        return d;
      });
    }

    this.showToast(
      nextStatus === 'completed'
        ? 'Peine entièrement purgée !'
        : `Progression enregistrée (${nextDays}/${penalty.daysTotal}).`,
      'success'
    );
  }

  async deletePenalty(penaltyId) {
    if (this._isCloudActive()) {
      const path = `colocs/${this.state.activeCloudColocId}/penalties`;
      try {
        await deleteDoc(doc(db, path, penaltyId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${path}/${penaltyId}`);
      }
    } else {
      this._mutateLocal((d) => {
        d.penalties = d.penalties.filter((p) => p.id !== penaltyId);
        return d;
      });
    }
  }

  // --- Remplir avec des exemples / Tout vider ---

  async loadDemoData() {
    const demo = createDemoColocState();
    if (this._isCloudActive()) {
      const colocId = this.state.activeCloudColocId;
      const uid = this.state.user.uid;
      try {
        const batch = writeBatch(db);
        demo.members.forEach((m) => {
          batch.set(doc(db, `colocs/${colocId}/members`, m.id), {
            name: m.name,
            color: m.color,
            linkedUid: '',
            choresDone: m.choresDone,
            convictionsCount: m.convictionsCount,
            acquittalsCount: m.acquittalsCount,
            penaltiesDone: m.penaltiesDone,
            badges: m.badges,
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        demo.chores.forEach((ch) => {
          batch.set(doc(db, `colocs/${colocId}/chores`, ch.id), {
            ...ch,
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        demo.expenses.forEach((ex) => {
          batch.set(doc(db, `colocs/${colocId}/expenses`, ex.id), {
            ...ex,
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        demo.cases.forEach((c) => {
          batch.set(doc(db, `colocs/${colocId}/cases`, c.id), {
            ...c,
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        demo.penalties.forEach((p) => {
          batch.set(doc(db, `colocs/${colocId}/penalties`, p.id), {
            ...p,
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        this.showToast('Exemples ajoutés à la coloc.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `colocs/${colocId}`);
      }
      return;
    }

    saveLocalData(demo);
    this.setState({
      coloc: demo.coloc,
      members: demo.members,
      chores: demo.chores,
      expenses: demo.expenses,
      cases: demo.cases,
      penalties: demo.penalties,
      activeActorId: demo.members[0]?.id || '',
    });
    this.showToast('Plein de trucs ajoutés dans la coloc !', 'success');
  }

  clearAllLocal() {
    const empty = createEmptyColocState();
    saveLocalData(empty);
    if (!this._isCloudActive()) {
      this.setState({
        coloc: empty.coloc,
        members: empty.members,
        chores: empty.chores,
        expenses: empty.expenses,
        cases: empty.cases,
        penalties: empty.penalties,
        activeActorId: empty.members[0]?.id || '',
      });
      this.showToast('Coloc vidée.', 'info');
    }
  }
}

export const store = new ColocStore();
