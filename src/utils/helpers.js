export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `COLOC-${suffix}`;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(baseIso, days) {
  const d = baseIso ? new Date(`${baseIso}T12:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function frequencyToDays(freq) {
  if (freq === 'daily') return 1;
  if (freq === 'biweekly') return 14;
  return 7;
}

export function frequencyLabel(freq) {
  if (freq === 'daily') return 'Quotidien';
  if (freq === 'biweekly') return 'Toutes les 2 sem.';
  return 'Hebdomadaire';
}

export function formatEuro(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateFr(isoDate) {
  if (!isoDate) return '';
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const months = [
    'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
    'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
  ];
  const monthIdx = parseInt(m, 10) - 1;
  return `${parseInt(d, 10)} ${months[monthIdx] || m} ${y}`;
}

export function isDueTodayOrOverdue(isoDate) {
  if (!isoDate) return true;
  return isoDate.slice(0, 10) <= todayISO();
}

export const MEMBER_COLORS = [
  '#C23B22',
  '#1E6B52',
  '#254E70',
  '#B45309',
  '#6D3B47',
  '#374151',
];

export function compressImageFile(file, maxWidth = 480, quality = 0.65) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Impossible de compresser la photo.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 140000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Image illisible.'));
      img.src = String(e.target?.result || '');
    };
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    reader.readAsDataURL(file);
  });
}

export function computeBalancesAndSettlements(members, expenses) {
  const netByMemberId = {};
  members.forEach((m) => {
    netByMemberId[m.id] = 0;
  });

  expenses.forEach((exp) => {
    const amount = Number(exp.amount) || 0;
    const participants = (exp.splitAmongIds || []).filter((id) =>
      Object.prototype.hasOwnProperty.call(netByMemberId, id)
    );
    if (amount <= 0 || participants.length === 0) return;
    if (!Object.prototype.hasOwnProperty.call(netByMemberId, exp.paidByMemberId)) return;

    netByMemberId[exp.paidByMemberId] += amount;
    const share = amount / participants.length;
    participants.forEach((pid) => {
      netByMemberId[pid] -= share;
    });
  });

  const debtors = [];
  const creditors = [];

  Object.entries(netByMemberId).forEach(([id, rawBal]) => {
    const bal = Math.round(rawBal * 100) / 100;
    netByMemberId[id] = bal;
    if (bal < -0.01) debtors.push({ id, amount: -bal });
    else if (bal > 0.01) creditors.push({ id, amount: bal });
  });

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const settlements = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.amount, creditor.amount);
    if (transfer >= 0.01) {
      settlements.push({
        fromId: debtor.id,
        toId: creditor.id,
        amount: Math.round(transfer * 100) / 100,
      });
    }
    debtor.amount -= transfer;
    creditor.amount -= transfer;
    if (debtor.amount < 0.01) i++;
    if (creditor.amount < 0.01) j++;
  }

  return { netByMemberId, settlements };
}

export function computeSuspectOfTheWeek(members, chores, cases, penalties) {
  if (!members || members.length === 0) return null;

  const today = todayISO();
  let best = null;

  members.forEach((m) => {
    let score = 0;
    const reasons = [];

    const activeAccusations = cases.filter(
      (c) => c.accusedId === m.id && c.status !== 'closed'
    ).length;
    if (activeAccusations > 0) {
      score += activeAccusations * 3;
      reasons.push(`${activeAccusations} plainte${activeAccusations > 1 ? 's' : ''} en cours`);
    }

    const guiltyCases = cases.filter(
      (c) => c.accusedId === m.id && c.status === 'closed' && c.verdict === 'guilty'
    ).length;
    const totalConvictions = Math.max(m.convictionsCount || 0, guiltyCases);
    if (totalConvictions > 0) {
      score += totalConvictions * 2;
      reasons.push(`${totalConvictions} condamnation${totalConvictions > 1 ? 's' : ''}`);
    }

    const activePenalties = penalties.filter(
      (p) => p.memberId === m.id && p.status === 'active'
    ).length;
    if (activePenalties > 0) {
      score += activePenalties * 2;
      reasons.push(`${activePenalties} punition${activePenalties > 1 ? 's' : ''} active${activePenalties > 1 ? 's' : ''}`);
    }

    const overdueChores = chores.filter(
      (ch) => ch.assignedMemberId === m.id && ch.status === 'pending' && ch.dueDate <= today
    ).length;
    if (overdueChores > 0) {
      score += overdueChores * 2;
      reasons.push(`${overdueChores} corvée${overdueChores > 1 ? 's' : ''} en attente`);
    }

    if (!best || score > best.score) {
      best = {
        member: m,
        score,
        reasons: reasons.length > 0 ? reasons : ['Surveillance préventive'],
      };
    }
  });

  return best;
}

export function computeMemberBadges(member, netBalance = 0) {
  const badges = [];
  if ((member.choresDone || 0) >= 3) badges.push('Fée du Logis');
  if ((member.convictionsCount || 0) >= 2) badges.push('Client du Tribunal');
  if ((member.acquittalsCount || 0) >= 1) badges.push('Téflon du Jury');
  if ((member.penaltiesDone || 0) >= 1) badges.push('Purgeur Pro');
  if (netBalance >= 10) badges.push('Banquier de la Coloc');
  if ((member.choresDone || 0) === 0 && (member.convictionsCount || 0) === 0) {
    badges.push('Nouveau Suspect');
  }
  return badges;
}
