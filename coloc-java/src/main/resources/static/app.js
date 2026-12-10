let db, me = 'Adnan'
const $ = (s) => document.querySelector(s)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const euro = (c) => (c / 100).toFixed(2) + ' €'
const card = (title, body) => `<article><h2>${title}</h2>${body}</article>`
const btn = (label, action, key, extra = '') => `<button data-a="${action}" data-k="${esc(key)}" ${extra}>${label}</button>`
const options = () => db.members.filter((m) => m !== me).map((m) => `<option>${m}</option>`).join('')

const pages = {
  accueil: () =>
    card('Tes corvées', db.chores.filter((c) => c.assignee === me && !c.done).map((c) => `<p>${c.name}</p>`).join('') || '<p>Rien à faire.</p>') +
    card('Tu dois', db.debts.filter((d) => d.from === me).map((d) => `<p>${euro(d.cents)} à ${d.to}</p>`).join('') || '<p>Rien.</p>'),
  corvees: () => db.chores.map((c) => card(c.name, `<p>${c.assignee}</p>` + (c.done ? '<p class="stamp">Fait</p>' : c.assignee === me ? btn('C’est fait', 'chore', c.name) : ''))).join(''),
  depenses: () =>
    card('Nouvelle dépense', `<input id="text" placeholder="Quoi ?"><input id="euros" type="number" step="0.01" placeholder="Montant en €">${btn('Ajouter', 'expense', 0)}`) +
    card('Qui doit quoi', db.debts.map((d) => `<p>${d.from} doit ${euro(d.cents)} à ${d.to}</p>`).join('') || '<p>Comptes à zéro.</p>') +
    db.expenses.map((e) => card(esc(e.label), `<p>${euro(e.cents)}, payé par ${e.payer}</p>` + (e.payer === me ? btn('Supprimer', 'remove', e.id) : ''))).join(''),
  tribunal: () =>
    card('Porter plainte', `<select id="to">${options()}</select><textarea id="text" placeholder="Les faits"></textarea>${btn('Porter plainte', 'complain', 0)}`) +
    db.cases.map((c) => card(`${c.from} contre ${c.to}`, `<p>${esc(c.text)}</p>` + (c.defense ? `<p>Défense : ${esc(c.defense)}</p>` : '') +
      (c.verdict !== null ? `<p class="stamp">${c.verdict ? 'Coupable' : 'Acquitté'}</p>`
        : c.to === me ? `<textarea id="d${c.id}" placeholder="Ta défense"></textarea>${btn('Me défendre', 'defense', c.id)}`
        : c.from !== me && !(me in c.votes) ? btn('Coupable', 'vote', c.id, 'data-g="true"') + btn('Innocent', 'vote', c.id, 'data-g="false"')
        : '<p>Votes en cours.</p>'))).join(''),
  peines: () => db.cases.filter((c) => c.verdict).map((c) => card(c.to, `<p>Vaisselle pendant 3 jours</p>` + (c.served ? '<p class="stamp">Purgée</p>' : c.from === me ? btn('Valider la peine', 'served', c.id) : ''))).join('') || '<p>Aucune condamnation.</p>',
  casier: () => db.members.map((m) => card(m, `<p>${db.cases.filter((c) => c.to === m && c.verdict).length} condamnation(s)</p>`)).join('')
}

function render() {
  const id = location.hash.slice(1)
  $('main').innerHTML = (pages[id] || pages.accueil)()
}

async function call(url, body) {
  const res = await fetch(url, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) return alert('Vérifie les champs.')
  db = await res.json()
  render()
}

$('main').onclick = (e) => {
  const { a, k, g } = e.target.dataset
  if (!a) return
  const field = a === 'defense' ? $('#d' + k) : $('#text')
  call(`api/${a}/${encodeURIComponent(k)}`, {
    me, text: field?.value, to: $('#to')?.value,
    cents: Math.round(($('#euros')?.value || 0) * 100), guilty: g ? g === 'true' : null
  })
}
$('#me').onchange = (e) => { me = e.target.value; render() }
window.onhashchange = () => call('api/state')
call('api/state').then(() => ($('#me').innerHTML = db.members.map((m) => `<option>${m}</option>`).join('')))
